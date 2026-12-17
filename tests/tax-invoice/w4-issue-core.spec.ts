/**
 * W4 — แกนออกใบ: สาขาผู้ออก, เลข IV, ABB, snapshot (ClickUp 14ynekyfepp)
 * ร้าน Watcharin TestTest (staging, company 1469): สำนักงานใหญ่ 1769 / Vteg company 1770 (CFG-1)
 *
 * ⚠️ สร้างใบกำกับภาษีจริงที่ลบไม่ได้ จึงรันเมื่อสั่ง W4_RUN=1 เท่านั้น
 * ใบที่สร้างแล้วถูกจดใน docs/tax-invoice-discovery/w4/ledger.json รันซ้ำจะใช้ใบเดิม ไม่ออกใหม่
 */
import { test, expect, Page } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { LoginPage } from '../../pages/LoginPage.js';

const COMPANY_SLUG = 'Rms1aiDKlL';
const COMPANY_ID = 1469;
const HQ = 1769;
const VTEG = 1770;
const BRANCH_SLUG: Record<number, string> = { [HQ]: 'LO6ri2vcZj', [VTEG]: 'xhItbikYKm' };
const API = 'https://api-stg.arincare.com';
const OUT = path.resolve(process.env.REG_DIR ? `${process.env.REG_DIR}/w4` : 'docs/tax-invoice-discovery/w4');
const LEDGER = path.join(OUT, 'ledger.json');
const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

type Scenario = { key: string; scope: 'company' | 'branch'; sale: number; issuer: number; receipt: string; issue: boolean };
const SCENARIOS: Scenario[] = [
  { key: 'S1', scope: 'company', sale: HQ, issuer: HQ, receipt: 'SR261118-130643897', issue: true },
  { key: 'S2', scope: 'company', sale: VTEG, issuer: HQ, receipt: 'SR260506-114322109', issue: true },
  { key: 'S3', scope: 'branch', sale: HQ, issuer: HQ, receipt: 'SR261109-104641359', issue: true },
  { key: 'S4', scope: 'branch', sale: VTEG, issuer: HQ, receipt: 'SR261123-110853527', issue: true },
  { key: 'S5', scope: 'company', sale: HQ, issuer: VTEG, receipt: 'SR261105-100853384', issue: true },
  { key: 'S6', scope: 'company', sale: HQ, issuer: HQ, receipt: 'SR261105-100403952', issue: false },
];

test.use({ userAgent: UA, viewport: { width: 1440, height: 1000 } });
test.describe.configure({ mode: 'serial', timeout: 180_000 });
test.skip(process.env.W4_RUN !== '1', 'ตั้ง W4_RUN=1 เพื่อสร้างใบกำกับภาษีจริง');

let token = '';
const readLedger = (): Record<string, any> => (fs.existsSync(LEDGER) ? JSON.parse(fs.readFileSync(LEDGER, 'utf8')) : {});
const writeLedger = (l: Record<string, any>) => fs.writeFileSync(LEDGER, JSON.stringify(l, null, 2));
const headers = () => ({ authorization: token, accept: 'application/json' });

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

const getJson = async (page: Page, url: string) => {
  const r = await page.request.get(`${API}${url}`, { headers: headers() });
  expect(r.status(), url).toBe(200);
  return r.json();
};
const invoice = (page: Page, id: number) => getJson(page, `/v2/companies/${COMPANY_ID}/tax-invoice/${id}`);
const nextRef = async (page: Page, branch: number) => (await getJson(page, `/v2/companies/${COMPANY_ID}/branches/${branch}/tax-invoice/reference-code/new`)).reference_code as string;

async function receiptOf(page: Page, branch: number, ref: string) {
  const q = new URLSearchParams({ from_date: '2024-01-01', to_date: '2026-11-23', q: ref, branch_id: String(branch), page: '1' });
  const j = await getJson(page, `/v2/companies/${COMPANY_SLUG}/sales-receipts-tax-invoice?${q}`);
  const row = j.data.find((x: any) => x.reference_code === ref);
  expect(row, `ไม่พบบิล ${ref}`).toBeTruthy();
  return row;
}

async function reports(page: Page) {
  const range = 'from_date=2026-11-01&to_date=2026-11-30';
  const out: Record<string, any> = {};
  for (const b of [HQ, VTEG]) {
    out[`tax-${b}`] = await getJson(page, `/v2/reports/sales/taxinvoice-summary/companies/${COMPANY_ID}/branches/${b}?companies=${COMPANY_ID}&branches=${b}&${range}&tax_status=&scope=`);
    out[`abb-${b}`] = await getJson(page, `/v2/reports/sales/abb-summary/companies/${COMPANY_ID}/branches/${b}?companies=${COMPANY_ID}&branches=${b}&${range}&status_id=`);
  }
  return out;
}

async function createViaUi(page: Page, s: Scenario) {
  if (s.scope === 'branch') await page.goto(`/branches/${BRANCH_SLUG[s.sale]}`, { waitUntil: 'networkidle' });
  await page.goto(s.scope === 'company' ? '/companies/tax-invoices/create' : '/branches/tax-invoices/create', { waitUntil: 'networkidle' });
  await page.addStyleTag({ content: '.phpdebugbar{display:none!important}' });
  const pick = page.locator(':is(a, button):visible', { hasText: 'เลือกใบเสร็จรับเงิน' }).first();
  await expect(pick).toBeVisible({ timeout: 15_000 });
  const saleSelect = page.locator('select:visible').nth(0);
  const issuerSelect = page.locator('select:visible').nth(1);
  if (s.scope === 'company') await saleSelect.selectOption(String(s.sale));
  await expect(saleSelect).toHaveValue(String(s.sale));

  await pick.click();
  if (s.scope === 'company') {
    const modal = page.locator('.modal:visible').filter({ hasText: 'ค้นหาใบเสร็จ' }).last();
    await expect(modal).toBeVisible();
    await modal.locator('input.datepicker-from').evaluate((e: HTMLInputElement) => { e.value = '2024-01-01'; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); });
    await modal.locator('input[placeholder*="ค้นหาจากเลขที่ใบเสร็จ"]').fill(s.receipt);
    const search = page.waitForResponse((r) => r.url().includes('/sales-receipts-tax-invoice?'));
    await modal.getByRole('button', { name: 'ค้นหา' }).click();
    await search;
    const row = modal.locator('tbody tr', { hasText: s.receipt }).first();
    await expect(row).toBeVisible();
    const detail = page.waitForResponse((r) => r.url().includes('/sales-receipts-tax-invoice-detail'));
    await row.getByRole('button', { name: 'เลือก' }).click();
    await detail;
  } else {
    // หน้าสาขาเป็น blade + DataTables คนละ component กับหน้าบริษัท
    const modal = page.locator('.modal.in').first();
    await expect(modal).toBeVisible();
    await modal.locator('input#q').fill(s.receipt);
    const search = page.waitForResponse((r) => r.url().includes('/sales-receipts-tax-invoice'));
    await modal.locator('#button_search_sales_receipts').click();
    await search;
    const row = modal.locator('tbody tr', { hasText: s.receipt }).first();
    await expect(row).toBeVisible();
    await row.locator('a', { hasText: 'เลือก' }).click();
    await expect(page.locator('input[placeholder="หมายเลขใบเสร็จรับเงิน"]:visible')).toHaveValue(s.receipt, { timeout: 10_000 });
    await expect(modal).toBeHidden();
  }
  await page.waitForTimeout(800);

  await issuerSelect.selectOption(String(s.issuer));
  await expect(issuerSelect).toHaveValue(String(s.issuer));
  await expect(saleSelect).toHaveValue(String(s.sale));
  const dateInput = s.scope === 'company' ? page.locator('input[placeholder="วันที่"]:visible') : page.locator('div:has(> label:text-is("วันที่")) input:visible').first();
  await dateInput.evaluate((e: HTMLInputElement) => { e.value = '2026-11-23'; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); });
  const buyerName = page.locator('input[placeholder="ลูกค้า / ผู้ซื้อ"]:visible');
  if (!(await buyerName.inputValue())) await buyerName.fill('QA W4 ผู้ซื้อทดสอบ');   // บิลลูกค้าทั่วไปไม่มีชื่อ แต่ฟอร์มบังคับกรอก
  const buyerTax = page.locator('input[placeholder="เลขประจำตัวผู้เสียภาษี"]:visible');
  if (!(await buyerTax.inputValue())) await buyerTax.fill('0999990000036');   // ฟอร์มบังคับเลขผู้ซื้อ ใช้เลขทดสอบ
  await page.waitForTimeout(600);
  await page.screenshot({ path: path.join(OUT, `${s.key}-form.png`), fullPage: true });

  const post = page.waitForResponse((r) => r.request().method() === 'POST' && /\/tax-invoice$/.test(new URL(r.url()).pathname));
  await (s.scope === 'branch' ? page.locator('#btn_save') : page.locator('button:visible').filter({ hasText: /^\s*บันทึก\s*$/ }).last()).click();
  const res = await post;
  const body = await res.json().catch(() => ({}));
  fs.writeFileSync(path.join(OUT, `${s.key}-create-response.json`), JSON.stringify({ status: res.status(), body }, null, 2));
  expect(res.status(), `สร้างใบ ${s.key}: ${JSON.stringify(body).slice(0, 300)}`).toBeLessThan(300);
  // POST ตอบ body ว่าง จึงอ่านเลขใบจากบิลที่ถูกผูกแล้ว
  await expect.poll(async () => (await receiptOf(page, s.sale, s.receipt)).tax_invoice_id, { message: 'บิลต้องผูกกับใบใหม่' }).toBeTruthy();
  return Number((await receiptOf(page, s.sale, s.receipt)).tax_invoice_id);
}

test.describe('W4: สร้างใบตามสถานการณ์', () => {
  test.beforeEach(async ({ page }) => {
    await enterStore(page);
    await page.goto('/companies/tax-invoices/create', { waitUntil: 'networkidle' });
    await expect.poll(() => token).not.toBe('');
  });

  test('บันทึกรายงานก่อนเริ่ม', async ({ page }) => {
    const file = path.join(OUT, 'reports-before.json');
    if (!fs.existsSync(file) && !Object.keys(readLedger()).length) fs.writeFileSync(file, JSON.stringify(await reports(page), null, 1));
    expect(fs.existsSync(file)).toBe(true);
  });

  const only = process.env.W4_ONLY?.split(',');
  for (const s of SCENARIOS.filter((x) => !only || only.includes(x.key))) {
    test(`${s.key} ${s.scope}: ขาย ${s.sale} / ผู้ออก ${s.issuer}`, async ({ page }) => {
      const ledger = readLedger();
      let entry = ledger[s.key];
      if (!entry) {
        const before = await receiptOf(page, s.sale, s.receipt);
        // W4_ADOPT ใช้รับใบที่สร้างสำเร็จแล้วแต่ยังไม่ถูกจด เพื่อไม่ให้ออกซ้ำ
        const adopted = process.env.W4_ADOPT === s.key && before.tax_invoice_id;
        expect(adopted || !before.tax_invoice_id, `บิล ${s.receipt} ต้องยังไม่มีใบ`).toBeTruthy();
        const refs = { hq: await nextRef(page, HQ), vteg: await nextRef(page, VTEG) };
        const id = adopted ? Number(before.tax_invoice_id) : await createViaUi(page, s);
        expect(id, 'ต้องได้เลข id ของใบ').toBeGreaterThan(0);
        entry = { ...s, id, abb: before.abb_reference_code, nextBefore: refs };
        ledger[s.key] = entry;
        writeLedger(ledger);
      }
      if (s.issue && !entry.issuedRef) {
        const o = await invoice(page, entry.id);
        const put = await page.request.put(`${API}/v2/companies/${COMPANY_ID}/tax-invoice/${entry.id}/put-status`, {
          headers: headers(),
          form: { employee_id: String(o.employee_id), employee_name: o.employee_name ?? '', note: 'QA W4', action: 'ISSUE_INVOICE' },
        });
        const body = await put.json().catch(() => ({}));
        expect(put.status(), `ออกเลข ${s.key}: ${JSON.stringify(body).slice(0, 300)}`).toBe(200);
        entry.issuedRef = body.tax_invoice?.reference_code;
      }
      const o = await invoice(page, entry.id);
      const receipt = await receiptOf(page, s.sale, s.receipt);
      Object.assign(entry, {
        state: { reference_code: o.reference_code, status: o.status?.slug, branch_id: o.branch_id, issuer_branch_id: o.issuer_branch_id, tax_reference_code: o.tax_reference_code, net_amount: o.net_amount, vat_amount: o.vat_amount, seller_name: o.seller_name, seller_tax_id: o.seller_tax_id, seller_branch_code: o.seller_branch_code, seller_address: o.seller_address },
        receiptAfter: { branch_id: receipt.branch_id, abb: receipt.abb_reference_code, tax_invoice_id: receipt.tax_invoice_id, tax_invoice_reference_code: receipt.tax_invoice_reference_code },
        nextAfter: entry.nextAfter ?? { hq: await nextRef(page, HQ), vteg: await nextRef(page, VTEG) },
      });
      ledger[s.key] = entry;
      writeLedger(ledger);
      expect(o.branch_id).toBe(s.sale);
      expect(o.issuer_branch_id).toBe(s.issuer);
      expect(o.tax_reference_code, 'ใบต้องอ้างอิงบิลนี้').toBe(s.receipt);
      // รายการบิลแสดง tax_invoice_id เฉพาะใบที่ยังเป็น draft
      if (!s.issue) expect(receipt.tax_invoice_id).toBe(entry.id);
      expect(receipt.abb_reference_code, 'ABB ของบิลต้องไม่เปลี่ยน').toBe(entry.abb);
    });
  }
});

// ── ตรวจเคส W4: ผลถูกจดใน checks.json รันซ้ำจะข้ามเคสที่ตรวจแล้ว ──
const CHECKS = path.join(OUT, 'checks.json');
const EVIDENCE = path.resolve('docs/tax-invoice-discovery/evidence');
const SETTINGS = `${API}/v3/companies/${COMPANY_SLUG}/tax-invoice-settings`;
const CFG1 = { tax_legal_name: 'Watcharin TestTest Co., Ltd.', tax_id: '0999990000010', branches: [
  { id: HQ, tax_branch_code: '00000', tax_legal_name: '', tax_id: '' },
  { id: VTEG, tax_branch_code: '00001', tax_legal_name: '', tax_id: '' },
] };
const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x));
const must = (ok: unknown, msg: string) => { if (!ok) throw new Error(msg); };
const tc = (id: string) => `TC-TAX-${id}`;

async function card(page: Page, id: string, n: number, title: string, data: unknown) {
  const p = await page.context().newPage();
  await p.setViewportSize({ width: 980, height: 620 });
  const body = JSON.stringify(data, null, 2).replace(/&/g, '&amp;').replace(/</g, '&lt;');
  await p.setContent(`<meta charset="utf-8"><body style="margin:0;background:#fff;color:#1f2933;font:15px Tahoma,sans-serif"><div style="background:#1F4E78;color:#fff;padding:12px 16px;font-weight:bold">${tc(id)}: ${title}</div><pre style="padding:16px;margin:0;font:13px/1.4 Menlo,monospace;white-space:pre-wrap">${body}</pre></body>`);
  await p.screenshot({ path: path.join(EVIDENCE, `${tc(id)}_${n}.png`), fullPage: true });
  await p.close();
}

const seller = (o: any) => ({ id: o.id, reference_code: o.reference_code, status: o.status?.slug, branch_id: o.branch_id, issuer_branch_id: o.issuer_branch_id, seller_name: o.seller_name, seller_tax_id: o.seller_tax_id, seller_branch_code: o.seller_branch_code, seller_address: o.seller_address });

function invoiceForm(o: any, overrides: Record<string, unknown> = {}) {
  const discount = Number(o.discount_amount || 0);
  const net = Number(o.net_amount);
  const vat = Number(o.vat_amount);
  const base: Record<string, unknown> = {
    tax_invoice_id: o.id, company_id: COMPANY_ID, branch_id: o.branch_id, issuer_branch_id: o.issuer_branch_id, current_status_id: o.current_status_id, current_document_status: o.current_document_status ?? 0,
    customer_id: o.customer_id ?? '', tax_fullname: o.tax_fullname ?? '', tax_address: o.tax_address ?? '', customer_tax_id: o.customer_tax_id ?? '', customer_tax_branch: o.customer_tax_branch ?? '',
    tax_contact_name: o.tax_contact_name ?? '', tax_mobile_number: o.tax_mobile_number ?? '', tax_email: o.tax_email ?? '', tax_project: o.tax_project ?? '', tax_reference_code: o.tax_reference_code ?? '',
    tax_date: String(o.tax_date ?? '').slice(0, 10), tax_due_date: o.tax_due_date && !String(o.tax_due_date).startsWith('0000') ? String(o.tax_due_date).slice(0, 10) : '', employee_id: o.employee_id, employee_name: o.employee_name ?? '',
    tax_note: o.tax_note ?? '', company_note: o.company_note ?? '', vat_type: o.vat_type, total_amount: o.total_amount, net_amount: net, discount_amount: discount,
    total_amount_after_discount: net - discount - vat, total_amount_with_tax: net - discount, is_withhold: Boolean(o.is_withhold), withhold_percent: o.withhold_percent ?? 3, withhold_amount: o.withhold_amount ?? 0, vat_amount: vat, remaining_amount: o.remaining_amount ?? 0,
    ...overrides,
  };
  const form: Record<string, string> = {};
  for (const [k, v] of Object.entries(base)) form[`tax_invoice[${k}]`] = String(v ?? '');
  (o.details ?? []).forEach((d: any, i: number) => {
    const row = { tax_invoice_detail_id: overrides.tax_invoice_id === 0 ? 0 : d.id, product_id: d.product_id, product_reference_code: d.product_reference_code, product_name: d.product_name, quantity: d.quantity, price_per_unit: d.price_per_unit, net_amount: d.net_amount, unit_id: d.unit_id };
    for (const [k, v] of Object.entries(row)) form[`tax_invoice[details][${i}][${k}]`] = String(v ?? '');
  });
  return form;
}

async function saveInvoice(page: Page, method: 'post' | 'put', form: Record<string, string>) {
  const r = await page.request[method](`${API}/v2/companies/${COMPANY_ID}/tax-invoice`, { headers: headers(), form });
  return { status: r.status(), body: await r.json().catch(() => ({})) };
}
const updateInvoice = async (page: Page, id: number, overrides: Record<string, unknown>) => saveInvoice(page, 'put', invoiceForm(await invoice(page, id), overrides));

async function tryIssuer(page: Page, sale: number, issuer: string | number) {
  return saveInvoice(page, 'post', Object.fromEntries(Object.entries({
    tax_invoice_id: 0, current_status_id: 0, current_document_status: 0, company_id: COMPANY_ID, branch_id: sale, issuer_branch_id: issuer, customer_id: '', tax_fullname: 'QA W4 ไม่ควรถูกสร้าง', tax_address: '', customer_tax_id: '0999990000036', customer_tax_branch: '',
    tax_contact_name: '', tax_mobile_number: '', tax_email: '', tax_project: '', tax_reference_code: '', tax_date: '2026-11-23', tax_due_date: '', employee_id: '', employee_name: 'QA W4', tax_note: '', company_note: '', vat_type: 'no_vat',
    total_amount: 0, net_amount: 0, discount_amount: 0, total_amount_after_discount: 0, total_amount_with_tax: 0, is_withhold: false, withhold_percent: 3, withhold_amount: 0, vat_amount: 0, remaining_amount: 0,
  }).map(([k, v]) => [`tax_invoice[${k}]`, String(v)])));
}

const putSettings = async (page: Page, data: unknown) => {
  const r = await page.request.put(SETTINGS, { headers: { ...headers(), 'content-type': 'application/json' }, data });
  must(r.ok(), `บันทึกค่าร้านไม่สำเร็จ ${r.status()}: ${(await r.text()).slice(0, 200)}`);
};
const settingsNow = async (page: Page) => (await (await page.request.get(SETTINGS, { headers: headers() })).json()).data;
async function assertCfg1(page: Page) {
  const s = await settingsNow(page);
  must(s.tax_legal_name === CFG1.tax_legal_name && s.tax_id === CFG1.tax_id, 'ค่าบริษัทไม่กลับเป็น CFG-1');
  for (const b of CFG1.branches) {
    const x = s.branches.find((y: any) => y.id === b.id);
    must(x.tax_branch_code === b.tax_branch_code && !x.tax_legal_name && !x.tax_id, `ค่าสาขา ${b.id} ไม่กลับเป็น CFG-1`);
  }
}
async function withSettings<T>(page: Page, change: (c: typeof CFG1) => void, fn: () => Promise<T>) {
  const data = clone(CFG1);
  change(data);
  await putSettings(page, data);
  try {
    return await fn();
  } finally {
    await putSettings(page, CFG1);
    await assertCfg1(page);
  }
}
async function issuerOptions(page: Page, scope: 'company' | 'branch') {
  if (scope === 'branch') await page.goto(`/branches/${BRANCH_SLUG[HQ]}`, { waitUntil: 'networkidle' });
  await page.goto(scope === 'company' ? '/companies/tax-invoices/create' : '/branches/tax-invoices/create', { waitUntil: 'networkidle' });
  await page.addStyleTag({ content: '.phpdebugbar{display:none!important}' });
  const select = page.locator('select:visible').nth(1);
  await expect(select.locator('option').first()).toBeAttached();
  return select.locator('option').evaluateAll((o) => o.map((x: any) => Number(x.value)).filter(Boolean));
}
const taxRows = async (page: Page, branch: number) => {
  const j = await getJson(page, `/v2/reports/sales/taxinvoice-summary/companies/${COMPANY_ID}/branches/${branch}?companies=${COMPANY_ID}&branches=${branch}&from_date=2026-11-01&to_date=2026-11-30&tax_status=&scope=`);
  return (Array.isArray(j.lists) ? j.lists : j.lists.data) as any[];
};
const abbRows = async (page: Page, branch: number) => {
  const j = await getJson(page, `/v2/reports/sales/abb-summary/companies/${COMPANY_ID}/branches/${branch}?companies=${COMPANY_ID}&branches=${branch}&from_date=2026-11-01&to_date=2026-11-30&status_id=`);
  return (Array.isArray(j.lists) ? j.lists : j.lists.data) as any[];
};

test.describe('W4: ตรวจเคส', () => {
  test.skip(process.env.W4_CHECKS !== '1', 'ตั้ง W4_CHECKS=1 เพื่อรันเคสตรวจ');

  test('รันเคสตรวจทั้งหมด', async ({ page }) => {
    test.setTimeout(1_200_000);
    await enterStore(page);
    await page.goto('/companies/tax-invoices/create', { waitUntil: 'networkidle' });
    await expect.poll(() => token).not.toBe('');
    await assertCfg1(page);
    fs.mkdirSync(EVIDENCE, { recursive: true });
    const L = readLedger();
    const done: Record<string, any> = fs.existsSync(CHECKS) ? JSON.parse(fs.readFileSync(CHECKS, 'utf8')) : {};
    const check = async (id: string, title: string, fn: () => Promise<{ actual: string; data: unknown }>) => {
      if (done[tc(id)]) return;
      try {
        const r = await fn();
        await card(page, id, 1, title, r.data);
        done[tc(id)] = { status: 'Pass', actual: r.actual, note: 'W4 2026-11-23' };
      } catch (e: any) {
        const msg = String(e.message).slice(0, 500);
        await card(page, id, 1, `${title} (ไม่ผ่าน)`, { error: msg }).catch(() => {});
        done[tc(id)] = { status: 'Fail', actual: msg, note: 'W4 2026-11-23' };
      }
      fs.writeFileSync(CHECKS, JSON.stringify(done, null, 2));
    };
    const ledgerCase = (id: string, key: string, title: string) => check(id, title, async () => {
      const o = await invoice(page, L[key].id);
      must(o.branch_id === L[key].sale && o.issuer_branch_id === L[key].issuer, 'สาขาที่ขายหรือสาขาผู้ออกไม่ตรง');
      must(o.seller_branch_code === (L[key].issuer === HQ ? '00000' : '00001'), `เลขสาขาผู้ขายเป็น ${o.seller_branch_code}`);
      const shot = path.join(OUT, `${key}-form.png`);
      if (fs.existsSync(shot)) fs.copyFileSync(shot, path.join(EVIDENCE, `${tc(id)}_2.png`));
      return { actual: `${o.reference_code}: ขาย ${o.branch_id}, ผู้ออก ${o.issuer_branch_id}, เลขสาขาผู้ขาย ${o.seller_branch_code}`, data: seller(o) };
    });

    // ABB มาก่อน เพราะเป็นเงื่อนไขหยุดของ W4
    await check('ABB-01', 'ออกข้ามสาขาแล้ว ABB ยังผูกสาขาที่ขาย', async () => {
      const r2 = await receiptOf(page, VTEG, L.S2.receipt);
      const r4 = await receiptOf(page, VTEG, L.S4.receipt);
      must(r2.branch_id === VTEG && r4.branch_id === VTEG, 'บิลไม่ได้อยู่สาขา Vteg');
      must(r2.abb_reference_code === L.S2.abb && r4.abb_reference_code === L.S4.abb, 'ABB เปลี่ยน');
      return { actual: `${L.S2.abb} และ ${L.S4.abb} ยังเป็นของ Vteg (1770)`, data: { S2: { receipt: r2.reference_code, branch: r2.branch_id, abb: r2.abb_reference_code }, S4: { receipt: r4.reference_code, branch: r4.branch_id, abb: r4.abb_reference_code } } };
    });
    await check('ABB-02', 'ออกข้ามสาขาไม่สร้าง ABB ซ้ำ', async () => {
      const hq = (await abbRows(page, HQ)).map((r) => r.reference_code);
      const v = (await abbRows(page, VTEG)).map((r) => r.reference_code);
      must(new Set(hq).size === hq.length && new Set(v).size === v.length, 'พบเลข ABB ซ้ำในรายงาน');
      return { actual: `ไม่พบ ABB ซ้ำ: HQ ${hq.length} รายการ, Vteg ${v.length} รายการ`, data: { hq, vteg: v } };
    });
    await check('ABB-03', 'ยอดภาษีขายไม่ถูกนับซ้ำ', async () => {
      const issued = ['S1', 'S2', 'S3', 'S4', 'S5'].map((k) => L[k].abb + '@' + L[k].sale);
      const hq = (await abbRows(page, HQ)).map((r) => `${r.reference_code}@${HQ}`);
      const v = (await abbRows(page, VTEG)).map((r) => `${r.reference_code}@${VTEG}`);
      const overlap = issued.filter((x) => hq.includes(x) || v.includes(x));
      must(!overlap.length, `ABB ของใบที่ออกเลขแล้วยังอยู่ในรายงานย่อ: ${overlap}`);
      return { actual: 'ABB ของใบที่ออกเลขแล้วไม่อยู่ในรายงานอย่างย่อซ้ำกับรายงานใบเต็ม', data: { issuedAbb: issued, abbReport: { hq, vteg: v } } };
    });
    await check('ABB-06', 'updateAbbReference ใช้สาขาที่ขาย', async () => {
      const rows = [...(await taxRows(page, HQ)), ...(await taxRows(page, VTEG))];
      const data = ['S1', 'S2', 'S3', 'S4', 'S5'].map((k) => { const r = rows.find((x) => x.id === L[k].id); return { key: k, invoice: r?.reference_code, sale: r?.branch_id, abb: r?.abb_reference_code, expected: L[k].abb }; });
      must(data.every((d) => d.abb === d.expected), 'ใบอ้างอิง ABB ไม่ตรงกับบิล');
      return { actual: 'ใบทั้ง 5 อ้างอิง ABB เดิมของบิลที่ขาย', data };
    });
    await check('ABB-08', 'บิลเดียวห้ามออกใบซ้ำ', async () => {
      const o = await invoice(page, L.S3.id);
      const before = (await taxRows(page, HQ)).length;
      const res = await saveInvoice(page, 'post', invoiceForm(o, { tax_invoice_id: 0, current_status_id: 1, current_document_status: 1, tax_note: 'QA W4 ทดสอบออกซ้ำ' }));
      const after = await taxRows(page, HQ);
      fs.writeFileSync(path.join(OUT, 'abb-08-response.json'), JSON.stringify({ status: res.status, body: res.body, before, after: after.length }, null, 2));
      must(res.status >= 400 && res.status < 500 && after.length === before, `ระบบยอมสร้างใบซ้ำจากบิล ${o.tax_reference_code}: HTTP ${res.status}, จำนวนใบ ${before} > ${after.length}`);
      return { actual: `ปฏิเสธการออกซ้ำ HTTP ${res.status} และจำนวนใบไม่เพิ่ม`, data: { status: res.status, body: res.body, before, after: after.length } };
    });
    // ผู้ใช้สั่งรันต่อหลังพบ BUG-TAX-04 ด้วย W4_CONTINUE_AFTER_BUG04=1 โดยไม่แตะใบซ้ำ 1708
    if ((done[tc('ABB-08')]?.status === 'Fail' && process.env.W4_CONTINUE_AFTER_BUG04 !== '1') || done[tc('ABB-03')]?.status === 'Fail') throw new Error('STOP: พบ ABB หรือภาษีขายซ้ำ');

    await check('ABB-05', 'ใบที่ไม่มีบิลสร้าง ABB ใหม่ของสาขาที่ขาย', async () => {
      const NAME = 'QA W4 ABB-05';
      if (!L.S7) {
        let row = (await taxRows(page, HQ)).find((r) => r.tax_fullname === NAME);
        if (!row) {
          const src = await invoice(page, L.S2.id);
          const res = await saveInvoice(page, 'post', invoiceForm(src, { tax_invoice_id: 0, current_status_id: 1, current_document_status: 1, branch_id: VTEG, issuer_branch_id: HQ, tax_reference_code: '', tax_fullname: NAME, tax_note: NAME }));
          must(res.status < 300, `สร้างใบไม่สำเร็จ HTTP ${res.status}: ${JSON.stringify(res.body).slice(0, 220)}`);
          row = (await taxRows(page, HQ)).find((r) => r.tax_fullname === NAME);
        }
        must(row, 'ไม่พบใบ ABB-05 ที่สร้าง');
        L.S7 = { key: 'S7', id: row.id, sale: VTEG, issuer: HQ };
        writeLedger(L);
      }
      let o = await invoice(page, L.S7.id);
      if (!o.reference_code) {
        const put = await page.request.put(`${API}/v2/companies/${COMPANY_ID}/tax-invoice/${L.S7.id}/put-status`, { headers: headers(), form: { employee_id: String(o.employee_id), employee_name: o.employee_name ?? '', note: 'QA W4', action: 'ISSUE_INVOICE' } });
        must(put.status() === 200, `ออกเลขไม่สำเร็จ HTTP ${put.status()}`);
        o = await invoice(page, L.S7.id);
      }
      const row = (await taxRows(page, HQ)).find((r) => r.id === L.S7.id);
      L.S7.state = { reference_code: o.reference_code, branch_id: o.branch_id, issuer_branch_id: o.issuer_branch_id, abb: row?.abb_reference_code };
      writeLedger(L);
      must(o.branch_id === VTEG && o.issuer_branch_id === HQ, 'สาขาของใบไม่ตรง');
      must(row?.abb_reference_code === 'ABB2611000003', `ABB เป็น ${row?.abb_reference_code} แต่ควรเป็นเลขถัดไปของ Vteg ABB2611000003`);
      return { actual: `${o.reference_code} ได้ ${row.abb_reference_code} จากลำดับของสาขาที่ขาย Vteg`, data: L.S7.state };
    });

    await ledgerCase('ISS-01', 'S1', 'หน้าบริษัท: ผู้ออกเดียวกับสาขาที่ขาย');
    await ledgerCase('ISS-02', 'S2', 'หน้าบริษัท: ออกข้ามสาขา');
    await ledgerCase('ISS-05', 'S3', 'หน้าสาขา: ผู้ออกเดียวกับสาขาที่ขาย');
    await ledgerCase('ISS-06', 'S4', 'หน้าสาขา: ออกข้ามสาขา');

    const seq = async (id: string, title: string, fn: () => { ok: boolean; actual: string; data: unknown }) => check(id, title, async () => { const r = fn(); must(r.ok, r.actual); return r; });
    await seq('IVN-01', 'ใช้ลำดับถัดไปของผู้ออก', () => ({ ok: L.S2.state.reference_code === L.S2.nextBefore.hq, actual: `ใบขาย Vteg ได้ ${L.S2.state.reference_code} จากลำดับของ HQ`, data: { S2: L.S2.state.reference_code, hqNextBefore: L.S2.nextBefore.hq } }));
    await seq('IVN-03', 'ออกข้ามสาขาอีกทิศทาง', () => ({ ok: L.S5.state.reference_code === L.S5.nextBefore.vteg && L.S5.nextAfter.hq === L.S5.nextBefore.hq, actual: `ใบขาย HQ ผู้ออก Vteg ได้ ${L.S5.state.reference_code} และลำดับ HQ ไม่เปลี่ยน`, data: { S5: L.S5.state.reference_code, before: L.S5.nextBefore, after: L.S5.nextAfter } }));
    await seq('IVN-04', 'ไม่ใช้เลขของสาขาที่ขาย', () => ({ ok: L.S2.nextAfter.vteg === L.S2.nextBefore.vteg && L.S4.nextAfter.vteg === L.S4.nextBefore.vteg, actual: 'ออกใบของบิล Vteg โดย HQ แล้วลำดับของ Vteg ไม่เปลี่ยน', data: { S2: [L.S2.nextBefore, L.S2.nextAfter], S4: [L.S4.nextBefore, L.S4.nextAfter] } }));
    await seq('IVN-05', 'เลขแต่ละผู้ออกเดินแยกกัน', () => { const hq = ['S1', 'S2', 'S3', 'S4'].map((k) => L[k].state.reference_code); return { ok: hq.join() === 'IV26110001,IV26110002,IV26110003,IV26110004' && L.S5.state.reference_code === 'IV26110001', actual: `HQ ${hq.join(', ')} / Vteg ${L.S5.state.reference_code}`, data: { hq, vteg: L.S5.state.reference_code } }; });
    await seq('IVN-06', 'รูปแบบเลข IV', () => { const refs = ['S1', 'S2', 'S3', 'S4', 'S5'].map((k) => L[k].state.reference_code); return { ok: refs.every((r) => /^IV2611\d{4}$/.test(r)), actual: `ทุกเลขเป็น IV2611 + 4 หลัก: ${refs.join(', ')}`, data: refs }; });
    await check('IVN-12', 'ไม่มีเลขซ้ำในผู้ออกเดียวกัน', async () => {
      const hq = (await taxRows(page, HQ)).map((r) => r.reference_code).filter(Boolean);
      const v = (await taxRows(page, VTEG)).map((r) => r.reference_code).filter(Boolean);
      must(new Set(hq).size === hq.length && new Set(v).size === v.length, 'พบเลข IV ซ้ำในผู้ออกเดียวกัน');
      return { actual: `ไม่พบเลขซ้ำ: HQ ${hq.length} ใบ, Vteg ${v.length} ใบ`, data: { hq, vteg: v } };
    });
    await check('IVN-02', 'draft ใช้เลข TEMP และยังไม่ใช้เลขรัน', async () => {
      const o = await invoice(page, L.S6.id);
      await page.goto(`/companies/tax-invoices/${L.S6.id}/edit`, { waitUntil: 'networkidle' });
      await expect(page.getByRole('heading', { name: /TEMP - IV/ })).toBeVisible();
      const label = (await page.getByRole('heading', { name: /TEMP - IV/ }).innerText()).trim();
      must(!o.reference_code && L.S6.nextBefore.hq === L.S6.nextAfter.hq, 'draft ใช้เลขรันจริง');
      return { actual: `draft ไม่มีเลข IV แสดง ${label} และลำดับ HQ ไม่เปลี่ยน`, data: { label, reference_code: o.reference_code, before: L.S6.nextBefore, after: L.S6.nextAfter } };
    });

    for (const [id, field, label] of [['SNP-01', 'seller_name', 'ชื่อนิติบุคคล'], ['SNP-03', 'seller_tax_id', 'เลขผู้เสียภาษี'], ['SNP-05', 'seller_branch_code', 'เลขสาขา'], ['SNP-07', 'seller_address', 'ที่อยู่']] as const) {
      await check(id, `เก็บ ${field}`, async () => {
        const o = await invoice(page, L.S1.id);
        const expected = { seller_name: CFG1.tax_legal_name, seller_tax_id: CFG1.tax_id, seller_branch_code: '00000', seller_address: L.S1.state.seller_address }[field];
        must(o[field] && o[field] === expected, `${field} เป็น ${o[field]}`);
        return { actual: `${label}: ${o[field]}`, data: seller(o) };
      });
    }
    await check('SNP-09', 'ขายข้ามสาขาแล้ว snapshot ใช้ผู้ออก', async () => {
      const o = await invoice(page, L.S2.id);
      must(o.branch_id === VTEG && o.seller_branch_code === '00000' && o.seller_address === L.S1.state.seller_address, 'snapshot ไม่ใช่ของ HQ');
      return { actual: 'ใบขาย Vteg ใช้เลขสาขา 00000 และที่อยู่ HQ', data: seller(o) };
    });

    await check('ISS-12', 'ปฏิเสธสาขาของบริษัทอื่น', async () => { const r = await tryIssuer(page, HQ, 1685); must([403, 422].includes(r.status) && !JSON.stringify(r.body).includes('แล้วแต่ดวง'), `HTTP ${r.status}`); return { actual: `HTTP ${r.status} และไม่เปิดเผยข้อมูลบริษัทอื่น`, data: r }; });
    await check('ISS-13', 'ปฏิเสธ issuer ที่ไม่มีอยู่', async () => { const r = await tryIssuer(page, HQ, 999999999); must(r.status === 422, `HTTP ${r.status}`); return { actual: 'HTTP 422', data: r }; });
    await check('ISS-14', 'ปฏิเสธ issuer ผิดชนิด', async () => { const r = await tryIssuer(page, HQ, 'abc'); must(r.status === 422, `HTTP ${r.status}`); return { actual: 'HTTP 422', data: r }; });
    await check('ISS-15', 'ปฏิเสธ issuer ค่าติดลบ', async () => { const r = await tryIssuer(page, HQ, -1); must(r.status === 422, `HTTP ${r.status}`); return { actual: 'HTTP 422', data: r }; });

    if (!done[tc('ISS-03')] || !done[tc('ISS-07')] || !done[tc('ISS-09')] || !done[tc('IVN-07')]) {
      const full = { company: await issuerOptions(page, 'company'), branch: await issuerOptions(page, 'branch') };
      const before = { hq: await nextRef(page, HQ), vteg: await nextRef(page, VTEG) };
      await withSettings(page, (c) => { c.branches[1].tax_branch_code = ''; }, async () => {
        const cleared = { company: await issuerOptions(page, 'company') };
        await page.screenshot({ path: path.join(EVIDENCE, `${tc('ISS-03')}_2.png`) });
        Object.assign(cleared, { branch: await issuerOptions(page, 'branch') });
        await page.screenshot({ path: path.join(EVIDENCE, `${tc('ISS-07')}_2.png`) });
        const c = cleared as { company: number[]; branch: number[] };
        await check('ISS-03', 'หน้าบริษัท: dropdown แสดงเฉพาะสาขาที่ออกได้', async () => { must(full.company.join() === `${HQ},${VTEG}` && c.company.join() === String(HQ), `CFG-1 ${full.company} / ล้างเลข ${c.company}`); return { actual: `CFG-1 แสดง ${full.company}, ล้างเลข Vteg แล้วแสดง ${c.company}`, data: { full: full.company, cleared: c.company } }; });
        await check('ISS-07', 'หน้าสาขา: dropdown แสดงเฉพาะสาขาที่ออกได้', async () => { must(full.branch.join() === `${HQ},${VTEG}` && c.branch.join() === String(HQ), `CFG-1 ${full.branch} / ล้างเลข ${c.branch}`); return { actual: `CFG-1 แสดง ${full.branch}, ล้างเลข Vteg แล้วแสดง ${c.branch}`, data: { full: full.branch, cleared: c.branch } }; });
        const r = await tryIssuer(page, HQ, VTEG);
        await check('ISS-09', 'ปฏิเสธผู้ออกที่ไม่มีเลขสาขา', async () => { must(r.status === 422 && JSON.stringify(r.body).includes('เลขสาขา'), `HTTP ${r.status}`); return { actual: 'HTTP 422 แจ้งขาดเลขสาขา', data: r }; });
      });
      const after = { hq: await nextRef(page, HQ), vteg: await nextRef(page, VTEG) };
      await check('IVN-07', '422 ไม่ทำให้เลข IV ข้าม', async () => { must(JSON.stringify(before) === JSON.stringify(after), 'เลขถัดไปเปลี่ยนหลัง 422'); return { actual: `เลขถัดไปคงเดิม HQ ${after.hq}, Vteg ${after.vteg}`, data: { before, after } }; });
    }

    await check('ISS-19', 'ใบที่ออกเลข IV แล้วเปลี่ยนผู้ออกไม่ได้', async () => {
      const before = seller(await invoice(page, L.S3.id));
      const r = await updateInvoice(page, L.S3.id, { issuer_branch_id: VTEG });
      const after = seller(await invoice(page, L.S3.id));
      must(r.status === 422 && JSON.stringify(r.body).includes('เปลี่ยนสาขาผู้ออกไม่ได้') && JSON.stringify(before) === JSON.stringify(after), `HTTP ${r.status}: ${JSON.stringify(r.body).slice(0, 180)}`);
      return { actual: 'HTTP 422 และ issuer, เลข IV, snapshot ไม่เปลี่ยน', data: { response: r, before, after } };
    });
    await check('IVN-08', 'แก้ใบที่ไม่ได้เปลี่ยนผู้ออกไม่เปลี่ยนเลข', async () => {
      const before = await invoice(page, L.S2.id);
      const r = await updateInvoice(page, L.S2.id, { tax_note: 'QA W4 แก้หมายเหตุ' });
      const after = await invoice(page, L.S2.id);
      must(r.status < 300 && after.reference_code === before.reference_code && after.tax_note === 'QA W4 แก้หมายเหตุ', `HTTP ${r.status}, เลข ${after.reference_code}`);
      return { actual: `แก้หมายเหตุสำเร็จ เลขยังเป็น ${after.reference_code}`, data: { status: r.status, before: before.reference_code, after: after.reference_code, note: after.tax_note } };
    });
    await check('ABB-04', 'แก้ใบหลายครั้งไม่สร้าง ABB ใหม่', async () => {
      const count = async () => (await abbRows(page, HQ)).length + (await abbRows(page, VTEG)).length;
      const before = await count();
      for (let i = 1; i <= 3; i++) { const r = await updateInvoice(page, L.S2.id, { tax_note: `QA W4 บันทึกซ้ำ ${i}` }); must(r.status < 300, `รอบ ${i}: HTTP ${r.status}`); }
      const after = await count();
      const receipt = await receiptOf(page, VTEG, L.S2.receipt);
      must(before === after && receipt.abb_reference_code === L.S2.abb, `ABB เปลี่ยน ${before} > ${after}`);
      return { actual: `บันทึก 3 ครั้ง จำนวน ABB คงเดิม ${after} และเลข ABB เดิม`, data: { before, after, abb: receipt.abb_reference_code } };
    });
    await check('ISS-18', 'draft เปลี่ยนผู้ออกได้ และเลข TEMP เปลี่ยนตาม', async () => {
      const next = await nextRef(page, VTEG);
      const r = await updateInvoice(page, L.S6.id, { issuer_branch_id: VTEG });
      must(r.status < 300, `HTTP ${r.status}: ${JSON.stringify(r.body).slice(0, 180)}`);
      const o = await invoice(page, L.S6.id);
      await page.goto(`/companies/tax-invoices/${L.S6.id}/edit`, { waitUntil: 'networkidle' });
      await page.addStyleTag({ content: '.phpdebugbar{display:none!important}' });
      const label = (await page.getByRole('heading', { name: /TEMP - IV/ }).innerText()).trim();
      await page.screenshot({ path: path.join(EVIDENCE, `${tc('ISS-18')}_2.png`) });
      must(o.issuer_branch_id === VTEG && o.seller_branch_code === '00001' && label.includes(next), `issuer ${o.issuer_branch_id}, code ${o.seller_branch_code}, ${label}`);
      return { actual: `เปลี่ยนเป็น Vteg สำเร็จ แสดง ${label} และเลขสาขา 00001`, data: { ...seller(o), label } };
    });
    await check('ABB-09', 'เปลี่ยนผู้ออกแล้ว ABB ไม่ย้าย', async () => {
      const receipt = await receiptOf(page, HQ, L.S6.receipt);
      must(receipt.branch_id === HQ && receipt.abb_reference_code === L.S6.abb, 'ABB ถูกย้าย');
      return { actual: `${receipt.abb_reference_code} ยังอยู่สาขา HQ`, data: { branch: receipt.branch_id, abb: receipt.abb_reference_code, issuer: (await invoice(page, L.S6.id)).issuer_branch_id } };
    });
    const backToHq = await updateInvoice(page, L.S6.id, { issuer_branch_id: HQ });
    must(backToHq.status < 300, 'คืนผู้ออกของ draft S6 ไม่สำเร็จ');

    if (!done[tc('SNP-02')] || !done[tc('SNP-11')] || !done[tc('SNP-12')]) {
      const original = seller(await invoice(page, L.S2.id));
      await withSettings(page, (c) => { c.tax_legal_name = 'QA W4 ชื่อใหม่ชั่วคราว'; }, async () => {
        await check('SNP-02', 'แก้ชื่อนิติบุคคลแล้วใบเดิมไม่เปลี่ยน', async () => { const o = seller(await invoice(page, L.S2.id)); must(o.seller_name === original.seller_name, `ชื่อเปลี่ยนเป็น ${o.seller_name}`); return { actual: `ใบเดิมยังเป็น ${o.seller_name}`, data: { before: original, after: o } }; });
        await check('SNP-11', 'update ใบที่ออกเลขแล้วยังคง snapshot', async () => { const r = await updateInvoice(page, L.S2.id, { tax_note: 'QA W4 หลังเปลี่ยนชื่อร้าน' }); const o = seller(await invoice(page, L.S2.id)); must(r.status < 300 && o.seller_name === original.seller_name, `HTTP ${r.status}, ชื่อ ${o.seller_name}`); return { actual: `update สำเร็จ และยังเป็น ${o.seller_name}`, data: { status: r.status, after: o } }; });
        await check('SNP-12', 'draft ดึงข้อมูลผู้ขายล่าสุด', async () => { const o = seller(await invoice(page, L.S6.id)); must(o.seller_name === 'QA W4 ชื่อใหม่ชั่วคราว', `draft เป็น ${o.seller_name}`); return { actual: `draft แสดง ${o.seller_name}`, data: o }; });
      });
    }
    if (!done[tc('SNP-04')]) {
      const original = seller(await invoice(page, L.S2.id));
      await withSettings(page, (c) => { c.tax_id = '0999990000036'; }, async () => {
        await check('SNP-04', 'แก้เลขผู้เสียภาษีแล้วใบเดิมไม่เปลี่ยน', async () => { const o = seller(await invoice(page, L.S2.id)); must(o.seller_tax_id === original.seller_tax_id, `เลขเปลี่ยนเป็น ${o.seller_tax_id}`); return { actual: `ใบเดิมยังเป็น ${o.seller_tax_id}`, data: { before: original, after: o } }; });
      });
    }
    if (!done[tc('SNP-06')]) {
      const original = seller(await invoice(page, L.S2.id));
      await withSettings(page, (c) => { c.branches[0].tax_branch_code = '00002'; }, async () => {
        await check('SNP-06', 'แก้เลขสาขาแล้วใบเดิมไม่เปลี่ยน', async () => { const o = seller(await invoice(page, L.S2.id)); must(o.seller_branch_code === original.seller_branch_code, `เลขสาขาเปลี่ยนเป็น ${o.seller_branch_code}`); return { actual: `ใบเดิมยังเป็น ${o.seller_branch_code}`, data: { before: original, after: o } }; });
      });
    }
    await assertCfg1(page);
    console.log(JSON.stringify(Object.fromEntries(Object.entries(done).map(([k, v]: any) => [k, `${v.status}: ${v.actual}`])), null, 1));
  });
});

