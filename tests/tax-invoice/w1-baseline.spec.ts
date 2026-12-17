/**
 * W1 — Baseline ก่อนตั้งค่าร้าน (ClickUp 14ynekyfepp)
 * ร้าน Watcharin TestTest (staging, company 1469): สำนักงานใหญ่ 1769 / Vteg company 1770
 * Test cases: docs/test-cases/Arincare_TaxInvoice_IssuerBranch_TestCases.xlsx
 *
 * ⚠️ ELG-20 แก้ค่าร้านชั่วคราวแล้วคืนค่าใน finally และเทียบกับ baseline เสมอ
 * ⚠️ เคสที่ลองออกใบส่ง payload ไม่มีรายการสินค้าโดยตั้งใจ ถ้า validation พลาดจะไม่เกิดใบจริง
 */
import { test, expect, Page } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { LoginPage } from '../../pages/LoginPage.js';
import { PosRegisterPage } from '../../pages/PosRegisterPage.js';

const COMPANY_SLUG = 'Rms1aiDKlL';
const COMPANY_ID = 1469;
const HQ = 1769;
const VTEG = 1770;
const LEGACY_TAX = '123456789123456789123456789';
const OLD_NUMBERED = [1688, 1687, 1684, 1680, 1677];
const POS_SALE_REF = 'SR261123-101947714';   // บิลจริงที่สร้างใน W1
const API = 'https://api-stg.arincare.com';
const BASE_URL = process.env.BASE_URL ?? 'https://app-stg.arincare.com';
const SETTINGS_URL = `${API}/v3/companies/${COMPANY_SLUG}/tax-invoice-settings`;
const EVIDENCE = path.resolve('docs/tax-invoice-discovery/w1-baseline');
const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

test.use({ userAgent: UA, viewport: { width: 1440, height: 1000 } });
test.describe.configure({ timeout: 180_000 });

let token = '';

async function enterStore(page: Page) {
  page.on('request', (r) => {
    const auth = r.headers().authorization;
    if (auth && r.url().startsWith(API)) token = auth;
  });
  const login = new LoginPage(page);
  await login.goto();
  await login.login(process.env.TEST_USERNAME!, process.env.TEST_PASSWORD!);
  await page.goto(`/companies/${COMPANY_SLUG}`, { waitUntil: 'networkidle' });
  await expect(page).toHaveTitle(/Watcharin TestTest/);
}

async function openSettings(page: Page) {
  await page.goto(`/companies/${COMPANY_SLUG}/edit?tab=general`, { waitUntil: 'networkidle' });
  await page.locator('a[href="#tax_invoice"]').first().click({ force: true });
  await expect(page.locator('#input-tax_invoice_tax_id')).toBeVisible();
  await expect.poll(() => token, { message: 'ต้องได้ Bearer token จากหน้าเว็บ' }).not.toBe('');
}

const headers = () => ({ authorization: token, accept: 'application/json' });

async function getSettings(page: Page) {
  const r = await page.request.get(SETTINGS_URL, { headers: headers() });
  expect(r.status()).toBe(200);
  return (await r.json()).data;
}

const toPayload = (s: any) => ({
  tax_legal_name: s.tax_legal_name ?? '',
  tax_id: s.tax_id ?? '',
  branches: s.branches.map((b: any) => ({
    id: b.id,
    tax_branch_code: b.tax_branch_code ?? '',
    tax_legal_name: b.tax_legal_name ?? '',
    tax_id: b.tax_id ?? '',
  })),
});

// ค่าเริ่มต้นเดียวกับฟอร์มสร้างใบใน web-app แต่ไม่มี details
const EMPTY_FORM = {
  tax_invoice_id: 0, current_status_id: 0, current_document_status: 0, customer_id: '', tax_address: '', customer_tax_id: '', customer_tax_branch: '',
  tax_contact_name: '', tax_mobile_number: '', tax_email: '', tax_project: '', tax_reference_code: '', tax_date: '2026-11-23', tax_due_date: '',
  employee_id: '', employee_name: 'QA W1', tax_note: '', company_note: '', vat_type: 'no_vat', total_amount: 0, net_amount: 0, discount_amount: 0,
  total_amount_after_discount: 0, total_amount_with_tax: 0, is_withhold: false, withhold_percent: 3, withhold_amount: 0, vat_amount: 0, remaining_amount: 0,
};

/** ลองออกใบโดยไม่มีรายการสินค้า เพื่อให้ validation ตอบโดยไม่เกิดใบจริง */
async function tryIssue(page: Page, issuer: number) {
  const r = await page.request.post(`${API}/v2/companies/${COMPANY_ID}/tax-invoice`, {
    headers: headers(),
    form: Object.fromEntries(Object.entries({
      ...EMPTY_FORM, company_id: COMPANY_ID, branch_id: issuer, issuer_branch_id: issuer, tax_fullname: 'QA W1 ไม่ควรถูกสร้าง',
    }).map(([k, v]) => [`tax_invoice[${k}]`, String(v)])),
  });
  const body = await r.json().catch(() => ({}));
  return { status: r.status(), body, issuerError: String(body?.validation?.issuer_branch_id?.[0] ?? '') };
}

const missingFields = (text: string) => ['ชื่อนิติบุคคล', 'เลขประจำตัวผู้เสียภาษี', 'เลขสาขา', 'ที่อยู่'].filter((f) => text.includes(f));

function saveEvidence(name: string, data: unknown) {
  fs.mkdirSync(EVIDENCE, { recursive: true });
  fs.writeFileSync(path.join(EVIDENCE, name), JSON.stringify(data, null, 2));
}

test.describe('W1: Baseline ก่อนตั้งค่าร้าน', () => {
  test.beforeEach(async ({ page }) => {
    await enterStore(page);
  });

  test('TC-TAX-SET-13 แสดงเลขเก่าที่ยาว 27 หลักโดยหน้าไม่พัง', async ({ page }) => {
    await openSettings(page);
    await expect(page.locator('#input-tax_invoice_tax_id')).toHaveValue(LEGACY_TAX);
    await expect(page.getByText('ยังออกใบไม่ได้')).toHaveCount(2);
  });

  test('TC-TAX-ELG-19 สถานะบนหน้าตั้งค่าตรงกับผล API', async ({ page }) => {
    await openSettings(page);
    const status = await page.getByText('ยังออกใบไม่ได้').first().innerText();
    const res = await tryIssue(page, HQ);
    saveEvidence('elg-19-response.json', { status: res.status, body: res.body });
    expect(res.status, 'ต้องตอบ 422').toBe(422);
    expect(missingFields(status), 'หน้าตั้งค่าต้องแจ้งรายการที่ขาดตรงกับ API').toEqual(missingFields(res.issuerError));
  });

  test('TC-TAX-ELG-20 เลขบริษัทเก่า 27 หลักไม่ถือว่าครบ', async ({ page }) => {
    await openSettings(page);
    const baseline = await getSettings(page);
    expect(baseline.tax_id).toBe(LEGACY_TAX);
    const changed = toPayload(baseline);
    changed.tax_legal_name = 'QA W1 ชื่อชั่วคราว';
    changed.branches.find((b: any) => b.id === HQ).tax_branch_code = '00000';
    changed.branches.find((b: any) => b.id === VTEG).tax_branch_code = '00001';

    let wrote = false;
    try {
      const put = await page.request.put(SETTINGS_URL, { headers: { ...headers(), 'content-type': 'application/json' }, data: changed });
      const putBody = await put.json().catch(() => ({}));
      wrote = put.ok();
      const res = wrote ? await tryIssue(page, HQ) : null;
      saveEvidence('elg-20-response.json', { put: { status: put.status(), body: putBody }, issue: res && { status: res.status, body: res.body } });
      if (wrote) {
        expect(res!.status, 'ต้องตอบ 422').toBe(422);
        expect(res!.issuerError, 'ต้องบอกว่าเลขผู้เสียภาษีไม่ถูกต้อง').toContain('เลขผู้เสียภาษี');
      } else {
        expect(put.status(), 'ถ้าไม่ให้บันทึก ต้องตอบ 422').toBe(422);
        expect(JSON.stringify(putBody), 'ต้องบอกว่าเลขผู้เสียภาษีไม่ถูกต้อง').toMatch(/tax_id|เลขผู้เสียภาษี|เลขประจำตัว/);
      }
    } finally {
      if (wrote) {
        const restore = await page.request.put(SETTINGS_URL, { headers: { ...headers(), 'content-type': 'application/json' }, data: toPayload(baseline) });
        expect(restore.ok(), 'คืนค่าร้านต้องสำเร็จ').toBe(true);
      }
      expect(toPayload(await getSettings(page)), 'ค่าร้านต้องกลับเป็น baseline').toEqual(toPayload(baseline));
    }
  });

  test('TC-TAX-LEG-01 ใบเก่าพิมพ์ซ้ำได้ขณะร้านยังไม่ตั้งค่า', async ({ page }) => {
    await openSettings(page);
    const snapshot: any[] = [];
    for (const id of OLD_NUMBERED) {
      const r = await page.request.get(`${API}/v2/companies/${COMPANY_ID}/tax-invoice/${id}`, { headers: headers() });
      expect(r.status(), `เปิดใบ ${id}`).toBe(200);
      const o = await r.json();
      snapshot.push({ id, reference_code: o.reference_code, branch_id: o.branch_id, issuer_branch_id: o.issuer_branch_id, seller_name: o.seller_name, seller_tax_id: o.seller_tax_id, seller_branch_code: o.seller_branch_code, seller_address: o.seller_address });
      expect(o.seller_name, `ชื่อผู้ขายของใบ ${id}`).toBe('Watcharin TestTest');
    }
    saveEvidence('old-invoices-seller-cfg0.json', snapshot);

    const printed = new Set<number>();
    for (let n = 1; n <= 5 && printed.size < OLD_NUMBERED.length; n++) {
      await page.goto(`/companies/tax-invoices?from_date=2015-01-01&to_date=2026-11-23&page=${n}`, { waitUntil: 'networkidle' });
      for (const id of OLD_NUMBERED.filter((x) => !printed.has(x))) {
        const row = page.locator('table:has(th:has-text("เลขที่เอกสาร")) tbody tr').filter({ has: page.locator(`a[href="/companies/tax-invoices/${id}"]`) }).first();
        if (!(await row.count())) continue;
        await row.locator('a:has-text("เลือกดำเนินการ")').click();
        const report = page.waitForResponse((res) => res.url().includes(`/tax-invoices/${id}/report`));
        await row.locator('a:has-text("พิมพ์")').click();
        expect((await report).status(), `พิมพ์ใบ ${id}`).toBe(200);
        const modal = page.locator('.modal:visible').filter({ hasText: 'พิมพ์รายงาน' }).first();
        await expect(modal).toBeVisible();
        await page.waitForTimeout(4000);
        await page.screenshot({ path: path.join(EVIDENCE, `old-print-${id}-cfg0.png`) });
        await modal.getByText('ปิดหน้าต่าง').click();
        await expect(modal).toBeHidden();
        printed.add(id);
      }
    }
    expect([...printed].sort(), 'ต้องพิมพ์ใบเก่าครบ').toEqual([...OLD_NUMBERED].sort());
  });

  test('TC-TAX-LEG-07 เปลี่ยนสถานะใบเก่าที่มีเลข IV ได้แม้ร้านยังไม่ตั้งค่า', async ({ page }) => {
    // ทุกครั้งที่รันจะเพิ่มประวัติเอกสาร 2 รายการในใบจริง จึงรันเมื่อสั่งเท่านั้น
    test.skip(process.env.W1_RUN_STATUS_CHANGE !== '1', 'ตั้ง W1_RUN_STATUS_CHANGE=1 เพื่อเปลี่ยนสถานะใบ 1688 แล้วคืนค่า');
    const id = 1688;
    await openSettings(page);
    const read = async () => {
      const o = await (await page.request.get(`${API}/v2/companies/${COMPANY_ID}/tax-invoice/${id}`, { headers: headers() })).json();
      return { reference_code: o.reference_code, branch_id: o.branch_id, issuer_branch_id: o.issuer_branch_id, net_amount: o.net_amount, seller_name: o.seller_name, seller_tax_id: o.seller_tax_id };
    };
    const before = await read();
    expect(before.reference_code).toBe('IV26070001');

    const change = async (label: string, slug: string) => {
      await page.goto('/companies/tax-invoices?from_date=2015-01-01&to_date=2026-11-23', { waitUntil: 'networkidle' });
      const row = page.locator('table:has(th:has-text("เลขที่เอกสาร")) tbody tr').filter({ has: page.locator(`a[href="/companies/tax-invoices/${id}"]`) }).first();
      await row.locator('[class*="text-status-"]').click();
      await row.locator('.dropdown-menu a', { hasText: label }).first().click();
      const modal = page.locator('.modal:visible').last();
      await expect(modal).toBeVisible();
      const put = page.waitForResponse((res) => res.url().includes(`/tax-invoice/${id}/put-status`));
      await modal.locator('button:has-text("ยืนยัน"), button:has-text("บันทึก"), button.btn-success, button.btn-primary').first().click();
      const res = await put;
      expect(res.status(), `เปลี่ยนสถานะเป็น ${label}`).toBe(200);
      await page.waitForLoadState('networkidle').catch(() => {});
      await page.goto('/companies/tax-invoices?from_date=2015-01-01&to_date=2026-11-23', { waitUntil: 'networkidle' });
      const after = page.locator('table:has(th:has-text("เลขที่เอกสาร")) tbody tr').filter({ has: page.locator(`a[href="/companies/tax-invoices/${id}"]`) }).first();
      await expect(after.locator(`.text-status-${slug}`)).toBeVisible();
    };

    let changed = false;
    try {
      await change('วางบิล', 'INVOICE_ISSUED');
      changed = true;
      expect(await read(), 'เลข IV และข้อมูลใบต้องไม่เปลี่ยน').toEqual(before);
    } finally {
      if (changed) await change('ชำระเงิน', 'PAID');
    }
    expect(await read(), 'หลังคืนสถานะ ข้อมูลใบต้องเหมือนเดิม').toEqual(before);
  });

  test('TC-TAX-LEG-10 รายการใบเก่าโหลดได้ครบ', async ({ page }) => {
    const ids = new Set<number>();
    for (let n = 1; n <= 10; n++) {
      const res = await page.goto(`/companies/tax-invoices?from_date=2015-01-01&to_date=2026-11-23&page=${n}`, { waitUntil: 'networkidle' });
      expect(res?.status()).toBe(200);
      const rows = await page.locator('table:has(th:has-text("เลขที่เอกสาร")) tbody tr a[href^="/companies/tax-invoices/"]').evaluateAll((a) => a.map((e) => +(e.getAttribute('href')!.match(/tax-invoices\/(\d+)/)?.[1] ?? 0)));
      const before = ids.size;
      rows.filter(Boolean).forEach((id) => ids.add(id));
      if (ids.size === before) break;
    }
    expect(ids.size, 'จำนวนใบของร้านใน baseline').toBe(19);
    OLD_NUMBERED.forEach((id) => expect(ids.has(id), `ต้องมีใบ ${id}`).toBe(true));
  });
});

// สร้างบิลขายจริง จึงรันเมื่อสั่ง W1_RUN_POS_SALE=1 เท่านั้น เพื่อกันการขายซ้ำตอน rerun
test.describe('W1: POS ก่อนตั้งค่าร้าน', () => {
  test.skip(process.env.W1_RUN_POS_SALE !== '1', 'ตั้ง W1_RUN_POS_SALE=1 เพื่อสร้างบิลขายจริง 1 บิล');

  test('TC-TAX-POS-10 ร้านไม่ตั้งค่ายังขายได้', async ({ page }) => {
    const writes: { method: string; path: string; status: number; ref?: string }[] = [];
    page.on('response', async (res) => {
      const req = res.request();
      if (['GET', 'HEAD', 'OPTIONS'].includes(req.method()) || !res.url().includes('arincare.com') || /login|\/logs/.test(res.url())) return;
      const text = await res.text().catch(() => '');
      writes.push({ method: req.method(), path: new URL(res.url()).pathname, status: res.status(), ref: text.match(/"reference_code"\s*:\s*"([^"]+)"/)?.[1] });
    });

    const pos = new PosRegisterPage(page);
    await pos.goto();
    await pos.loginToPos({ company: 'Watcharin TestTest', branch: 'สำนักงานใหญ่' });
    const search = page.locator('[placeholder="ค้นหาสินค้า (ctrl + Q)"]').first();
    await search.click();
    await search.type("BILAXTEN 20 MG TABLETS 10'S", { delay: 60 });
    await page.waitForTimeout(800);
    await page.keyboard.press('Enter');
    await page.waitForTimeout(2000);
    await page.locator('button:has-text("ลงตะกร้า")').first().click();
    await page.waitForTimeout(1200);
    const unit = page.locator('button:has-text("แผง")').first();
    if (await unit.isVisible().catch(() => false)) { await unit.click(); await page.waitForTimeout(500); }
    await page.locator('button:has-text("ลงตะกร้า")').last().click();
    await page.waitForTimeout(1200);
    const close = page.locator('.modal.show button.close, .modal.show [aria-label="Close"]').first();
    if (await close.isVisible().catch(() => false)) { await close.click(); await page.waitForTimeout(800); }
    await page.locator('button.checkout-button, button:has-text("ชำระเงิน")').first().click();
    await page.waitForTimeout(2000);
    const warn = page.locator('.modal:has-text("คำเตือน") input[type="text"]').first();
    if (await warn.isVisible().catch(() => false)) {
      await warn.fill('QA Tester ทดสอบระบบ');
      await page.locator('.modal:has-text("คำเตือน") button:has-text("บันทึก")').first().click();
      await page.waitForTimeout(1500);
    }
    const skip = page.locator('button:has-text("ข้าม")').first();
    if (await skip.isVisible().catch(() => false)) { await skip.click(); await page.waitForTimeout(1500); }

    const summary = page.locator('.modal.show:has-text("สรุปยอด")');
    await expect(summary).toBeVisible();
    await summary.locator('button:has-text("500 ฿")').click();
    await summary.locator('button.btn-primary:has-text("ชำระเงิน")').click();
    await expect(page.locator('text=บันทึกรายการขายเสร็จสิ้น')).toBeVisible({ timeout: 15_000 });
    await page.waitForTimeout(2500);
    await page.screenshot({ path: path.join(EVIDENCE, 'pos-sale-cfg0.png') });

    saveEvidence('pos-sale-cfg0.json', { writes });
  });
});

test.describe('W1: สลิปของบิลที่ขายแล้ว', () => {
  test('TC-TAX-POS-06 + POS-10 พิมพ์สลิปซ้ำได้ และไม่แสดง null หรือ undefined', async ({ page, context }) => {
    const blocked: string[] = [];
    await context.route('**/*', (route) => {
      const r = route.request();
      const u = new URL(r.url());
      if (['GET', 'HEAD', 'OPTIONS'].includes(r.method()) || /\/login$/.test(u.pathname)) return route.continue();
      if (u.host.endsWith('arincare.com')) blocked.push(`${r.method()} ${u.pathname}`);
      return route.abort();
    });
    const pos = new PosRegisterPage(page);
    await pos.goto();
    await pos.loginToPos({ company: 'Watcharin TestTest', branch: 'สำนักงานใหญ่' });
    await page.locator('button:has-text("รายการบิล"), a:has-text("รายการบิล")').first().click();
    const row = page.locator('tr', { hasText: POS_SALE_REF }).first();
    await expect(row).toBeVisible({ timeout: 15_000 });
    const [slip] = await Promise.all([context.waitForEvent('page'), row.locator('.fa-print').click()]);
    await slip.waitForLoadState();
    await expect(slip.locator('body')).toContainText(POS_SALE_REF);
    const text = await slip.locator('body').innerText();
    await slip.screenshot({ path: path.join(EVIDENCE, 'pos-slip-reprint-cfg0.png'), fullPage: true });
    saveEvidence('pos-slip-cfg0.json', { ref: POS_SALE_REF, text, blocked: [...new Set(blocked)] });
    expect(text).toContain('110.00');
    expect(text).not.toMatch(/\bnull\b|\bundefined\b/i);
  });
});
