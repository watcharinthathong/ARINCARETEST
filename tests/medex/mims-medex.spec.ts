/**
 * MedEx — ปุ่ม MIMS + modal ข้อมูลยาบนหน้าสินค้า Marketplace
 * Source: docs/test-cases/Arincare_MIMS_DrugInfo_TestPlan_TestCases.xlsx (กลุ่ม C: MX-xx)
 * Target: app-stg ร้าน Arincare Pharmacy (ผู้ซื้อ)
 * Selector: modal ดีไซน์ใหม่ (พบ 2026-12-01) — docs/mims-discovery/probe-medex-modal-v2.ts
 *  - หัว = ชื่อสินค้า (.mims-modal__name), รอง = "ตัวยา · กลุ่มยา" (.mims-modal__sub)
 *  - ข้อมูลยา = aside.mims-modal__facts dl (dt/dd) มีแถวรหัส ATC
 *  - tab ที่ไม่มีข้อมูลถูกซ่อน (SMECTA มี 6 tab ไม่มี "คำแนะนำ")
 *  - /mims โหลดตอนเปิดหน้า (ไม่ใช่ตอนกดปุ่ม), ตัวยาเดียวกัน = /mims/alternatives?store_company_id=
 *
 * ข้อมูลบน MedEx มีแค่ 5 สินค้าที่ map กับ MIMS: AMPI, ANAFRANIL, CO-APROVEL, COZAAR, SMECTA
 * เคสยึด "ผลที่คาดหวัง" ตาม Test Plan — เคสที่ fail คือ bug จริงบน staging
 * ⚠️ read-only: ไม่กดเพิ่มลงตะกร้า
 * ยังไม่ automate: MX-19 (map ทุก section ↔ tab ต้องเทียบ DB ทีละ section), B2 เทียบราคาข้ามหน่วย (ตรวจด้วยตา)
 */
import { test, expect } from './fixtures.js';
import type { Page, Locator } from '@playwright/test';
import { shot } from '../../utils/helpers.js';
import { expectedPanel, disclaimerSnippet, disclaimerThai } from '../../data/mims-druginfo.testdata.js';
import { injectMimsXss, collectXssResult } from '../../utils/mims-xss.js';

const P = {
  ampi: '/companies/marketplace/nUIPgEmSjR/3850',
  ampiShop2: '/companies/marketplace/FcHqAvszFm/2719',
  cozaar: '/companies/marketplace/FcHqAvszFm/3638',
  smecta: '/companies/marketplace/hiqBl2DjW6/98',
  ponstan: '/companies/marketplace/FcHqAvszFm/1237', // has_mims=false
};
const TABS = ['ภาพรวม', 'ข้อบ่งใช้', 'ขนาดและวิธีใช้', 'ข้อควรระวัง', 'อาการไม่พึงประสงค์', 'ปฏิกิริยาระหว่างยา', 'คำแนะนำ'];
const MIMS_API = /\/arinlink\/products\/[^/]+\/mims(\?|$)/;
const ALT_API = /\/mims\/alternatives/;

test.describe.configure({ timeout: 120_000 });
// staging ตอบ 403 ให้ UA "HeadlessChrome" (ตั้งแต่ 2026-12-02) — รันด้วย --headed

// fixture loggedIn ต้องถูกอ้างถึงถึงจะทำงาน — login ทุกเทส
test.beforeEach(async ({ loggedIn, medexPage }) => { void loggedIn; void medexPage; });


// ภาพหลักฐานท้ายทุกเทส (ฝังลง Excel ชีต Test Cases) — ชื่อไฟล์ขึ้นต้นด้วย TC-ID ใน title
test.afterEach(async ({ page }, info) => {
  if (info.project.name !== 'chromium') return;
  const ids = info.title.match(/\b(?:MX|POS|DB|NF|API)-\d+b?\b/g) ?? [];
  if (!ids.length) return;
  const key = info.title.match(/\(([^)]*)\)/)?.[1]?.replace(/[^\w]+/g, '') ?? '';
  await shot(page, `medex-mims/${ids.join('_')}${key ? '_' + key : ''}_end`).catch(() => {});
});

// ── helpers ──────────────────────────────────────────────────────────
const mimsModal = (page: Page) => page.locator('.modal.mims-modal.in');

async function gotoProduct(page: Page, url: string) {
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForLoadState('networkidle').catch(() => {});
}

async function openMims(page: Page, url: string): Promise<Locator> {
  await gotoProduct(page, url);
  // รายการตัวยาเดียวกันโหลดแยกหลังเปิด modal — รอ response ก่อน ไม่งั้นอ่านได้รายการว่างระหว่างโหลด
  const alt = page.waitForResponse(ALT_API, { timeout: 20_000 }).catch(() => null);
  await page.locator('button.mims-button').click();
  const modal = mimsModal(page);
  await expect(modal).toBeVisible();
  await expect(modal.locator('.mims-modal__name')).not.toBeEmpty();
  await alt;
  await expect(modal.locator('.mims-alt__card, .mims-alt__status').first()).toBeVisible();
  return modal;
}

const activePanel = (modal: Locator) => modal.locator('[role="tabpanel"]').filter({ visible: true }).first();

/** คลิกทุก tab ที่มีอยู่ แล้วคืนข้อความของแต่ละ tab */
async function allTabTexts(modal: Locator): Promise<Record<string, string>> {
  const out: Record<string, string> = {};
  for (const name of await modal.getByRole('tab').allInnerTexts()) {
    const tab = modal.getByRole('tab', { name: name.trim(), exact: true });
    await tab.click();
    await expect(tab).toHaveAttribute('aria-selected', 'true');
    out[name.trim()] = (await activePanel(modal).innerText()).trim();
  }
  return out;
}

/** ค่าในกล่อง "ข้อมูลยา" (dt → dd ถัดไป) */
const fact = (modal: Locator, label: string) => modal.locator(`.mims-modal__facts dt:text-is("${label}") + dd`);

const altNames = (modal: Locator) => modal.locator('.mims-alt__name').allInnerTexts();

// ═══════════════════════════════════════════════════════════════════
// ปุ่ม / เปิด modal / เนื้อหา
// ═══════════════════════════════════════════════════════════════════

test('@smoke MX-01 ปุ่ม MIMS เปิด modal ข้อมูลยา tab ภาพรวม active', async ({ page }) => {
  await gotoProduct(page, P.ampi);
  await expect(page.locator('button.mims-button')).toHaveAttribute('aria-label', 'ดูข้อมูลยา MIMS ของ PCO00248');
  const modal = await openMims(page, P.ampi);
  await expect(modal.locator('.mims-modal__title')).toHaveText('ข้อมูลยาและสินค้าที่มีตัวยาเดียวกัน');
  await expect(modal.getByRole('tab', { name: 'ภาพรวม' })).toHaveAttribute('aria-selected', 'true');
  await shot(page, 'medex-mims/MX-01_ampi');
});

test('MX-02 สินค้าที่ไม่มีข้อมูล MIMS ไม่มีปุ่ม MIMS (PONSTAN — mock has_mims=false)', async ({ page }) => {
  // 15/12: PONSTAN (PCO00182) ถูก map เข้า MIMS แล้ว (Methyldopa) — ใช้ mock เพื่อทดสอบพฤติกรรม UI ของสินค้าไม่มีข้อมูล
  await page.route(MIMS_API, (r) => r.fulfill({ json: { data: { has_mims: false }, code: '00' } }));
  await gotoProduct(page, P.ponstan);
  await expect(page.getByText(/PONSTAN/i).first()).toBeVisible();
  await expect(page.locator('button.mims-button')).toHaveCount(0);
});

test('MX-03 หัว modal = ชื่อสินค้า + "ตัวยา · กลุ่มยา"', async ({ page }) => {
  const modal = await openMims(page, P.ampi);
  await expect(modal.locator('.mims-modal__name')).toHaveText('AMPI INJ.500MG.(GDH).');
  await expect(modal.locator('.mims-modal__sub')).toHaveText(/^ampicillin · penicillins$/i);
  await expect(modal.locator('.mims-modal__tag')).toHaveText('กลุ่ม Penicillins');
});

for (const [key, url] of [['ampicillin', P.ampi], ['cozaar', P.cozaar]] as const) {
  test(`MX-04 กล่องข้อมูลยาตรงกับ DB (${key})`, async ({ page }) => {
    const exp = expectedPanel[key];
    const modal = await openMims(page, url);
    await expect(fact(modal, 'ชื่อสามัญทางยา')).toHaveText(new RegExp(`^${exp.genericName}$`, 'i'));
    await expect(fact(modal, 'กลุ่มยา')).toHaveText(exp.mimsClass);
    await expect(fact(modal, 'รหัส ATC')).toHaveText(exp.atc);
    if (exp.pregnancyCategory) await expect(fact(modal, 'หมวดยาสำหรับหญิงตั้งครรภ์')).toContainText(exp.pregnancyCategory);
    else await expect(fact(modal, 'หมวดยาสำหรับหญิงตั้งครรภ์')).toHaveCount(0);
  });
}

test('MX-05 AMPI แสดง tab ตามที่ API ส่ง เรียงตามลำดับมาตรฐาน และทุก tab มีเนื้อหา', async ({ page }) => {
  const res = page.waitForResponse(MIMS_API);
  const modal = await openMims(page, P.ampi);
  const apiTabs: string[] = (await (await res).json()).data.tabs.map((t: { label: string }) => t.label);
  test.info().annotations.push({ type: 'tabs', description: apiTabs.join(', ') });
  expect(apiTabs).toEqual(TABS.filter((t) => apiTabs.includes(t))); // ลำดับตามมาตรฐาน
  await expect(modal.getByRole('tab')).toHaveText(apiTabs);
  const texts = await allTabTexts(modal);
  for (const name of apiTabs) expect.soft(texts[name]?.length ?? 0, `tab ${name} ว่าง`).toBeGreaterThan(20);
});

test('MX-06 / MX-21 SMECTA (ไม่มีชุด generic + ไม่มีหมวดหญิงตั้งครรภ์) ไม่มี tab/ช่องว่างเปล่า', async ({ page }) => {
  const modal = await openMims(page, P.smecta);
  // กล่องข้อมูลยาอยู่เฉพาะ tab ภาพรวม — ตรวจก่อนสลับ tab
  await expect(fact(modal, 'ชื่อสามัญทางยา')).toHaveText(/diosmectite/i);
  // ไม่มีหมวดหญิงตั้งครรภ์ → ซ่อนแถว หรือแสดง "-" ได้ แต่ห้ามช่องว่าง
  for (const dd of await modal.locator('.mims-modal__facts dd').allInnerTexts()) expect.soft(dd.trim()).not.toBe('');
  test.info().annotations.push({ type: 'facts', description: (await modal.locator('.mims-modal__facts dt').allInnerTexts()).join(', ') });
  // ดีไซน์ใหม่: tab ที่ไม่มีข้อมูลถูกซ่อน แทนการแสดง "ไม่มีข้อมูล" → ทุก tab ที่เห็นต้องมีเนื้อหา
  const texts = await allTabTexts(modal);
  test.info().annotations.push({ type: 'tabs', description: Object.keys(texts).join(', ') });
  for (const [name, t] of Object.entries(texts)) expect.soft(t, `tab ${name} ว่าง`).not.toBe('');
  await shot(page, 'medex-mims/MX-06_smecta');
});

test('MX-07 เนื้อหายาว scroll ลงจนเห็น disclaimer', async ({ page }) => {
  const modal = await openMims(page, P.ampi);
  const disclaimer = modal.locator('.mims-modal__disclaimer');
  await disclaimer.scrollIntoViewIfNeeded();
  await expect(disclaimer).toBeInViewport();
  // carousel ตัวยาเดียวกันติดล่าง modal — ต้องไม่บัง disclaimer หลัง scroll ถึงล่างสุด
  const d = (await disclaimer.boundingBox())!;
  const alt = await modal.locator('.mims-alt').boundingBox();
  if (alt) expect(d.y + d.height <= alt.y + 1 || d.y >= alt.y + alt.height - 1, 'carousel บัง disclaimer').toBe(true);
});

for (const [key, url] of [['ampicillin', P.ampi], ['cozaar', P.cozaar]] as const) {
  test(`MX-08 เนื้อหาไม่มี HTML ดิบ / entity / encoding เสีย (${key})`, async ({ page }) => {
    const modal = await openMims(page, url);
    const texts = await allTabTexts(modal);
    for (const [tab, t] of Object.entries(texts)) {
      expect.soft(t, `tab ${tab}`).not.toMatch(/&(lt|gt|amp|nbsp|#\d+);/);
      expect.soft(t, `tab ${tab}`).not.toMatch(/<\/?(table|tr|td|div|sub|sup|font|em|strong|br|p|b)\b/i);
      expect.soft(t, `tab ${tab}`).not.toMatch(/Î²|Ã|padding-left|style=/);
    }
  });
}

test('MX-22 ไม่มีเนื้อหาภาษามาเลย์ในทุก tab', async ({ page }) => {
  const modal = await openMims(page, P.ampi);
  const all = Object.values(await allTabTexts(modal)).join('\n');
  expect(all).not.toMatch(/\b(ubat|anda|doktor|kesan sampingan|jangan|hamil)\b/i);
});

test('MX-20 tab ข้อบ่งใช้ต้องเป็นข้อบ่งใช้ ไม่ซ้ำ tab ขนาดและวิธีใช้ (B7)', async ({ page }) => {
  for (const url of [P.ampi, P.smecta]) {
    const modal = await openMims(page, url);
    const texts = await allTabTexts(modal);
    await modal.getByRole('tab', { name: 'ข้อบ่งใช้', exact: true }).click();
    await shot(page, `medex-mims/MX-20_indications_${url.split('/').pop()}`);
    const ind = texts['ข้อบ่งใช้'] ?? '';
    expect.soft(ind, `${url} ข้อบ่งใช้ว่าง`).not.toBe('');
    // B7: AMPI ใช้ข้อความ pils ("Why do I need this medicine?"), SMECTA ซ้ำหัวข้อ "Indications and Dosage" กับ tab ขนาด
    expect.soft(ind, `${url} ข้อบ่งใช้เป็นข้อความสำหรับผู้ป่วย (pils)`).not.toMatch(/^Why do I need this medicine\?/);
    const dosageFirst = (texts['ขนาดและวิธีใช้'] ?? '').split('\n\n')[0];
    expect.soft(dosageFirst && ind.includes(dosageFirst), `${url} ข้อบ่งใช้ซ้ำเนื้อหา tab ขนาดและวิธีใช้`).toBeFalsy();
  }
});

test('MX-13 disclaimer ไทย + อังกฤษ ครบ', async ({ page }) => {
  const modal = await openMims(page, P.ampi);
  await expect(modal.locator('.mims-modal__note')).toContainText(disclaimerThai);
  await expect(modal.locator('.mims-modal__disclaimer')).toContainText(disclaimerSnippet);
});

// ═══════════════════════════════════════════════════════════════════
// สินค้าที่มีตัวยาเดียวกัน
// ═══════════════════════════════════════════════════════════════════

test('MX-09 / MX-10 รายการตัวยาเดียวกัน: มีคำเตือน, ไม่รวมตัวเอง, กดแล้วไปหน้าสินค้า', async ({ page }) => {
  const modal = await openMims(page, P.ampiShop2);
  await expect(modal.locator('.mims-alt__warning')).toContainText('ระบบไม่ได้เทียบความแรงและรูปแบบยา');
  const names = await altNames(modal);
  expect(names.some((n) => n.includes('AMPI INJ.500MG'))).toBe(false);
  test.skip(names.length === 0, 'ไม่มีสินค้าตัวยาเดียวกันให้กด');
  const link = modal.locator('.mims-alt__card a[href]').first();
  const href = (await link.getAttribute('href'))!;
  expect(href).toMatch(/^(https:\/\/[^/]+)?\/companies\/marketplace\/[^/]+\/\d+\?source=mims_alternative$/);
  await shot(page, 'medex-mims/MX-09_MX-10_alt');
  await link.click();
  await expect(page).toHaveURL((u) => u.href.endsWith(href.replace(/^https?:\/\/[^/]+/, '')));
  await page.waitForLoadState('networkidle').catch(() => {});
  await page.locator('button.mims-button, h1, h2').first().waitFor().catch(() => {});
});

test('MX-09b การ์ดที่ขายคนละหน่วยกับสินค้าที่เปิด ต้องไม่เทียบราคา (BUG-MIMS-02)', async ({ page }) => {
  const modal = await openMims(page, P.ampi); // AMPI ขายเป็น VIAL
  const cards = await modal.locator('.mims-alt__card').evaluateAll((cs) => cs.map((c) => ({
    name: c.querySelector('.mims-alt__name')?.textContent?.trim() ?? '',
    unit: c.querySelector('.mims-alt__price-main small')?.textContent?.replace('/', '').trim() ?? '',
    diff: c.querySelector('.mims-alt__diff')?.textContent?.trim() ?? '',
  })));
  test.info().annotations.push({ type: 'cards', description: JSON.stringify(cards) });
  await shot(page, 'medex-mims/MX-09b_unit_compare');
  test.skip(!cards.length, 'ไม่มีการ์ดให้ตรวจ');
  const crossUnit = cards.filter((c) => !/vial/i.test(c.unit) && /ถูกกว่า|แพงกว่า|เท่ากับ/.test(c.diff));
  expect(crossUnit, 'การ์ดหน่วยต่างกัน (แผง vs VIAL) ยังแสดงการเทียบราคา').toEqual([]);
});

test('MX-18 AMPI ต้องไม่แนะนำ ANAFRANIL / CO-APROVEL เป็นตัวยาเดียวกัน (B1)', async ({ page }) => {
  const modal = await openMims(page, P.ampi);
  const names = await altNames(modal);
  await shot(page, 'medex-mims/MX-18_ampi_alt');
  expect(names.filter((n) => /ANAFRANIL|CO-APROVEL/.test(n))).toEqual([]);
});

test('MX-11 ไม่มีสินค้าตัวยาเดียวกัน (SMECTA — mock รายการว่าง) แสดงข้อความแจ้ง', async ({ page }) => {
  // 15/12: SMECTA มีสินค้าตัวยาเดียวกันในร้านแล้ว 2 รายการ — mock /alternatives ว่างเพื่อทดสอบ empty state
  await page.route(ALT_API, (r) => r.fulfill({ json: { data: [], code: '00' } }));
  const modal = await openMims(page, P.smecta);
  await expect(modal.locator('.mims-alt__status')).toHaveText('ไม่พบสินค้าที่มีตัวยาเดียวกันในร้านนี้');
  await expect(modal.locator('.mims-alt__card')).toHaveCount(0);
});

test('MX-12 รายการตัวยาเดียวกันมาจากร้านเดียวกับสินค้าที่เปิดเท่านั้น', async ({ page }) => {
  for (const url of [P.ampi, P.ampiShop2]) {
    const shop = url.split('/')[3];
    const modal = await openMims(page, url);
    const hrefs = await modal.locator('.mims-alt__card a[href]').evaluateAll((as) => as.map((a) => a.getAttribute('href') ?? ''));
    for (const h of hrefs) expect.soft(h, url).toContain(`/marketplace/${shop}/`);
  }
});

// ═══════════════════════════════════════════════════════════════════
// ปิด / เปิดใหม่ / error / responsive
// ═══════════════════════════════════════════════════════════════════

test('MX-14 ปิดได้ 3 แบบ (ESC, ×, คลิกพื้นหลัง) และเปิดใหม่กลับไป tab ภาพรวม', async ({ page }) => {
  const modal = await openMims(page, P.ampi);
  const btn = page.locator('button.mims-button');

  await modal.getByRole('tab', { name: 'ปฏิกิริยาระหว่างยา' }).click();
  await page.keyboard.press('Escape');
  await expect(modal, 'ESC').toBeHidden();

  await btn.click();
  await expect(modal).toBeVisible();
  await expect.soft(modal.getByRole('tab', { name: 'ภาพรวม' }), 'เปิดใหม่ต้องกลับ tab แรก').toHaveAttribute('aria-selected', 'true');
  await modal.locator('.mims-modal__close').click();
  await expect(modal, 'ปุ่ม ×').toBeHidden();

  await btn.click();
  await expect(modal).toBeVisible();
  // พื้นหลัง = ตัว .modal เอง (นอก .modal-content) — บนมือถือ modal เต็มจอ ไม่มีพื้นหลังให้คลิก
  const box = (await modal.locator('.modal-content').boundingBox())!;
  const vp = page.viewportSize()!;
  const spot = [{ x: 3, y: 3 }, { x: vp.width - 3, y: vp.height - 3 }]
    .find((p) => p.x < box.x || p.x > box.x + box.width || p.y < box.y || p.y > box.y + box.height);
  test.info().annotations.push({ type: 'backdrop', description: spot ? 'มีพื้นหลังให้คลิก' : `modal เต็มจอ (${Math.round(box.width)}×${Math.round(box.height)}) ไม่มีพื้นหลัง — ข้าม` });
  if (spot) {
    await page.mouse.click(spot.x, spot.y);
    await expect(modal, 'คลิกพื้นหลัง').toBeHidden();
  }
});

test('MX-17a API ข้อมูลยาล้ม → หน้าสินค้ายังใช้งานได้ ไม่มีปุ่ม MIMS ค้าง', async ({ page }) => {
  await page.route(MIMS_API, (r) => r.fulfill({ status: 500, body: '{"message":"error"}' }));
  await gotoProduct(page, P.ampi);
  await expect(page.getByText(/AMPI INJ\.500MG/).first()).toBeVisible();
  // ข้อมูล MIMS โหลดตอนเปิดหน้า: ล้มแล้วต้องไม่มีปุ่ม หรือกดแล้วต้องแจ้ง error (ไม่ใช่ modal ว่าง/หมุนค้าง)
  const btn = page.locator('button.mims-button');
  if (await btn.count()) {
    await btn.click();
    await expect(page.getByText(/ไม่สำเร็จ|ผิดพลาด|ลองใหม่|ไม่พบข้อมูล/).first()).toBeVisible({ timeout: 15_000 });
  }
  await shot(page, 'medex-mims/MX-17a_mims500');
});

test('MX-17b API ตัวยาเดียวกันล้ม → modal ยังแสดงข้อมูลยา และส่วนตัวยาเดียวกันแจ้งสถานะ', async ({ page }) => {
  await page.route(ALT_API, (r) => r.fulfill({ status: 500, body: '{"message":"error"}' }));
  const modal = await openMims(page, P.ampi);
  await expect(fact(modal, 'ชื่อสามัญทางยา')).toHaveText(/ampicillin/i);
  await expect(modal.locator('.mims-alt__status')).toBeVisible({ timeout: 15_000 });
  await expect(modal.locator('.mims-alt .fa-spin, .mims-alt [class*="loading"], .mims-alt [class*="skeleton"]').filter({ visible: true })).toHaveCount(0);
  test.info().annotations.push({ type: 'alt-status', description: await modal.locator('.mims-alt__status').innerText() });
  await shot(page, 'medex-mims/MX-17b_alt500');
});

test('MX-16 modal ไม่ล้นจอ (ทุกขนาดจอของ project)', async ({ page }) => {
  const modal = await openMims(page, P.ampi);
  const vw = page.viewportSize()!.width;
  const box = (await modal.locator('.modal-content').boundingBox())!;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(vw + 1);
  expect(await modal.evaluate((m) => m.scrollWidth <= m.clientWidth + 1), 'modal เลื่อนแนวนอนได้').toBe(true);
  await shot(page, `medex-mims/MX-16_${vw}px`);
});

test('MX-15 การ์ดผลค้นหามีจุดเข้า MIMS หรือไม่ (Open Q7 — บันทึกผล)', async ({ page, medexPage }) => {
  await medexPage.goto();
  await medexPage.searchProduct('PCO00248');
  const card = medexPage.productCard('AMPI');
  await expect(card).toBeVisible();
  const has = await card.locator('button.mims-button').count();
  test.info().annotations.push({ type: 'MX-15', description: has ? 'การ์ดผลค้นหามีปุ่ม MIMS' : 'การ์ดผลค้นหาไม่มีปุ่ม MIMS (มีเฉพาะหน้ารายละเอียด)' });
  await shot(page, 'medex-mims/MX-15_search_card');
});

test('NF-01 browser เรียกเฉพาะ API ของ Arincare ไม่เรียก MIMS ตรง', async ({ page }) => {
  const hosts = new Set<string>();
  page.on('request', (r) => hosts.add(new URL(r.url()).host));
  await openMims(page, P.ampi);
  expect([...hosts].filter((h) => /mims/i.test(h))).toEqual([]);
});

test('NF-03 Stored XSS: เนื้อหา MIMS ที่มีสคริปต์ต้องไม่ทำงานบน MedEx', async ({ page }) => {
  const dialogs: string[] = [];
  page.on('dialog', (d) => { dialogs.push(d.message()); d.dismiss().catch(() => {}); });
  await injectMimsXss(page);
  const modal = await openMims(page, P.ampi);
  const r = await collectXssResult(page, modal);
  test.info().annotations.push({ type: 'xss', description: JSON.stringify(r) });
  await shot(page, 'medex-mims/NF-03_xss');
  expect(r.executed, 'สคริปต์ใน payload ทำงาน').toBe(false);
  expect(dialogs).toEqual([]);
  expect(r.dangerous, 'มี element/attribute อันตรายหลุดเข้า DOM').toEqual([]);
});

// ═══════════════════════════════════════════════════════════════════
// FB-MIMS-01 รูปยาจาก MIMS (API /mims เพิ่ม field images — media-stg.../mims/images/*.png)
// ═══════════════════════════════════════════════════════════════════

const loaded = (img: Locator) => img.evaluate((e) => (e as HTMLImageElement).complete && (e as HTMLImageElement).naturalWidth > 0);

for (const [key, url] of [['cozaar', P.cozaar], ['smecta', P.smecta]] as const) {
  test(`MX-23 หัว modal แสดงรูปยาจาก MIMS (${key})`, async ({ page }) => {
    const res = page.waitForResponse(MIMS_API);
    const modal = await openMims(page, url);
    const images: string[] = (await (await res).json()).data.images ?? [];
    expect(images.length, 'API /mims ไม่มีรูป').toBeGreaterThan(0);
    expect(images[0]).toMatch(/^https:\/\/media-stg\.arincare\.com\/mims\/images\/.+\.png$/);
    const img = modal.locator('.mims-modal__thumb img');
    await expect(img).toHaveAttribute('src', images[0]);
    await expect(img).toBeVisible();
    expect(await loaded(img), 'รูปโหลดไม่สำเร็จ').toBe(true);
    await shot(page, `medex-mims/MX-23_${key}_mims-image`);
  });
}

test('MX-23b สินค้าที่ MIMS ไม่มีรูป (AMPI) — ไม่มีรูปแตก และบันทึกว่าแสดงรูปอะไรแทน', async ({ page }) => {
  const res = page.waitForResponse(MIMS_API);
  const modal = await openMims(page, P.ampi);
  expect((await (await res).json()).data.images ?? []).toEqual([]);
  const img = modal.locator('.mims-modal__thumb img');
  const src = (await img.count()) ? await img.getAttribute('src') : null;
  test.info().annotations.push({ type: 'thumb', description: src ?? '(ไม่มีรูป)' });
  if (src) {
    expect(src).not.toMatch(/\/mims\/images\//);
    expect(await loaded(img), 'รูปแตก').toBe(true);
  }
  await shot(page, 'medex-mims/MX-23b_ampi_no-mims-image');
});
