/**
 * POS — ปุ่ม MIMS + modal ข้อมูลยา
 * Source: docs/test-cases/Arincare_MIMS_DrugInfo_TestPlan_TestCases.xlsx (กลุ่ม D + เคส data ที่เห็นบนจอ POS)
 * Target: pos-stg.arincare.com ร้าน Watcharin TestTest สาขาสำนักงานใหญ่
 *
 * ข้อมูลทดสอบ: 12 สินค้าใน mapping เปิดใช้งาน + ราคา 20 + stock 100 (docs/mims-discovery/setup-*.ts)
 * Selector ยืนยันจาก docs/mims-discovery/FINDINGS.md
 *
 * เคสยึด "ผลที่คาดหวัง" ตาม Test Plan — เคสที่ fail คือ bug จริงบน staging (B1, B3, B5, B6)
 * ⚠️ ไม่กดชำระเงิน — บิลที่ยังไม่ชำระเก็บใน browser เท่านั้น ปิด context แล้วหาย
 * ⚠️ POS ล็อกให้ login พนักงานใหม่หลังใช้งาน ~4 นาที → login ใหม่ทุกเทส (fixture posLoggedIn เดิมใช้ร้านอื่น)
 */
import { test, expect } from './pos-fixtures.js';
import type { Page, Locator } from '@playwright/test';
import { shot } from '../../utils/helpers.js';
import { expectedPanel, nullGenericCases, wrongIngredientCases } from '../../data/mims-druginfo.testdata.js';
import { injectMimsXss, collectXssResult } from '../../utils/mims-xss.js';

const COMPANY = 'Watcharin TestTest';
const BRANCH = 'สำนักงานใหญ่';
const NO_MIMS = 'PCO00004'; // ALSOFF — 15/12 มีข้อมูล MIMS แล้ว ใช้ mock has_mims=false

test.describe.configure({ timeout: 180_000 });
// staging ตอบ 403 ให้ UA "HeadlessChrome" (ตั้งแต่ 2026-12-02) — รันด้วย --headed

test.beforeEach(async ({ posRegister }) => {
  await posRegister.goto();
  await posRegister.loginToPos({ company: COMPANY, branch: BRANCH });
  // handler กดปุ่ม "ปิด" อัตโนมัติของ loginToPos จะปิด modal MIMS (มีปุ่ม "ปิด") ทันทีที่เปิด
  await posRegister.stopAutoDismissPopups();
  // POS ล็อกเครื่องเองระหว่างเทส (modal "ยินดีต้อนรับเข้าสู่ระบบ ARINCARE POS" ทับ modal MIMS) → login พนักงานใหม่อัตโนมัติ
  const page = posRegister.page;
  const lock = page.locator('.modal.show').filter({ hasText: 'รหัสประจำตัวพนักงาน' });
  await page.addLocatorHandler(lock, async () => {
    await lock.locator('input:not([type="password"])').first().fill(process.env.POS_EMPLOYEE_ID ?? '');
    await lock.locator('input[type="password"]').first().fill(process.env.POS_EMPLOYEE_PASS ?? '');
    await lock.locator('button:has-text("เข้าสู่ระบบ")').first().click();
    await lock.waitFor({ state: 'hidden', timeout: 15_000 }).catch(() => {});
  });
});


// ภาพหลักฐานท้ายทุกเทส (ฝังลง Excel ชีต Test Cases) — ชื่อไฟล์ขึ้นต้นด้วย TC-ID ใน title
test.afterEach(async ({ page }, info) => {
  if (info.project.name !== 'chromium') return;
  const ids = info.title.match(/\b(?:MX|POS|DB|NF|API)-\d+b?\b/g) ?? [];
  if (!ids.length) return;
  const key = info.title.match(/\(([^)]*)\)/)?.[1]?.replace(/[^\w]+/g, '') ?? '';
  await shot(page, `pos-mims/${ids.join('_')}${key ? '_' + key : ''}_end`).catch(() => {});
});

// ── helpers ──────────────────────────────────────────────────────────
async function addToBill(page: Page, code: string) {
  const search = page.locator('input[placeholder*="ค้นหาสินค้า"]').first();
  await search.fill(code);
  await search.press('Enter');
  // ปุ่มของ dialog ก่อนหน้ายังอยู่ใน DOM (ซ่อน) — กดเฉพาะปุ่มที่มองเห็นใน dialog ที่เปิดอยู่
  await page.locator('.modal.show button:has-text("ลงตะกร้า")').filter({ visible: true }).click();
  await expect(billRow(page, code)).toBeVisible();
}

/** แถวในบิลของสินค้า (div.row ด้านในสุดที่มีรหัส) */
const billRow = (page: Page, code: string) => page.locator('div.row').filter({ hasText: `${code} - ` }).last();

const mimsModal = (page: Page) => page.locator('.modal.show').filter({ has: page.locator('.mims-logo') });

async function openMims(page: Page, code: string): Promise<Locator> {
  await billRow(page, code).locator('button.cart-mims-button').click();
  const modal = mimsModal(page);
  await expect(modal).toBeVisible();
  return modal;
}

/** ค่าในกล่อง "ข้อมูลยา" (ดีไซน์ใหม่ 2026-12-02: aside.mims-facts dl → dt + dd) */
const infoValue = (modal: Locator, label: string) => modal.locator(`.mims-facts dt:text-is("${label}") + dd`);

// ═══════════════════════════════════════════════════════════════════
// แสดงปุ่ม / เปิด modal
// ═══════════════════════════════════════════════════════════════════

test('@smoke POS-01 ปุ่ม MIMS ในบิลเปิดข้อมูลยาของสินค้านั้น (AMPI)', async ({ page }) => {
  await addToBill(page, 'PCO00248');
  const btn = billRow(page, 'PCO00248').locator('button.cart-mims-button');
  await expect(btn).toHaveAttribute('aria-label', /ดูข้อมูลยา MIMS ของ AMPI INJ\.500MG/);
  const modal = await openMims(page, 'PCO00248');
  await expect(modal.locator('.mims-name')).toContainText('AMPI INJ.500MG.(GDH)');
  await expect(modal.locator('.mims-sub')).toHaveText(/^ampicillin · penicillins$/i);
  // หลัง re-sync 15/12 AMPI ไม่มี tab คำแนะนำ (API ไม่ส่ง advice)
  await expect(modal.getByRole('tab')).toHaveText(['ภาพรวม', 'ข้อบ่งใช้', 'ขนาดและวิธีใช้', 'ข้อควรระวัง', 'อาการไม่พึงประสงค์', 'ปฏิกิริยาระหว่างยา']);
  await expect(modal.getByRole('tab', { name: 'ภาพรวม' })).toHaveAttribute('aria-selected', 'true');
  await shot(page, 'pos-mims/POS-01_ampi');
});

const mockNoMims = (page: Page) => page.route(/\/arinlink\/products\/PCO00004\/mims(\?|$)/, (r) => r.fulfill({ json: { data: { has_mims: false }, code: '00' } }));

test('POS-02 สินค้าที่ไม่มีข้อมูล MIMS ยังแสดงปุ่ม MIMS (As Designed 09/12)', async ({ page }) => {
  // 15/12: ALSOFF ถูก map แล้ว (ethanol 70%) → mock has_mims=false
  await mockNoMims(page);
  await addToBill(page, NO_MIMS);
  await shot(page, 'pos-mims/POS-02_no-mims-row');
  // ปุ่มลบ/พิมพ์ฉลาก/แก้ไข ยังอยู่ครบ
  await expect(billRow(page, NO_MIMS).locator('i.fa-trash[title="ยกเลิก"]')).toBeVisible();
  // ตามแผน: ไม่มีปุ่ม (MedEx ซ่อนปุ่มเมื่อ has_mims=false)
  await expect(billRow(page, NO_MIMS).locator('button.cart-mims-button')).toHaveCount(1);
});

test('POS-02b ถ้ากดปุ่มของสินค้าที่ไม่มีข้อมูล ต้องขึ้นข้อความว่าง ไม่ใช่ error', async ({ page }) => {
  await mockNoMims(page);
  await addToBill(page, NO_MIMS);
  const modal = await openMims(page, NO_MIMS);
  await expect(modal.locator('.mims-empty')).toHaveText('ไม่พบข้อมูล MIMS สำหรับสินค้านี้');
  await expect(modal.getByRole('tab')).toHaveCount(0);
});

// ═══════════════════════════════════════════════════════════════════
// ความถูกต้องของข้อมูลบนจอ
// ═══════════════════════════════════════════════════════════════════

test('POS-03 ข้อมูลยาใน modal ตรงกับ DB (AMPI)', async ({ page }) => {
  const exp = expectedPanel.ampicillin;
  await addToBill(page, exp.productCode);
  const modal = await openMims(page, exp.productCode);
  await expect(infoValue(modal, 'ชื่อสามัญทางยา')).toHaveText(new RegExp(`^${exp.genericName}$`, 'i'));
  await expect(infoValue(modal, 'กลุ่มยา')).toHaveText(exp.mimsClass);
  await expect(infoValue(modal, 'รหัส ATC')).toHaveText(exp.atc);
  await expect(infoValue(modal, 'หมวดยาสำหรับหญิงตั้งครรภ์')).toHaveCount(0); // AMPI ไม่มีค่าหลัง re-sync
  await expect(modal.locator('.mims-h').first()).toHaveText('Contents');
});

test('DB-15 tab ปฏิกิริยาระหว่างยาของ AMPI มีเนื้อหา (หัวข้อ "Drug Interacions" ใน DB สะกดผิด)', async ({ page }) => {
  await addToBill(page, 'PCO00248');
  const modal = await openMims(page, 'PCO00248');
  await modal.getByRole('tab', { name: 'ปฏิกิริยาระหว่างยา' }).click();
  const panel = modal.locator('#mims-panel-interactions');
  await expect(panel).toContainText('Drug Interactions');
  expect((await panel.innerText()).length, 'tab ปฏิกิริยาระหว่างยาว่าง').toBeGreaterThan(100); // เนื้อหาเปลี่ยนหลัง re-sync 15/12
  await shot(page, 'pos-mims/DB-15_interactions');
});

for (const c of nullGenericCases.filter((x) => ['PCO00158-A', 'PCO03742', 'PCO09292', 'PCO10475'].includes(x.productCode))) {
  test(`DB-11 ชื่อสามัญทางยาของ ${c.mimsName} ต้องเป็นตัวยา ไม่ใช่ชื่อการค้า (B3)`, async ({ page }) => {
    await addToBill(page, c.productCode);
    const modal = await openMims(page, c.productCode);
    await shot(page, `pos-mims/DB-11_${c.productCode}`);
    // Test Plan: ชื่อสามัญจริง หรือซ่อนแถว — ห้ามแสดงชื่อการค้า (FIX-1 เลือกซ่อนแถว)
    const brand = c.mimsName.split(' ')[0];
    const cell = infoValue(modal, 'ชื่อสามัญทางยา');
    await expect(modal.locator('.mims-facts')).toBeVisible();
    if (await cell.count()) await expect(cell, `ควรเป็น ${c.expectedGeneric}`).toHaveText(new RegExp(c.expectedGeneric.split(',')[0], 'i'));
    test.info().annotations.push({ type: 'generic-row', description: (await cell.count()) ? await cell.innerText() : 'ซ่อนแถว' });
    await expect(modal.locator('.mims-sub'), 'บรรทัดรองต้องไม่ใช้ชื่อการค้าแทนตัวยา').not.toContainText(new RegExp(`^${brand}`, 'i'));
  });
}

for (const c of wrongIngredientCases) {
  test(`DB-12 ชื่อสามัญทางยาของ ${c.productCode} ต้องไม่มี AMPICILLIN เกิน (B1)`, async ({ page }) => {
    await addToBill(page, c.productCode);
    const modal = await openMims(page, c.productCode);
    await shot(page, `pos-mims/DB-12_${c.productCode}`);
    await expect(infoValue(modal, 'ชื่อสามัญทางยา')).not.toContainText(/ampicillin/i);
    await expect(modal.locator('.mims-sub')).not.toContainText(/ampicillin/i);
  });
}

test('POS-11 / MX-18 สินค้าที่มีตัวยาเดียวกันของ AMPI ต้องไม่มี ANAFRANIL / CO-APROVEL (B1)', async ({ page }) => {
  await addToBill(page, 'PCO00248');
  const modal = await openMims(page, 'PCO00248');
  const alt = modal.locator('.mims-alt');
  await expect(alt.locator('.mims-alt-title')).toContainText('สินค้าที่มีตัวยาเดียวกัน');
  await expect(alt.locator('.mims-alt-warning')).toContainText('ระบบไม่ได้เทียบความแรงและรูปแบบยา');
  await alt.scrollIntoViewIfNeeded();
  await shot(page, 'pos-mims/POS-11_ampi-alternatives');
  const names = await alt.locator('.mims-card-name').allInnerTexts();
  expect(names.join(' | '), 'B1: แนะนำยาคนละตัวเป็นตัวยาเดียวกัน').not.toMatch(/ANAFRANIL|CO-APROVEL/);
});

test('DB-18 รหัส ATC ต้องแยกเป็นรายรหัส ไม่ต่อกัน (METROLEX — B5)', async ({ page }) => {
  await addToBill(page, 'PCO03073');
  const modal = await openMims(page, 'PCO03073');
  await expect(infoValue(modal, 'รหัส ATC')).not.toContainText('metronidazolemetronidazole');
});

test('MX-13 disclaimer MIMS แสดงครบ', async ({ page }) => {
  await addToBill(page, 'PCO01174');
  const modal = await openMims(page, 'PCO01174');
  await expect(modal.locator('.mims-note')).toContainText('ข้อมูลจาก MIMS เป็นภาษาอังกฤษ');
  await expect(modal.locator('.mims-disclaimer')).toContainText('This information is independently developed by MIMS');
});

// ═══════════════════════════════════════════════════════════════════
// พฤติกรรมในบิล
// ═══════════════════════════════════════════════════════════════════

test('@smoke POS-04 หลายรายการในบิล แต่ละแถวเปิดข้อมูลของตัวเอง', async ({ page }) => {
  const items = [['PCO00248', /ampicillin/i], ['PCO01174', /losartan/i], ['PCO02713', /digoxin/i]] as const;
  for (const [code] of items) await addToBill(page, code);
  for (const [code, name] of items) {
    const modal = await openMims(page, code);
    await expect(modal.locator('.mims-sub')).toHaveText(name);
    await modal.locator('.mims-close').click(); // ใช้ × — ESC มี bug B8 (ทดสอบแยกใน POS-06b)
    await expect(modal).toBeHidden();
  }
});

test('POS-05 เปิด-ปิด modal ไม่กระทบบิล', async ({ page }) => {
  await addToBill(page, 'PCO00248');
  await addToBill(page, 'PCO01174');
  const norm = (t: string) => t.replace(/\s+/g, ' ').trim();
  const before = norm(await page.locator('.cart-container').innerText());
  for (let i = 0; i < 3; i++) {
    const modal = await openMims(page, 'PCO00248');
    await modal.locator('.mims-close').click();
    await expect(modal).toBeHidden();
  }
  expect(norm(await page.locator('.cart-container').innerText())).toBe(before);
  await expect(page.locator('button.cart-mims-button')).toHaveCount(2);
});

test('POS-06 ESC ปิด modal และเปิดใหม่กลับไปที่ tab ภาพรวม', async ({ page }) => {
  await addToBill(page, 'PCO00248');
  let modal = await openMims(page, 'PCO00248');
  await modal.getByRole('tab', { name: 'ข้อควรระวัง' }).click();
  await expect(modal.getByRole('tab', { name: 'ข้อควรระวัง' })).toHaveAttribute('aria-selected', 'true');
  await page.keyboard.press('Escape');
  await expect(modal).toBeHidden();
  modal = await openMims(page, 'PCO00248');
  await expect(modal.getByRole('tab', { name: 'ภาพรวม' })).toHaveAttribute('aria-selected', 'true');
});

test('POS-06b เปิด modal ซ้ำครั้งที่ 2 ESC ต้องปิดได้ (B8: focus ค้างที่ช่องค้นหา)', async ({ page }) => {
  await addToBill(page, 'PCO00248');
  let modal = await openMims(page, 'PCO00248');
  await page.keyboard.press('Escape');
  await expect(modal).toBeHidden();
  await page.waitForTimeout(3000);
  modal = await openMims(page, 'PCO00248');
  const focus = await page.evaluate(() => document.activeElement?.getAttribute('placeholder') ?? document.activeElement?.className);
  await shot(page, 'pos-mims/POS-06b_reopen-focus');
  await page.keyboard.press('Escape');
  await expect(modal, `B8: ESC ปิดไม่ได้ — focus อยู่ที่ "${focus}"`).toBeHidden({ timeout: 3000 });
});

test('POS-10 API ข้อมูลยาล้ม → แจ้งข้อความ และยังขายต่อได้', async ({ page }) => {
  await addToBill(page, 'PCO00248');
  await page.route('**/arinlink/products/*/mims**', (r) => r.fulfill({ status: 500, body: '{"message":"error"}' }));
  await billRow(page, 'PCO00248').locator('button.cart-mims-button').click();
  const modal = mimsModal(page);
  await expect(modal).toBeVisible();
  await shot(page, 'pos-mims/POS-10_api-500');
  await expect(modal, 'ต้องมีข้อความแจ้ง ไม่ค้างเป็น loading').toContainText(/ไม่พบข้อมูล|ไม่สำเร็จ|ผิดพลาด|ลองใหม่/);
  await page.keyboard.press('Escape');
  await expect(modal).toBeHidden();
  await expect(page.getByRole('button', { name: 'ชำระเงิน' })).toBeEnabled();
});

test('POS-08 ผลค้นหา (ก่อนลงบิล) — มีจุดเปิดข้อมูลยา MIMS หรือไม่ (บันทึกผล)', async ({ page }) => {
  const search = page.locator('input[placeholder*="ค้นหาสินค้า"]').first();
  await search.fill('PCO00248');
  await search.press('Enter');
  const dlg = page.locator('.modal.show').filter({ has: page.locator('button:has-text("ลงตะกร้า")') }).filter({ visible: true });
  await expect(dlg).toBeVisible();
  const n = await dlg.locator('[class*="mims"]').count();
  test.info().annotations.push({ type: 'POS-08', description: n ? `dialog ผลค้นหามี element MIMS ${n} จุด` : 'dialog ผลค้นหาไม่มีปุ่ม MIMS — เปิดได้หลังลงบิลเท่านั้น' });
  await shot(page, 'pos-mims/POS-08_search-dialog');
  await expect(billRow(page, 'PCO00248'), 'ค้นหาอย่างเดียวต้องไม่เพิ่มลงบิลเอง').toHaveCount(0);
});

test('NF-01 browser เรียกเฉพาะ API ของ Arincare ไม่เรียก MIMS ตรง', async ({ page }) => {
  const hosts = new Set<string>();
  page.on('request', (r) => hosts.add(new URL(r.url()).hostname));
  await addToBill(page, 'PCO00248');
  await openMims(page, 'PCO00248');
  expect([...hosts].filter((h) => /mims/i.test(h))).toEqual([]);
});

test('MX-08 ลิงก์สินค้าใน carousel ใช้ https', async ({ page }) => {
  await addToBill(page, 'PCO00248');
  const modal = await openMims(page, 'PCO00248');
  const hrefs = await modal.locator('a.mims-add').evaluateAll((as) => as.map((a) => (a as HTMLAnchorElement).getAttribute('href')));
  expect(hrefs.length).toBeGreaterThan(0);
  // หลักฐาน: แสดง href จริงใต้การ์ดแต่ละใบ (ใส่ป้ายเฉพาะตอนถ่ายภาพ ไม่แตะข้อมูล)
  await modal.locator('.mims-alt').scrollIntoViewIfNeeded();
  await modal.evaluate((m) => m.querySelectorAll('a.mims-add').forEach((a) => {
    const d = document.createElement('div');
    d.textContent = `[QA] href = ${a.getAttribute('href')}`;
    d.style.cssText = 'font:11px monospace;color:#b91c1c;background:#fff3f3;word-break:break-all;padding:2px';
    a.closest('.mims-card')?.append(d);
  }));
  await shot(page, 'pos-mims/MX-08_http_links');
  expect(hrefs.filter((h) => h?.startsWith('http://')), 'ลิงก์เป็น http:// (mixed content / ไม่เข้ารหัส)').toEqual([]);
});

test('NF-03 Stored XSS: เนื้อหา MIMS ที่มีสคริปต์ต้องไม่ทำงานบน POS', async ({ page }) => {
  const dialogs: string[] = [];
  page.on('dialog', (d) => { dialogs.push(d.message()); d.dismiss().catch(() => {}); });
  await addToBill(page, 'PCO00248');
  await injectMimsXss(page);
  const modal = await openMims(page, 'PCO00248');
  const r = await collectXssResult(page, modal);
  test.info().annotations.push({ type: 'xss', description: JSON.stringify(r) });
  await shot(page, 'pos-mims/NF-03_xss');
  expect(r.executed, 'สคริปต์ใน payload ทำงาน').toBe(false);
  expect(dialogs).toEqual([]);
  expect(r.dangerous, 'มี element/attribute อันตรายหลุดเข้า DOM').toEqual([]);
});

// ═══════════════════════════════════════════════════════════════════
// FB-MIMS-01 รูปยาจาก MIMS บน POS
// ═══════════════════════════════════════════════════════════════════

for (const [key, code] of [['cozaar', 'PCO01174'], ['metrolex', 'PCO03073']] as const) {
  test(`POS-12 modal แสดงรูปยาจาก MIMS (${key})`, async ({ page }) => {
    const imgReq: string[] = [];
    page.on('response', (r) => { if (/mims\/images|arinlink-catalog/.test(r.url())) imgReq.push(`${r.status()} ${r.url()}`); });
    await addToBill(page, code);
    const res = page.waitForResponse(/\/arinlink\/products\/[^/]+\/mims(\?|$)/);
    const modal = await openMims(page, code);
    const images: string[] = (await (await res).json()).data.images ?? [];
    expect(images.length, 'API /mims ไม่มีรูป').toBeGreaterThan(0);
    await page.waitForTimeout(3000);
    const imgs = await modal.locator('img').evaluateAll((els) => els.map((e) => ({ src: (e as HTMLImageElement).currentSrc || (e as HTMLImageElement).src, ok: (e as HTMLImageElement).naturalWidth > 0, cls: e.className, parent: e.parentElement?.className })));
    test.info().annotations.push({ type: 'imgs', description: JSON.stringify(imgs) }, { type: 'imgRequests', description: JSON.stringify(imgReq) });
    const img = modal.locator(`img[src="${images[0]}"]`);
    await expect(img).toBeVisible();
    expect(await img.evaluate((e) => (e as HTMLImageElement).complete && (e as HTMLImageElement).naturalWidth > 0), 'รูปโหลดไม่สำเร็จ').toBe(true);
    await shot(page, `pos-mims/POS-12_${key}_mims-image`);
  });
}

test('POS-12b สินค้าที่ MIMS ไม่มีรูป (AMPI) — ไม่มีรูปแตก และบันทึกว่าแสดงอะไรแทน', async ({ page }) => {
  await addToBill(page, 'PCO00248');
  const modal = await openMims(page, 'PCO00248');
  await expect(modal.locator('.mims-name')).not.toBeEmpty();
  await page.waitForTimeout(3000);
  test.info().annotations.push({ type: 'thumbHtml', description: (await modal.locator('img').first().evaluate((e) => e.parentElement?.parentElement?.outerHTML ?? '').catch(() => '')).slice(0, 800) });
  const imgs = await modal.locator('img:not(.mims-mini img)').evaluateAll((els) => els.map((e) => ({ src: (e as HTMLImageElement).src, ok: (e as HTMLImageElement).complete && (e as HTMLImageElement).naturalWidth > 0, cls: e.className })));
  test.info().annotations.push({ type: 'imgs', description: JSON.stringify(imgs) });
  expect(imgs.filter((i) => !i.ok), 'รูปแตก').toEqual([]);
  expect(imgs.filter((i) => /\/mims\/images\//.test(i.src))).toEqual([]);
  await shot(page, 'pos-mims/POS-12b_ampi_no-mims-image');
});
