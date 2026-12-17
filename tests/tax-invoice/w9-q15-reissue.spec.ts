/**
 * Q-15 — ใบเก่าคงข้อมูลผู้ขาย และยกเลิกแล้วออกใบใหม่ได้ข้อมูลใหม่ (ClickUp 14ynekyfepp)
 * รันเมื่อสั่ง W9_RUN=1 และ W9_RESTORE_FILE=<ไฟล์สำรองฟอร์มสาขานอก repo> ผลอยู่ใน docs/tax-invoice-discovery/w9/
 * ⚠️ แก้ที่อยู่ HQ และเลขบริษัทชั่วคราวแล้วคืนใน finally / ยกเลิกใบทดสอบ 1717 และออกเลขใบใหม่ 1 ใบ โดยจดใน ledger
 */
import { test, expect, Page } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { LoginPage } from '../../pages/LoginPage.js';

const SLUG = 'Rms1aiDKlL';
const COMPANY = 1469;
const HQ = 1769;
const VTEG = 1770;
const HQ_SLUG = 'LO6ri2vcZj';
const LEGACY = 1688;
const OLD = 1717;
const BILL = 'SR260902-144440292';
const DRAFT = 1714;
const API = 'https://api-stg.arincare.com';
const OUT = path.resolve('docs/tax-invoice-discovery/w9');
const EV = path.resolve('docs/tax-invoice-discovery/evidence');
const RESULT = path.join(OUT, 'result.json');
const LEDGER = path.join(OUT, 'ledger.json');
const SETTINGS = `${API}/v3/companies/${SLUG}/tax-invoice-settings`;
const BRANCH = `${API}/v3/companies/${SLUG}/branches/${HQ_SLUG}`;
const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const HIDE = '.phpdebugbar,.phpdebugbar-openhandler,.phpdebugbar-openhandler-overlay{display:none!important}';
const NAME = 'Watcharin TestTest Co., Ltd.';
const TAX = '0999990000010';
const TAX2 = '0999990000028';
const OLD_ADDR = 'Teparuk Animal Hospital';
const NEW_ADDR = 'QA W9 ที่อยู่ใหม่ 99';
const CFG1 = { tax_legal_name: NAME, tax_id: TAX, branches: [{ id: HQ, tax_branch_code: '00000', tax_legal_name: '', tax_id: '' }, { id: VTEG, tax_branch_code: '00001', tax_legal_name: '', tax_id: '' }] };
const CHANGED = { ...CFG1, tax_id: TAX2 };

test.use({ userAgent: UA, viewport: { width: 1440, height: 1000 } });
test.skip(process.env.W9_RUN !== '1' || !process.env.W9_RESTORE_FILE, 'ตั้ง W9_RUN=1 และ W9_RESTORE_FILE');

let token = '';
const h = () => ({ authorization: token, accept: 'application/json' });
const must = (ok: unknown, msg: string) => { if (!ok) throw new Error(msg); };
const readJson = (f: string): Record<string, any> => (fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : {});
const getJson = async (page: Page, url: string) => { const r = await page.request.get(`${API}${url}`, { headers: h() }); expect(r.status(), url).toBe(200); return r.json(); };
const invoice = (page: Page, id: number) => getJson(page, `/v2/companies/${COMPANY}/tax-invoice/${id}`);
const nextRef = async (page: Page) => (await getJson(page, `/v2/companies/${COMPANY}/branches/${HQ}/tax-invoice/reference-code/new`)).reference_code as string;
const seller = (o: any) => ({ id: o.id, ref: o.reference_code, status: o.status?.slug, name: o.seller_name, tax: o.seller_tax_id, code: o.seller_branch_code, address: o.seller_address, net: o.net_amount, vat: o.vat_amount });
const rowsOfBill = async (page: Page) => {
  const j = await getJson(page, `/v2/reports/sales/taxinvoice-summary/companies/${COMPANY}/branches/${HQ}?companies=${COMPANY}&branches=${HQ}&from_date=2024-01-01&to_date=2026-11-30&tax_status=&scope=`);
  return ((Array.isArray(j.lists) ? j.lists : j.lists.data) as any[]).filter((x) => x.tax_reference_code === BILL);
};
async function putCfg(page: Page, data: typeof CFG1) {
  const r = await page.request.put(SETTINGS, { headers: { ...h(), 'content-type': 'application/json' }, data });
  must(r.ok(), `ตั้งค่าร้านไม่สำเร็จ HTTP ${r.status()}`);
  const s = (await (await page.request.get(SETTINGS, { headers: h() })).json()).data;
  must(s.tax_id === data.tax_id, 'เลขบริษัทไม่ตรงหลังบันทึก');
}
async function captureBranch(page: Page) {
  let body = '';
  const handler = async (route: any) => { const r = route.request(); if (r.method() !== 'PUT') return route.continue(); body = r.postData() ?? ''; await route.abort(); };
  await page.route(BRANCH, handler);
  await page.goto(`/companies/branches/${HQ_SLUG}/edit?tab=settings`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(1000);
  await page.locator('button[type=submit]:visible', { hasText: 'บันทึก' }).first().click();
  await expect.poll(() => body).not.toBe('');
  await page.unroute(BRANCH, handler);
  return body;
}
const putBranch = async (page: Page, data: string) => {
  const r = await page.request.put(BRANCH, { headers: { ...h(), 'content-type': 'application/x-www-form-urlencoded; charset=UTF-8' }, data });
  must(r.ok(), `บันทึกสาขาไม่สำเร็จ HTTP ${r.status()}`);
};
async function printInvoice(page: Page, id: number, file: string) {
  for (let n = 1; n <= 6; n++) {
    await page.goto(`/companies/tax-invoices?from_date=2015-01-01&to_date=2026-11-30&page=${n}`, { waitUntil: 'networkidle' });
    await page.addStyleTag({ content: HIDE });
    const row = page.locator('table:has(th:has-text("เลขที่เอกสาร")) tbody tr').filter({ has: page.locator(`a[href="/companies/tax-invoices/${id}"]`) }).first();
    if (!(await row.count())) continue;
    await row.locator('a:has-text("เลือกดำเนินการ")').click();
    await row.locator('a:has-text("พิมพ์")').click();
    const modal = page.locator('.modal:visible').filter({ hasText: 'พิมพ์รายงาน' }).first();
    await modal.waitFor();
    await page.waitForTimeout(4500);
    for (const f of page.frames()) await f.addStyleTag({ content: HIDE }).catch(() => {});
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(EV, file) });
    let text = '';
    for (const f of page.frames()) {
      if (f === page.mainFrame()) continue;
      const t = await f.locator('body').innerText({ timeout: 1500 }).catch(() => '');
      if (t.includes('ใบกำกับภาษี') && t.length > text.length) text = t;
    }
    await modal.getByText('ปิดหน้าต่าง').click();
    return text.replace(/\s+/g, ' ');
  }
  throw new Error(`ไม่พบใบ ${id}`);
}
async function createFromBill(page: Page) {
  await page.goto('/companies/tax-invoices/create', { waitUntil: 'networkidle' });
  await page.addStyleTag({ content: HIDE });
  await page.locator('select:visible').nth(0).selectOption(String(HQ));
  await page.locator(':is(a, button):visible', { hasText: 'เลือกใบเสร็จรับเงิน' }).first().click();
  const modal = page.locator('.modal:visible').filter({ hasText: 'ค้นหาใบเสร็จ' }).last();
  await expect(modal).toBeVisible();
  await modal.locator('input.datepicker-from').evaluate((e: HTMLInputElement) => { e.value = '2024-01-01'; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); });
  await modal.locator('input[placeholder*="ค้นหาจากเลขที่ใบเสร็จ"]').fill(BILL);
  const search = page.waitForResponse((r) => r.url().includes('/sales-receipts-tax-invoice?'));
  await modal.getByRole('button', { name: 'ค้นหา' }).click();
  await search;
  const row = modal.locator('tbody tr', { hasText: BILL }).first();
  must(await row.isVisible({ timeout: 5000 }).catch(() => false), 'หน้าเลือกบิลไม่แสดงบิลหลังยกเลิกใบเดิม');
  const detail = page.waitForResponse((r) => r.url().includes('/sales-receipts-tax-invoice-detail'));
  await row.getByRole('button', { name: 'เลือก' }).click();
  await detail;
  await page.waitForTimeout(700);
  await page.locator('select:visible').nth(1).selectOption(String(HQ));
  await page.locator('input[placeholder="วันที่"]:visible').evaluate((e: HTMLInputElement) => { e.value = '2026-11-23'; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); });
  const buyer = page.locator('input[placeholder="ลูกค้า / ผู้ซื้อ"]:visible');
  if (!(await buyer.inputValue())) await buyer.fill('QA W9 ผู้ซื้อทดสอบ');
  const buyerTax = page.locator('input[placeholder="เลขประจำตัวผู้เสียภาษี"]:visible');
  if (!(await buyerTax.inputValue())) await buyerTax.fill('0999990000036');
  await page.waitForTimeout(400);
  await page.screenshot({ path: path.join(EV, 'TC-TAX-LEG-11_3.png'), fullPage: true });
  const saved = page.waitForResponse((r) => r.request().method() === 'POST' && /\/tax-invoice$/.test(new URL(r.url()).pathname));
  await page.locator('button:visible').filter({ hasText: /^\s*บันทึก\s*$/ }).last().click();
  const res = await saved;
  must(res.status() < 300, `สร้างใบใหม่ไม่สำเร็จ HTTP ${res.status()}`);
}

test('Q-15 ใบเก่าและการออกใบใหม่', async ({ page }) => {
  test.setTimeout(600_000);
  const restoreFile = process.env.W9_RESTORE_FILE!;
  fs.mkdirSync(OUT, { recursive: true });
  page.on('request', (r) => { const a = r.headers().authorization; if (a && r.url().startsWith(API)) token = a; });
  const login = new LoginPage(page);
  await login.goto();
  await login.login(process.env.TEST_USERNAME!, process.env.TEST_PASSWORD!);
  await page.goto(`/companies/${SLUG}`, { waitUntil: 'networkidle' });
  await expect(page).toHaveTitle(/Watcharin TestTest/);
  await page.goto('/companies/tax-invoices/create', { waitUntil: 'networkidle' });
  await expect.poll(() => token).not.toBe('');
  must(!fs.existsSync(restoreFile), 'STOP มีไฟล์สำรองค้าง ต้องคืนค่าก่อน');
  await putCfg(page, CFG1);

  const L = readJson(LEDGER);
  const R = readJson(RESULT);
  const save = () => { fs.writeFileSync(LEDGER, JSON.stringify(L, null, 2)); fs.writeFileSync(RESULT, JSON.stringify(R, null, 2)); };
  R.before = { legacy: seller(await invoice(page, LEGACY)), old: seller(await invoice(page, OLD)), next: await nextRef(page), bill: (await rowsOfBill(page)).map((x) => ({ id: x.id, abb: x.abb_reference_code })) };
  must(R.before.legacy.address?.includes(OLD_ADDR), 'ที่อยู่ใบเก่าไม่ใช่ค่าที่คาดไว้');
  R.legacyPrintBefore = (await printInvoice(page, LEGACY, 'TC-TAX-LEG-04_4.png')).includes(OLD_ADDR);
  save();

  const original = await captureBranch(page);
  fs.writeFileSync(restoreFile, original, { mode: 0o600 });
  try {
    const q = new URLSearchParams(original);
    q.set('address[address1]', NEW_ADDR);
    await putBranch(page, q.toString());
    await putCfg(page, CHANGED);
    const control = seller(await invoice(page, DRAFT));
    must(control.address?.includes(NEW_ADDR) && control.tax === TAX2, `ค่าใหม่ยังไม่มีผล: ${JSON.stringify(control)}`);
    const legacy = seller(await invoice(page, LEGACY));
    const legacyText = await printInvoice(page, LEGACY, 'TC-TAX-LEG-04_5.png');
    R.legacyAfter = { api: legacy, printHasOldAddress: legacyText.includes(OLD_ADDR), printHasNewAddress: legacyText.includes(NEW_ADDR), printHasOldTax: legacyText.includes(TAX), printHasNewTax: legacyText.includes(TAX2) };
    const snap = seller(await invoice(page, OLD));
    const snapText = await printInvoice(page, OLD, 'TC-TAX-LEG-11_1.png');
    R.snapshotAfter = { api: snap, printHasOldAddress: snapText.includes(OLD_ADDR), printHasNewAddress: snapText.includes(NEW_ADDR), printHasOldTax: snapText.includes(TAX), printHasNewTax: snapText.includes(TAX2) };
    save();

    let o = await invoice(page, OLD);
    if (o.status?.slug !== 'CANCELED') {
      const put = await page.request.put(`${API}/v2/companies/${COMPANY}/tax-invoice/${OLD}/put-status`, { headers: h(), form: { employee_id: String(o.employee_id), employee_name: o.employee_name ?? '', note: 'QA W9 ยกเลิกเพื่อออกใบใหม่', action: 'CANCEL' } });
      R.cancel = { status: put.status(), body: put.ok() ? 'ok' : (await put.text()).slice(0, 300) };
      save();
      must(put.status() === 200, `ยกเลิกใบไม่สำเร็จ HTTP ${put.status()}`);
      o = await invoice(page, OLD);
    }
    const nextAfterCancel = await nextRef(page);
    R.afterCancel = { old: seller(o), next: nextAfterCancel, print: (await printInvoice(page, OLD, 'TC-TAX-LEG-11_2.png')).includes('CANCELED') };
    save();
    must(o.status?.slug === 'CANCELED' && o.reference_code === R.before.old.ref, 'สถานะหรือเลขใบเดิมไม่ถูกต้องหลังยกเลิก');

    if (!L.newId) {
      const existing = (await rowsOfBill(page)).filter((x) => x.id !== OLD);
      must(existing.length <= 1, `STOP บิลมีใบใหม่ ${existing.length} ใบ`);
      L.next = nextAfterCancel;
      if (!existing.length) await createFromBill(page);
      const created = (await rowsOfBill(page)).filter((x) => x.id !== OLD);
      must(created.length === 1, `STOP บิลได้ใบใหม่ ${created.length} ใบ`);
      L.newId = created[0].id;
      save();
    }
    let n = await invoice(page, L.newId);
    if (!n.reference_code) {
      must(n.tax_reference_code === BILL && n.issuer_branch_id === HQ && (await nextRef(page)) === L.next, `STOP ใบ ${L.newId} ไม่พร้อมออกเลข`);
      const put = await page.request.put(`${API}/v2/companies/${COMPANY}/tax-invoice/${L.newId}/put-status`, { headers: h(), form: { employee_id: String(n.employee_id), employee_name: n.employee_name ?? '', note: 'QA W9 ออกใบใหม่', action: 'ISSUE_INVOICE' } });
      R.issue = { status: put.status() };
      must(put.status() === 200, `ออกเลขใบใหม่ไม่สำเร็จ HTTP ${put.status()}`);
      n = await invoice(page, L.newId);
    }
    const newText = await printInvoice(page, L.newId, 'TC-TAX-LEG-11_4.png');
    const rows = await rowsOfBill(page);
    R.newInvoice = { api: seller(n), expectedRef: L.next, printHasNewAddress: newText.includes(NEW_ADDR), printHasNewTax: newText.includes(TAX2), rows: rows.map((x) => ({ id: x.id, ref: x.reference_code, status: x.tax_invoice_statuses_name, abb: x.abb_reference_code, net: x.net_amount, vat: x.vat_amount })), nextAfter: await nextRef(page) };
    save();
  } catch (e: any) {
    R.error = String(e.message).slice(0, 500);
    save();
    throw e;
  } finally {
    await putBranch(page, fs.readFileSync(restoreFile, 'utf8'));
    await putCfg(page, CFG1);
    const after = new URLSearchParams(await captureBranch(page));
    const before = new URLSearchParams(fs.readFileSync(restoreFile, 'utf8'));
    must(['name', 'address[name]', 'address[address1]', 'address[address2]', 'address[province_id]', 'address[city_id]', 'address[district_id]', 'address[zipcode]', 'is_using_abb', 'phone_no'].every((k) => after.get(k) === before.get(k)), `STOP คืนค่าสาขาไม่ครบ ไฟล์สำรองยังอยู่ที่ ${restoreFile}`);
    fs.unlinkSync(restoreFile);
    R.restored = true;
    save();
  }
});
