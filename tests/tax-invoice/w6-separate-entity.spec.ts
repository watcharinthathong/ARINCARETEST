/**
 * W6 — นิติบุคคลแยก CFG-2 (ClickUp 14ynekyfepp)
 * รันเมื่อสั่ง W6_PHASE=pos|core|report ผลอยู่ใน docs/tax-invoice-discovery/w6/
 * ⚠️ core ออกเลข IV จริง 1 ใบจากบิล SR261123-114744244 โดยจดใน ledger จึงไม่ออกซ้ำ และคืน CFG-1 ใน finally
 * phase pos ต้องเปิด ABB ก่อนรัน และคืนค่าหลังรัน
 */
import { test, expect, Page, BrowserContext } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { LoginPage } from '../../pages/LoginPage.js';
import { PosRegisterPage } from '../../pages/PosRegisterPage.js';

const SLUG = 'Rms1aiDKlL';
const COMPANY = 1469;
const HQ = 1769;
const VTEG = 1770;
const BILL = 'SR261123-114744244';
const BILL_ABB = 'ABB2611000005';
const API = 'https://api-stg.arincare.com';
const OUT = path.resolve(process.env.REG_DIR ? `${process.env.REG_DIR}/w6` : 'docs/tax-invoice-discovery/w6');
const EV = path.resolve(process.env.REG_DIR ? `${process.env.REG_DIR}/evidence` : 'docs/tax-invoice-discovery/evidence');
const CHECKS = path.join(OUT, 'checks.json');
const LEDGER = path.join(OUT, 'ledger.json');
const SETTINGS = `${API}/v3/companies/${SLUG}/tax-invoice-settings`;
const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const HIDE = '.phpdebugbar,.phpdebugbar-openhandler,.phpdebugbar-openhandler-overlay{display:none!important}';
const NAME = 'Watcharin TestTest Co., Ltd.';
const TAX = '0999990000010';
const NAME2 = 'บริษัท ทดสอบสาขาแยก จำกัด';
const TAX2 = '0999990000028';
const VTEG_ADDR = '2556 Sukhumvit Rd';
const CFG1 = { tax_legal_name: NAME, tax_id: TAX, branches: [{ id: HQ, tax_branch_code: '00000', tax_legal_name: '', tax_id: '' }, { id: VTEG, tax_branch_code: '00001', tax_legal_name: '', tax_id: '' }] };
const CFG2 = { tax_legal_name: NAME, tax_id: TAX, branches: [{ id: HQ, tax_branch_code: '00000', tax_legal_name: '', tax_id: '' }, { id: VTEG, tax_branch_code: '00000', tax_legal_name: NAME2, tax_id: TAX2 }] };

test.use({ userAgent: UA, viewport: { width: 1440, height: 1000 } });
test.skip(!['pos', 'core', 'report'].includes(process.env.W6_PHASE ?? ''), 'ตั้ง W6_PHASE ก่อนรัน');

let token = '';
const h = () => ({ authorization: token, accept: 'application/json' });
const must = (ok: unknown, msg: string) => { if (!ok) throw new Error(msg); };
const readJson = (f: string): Record<string, any> => (fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : {});
const getJson = async (page: Page, url: string) => { const r = await page.request.get(`${API}${url}`, { headers: h() }); expect(r.status(), url).toBe(200); return r.json(); };
const invoice = (page: Page, id: number) => getJson(page, `/v2/companies/${COMPANY}/tax-invoice/${id}`);
const nextRef = async (page: Page, b: number) => (await getJson(page, `/v2/companies/${COMPANY}/branches/${b}/tax-invoice/reference-code/new`)).reference_code as string;
const refs = async (page: Page) => ({ hq: await nextRef(page, HQ), vteg: await nextRef(page, VTEG) });
const report = (page: Page, b: number) => getJson(page, `/v2/reports/sales/taxinvoice-summary/companies/${COMPANY}/branches/${b}?companies=${COMPANY}&branches=${b}&from_date=2026-11-01&to_date=2026-11-30&tax_status=&scope=`);
const rows = async (page: Page, b: number) => { const j = await report(page, b); return (Array.isArray(j.lists) ? j.lists : j.lists.data) as any[]; };
const seller = (o: any) => ({ id: o.id, reference_code: o.reference_code, status: o.status?.slug, branch_id: o.branch_id, issuer_branch_id: o.issuer_branch_id, seller_name: o.seller_name, seller_tax_id: o.seller_tax_id, seller_branch_code: o.seller_branch_code, seller_address: o.seller_address, net_amount: o.net_amount, vat_amount: o.vat_amount });

async function putSettings(page: Page, data: unknown) {
  const r = await page.request.put(SETTINGS, { headers: { ...h(), 'content-type': 'application/json' }, data });
  if (!r.ok()) throw new Error(`บันทึกค่าร้านไม่สำเร็จ HTTP ${r.status()}: ${(await r.text()).slice(0, 240)}`);
}
async function assertCfg(page: Page, expected: typeof CFG1) {
  const s = (await (await page.request.get(SETTINGS, { headers: h() })).json()).data;
  must(s.tax_legal_name === expected.tax_legal_name && s.tax_id === expected.tax_id, 'ค่าบริษัทไม่ตรง');
  for (const b of expected.branches) { const x = s.branches.find((y: any) => y.id === b.id); must(x.tax_branch_code === b.tax_branch_code && (x.tax_legal_name ?? '') === b.tax_legal_name && (x.tax_id ?? '') === b.tax_id, `ค่าสาขา ${b.id} ไม่ตรง`); }
}
async function post(page: Page, name: string, sale: number, issuer: number, status: number) {
  const values: Record<string, unknown> = {
    tax_invoice_id: 0, current_status_id: status, current_document_status: status, company_id: COMPANY, branch_id: sale, issuer_branch_id: issuer, customer_id: '', tax_fullname: name, tax_address: '', customer_tax_id: '0999990000036', customer_tax_branch: '',
    tax_contact_name: '', tax_mobile_number: '', tax_email: '', tax_project: '', tax_reference_code: '', tax_date: '2026-11-23', tax_due_date: '', employee_id: '', employee_name: 'QA W6', tax_note: '', company_note: '', vat_type: 'no_vat',
    total_amount: 0, net_amount: 0, discount_amount: 0, total_amount_after_discount: 0, total_amount_with_tax: 0, is_withhold: false, withhold_percent: 3, withhold_amount: 0, vat_amount: 0, remaining_amount: 0,
  };
  const r = await page.request.post(`${API}/v2/companies/${COMPANY}/tax-invoice`, { headers: h(), form: Object.fromEntries(Object.entries(values).map(([k, v]) => [`tax_invoice[${k}]`, String(v)])) });
  return { status: r.status(), body: await r.json().catch(() => ({})) };
}
function draftForm(o: any, overrides: Record<string, unknown>) {
  const net = Number(o.net_amount), vat = Number(o.vat_amount), discount = Number(o.discount_amount || 0);
  const base: Record<string, unknown> = {
    tax_invoice_id: o.id, company_id: COMPANY, branch_id: o.branch_id, issuer_branch_id: o.issuer_branch_id, current_status_id: o.current_status_id, current_document_status: o.current_document_status ?? 0, customer_id: o.customer_id ?? '', tax_fullname: o.tax_fullname ?? '', tax_address: o.tax_address ?? '', customer_tax_id: o.customer_tax_id ?? '', customer_tax_branch: o.customer_tax_branch ?? '',
    tax_contact_name: o.tax_contact_name ?? '', tax_mobile_number: o.tax_mobile_number ?? '', tax_email: o.tax_email ?? '', tax_project: o.tax_project ?? '', tax_reference_code: o.tax_reference_code ?? '', tax_date: String(o.tax_date ?? '').slice(0, 10), tax_due_date: '', employee_id: o.employee_id ?? '', employee_name: o.employee_name ?? '', tax_note: o.tax_note ?? '', company_note: o.company_note ?? '', vat_type: o.vat_type,
    total_amount: o.total_amount, net_amount: net, discount_amount: discount, total_amount_after_discount: net - discount - vat, total_amount_with_tax: net - discount, is_withhold: Boolean(o.is_withhold), withhold_percent: o.withhold_percent ?? 3, withhold_amount: o.withhold_amount ?? 0, vat_amount: vat, remaining_amount: o.remaining_amount ?? 0, ...overrides,
  };
  return Object.fromEntries(Object.entries(base).map(([k, v]) => [`tax_invoice[${k}]`, String(v ?? '')]));
}
async function issuerOptions(page: Page, scope: 'company' | 'branch') {
  if (scope === 'branch') await page.goto('/branches/LO6ri2vcZj', { waitUntil: 'networkidle' });
  await page.goto(scope === 'company' ? '/companies/tax-invoices/create' : '/branches/tax-invoices/create', { waitUntil: 'networkidle' });
  await page.addStyleTag({ content: HIDE });
  await page.waitForTimeout(800);
  const sale = page.locator('select:visible').nth(0);
  if (scope === 'company') await sale.selectOption(String(HQ));
  await page.waitForTimeout(600);
  return { sale: await sale.inputValue(), options: await page.locator('select:visible').nth(1).locator('option').evaluateAll((o) => o.map((x: any) => Number(x.value)).filter(Boolean)) };
}
async function receiptOf(page: Page) {
  const q = new URLSearchParams({ from_date: '2026-11-23', to_date: '2026-11-23', q: BILL, branch_id: String(VTEG), page: '1' });
  const j = await getJson(page, `/v2/companies/${SLUG}/sales-receipts-tax-invoice?${q}`);
  const row = j.data.find((x: any) => x.reference_code === BILL);
  must(row, `ไม่พบบิล ${BILL}`);
  return row;
}
async function createFromBill(page: Page) {
  await page.goto('/companies/tax-invoices/create', { waitUntil: 'networkidle' });
  await page.addStyleTag({ content: HIDE });
  const saleSelect = page.locator('select:visible').nth(0);
  const issuerSelect = page.locator('select:visible').nth(1);
  await saleSelect.selectOption(String(VTEG));
  await page.locator(':is(a, button):visible', { hasText: 'เลือกใบเสร็จรับเงิน' }).first().click();
  const modal = page.locator('.modal:visible').filter({ hasText: 'ค้นหาใบเสร็จ' }).last();
  await expect(modal).toBeVisible();
  await modal.locator('input.datepicker-from').evaluate((e: HTMLInputElement) => { e.value = '2026-11-01'; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); });
  await modal.locator('input[placeholder*="ค้นหาจากเลขที่ใบเสร็จ"]').fill(BILL);
  const search = page.waitForResponse((r) => r.url().includes('/sales-receipts-tax-invoice?'));
  await modal.getByRole('button', { name: 'ค้นหา' }).click();
  await search;
  const row = modal.locator('tbody tr', { hasText: BILL }).first();
  await expect(row).toBeVisible();
  const detail = page.waitForResponse((r) => r.url().includes('/sales-receipts-tax-invoice-detail'));
  await row.getByRole('button', { name: 'เลือก' }).click();
  await detail;
  await page.waitForTimeout(800);
  await issuerSelect.selectOption(String(VTEG));
  await page.locator('input[placeholder="วันที่"]:visible').evaluate((e: HTMLInputElement) => { e.value = '2026-11-23'; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); });
  const buyer = page.locator('input[placeholder="ลูกค้า / ผู้ซื้อ"]:visible');
  if (!(await buyer.inputValue())) await buyer.fill('QA W6 ผู้ซื้อทดสอบ');
  const buyerTax = page.locator('input[placeholder="เลขประจำตัวผู้เสียภาษี"]:visible');
  if (!(await buyerTax.inputValue())) await buyerTax.fill('0999990000036');
  await page.waitForTimeout(500);
  await page.screenshot({ path: path.join(OUT, 'create-form.png'), fullPage: true });
  const saved = page.waitForResponse((r) => r.request().method() === 'POST' && /\/tax-invoice$/.test(new URL(r.url()).pathname));
  await page.locator('button:visible').filter({ hasText: /^\s*บันทึก\s*$/ }).last().click();
  const res = await saved;
  must(res.status() < 300, `สร้างใบไม่สำเร็จ HTTP ${res.status()}: ${(await res.text()).slice(0, 260)}`);
  await expect.poll(async () => (await receiptOf(page)).tax_invoice_id).toBeTruthy();
  return Number((await receiptOf(page)).tax_invoice_id);
}
async function printInvoice(page: Page, id: number, file: string) {
  for (let n = 1; n <= 4; n++) {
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
    await page.waitForTimeout(400);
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
async function slip(page: Page, context: BrowserContext, file: string) {
  await page.locator('button:has-text("รายการบิล"), a:has-text("รายการบิล")').first().click();
  const row = page.locator('tr', { hasText: BILL }).first();
  await expect(row).toBeVisible({ timeout: 15_000 });
  const [s] = await Promise.all([context.waitForEvent('page'), row.locator('.fa-print').click()]);
  await s.waitForLoadState();
  await expect(s.locator('body')).toContainText(BILL);
  const text = await s.locator('body').innerText();
  await s.screenshot({ path: file, fullPage: true });
  await s.close();
  return text;
}
async function card(page: Page, id: string, n: number, title: string, data: unknown) {
  const p = await page.context().newPage();
  await p.setViewportSize({ width: 980, height: 620 });
  const body = JSON.stringify(data, null, 2).replace(/&/g, '&amp;').replace(/</g, '&lt;');
  await p.setContent(`<meta charset="utf-8"><body style="margin:0;background:#fff;color:#1f2933;font:15px Tahoma,sans-serif"><div style="background:#1F4E78;color:#fff;padding:12px 16px;font-weight:bold">TC-TAX-${id}: ${title}</div><pre style="padding:16px;margin:0;font:13px/1.4 Menlo,monospace;white-space:pre-wrap">${body}</pre></body>`);
  await p.screenshot({ path: path.join(EV, `TC-TAX-${id}_${n}.png`), fullPage: true });
  await p.close();
}

test('W6 นิติบุคคลแยก', async ({ page, context }) => {
  test.setTimeout(900_000);
  const phase = process.env.W6_PHASE!;
  fs.mkdirSync(OUT, { recursive: true });
  page.on('request', (r) => { const a = r.headers().authorization; if (a && r.url().startsWith(API)) token = a; });
  const login = new LoginPage(page);
  await login.goto();
  await login.login(process.env.TEST_USERNAME!, process.env.TEST_PASSWORD!);
  await page.goto(`/companies/${SLUG}`, { waitUntil: 'networkidle' });
  await expect(page).toHaveTitle(/Watcharin TestTest/);
  await page.goto('/companies/tax-invoices/create', { waitUntil: 'networkidle' });
  await expect.poll(() => token).not.toBe('');
  await assertCfg(page, CFG1);

  const done = readJson(CHECKS);
  const check = async (id: string, title: string, fn: () => Promise<{ actual: string; data: unknown; note?: string }>) => {
    const key = `TC-TAX-${id}`;
    if (done[key]) return;
    try {
      const r = await fn();
      await card(page, id, 1, title, r.data);
      done[key] = { status: 'Pass', actual: r.actual, note: r.note ?? 'W6 2026-11-23' };
    } catch (e: any) {
      const msg = String(e.message).slice(0, 600);
      await card(page, id, 1, `${title} (ไม่ผ่าน)`, { error: msg }).catch(() => {});
      done[key] = { status: 'Fail', actual: msg, note: 'W6 2026-11-23' };
    }
    fs.writeFileSync(CHECKS, JSON.stringify(done, null, 2));
  };

  try {
    await putSettings(page, CFG2);
    await assertCfg(page, CFG2);

    if (phase === 'pos') {
      const file = path.join(EV, 'TC-TAX-POS-03_2.png');
      const posPage = await context.newPage();
      const pos = new PosRegisterPage(posPage);
      await pos.goto();
      await pos.loginToPos({ company: 'Watcharin TestTest', branch: 'Vteg company' });
      const text = await slip(posPage, context, file);
      await posPage.close();
      for (const id of ['POS-07', 'POS-09']) fs.copyFileSync(file, path.join(EV, `TC-TAX-${id}_2.png`));
      const data = { bill: BILL, text: text.slice(0, 420) };
      await check('POS-03', 'สลิปนิติบุคคลแยกแสดงเลขสาขาของสาขานั้น', async () => { must(text.includes(TAX2), 'สลิปไม่แสดงเลขนิติบุคคลแยก'); must(/(?<!\d)00000(?!\d)/.test(text), 'สลิปแสดง 0999990000028 แต่ไม่แสดงเลขสาขา 00000 (BUG-TAX-05)'); return { actual: 'สลิปแสดงเลขสาขา 00000 คู่กับ 0999990000028', data }; });
      await check('POS-07', 'สลิปใช้เลขของสาขาเมื่อสาขามีเลข', async () => { must(text.includes(TAX2) && !text.includes(TAX), 'เลขผู้เสียภาษีบนสลิปไม่ถูกต้อง'); return { actual: 'สลิปแสดง 0999990000028 และไม่แสดงเลขบริษัท', data }; });
      await check('POS-09', 'ชื่อบนสลิปยังเป็นชื่อร้าน', async () => { must(text.trim().startsWith('Watcharin TestTest') && !text.includes(NAME2) && !text.includes(NAME), 'ชื่อบนสลิปไม่ใช่ชื่อร้าน'); return { actual: 'สลิปใช้ชื่อร้าน Watcharin TestTest และไม่แสดงชื่อนิติบุคคล', data }; });
    }

    if (phase === 'core') {
      const before = await refs(page);
      const company = await issuerOptions(page, 'company');
      await page.screenshot({ path: path.join(EV, 'TC-TAX-ISS-04_2.png') });
      const branch = await issuerOptions(page, 'branch');
      await page.screenshot({ path: path.join(EV, 'TC-TAX-ISS-08_2.png') });
      const reject = async (id: string, title: string, sale: number, issuer: number, extra: unknown) => check(id, title, async () => {
        const r = await post(page, 'QA W6 ไม่ควรถูกสร้าง', sale, issuer, 0);
        const stray = [...(await rows(page, HQ)), ...(await rows(page, VTEG))].filter((x) => x.tax_fullname === 'QA W6 ไม่ควรถูกสร้าง');
        const after = await refs(page);
        const message = (r.body?.validation?.issuer_branch_id ?? []).join(' ');
        must(r.status === 422 && !stray.length && JSON.stringify(after) === JSON.stringify(before), `HTTP ${r.status} / ใบค้าง ${stray.length} / ${message}`);
        return { actual: `HTTP 422: ${message} / ไม่สร้างใบและเลข IV ไม่เปลี่ยน`, data: { status: r.status, message, extra, before, after } };
      });
      await reject('ISS-10', 'ปฏิเสธผู้ออกข้ามนิติบุคคล', HQ, VTEG, null);
      await reject('ISS-11', 'ปฏิเสธผู้ออกข้ามนิติบุคคลอีกทิศทาง', VTEG, HQ, null);
      await reject('ISS-04', 'หน้าบริษัท: ห้ามออกข้ามนิติบุคคล', HQ, VTEG, { dropdown: company });
      await reject('ISS-08', 'หน้าสาขา: ห้ามออกข้ามนิติบุคคล', HQ, VTEG, { dropdown: branch });
      for (const [id, x] of [['ISS-04', company], ['ISS-08', branch]] as const) {
        if (done[`TC-TAX-${id}`].status === 'Pass') done[`TC-TAX-${id}`].actual += x.options.includes(VTEG) ? ' / dropdown ยังแสดง Vteg แต่บันทึกไม่ได้' : ` / dropdown แสดงเฉพาะ ${x.options.join(',')}`;
      }
      fs.writeFileSync(CHECKS, JSON.stringify(done, null, 2));

      const L = readJson(LEDGER);
      await check('ISS-17', 'update ห้ามเปลี่ยนเป็นผู้ออกข้ามนิติบุคคล', async () => {
        const NAME_17 = 'QA W6 ISS-17';
        let row = (await rows(page, HQ)).find((x) => x.tax_fullname === NAME_17);
        if (!row) { const c = await post(page, NAME_17, HQ, HQ, 1); must(c.status < 300, `สร้างใบร่างไม่สำเร็จ HTTP ${c.status}`); row = (await rows(page, HQ)).find((x) => x.tax_fullname === NAME_17); }
        must(row, 'ไม่พบใบร่าง ISS-17');
        L.iss17 = row.id; fs.writeFileSync(LEDGER, JSON.stringify(L, null, 2));
        const o = await invoice(page, row.id);
        const r = await page.request.put(`${API}/v2/companies/${COMPANY}/tax-invoice`, { headers: h(), form: draftForm(o, { issuer_branch_id: VTEG }) });
        const body = await r.json().catch(() => ({}));
        const after = await invoice(page, row.id);
        must(r.status() === 422 && after.issuer_branch_id === HQ, `HTTP ${r.status()} / issuer ${after.issuer_branch_id}`);
        return { actual: `HTTP 422 และ issuer ยังเป็น ${HQ}`, data: { id: row.id, status: r.status(), validation: body.validation, issuer: after.issuer_branch_id }, note: `สร้างใบร่างยอด 0 บาท id ${row.id} ไม่ออกเลข IV` };
      });

      if (!L.main) {
        const rec = await receiptOf(page);
        const used = [...(await rows(page, HQ)), ...(await rows(page, VTEG))].filter((x) => x.tax_reference_code === BILL);
        must(!rec.tax_invoice_id && !used.length && rec.abb_reference_code === BILL_ABB, `STOP บิล ${BILL} ถูกใช้แล้ว`);
        const next = await nextRef(page, VTEG);
        const id = await createFromBill(page);
        L.main = { id, next };
        fs.writeFileSync(LEDGER, JSON.stringify(L, null, 2));
      }
      let o = await invoice(page, L.main.id);
      if (!o.reference_code) {
        must(o.tax_reference_code === BILL && o.branch_id === VTEG && o.issuer_branch_id === VTEG && (await nextRef(page, VTEG)) === L.main.next, `STOP ใบ ${L.main.id} ไม่พร้อมออกเลข`);
        const put = await page.request.put(`${API}/v2/companies/${COMPANY}/tax-invoice/${L.main.id}/put-status`, { headers: h(), form: { employee_id: String(o.employee_id), employee_name: o.employee_name ?? '', note: 'QA W6', action: 'ISSUE_INVOICE' } });
        must(put.status() === 200, `ออกเลขไม่สำเร็จ HTTP ${put.status()}`);
        o = await invoice(page, L.main.id);
      }
      L.main.state = seller(o); fs.writeFileSync(LEDGER, JSON.stringify(L, null, 2));
      await check('SNP-10', 'snapshot ใช้นิติบุคคลแยก', async () => {
        must(o.reference_code === L.main.next && o.branch_id === VTEG && o.issuer_branch_id === VTEG && o.seller_name === NAME2 && o.seller_tax_id === TAX2 && o.seller_branch_code === '00000' && String(o.seller_address).includes(VTEG_ADDR), `ผลไม่ตรง: ${JSON.stringify(seller(o))}`);
        return { actual: `${o.reference_code}: ${o.seller_name}, ${o.seller_tax_id}, ${o.seller_branch_code} และที่อยู่ Vteg`, data: seller(o), note: `ออกเลขจริงจากบิล ${BILL}` };
      });
      const text = await printInvoice(page, L.main.id, 'TC-TAX-PRT-03_2.png');
      fs.copyFileSync(path.join(EV, 'TC-TAX-PRT-03_2.png'), path.join(EV, 'TC-TAX-PRT-08_2.png'));
      await check('PRT-03', 'ใบนิติบุคคลแยกแสดงผู้ขายครบ', async () => { must(text.includes(NAME2) && text.includes(TAX2) && text.includes('สำนักงานใหญ่') && text.includes(VTEG_ADDR) && !text.includes(TAX), `ใบพิมพ์ไม่ครบ: ${text.slice(0, 260)}`); return { actual: `${NAME2}, ${TAX2}, สำนักงานใหญ่ และที่อยู่ Vteg`, data: { text: text.slice(0, 420) } }; });
      await check('PRT-08', 'ภาษาไทยในใบพิมพ์ไม่เพี้ยน', async () => { must(text.includes(NAME2) && !/�|\?\?\?/.test(text), 'พบอักขระเพี้ยน'); return { actual: `ข้อความไทยในใบพิมพ์ตรงกับ ${NAME2} และไม่พบอักขระเพี้ยน`, data: { name: NAME2 } }; });
    }

    if (phase === 'report') {
      const out: Record<string, any> = {};
      await page.goto('/companies/reports/sales?report=taxInvoiceSummary', { waitUntil: 'networkidle' });
      await page.addStyleTag({ content: HIDE });
      const dates = page.locator('input.hasDatepicker:visible');
      for (const [i, v] of [[0, '2026-11-01'], [1, '2026-11-30']] as const) await dates.nth(i).evaluate((e: HTMLInputElement, x) => { e.value = x; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); (window as any).$?.(e).trigger('change'); }, v);
      const scope = page.getByLabel('รวมทุกสาขาที่ใช้เลขผู้เสียภาษีเดียวกัน');
      for (const [label, branch] of [['hq', 'สำนักงานใหญ่'], ['vteg', 'Vteg company']] as const) {
        for (const merged of [false, true]) {
          await page.locator('select:visible').nth(1).selectOption({ label: branch });
          await page.waitForTimeout(400);
          await scope.setChecked(merged);
          const wait = page.waitForResponse((r) => r.url().includes('/taxinvoice-summary/') && r.url().includes('from_date=2026-11-01'));
          await page.locator('#search-btn').click();
          const res = await wait;
          const j = await res.json();
          await page.waitForTimeout(1200);
          await page.screenshot({ path: path.join(OUT, `report-${label}-${merged ? 'merged' : 'branch'}.png`), fullPage: true });
          const l = (Array.isArray(j.lists) ? j.lists : j.lists.data) as any[];
          const r = j.report ?? {};
          out[`${label}-${merged ? 'merged' : 'branch'}`] = { url: res.url().replace(API, ''), total_amount: r.total_amount, total_vat_amount: r.total_vat_amount, rows: l.map((x) => ({ id: x.id, ref: x.reference_code, status: x.tax_invoice_statuses_name, issuer: x.issuer_branch_id, sale: x.branch_id, tax: x.seller_tax_id, net: x.net_amount, vat: x.vat_amount })) };
        }
      }
      fs.writeFileSync(path.join(OUT, 'report-scope.json'), JSON.stringify(out, null, 1));
    }
  } finally {
    await putSettings(page, CFG1);
    await assertCfg(page, CFG1);
  }
});
