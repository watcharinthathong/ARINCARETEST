/**
 * รีเทส BUG-TAX-01..10, 12..14 หลัง Dev แก้ (ClickUp FIX-1 14ynekymqyf) — BUG-11 won't fix
 * รันเมื่อสั่ง R1_PHASE=probe|... ผลอยู่ใน docs/tax-invoice-discovery/retest/ รูปอยู่ใน evidence/retest/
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
const API = 'https://api-stg.arincare.com';
const OUT = path.resolve('docs/tax-invoice-discovery/retest');
const EV = path.resolve('docs/tax-invoice-discovery/evidence/retest');
const SETTINGS = `${API}/v3/companies/${SLUG}/tax-invoice-settings`;
const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const TODAY = process.env.R1_TODAY ?? '2026-12-04';

test.use({ userAgent: UA, viewport: { width: 1440, height: 1000 } });
const PHASE = process.env.R1_PHASE ?? '';
/** ประกาศเทสของ phase นั้น — phase อื่นเป็น test.skip จึงไม่เปิดเบราว์เซอร์ */
const phase = (p: string) => (PHASE === p ? test : test.skip);
test.skip(!['probe', 'deploy', 'b1', 'b2', 'b3', 'rpt', 'b4', 'fix1736', 'chk1739', 'cards15', 'rptstatus', 'confirm15', 'b5', 'buttons', 'b6a', 'b6b', 'bug17', 'bills', 'regb', 'reg2', 'reg3', 'iss06', 'posbills', 'fix2', 'fix2rpt', 'fix2msg'].includes(PHASE), 'ตั้ง R1_PHASE ก่อนรัน');

let token = '';
const h = () => ({ authorization: token, accept: 'application/json' });
const getJson = async (page: Page, url: string) => { const r = await page.request.get(`${API}${url}`, { headers: h() }); expect(r.status(), url).toBe(200); return r.json(); };
const list = (j: any) => (Array.isArray(j.lists) ? j.lists : j.lists?.data ?? j.data ?? []) as any[];
const invoice = (page: Page, id: number) => getJson(page, `/v2/companies/${COMPANY}/tax-invoice/${id}`);
const nextRef = async (page: Page, b: number) => (await getJson(page, `/v2/companies/${COMPANY}/branches/${b}/tax-invoice/reference-code/new`)).reference_code as string;
const taxReport = (page: Page, b: number, from: string, to: string, scope = '') => getJson(page, `/v2/reports/sales/taxinvoice-summary/companies/${COMPANY}/branches/${b}?companies=${COMPANY}&branches=${b}&from_date=${from}&to_date=${to}&tax_status=&scope=${scope}`);
const abbReport = (page: Page, b: number, from: string, to: string) => getJson(page, `/v2/reports/sales/abb-summary/companies/${COMPANY}/branches/${b}?companies=${COMPANY}&branches=${b}&from_date=${from}&to_date=${to}&status_id=`);
const short = (o: any) => ({ id: o.id, ref: o.reference_code, status: o.status?.slug, sid: o.current_status_id, branch: o.branch_id, issuer: o.issuer_branch_id, bill: o.tax_reference_code, abb: o.abb_reference_code, name: o.seller_name, tax: o.seller_tax_id, code: o.seller_branch_code });

async function enter(page: Page) {
  fs.mkdirSync(OUT, { recursive: true });
  fs.mkdirSync(EV, { recursive: true });
  page.on('request', (r) => { const a = r.headers().authorization; if (a && r.url().startsWith(API)) token = a; });
  const login = new LoginPage(page);
  await login.goto();
  await login.login(process.env.TEST_USERNAME!, process.env.TEST_PASSWORD!);
  await page.goto(`/companies/${SLUG}`, { waitUntil: 'networkidle' });
  await expect(page).toHaveTitle(/Watcharin TestTest/);
  await page.goto('/companies/tax-invoices', { waitUntil: 'networkidle' });
  await expect.poll(() => token).not.toBe('');
}

phase('probe')('R1 probe (อ่านอย่างเดียว)', async ({ page }) => {
  test.setTimeout(300_000);
  await enter(page);
  const out: Record<string, any> = {};
  out.settings = (await (await page.request.get(SETTINGS, { headers: h() })).json()).data;
  out.next = { hq: await nextRef(page, HQ), vteg: await nextRef(page, VTEG) };
  out.invoices = [];
  for (const id of [1701, 1702, 1703, 1704, 1705, 1706, 1707, 1708, 1709, 1710, 1711, 1712, 1713, 1714, 1715, 1716, 1717, 1718, 1719, 1720, 1721, 1722, 1723, 1724, 1725, 1726, 1727, 1728, 1729, 1730]) {
    const r = await page.request.get(`${API}/v2/companies/${COMPANY}/tax-invoice/${id}`, { headers: h() });
    out.invoices.push(r.ok() ? short(await r.json()) : { id, http: r.status() });
  }
  out.bills = {};
  for (const b of [HQ, VTEG]) {
    const q = new URLSearchParams({ from_date: '2024-01-01', to_date: TODAY, q: '', branch_id: String(b), page: '1' });
    const j = await getJson(page, `/v2/companies/${SLUG}/sales-receipts-tax-invoice?${q}`);
    out.bills[b] = { total: j.total ?? j.meta?.total, rows: (j.data ?? []).map((x: any) => ({ ref: x.reference_code, date: x.created_at ?? x.receipt_date, abb: x.abb_reference_code ?? x.abb, tax_invoice_id: x.tax_invoice_id, net: x.net_amount, keys: undefined })), sampleKeys: Object.keys(j.data?.[0] ?? {}) };
  }
  out.taxReport = {};
  for (const b of [HQ, VTEG]) {
    const j = await taxReport(page, b, '2026-11-01', '2026-11-30');
    out.taxReport[b] = { report: j.report, rows: list(j).map((x) => ({ id: x.id, ref: x.reference_code, sid: x.current_status_id, st: x.tax_invoice_statuses_name, total: x.total_amount, vat: x.vat_amount, issuer: x.issuer_branch_name, abb: x.abb_reference_code })), keys: Object.keys(list(j)[0] ?? {}) };
  }
  const merged = await taxReport(page, HQ, '2026-11-01', '2026-11-30', 'tax_id');
  out.mergedReport = { report: merged.report, rows: list(merged).map((x) => ({ id: x.id, ref: x.reference_code, issuer: x.issuer_branch_name, branch: x.branch_id })) };
  out.abbApr = list(await abbReport(page, HQ, '2026-04-01', '2026-04-30')).map((x) => ({ ref: x.reference_code, status: x.status_name ?? x.status_id }));
  out.abbNov = {};
  for (const b of [HQ, VTEG]) out.abbNov[b] = list(await abbReport(page, b, '2026-11-01', '2026-11-30')).map((x) => x.reference_code);
  fs.writeFileSync(path.join(OUT, 'probe.json'), JSON.stringify(out, null, 2));
});

function invoiceForm(o: any, overrides: Record<string, unknown> = {}) {
  const discount = Number(o.discount_amount || 0);
  const net = Number(o.net_amount);
  const vat = Number(o.vat_amount);
  const base: Record<string, unknown> = {
    tax_invoice_id: o.id, company_id: COMPANY, branch_id: o.branch_id, issuer_branch_id: o.issuer_branch_id, current_status_id: o.current_status_id, current_document_status: o.current_document_status ?? 0,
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
const post = async (page: Page, form: Record<string, string>) => { const r = await page.request.post(`${API}/v2/companies/${COMPANY}/tax-invoice`, { headers: h(), form }); return { status: r.status(), body: await r.text() }; };
const billInvoices = async (page: Page, bill: string) => { const out: any[] = []; for (const b of [HQ, VTEG]) out.push(...list(await taxReport(page, b, '2024-01-01', TODAY)).filter((x) => x.tax_reference_code === bill).map((x) => x.id)); return out; };

phase('deploy')('R1 deploy check (ไม่เขียนข้อมูลถ้าระบบทำงานถูก)', async ({ page }) => {
  test.setTimeout(300_000);
  await enter(page);
  const out: Record<string, any> = {};
  const prev = fs.existsSync(path.join(OUT, 'deploy.json')) ? JSON.parse(fs.readFileSync(path.join(OUT, 'deploy.json'), 'utf8')) : {};
  const o = await invoice(page, 1703);
  const before = await billInvoices(page, o.tax_reference_code);
  if (prev.dup) { out.dup = prev.dup; } else if (before.length > 2) { out.dup = { skipped: 'รอบแรกสร้างใบเพิ่มแล้ว', before }; } else {
  out.dup = await post(page, invoiceForm(o, { tax_invoice_id: 0, current_status_id: 0, current_document_status: 1, tax_note: 'QA R1 deploy check' }));
  out.dup.body = out.dup.body.slice(0, 600);
  out.dup.before = before; out.dup.after = await billInvoices(page, o.tax_reference_code);
  }
  fs.writeFileSync(path.join(OUT, 'deploy.json'), JSON.stringify(out, null, 2));
  await page.goto(`/companies/${SLUG}/edit?tab=general`, { waitUntil: 'networkidle' });
  await page.locator('a[href="#tax_invoice"]').first().click({ force: true });
  await page.locator('#input-tax_invoice_tax_id').waitFor();
  await page.waitForTimeout(1500);
  const pane = page.locator('#input-tax_invoice_tax_id').locator('xpath=ancestor::*[.//button[contains(.,"บันทึก")]][1]');
  out.taxInputs = await pane.locator('input').evaluateAll((e) => e.map((x: any) => ({ id: x.id, name: x.name, maxlength: x.getAttribute('maxlength'), value: x.value })));
  out.statusText = (await pane.innerText()).slice(0, 1500);
  await pane.screenshot({ path: path.join(EV, `deploy-settings-${TODAY}.png`) });
  await page.goto('/companies/reports/sales?report=taxInvoiceSummary', { waitUntil: 'networkidle' });
  await page.locator('#search-btn').click();
  await page.waitForTimeout(2000);
  out.reportHeaders = await page.locator('table th').allInnerTexts();
  out.reportRows = (await page.locator('table').first().locator('tbody tr').allInnerTexts()).slice(0, 5);
  await page.screenshot({ path: path.join(EV, `deploy-report-${TODAY}.png`), fullPage: false });
  fs.writeFileSync(path.join(OUT, 'deploy.json'), JSON.stringify(out, null, 2));
});

// ── ชุดที่ 1: BUG-04 ส่งพร้อมกัน, BUG-13 ออกเลขรัว, BUG-12/14 ยกเลิกแล้วออกใหม่ใช้ ABB เดิม ──
const HIDE = '.phpdebugbar,.phpdebugbar-openhandler,.phpdebugbar-openhandler-overlay{display:none!important}';
const must = (ok: unknown, msg: string) => { if (!ok) throw new Error(msg); };
const B1 = { con: 'SR261130-091824273', abb: 'SR261130-155645894', abbRef: 'ABB2611000011' };
const LEDGER = path.join(OUT, 'b1-ledger.json');

async function captureForm(page: Page, bill: string) {
  await page.goto('/companies/tax-invoices/create', { waitUntil: 'networkidle' });
  await page.addStyleTag({ content: HIDE });
  await page.locator('select:visible').nth(0).selectOption(String(HQ));
  await page.locator(':is(a, button):visible', { hasText: 'เลือกใบเสร็จรับเงิน' }).first().click();
  const modal = page.locator('.modal:visible').filter({ hasText: 'ค้นหาใบเสร็จ' }).last();
  await expect(modal).toBeVisible();
  await modal.locator('input.datepicker-from').evaluate((e: HTMLInputElement) => { e.value = '2024-01-01'; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); });
  await modal.locator('input[placeholder*="ค้นหาจากเลขที่ใบเสร็จ"]').fill(bill);
  const search = page.waitForResponse((r) => r.url().includes('/sales-receipts-tax-invoice?'));
  await modal.getByRole('button', { name: 'ค้นหา' }).click();
  await search;
  const row = modal.locator('tbody tr', { hasText: bill }).first();
  await expect(row).toBeVisible();
  const detail = page.waitForResponse((r) => r.url().includes('/sales-receipts-tax-invoice-detail'));
  await row.getByRole('button', { name: 'เลือก' }).click();
  await detail;
  await page.waitForTimeout(700);
  await page.locator('select:visible').nth(1).selectOption(String(HQ));
  await page.locator('input[placeholder="วันที่"]:visible').evaluate((e: HTMLInputElement, d) => { e.value = d; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); }, TODAY);
  const buyer = page.locator('input[placeholder="ลูกค้า / ผู้ซื้อ"]:visible');
  if (!(await buyer.inputValue())) await buyer.fill('QA R1 ผู้ซื้อทดสอบ');
  const buyerTax = page.locator('input[placeholder="เลขประจำตัวผู้เสียภาษี"]:visible');
  if (!(await buyerTax.inputValue())) await buyerTax.fill('0999990000036');
  await page.waitForTimeout(400);
  let body = '', type = '';
  const url = `${API}/v2/companies/${COMPANY}/tax-invoice`;
  const handler = async (route: any) => { const r = route.request(); if (r.method() !== 'POST') return route.continue(); body = r.postData() ?? ''; type = r.headers()['content-type'] ?? ''; await route.abort(); };
  await page.route(url, handler);
  await page.locator('button:visible').filter({ hasText: /^\s*บันทึก\s*$/ }).last().click();
  await expect.poll(() => body).not.toBe('');
  await page.unroute(url, handler);
  return { body, type };
}
const send = async (page: Page, f: { body: string; type: string }) => { const r = await page.request.post(`${API}/v2/companies/${COMPANY}/tax-invoice`, { headers: { ...h(), 'content-type': f.type }, data: f.body }); return { status: r.status(), body: (await r.text()).slice(0, 400) }; };
const putStatus = async (page: Page, id: number, action: string, note: string) => {
  const o = await invoice(page, id);
  const r = await page.request.put(`${API}/v2/companies/${COMPANY}/tax-invoice/${id}/put-status`, { headers: h(), form: { employee_id: String(o.employee_id), employee_name: o.employee_name ?? '', note, action } });
  return { status: r.status(), body: (await r.text()).slice(0, 300) };
};
const rowsOf = async (page: Page, bill: string) => { const out: any[] = []; for (const b of [HQ, VTEG]) out.push(...list(await taxReport(page, b, '2024-01-01', TODAY)).filter((x) => x.tax_reference_code === bill)); return out.map((x) => ({ id: x.id, ref: x.reference_code, st: x.tax_invoice_statuses_name, sid: x.current_status_id, abb: x.abb_reference_code })); };
const abbNov = async (page: Page) => list(await abbReport(page, HQ, '2026-11-01', '2026-11-30')).map((x) => x.reference_code as string);
const unescape = (t: string) => t.replace(/\\u([0-9a-f]{4})/gi, (_, c) => String.fromCharCode(parseInt(c, 16)));

async function card(page: Page, name: string, title: string, data: unknown) {
  const p = await page.context().newPage();
  await p.setViewportSize({ width: 980, height: 620 });
  const body = unescape(JSON.stringify(data, null, 2)).replace(/&/g, '&amp;').replace(/</g, '&lt;');
  await p.setContent(`<meta charset="utf-8"><body style="margin:0;background:#fff;color:#1f2933;font:15px Tahoma,sans-serif"><div style="background:#1F4E78;color:#fff;padding:12px 16px;font-weight:bold">${title}</div><pre style="padding:16px;margin:0;font:13px/1.4 Menlo,monospace;white-space:pre-wrap">${body}</pre></body>`);
  await p.screenshot({ path: path.join(EV, `${name}.png`), fullPage: true });
  await p.close();
}

phase('b1')('R1 ชุดที่ 1 วงจรใบ + ABB', async ({ page }) => {
  test.setTimeout(900_000);
  await enter(page);
  const L: Record<string, any> = fs.existsSync(LEDGER) ? JSON.parse(fs.readFileSync(LEDGER, 'utf8')) : {};
  const save = () => fs.writeFileSync(LEDGER, JSON.stringify(L, null, 2));

  // BUG-04: ส่งบันทึกบิลเดียวกันพร้อมกัน 3 คำขอ
  if (!L.bug04) {
    must((await rowsOf(page, B1.con)).length === 0, `STOP บิล ${B1.con} มีใบอยู่แล้ว`);
    const f = await captureForm(page, B1.con);
    const res = await Promise.all([send(page, f), send(page, f), send(page, f)]);
    const rows = await rowsOf(page, B1.con);
    L.bug04 = { bill: B1.con, statuses: res.map((r) => r.status), rejected: res.filter((r) => r.status !== 200).map((r) => unescape(r.body)), rows, pass: rows.length === 1 && res.filter((r) => r.status === 200).length === 1 && res.every((r) => r.status < 500) };
    save();
    const again = await send(page, f);
    L.bug04.resendAfterDraft = { status: again.status, body: unescape(again.body), rows: (await rowsOf(page, B1.con)).length };
    L.bug04.pass &&= again.status === 422 && L.bug04.resendAfterDraft.rows === 1;
    save();
    await card(page, 'R1-BUG-TAX-04', 'BUG-TAX-04 รีเทส 03/12: ส่งบันทึกบิลเดียวกันพร้อมกัน 3 คำขอ + ส่งซ้ำหลังมีใบร่าง', L.bug04);
  }

  // BUG-13: ออกเลขใบร่างจาก BUG-04 พร้อมกัน 5 คำขอ
  if (!L.bug13 && L.bug04?.rows?.length === 1) {
    const id = L.bug04.rows[0].id;
    const o = await invoice(page, id);
    must(!o.reference_code, `ใบ ${id} ออกเลขแล้ว`);
    const before = await nextRef(page, HQ);
    const res = await Promise.all(Array.from({ length: 5 }, () => putStatus(page, id, 'ISSUE_INVOICE', 'QA R1 BUG-13')));
    const after = await invoice(page, id);
    const next = await nextRef(page, HQ);
    L.bug13 = { id, statuses: res.map((r) => r.status), rejected: [...new Set(res.filter((r) => r.status !== 200).map((r) => unescape(r.body)))], ref: after.reference_code, status: after.status?.slug, before, next, histories: (after.histories ?? after.tax_invoice_histories ?? []).map((x: any) => ({ st: x.status?.slug ?? x.status_id ?? x.tax_invoice_status_id, at: x.created_at })) };
    L.bug13.pass = res.filter((r) => r.status === 200).length === 1 && res.every((r) => r.status < 500) && after.reference_code === before && after.status?.slug === 'INVOICE_ISSUED' && Number(next.slice(-4)) === Number(before.slice(-4)) + 1;
    save();
    await card(page, 'R1-BUG-TAX-13', 'BUG-TAX-13 รีเทส 03/12: ออกเลขใบเดียวกันพร้อมกัน 5 คำขอ', L.bug13);
  }

  // BUG-12/14: ออกใบ → ยกเลิก (ABB ต้องกลับเข้ารายงาน) → ออกใหม่ (ต้องใช้ ABB เดิม)
  if (!L.bug14) {
    must((await rowsOf(page, B1.abb)).length === 0, `STOP บิล ${B1.abb} มีใบอยู่แล้ว`);
    const abb0 = await abbNov(page);
    const r = await send(page, await captureForm(page, B1.abb));
    must(r.status === 200, `สร้างใบไม่สำเร็จ ${r.status} ${unescape(r.body)}`);
    const [first] = await rowsOf(page, B1.abb);
    L.bug14 = { bill: B1.abb, abbOfBill: B1.abbRef, abbInReportBefore: abb0.includes(B1.abbRef), first: first.id };
    save();
    L.bug14.issue = (await putStatus(page, first.id, 'ISSUE_INVOICE', 'QA R1 BUG-14 ออกเลข')).status;
    const issued = await invoice(page, first.id);
    L.bug14.issued = { ref: issued.reference_code, abb: issued.abb_reference_code, abbInReport: (await abbNov(page)).includes(B1.abbRef) };
    save();
    L.bug14.cancel = (await putStatus(page, first.id, 'CANCEL', 'QA R1 BUG-14 ยกเลิก')).status;
    const abb1 = await abbNov(page);
    L.bug14.afterCancel = { status: (await invoice(page, first.id)).status?.slug, abbInReport: abb1.includes(B1.abbRef) };
    L.bug14.pass = !L.bug14.issued.abbInReport && L.bug14.afterCancel.abbInReport; // API ใบไม่มี abb_reference_code ใช้รายงานแทน
    save();
    await card(page, 'R1-BUG-TAX-14', 'BUG-TAX-14 รีเทส 03/12: ยกเลิกใบแล้ว ABB ของบิลกลับเข้ารายงาน ABB', L.bug14);
  }
  if (!L.bug12 && L.bug14?.afterCancel) {
    const abb1 = await abbNov(page);
    const existing = (await rowsOf(page, B1.abb)).filter((x) => x.id !== L.bug14.first);
    must(existing.length === 0, `STOP บิลมีใบใหม่แล้ว ${JSON.stringify(existing)}`);
    const r = await send(page, await captureForm(page, B1.abb));
    must(r.status === 200, `สร้างใบใหม่ไม่สำเร็จ ${r.status} ${unescape(r.body)}`);
    const [second] = (await rowsOf(page, B1.abb)).filter((x) => x.id !== L.bug14.first);
    L.bug12 = { second: second.id };
    save();
    L.bug12.issue = (await putStatus(page, second.id, 'ISSUE_INVOICE', 'QA R1 BUG-12 ออกใหม่')).status;
    const n = await invoice(page, second.id);
    const abb2 = await abbNov(page);
    const rows12 = await rowsOf(page, B1.abb);
    L.bug12.result = { ref: n.reference_code, abb: rows12.find((x) => x.id === second.id)?.abb, abbOfBill: B1.abbRef, abbInReport: abb2.includes(B1.abbRef), newAbbNumbers: abb2.filter((x) => !abb1.includes(x)), rows: await rowsOf(page, B1.abb) };
    L.bug12.pass = L.bug12.result.abb === B1.abbRef && !L.bug12.result.abbInReport && L.bug12.result.newAbbNumbers.length === 0;
    save();
  }
  if (process.env.R1_RECARD) for (const [k, t] of [['bug04', 'BUG-TAX-04 รีเทส 03/12: ส่งบันทึกบิลเดียวกันพร้อมกัน 3 คำขอ + ส่งซ้ำหลังมีใบร่าง'], ['bug13', 'BUG-TAX-13 รีเทส 03/12: ออกเลขใบเดียวกันพร้อมกัน 5 คำขอ'], ['bug14', 'BUG-TAX-14 รีเทส 03/12: ยกเลิกใบแล้ว ABB ของบิลกลับเข้ารายงาน ABB'], ['bug12', 'BUG-TAX-12 รีเทส 03/12: ออกใบใหม่หลังยกเลิกต้องใช้ ABB เดิมของบิล']]) if (L[k]) await card(page, `R1-${k.replace('bug', 'BUG-TAX-')}`, t, L[k]);
  else if (L.bug12) await card(page, 'R1-BUG-TAX-12', 'BUG-TAX-12 รีเทส 03/12: ออกใบใหม่หลังยกเลิกต้องใช้ ABB เดิมของบิล', L.bug12);
});

// ── ชุดที่ 2: ตั้งค่า (แก้แล้วคืนค่า) BUG-08, 01, 07, 03, 10 ──
const CFG1 = { tax_legal_name: 'Watcharin TestTest Co., Ltd.', tax_id: '0999990000010', branches: [{ id: HQ, tax_branch_code: '00000', tax_legal_name: '', tax_id: '' }, { id: VTEG, tax_branch_code: '00001', tax_legal_name: '', tax_id: '' }] };
const VTEG_SLUG = 'xhItbikYKm';
const VTEG_BRANCH = `${API}/v3/companies/${SLUG}/branches/${VTEG_SLUG}`;
const XSS = '<img src=x onerror=alert(1)>';
const B2 = path.join(OUT, 'b2.json');
const settingsNow = async (page: Page) => (await (await page.request.get(SETTINGS, { headers: h() })).json()).data;
const putSettings = async (page: Page, data: unknown) => { const r = await page.request.put(SETTINGS, { headers: { ...h(), 'content-type': 'application/json' }, data }); return { status: r.status(), body: unescape((await r.text()).slice(0, 400)) }; };
async function restoreCfg1(page: Page) {
  let s = await settingsNow(page);
  const ok = () => s.tax_legal_name === CFG1.tax_legal_name && s.tax_id === CFG1.tax_id && CFG1.branches.every((b) => { const x = s.branches.find((y: any) => y.id === b.id); return x.tax_branch_code === b.tax_branch_code && !x.tax_legal_name && !x.tax_id; });
  if (!ok()) { await putSettings(page, CFG1); s = await settingsNow(page); }
  must(ok(), 'STOP คืนค่าตั้งค่าใบกำกับภาษีเป็น CFG-1 ไม่สำเร็จ');
}
async function openTaxTab(page: Page) {
  await page.goto(`/companies/${SLUG}/edit?tab=general`, { waitUntil: 'networkidle' });
  await page.addStyleTag({ content: HIDE });
  await page.locator('a[href="#tax_invoice"]').first().click({ force: true });
  await page.locator('#input-tax_invoice_tax_id').waitFor();
  await page.waitForTimeout(1200);
  return page.locator('#input-tax_invoice_tax_id').locator('xpath=ancestor::*[.//button[contains(.,"บันทึก")]][1]');
}
async function saveTaxTab(page: Page, pane: ReturnType<Page['locator']>, value: string) {
  await page.locator('#input-tax_invoice_tax_id').fill(value);
  let sent: any = null;
  const onReq = (r: any) => { if (r.method() === 'PUT' && r.url() === SETTINGS) sent = JSON.parse(r.postData() ?? '{}'); };
  page.on('request', onReq);
  const resp = page.waitForResponse((r) => r.request().method() === 'PUT' && r.url() === SETTINGS, { timeout: 6000 }).catch(() => null);
  await pane.locator('button', { hasText: 'บันทึก' }).last().click();
  const r = await resp;
  await page.waitForTimeout(1200);
  page.off('request', onReq);
  return { typed: value, sentTaxId: sent?.tax_id ?? null, http: r?.status() ?? 'ไม่ส่งคำขอ', fieldValue: await page.locator('#input-tax_invoice_tax_id').inputValue(), errorText: (await pane.locator('.invalid-feedback:visible, .text-danger:visible, .help-block:visible, .error:visible').allInnerTexts()).join(' | ').slice(0, 300), saved: (await settingsNow(page)).tax_id };
}
async function captureBranch(page: Page, slug: string) {
  const url = `${API}/v3/companies/${SLUG}/branches/${slug}`;
  let body = '';
  const handler = async (route: any) => { const r = route.request(); if (r.method() !== 'PUT') return route.continue(); body = r.postData() ?? ''; await route.abort(); };
  await page.route(url, handler);
  await page.goto(`/companies/branches/${slug}/edit?tab=settings`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(1000);
  await page.locator('button[type=submit]:visible', { hasText: 'บันทึก' }).first().click();
  await expect.poll(() => body).not.toBe('');
  await page.unroute(url, handler);
  return body;
}
const putBranch = async (page: Page, slug: string, data: string) => { const r = await page.request.put(`${API}/v3/companies/${SLUG}/branches/${slug}`, { headers: { ...h(), 'content-type': 'application/x-www-form-urlencoded; charset=UTF-8' }, data }); return { status: r.status(), body: unescape((await r.text()).slice(0, 500)) }; };
const captureVteg = (page: Page) => captureBranch(page, VTEG_SLUG);
const putVteg = (page: Page, data: string) => putBranch(page, VTEG_SLUG, data);
const ADDR_KEYS = ['name', 'address[name]', 'address[address1]', 'address[address2]', 'address[province_id]', 'address[city_id]', 'address[district_id]', 'address[zipcode]', 'is_using_abb', 'phone_no'];
async function issuerOptions(page: Page, scope: 'company' | 'branch') {
  if (scope === 'branch') await page.goto(`/branches/LO6ri2vcZj`, { waitUntil: 'networkidle' });
  await page.goto(scope === 'company' ? '/companies/tax-invoices/create' : '/branches/tax-invoices/create', { waitUntil: 'networkidle' });
  await page.addStyleTag({ content: HIDE });
  await page.waitForTimeout(800);
  const select = page.locator('select:visible').nth(1);
  if (!(await select.count())) return [] as number[];
  return select.locator('option').evaluateAll((o) => o.map((x: any) => Number(x.value)).filter(Boolean));
}
const updateDraft = async (page: Page, id: number, overrides: Record<string, unknown>) => { const r = await page.request.put(`${API}/v2/companies/${COMPANY}/tax-invoice`, { headers: h(), form: invoiceForm(await invoice(page, id), overrides) }); const t = await r.text(); let msg = ''; try { msg = (Object.values(JSON.parse(t).validation ?? {}) as string[][]).flat().join(' '); } catch { /* ไม่ใช่ JSON */ } return { status: r.status(), body: unescape(t.slice(0, 500)), msg }; };

phase('b2')('R1 ชุดที่ 2 ตั้งค่า', async ({ page }) => {
  test.setTimeout(900_000);
  await enter(page);
  const R: Record<string, any> = fs.existsSync(B2) ? JSON.parse(fs.readFileSync(B2, 'utf8')) : {};
  const save = () => fs.writeFileSync(B2, JSON.stringify(R, null, 2));
  const only = process.env.R1_ONLY?.split(',');
  const run = (k: string) => !R[k] && (!only || only.includes(k));
  await restoreCfg1(page);

  if (run('bug08')) {
    try {
      const pane = await openTaxTab(page);
      const dashed = await saveTaxTab(page, pane, '0-9999-90000-01-0');
      const p2 = await openTaxTab(page);
      const long = await saveTaxTab(page, p2, '09999900000100');
      await p2.screenshot({ path: path.join(EV, 'R1-BUG-TAX-08_2.png') });
      R.bug08 = { dashed, fourteen: long, pass: dashed.http === 200 && dashed.saved === '0999990000010' && long.http !== 200 && long.saved === '0999990000010' && !!long.errorText };
    } finally { await restoreCfg1(page); }
    save();
    await card(page, 'R1-BUG-TAX-08', 'BUG-TAX-08 รีเทส 03/12: กรอกเลขมีขีด / เลข 14 หลัก ในหน้าตั้งค่า', R.bug08);
  }

  if (run('bug01')) {
    try {
      const data = JSON.parse(JSON.stringify(CFG1)); data.tax_legal_name = ''; data.branches[1].tax_branch_code = '';
      const put = await putSettings(page, data);
      const s = await settingsNow(page);
      const pane = await openTaxTab(page);
      const rows = (await pane.locator('tr', { hasText: /สำนักงานใหญ่|Vteg company/ }).allInnerTexts()).map((t) => t.replace(/\s+/g, ' ').trim());
      await pane.screenshot({ path: path.join(EV, 'R1-BUG-TAX-01_2.png') });
      const api = Object.fromEntries(s.branches.map((b: any) => [b.name, b.missing]));
      R.bug01 = { setup: 'ล้างชื่อนิติบุคคลบริษัท + เลขสาขา Vteg', put: put.status, apiMissing: api, uiRows: rows };
      R.bug01.pass = put.status === 200 && rows.length === 2 && s.branches.every((b: any) => { const row = rows.find((t) => t.startsWith(b.name)) ?? ''; return (b.missing ?? []).every((m: string) => row.includes(m)); }) && api['Vteg company']?.length >= 2 && api['สำนักงานใหญ่']?.length >= 1;
    } finally { await restoreCfg1(page); }
    R.bug01.note = 'เคสเลขเดิม 27 หลักสร้างซ้ำผ่าน API ไม่ได้ (API ไม่รับเลขผิด) ตรวจเฉพาะเคสขาดชื่อและเลขสาขา';
    save();
    await card(page, 'R1-BUG-TAX-01', 'BUG-TAX-01 รีเทส 03/12: รายการที่ขาดบนหน้าตั้งค่าตรงกับ API', R.bug01);
  }

  if (run('bug07') || run('bug03')) {
    const backup = path.join(OUT, 'b2-vteg-branch.restore');
    const original = fs.existsSync(backup) ? fs.readFileSync(backup, 'utf8') : await captureVteg(page);
    fs.writeFileSync(backup, original, { mode: 0o600 });
    const orig = new URLSearchParams(original);
    try {
      if (run('bug07')) {
        const q = new URLSearchParams(original); q.set('address[address1]', '');
        const put = await putVteg(page, q.toString());
        const s = await settingsNow(page);
        const v = s.branches.find((b: any) => b.id === VTEG);
        const company = await issuerOptions(page, 'company');
        await page.screenshot({ path: path.join(EV, 'R1-BUG-TAX-07_2.png') });
        const branch = await issuerOptions(page, 'branch');
        const before = await invoice(page, 1713);
        const draft = await updateDraft(page, 1713, { issuer_branch_id: VTEG });
        const after = await invoice(page, 1713);
        R.bug07 = { setup: `ล้างเลขที่/ถนนของ Vteg (เดิม "${orig.get('address[address1]')}")`, put: put.status, settings: { has_address: v.has_address, missing: v.missing }, dropdownCompany: company, dropdownBranch: branch, saveDraft1713AsVteg: draft, sellerAddressBefore: before.seller_address, sellerAddressAfter: after.seller_address };
        R.bug07.pass = put.status === 200 && v.has_address === false && !company.includes(VTEG) && !branch.includes(VTEG) && draft.status === 422;
        save();
      }
      if (run('bug03')) {
        const q = new URLSearchParams(original); q.set('address[province_id]', ''); q.set('address[city_id]', ''); q.set('address[district_id]', '');
        const put = await putVteg(page, q.toString());
        R.bug03 = { request: 'PUT สาขา Vteg ด้วยจังหวัด/เขต/แขวงว่าง (เคสเดิมที่ได้ 500 + SQL)', status: put.status, body: put.body, pass: put.status < 500 ? true : !/SQL|SQLSTATE|production_arincare|insert into|update `/i.test(put.body) };
        R.bug03.pass &&= !/SQLSTATE|production_arincare/i.test(put.body);
        save();
      }
    } finally {
      const r = await putVteg(page, original);
      const now = new URLSearchParams(await captureVteg(page));
      must(r.status === 200 && ADDR_KEYS.every((k) => now.get(k) === orig.get(k)), `STOP คืนค่าสาขา Vteg ไม่ครบ ไฟล์สำรองอยู่ที่ ${backup}`);
      fs.unlinkSync(backup);
      const d = await invoice(page, 1713);
      R.restoredVteg = { ok: true, draft1713Address: d.seller_address };
      save();
    }
    if (R.bug07) await card(page, 'R1-BUG-TAX-07', 'BUG-TAX-07 รีเทส 03/12: สาขาไม่มีเลขที่/ถนนต้องออกใบไม่ได้', R.bug07);
    if (R.bug03) await card(page, 'R1-BUG-TAX-03', 'BUG-TAX-03 รีเทส 03/12: error ฐานข้อมูลต้องไม่เปิดเผย SQL', R.bug03);
  }

  if (run('bug10')) {
    let dialogs = 0;
    const onDialog = async (d: any) => { dialogs++; await d.dismiss(); };
    page.on('dialog', onDialog);
    try {
      const data = JSON.parse(JSON.stringify(CFG1)); data.tax_legal_name = XSS;
      const put = await putSettings(page, data);
      let printed = false, printText = '', imgs = 0;
      if (put.status === 200) {
        for (let n = 1; n <= 6 && !printed; n++) {
          await page.goto(`/companies/tax-invoices?from_date=2015-01-01&to_date=${TODAY}&page=${n}`, { waitUntil: 'networkidle' });
          await page.addStyleTag({ content: HIDE });
          const row = page.locator('table:has(th:has-text("เลขที่เอกสาร")) tbody tr').filter({ has: page.locator('a[href="/companies/tax-invoices/1714"]') }).first();
          if (!(await row.count())) continue;
          await row.locator('a:has-text("เลือกดำเนินการ")').click();
          await row.locator('a:has-text("พิมพ์")').click();
          const modal = page.locator('.modal:visible').filter({ hasText: 'พิมพ์รายงาน' }).first();
          await modal.waitFor();
          await page.waitForTimeout(5000);
          for (const f of page.frames()) {
            await f.addStyleTag({ content: HIDE }).catch(() => {});
            imgs += await f.locator('img[src="x"]').count().catch(() => 0);
            if (f !== page.mainFrame()) { const t = await f.locator('body').innerText({ timeout: 1500 }).catch(() => ''); if (t.includes('ใบกำกับภาษี') && t.length > printText.length) printText = t; }
          }
          await page.screenshot({ path: path.join(EV, 'R1-BUG-TAX-10_2.png') });
          await modal.getByText('ปิดหน้าต่าง').click();
          printed = true;
        }
      }
      R.bug10 = { put: put.status, putBody: put.status === 200 ? 'ok' : put.body, printedDraft: 1714, printed, alertDialogs: dialogs, injectedImg: imgs, printShowsPayloadAsText: printText.includes(XSS) };
      R.bug10.pass = put.status >= 400 && put.status < 500 ? true : printed && dialogs === 0 && imgs === 0;
    } finally { page.off('dialog', onDialog); await restoreCfg1(page); }
    save();
    await card(page, 'R1-BUG-TAX-10', 'BUG-TAX-10 รีเทส 03/12: ชื่อนิติบุคคลที่มี HTML ต้องไม่ทำงานตอนพิมพ์', R.bug10);
  }
  await restoreCfg1(page);
});

// ── ชุดที่ 3: งานพิมพ์ BUG-09 (Excel + ใบพิมพ์รายงาน), BUG-06 (หัวใบชื่อยาว), BUG-05 (สลิป ABB POS) ──
const B3 = path.join(OUT, 'b3.json');
const LONG_NAME = 'บริษัท ทดสอบชื่อนิติบุคคลยาวมากเพื่อดูการจัดวางหัวใบกำกับภาษี QA R1 สาขาสำนักงานใหญ่ และสาขาย่อยทั้งหมดในประเทศไทย จำกัด (มหาชน) ABCDEFGHIJ';
async function printDraft(page: Page, id: number, file: string) {
  for (let n = 1; n <= 6; n++) {
    await page.goto(`/companies/tax-invoices?from_date=2015-01-01&to_date=${TODAY}&page=${n}`, { waitUntil: 'networkidle' });
    await page.addStyleTag({ content: HIDE });
    const row = page.locator('table:has(th:has-text("เลขที่เอกสาร")) tbody tr').filter({ has: page.locator(`a[href="/companies/tax-invoices/${id}"]`) }).first();
    if (!(await row.count())) continue;
    await row.locator('a:has-text("เลือกดำเนินการ")').click();
    await row.locator('a:has-text("พิมพ์")').click();
    const modal = page.locator('.modal:visible').filter({ hasText: 'พิมพ์รายงาน' }).first();
    await modal.waitFor();
    await page.waitForTimeout(5000);
    for (const f of page.frames()) await f.addStyleTag({ content: HIDE }).catch(() => {});
    const sheet = modal.locator('.modal-body').first();
    await sheet.screenshot({ path: path.join(EV, file) });
    let text = '';
    for (const f of page.frames()) { if (f === page.mainFrame()) continue; const t = await f.locator('body').innerText({ timeout: 1500 }).catch(() => ''); if (t.includes('ใบกำกับภาษี') && t.length > text.length) text = t; }
    await modal.getByText('ปิดหน้าต่าง').click();
    return text.replace(/\s+/g, ' ');
  }
  throw new Error(`ไม่พบใบ ${id}`);
}
async function slipText(page: Page, context: BrowserContext, ref: string, file: string) {
  await page.locator('button:has-text("รายการบิล"), a:has-text("รายการบิล")').first().click();
  let row = page.locator('tr', { hasText: ref }).first();
  await expect(row).toBeVisible({ timeout: 15_000 });
  for (let i = 0; i < 12 && !(await row.locator('.fa-print').isVisible().catch(() => false)); i++) {
    await page.locator('.modal.show .close, .modal.show [aria-label="Close"]').first().click().catch(() => {});
    await page.waitForTimeout(10_000);
    await page.locator('button:has-text("รายการบิล"), a:has-text("รายการบิล")').first().click();
    row = page.locator('tr', { hasText: ref }).first();
    await expect(row).toBeVisible({ timeout: 15_000 });
  }
  const [slip] = await Promise.all([context.waitForEvent('page'), row.locator('.fa-print').click()]);
  await slip.waitForLoadState();
  await expect(slip.locator('body')).toContainText(ref);
  const text = await slip.locator('body').innerText();
  await slip.screenshot({ path: path.join(EV, file), fullPage: true });
  await page.locator('.modal.show .close, .modal.show [aria-label="Close"]').first().click().catch(() => {});
  await page.waitForTimeout(500);
  await slip.close();
  return text;
}
async function sell(page: Page, context: BrowserContext) {
  let ref = '';
  const popups: string[] = [];
  const onPage = async (p: Page) => { await p.waitForLoadState().catch(() => {}); const t = await p.locator('body').innerText().catch(() => ''); popups.push(t); await p.screenshot({ path: path.join(EV, 'R1-BUG-TAX-05_sale-slip.png'), fullPage: true }).catch(() => {}); };
  context.on('page', onPage);
  page.on('response', async (res) => { if (res.request().method() === 'POST' && /pos\/sales-receipts$/.test(new URL(res.url()).pathname)) ref = (await res.text().catch(() => '')).match(/"reference_code"\s*:\s*"([^"]+)"/)?.[1] ?? ref; });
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
  if (await warn.isVisible().catch(() => false)) { await warn.fill('QA Tester ทดสอบระบบ'); await page.locator('.modal:has-text("คำเตือน") button:has-text("บันทึก")').first().click(); await page.waitForTimeout(1500); }
  const skip = page.locator('button:has-text("ข้าม")').first();
  if (await skip.isVisible().catch(() => false)) { await skip.click(); await page.waitForTimeout(1500); }
  const summary = page.locator('.modal.show:has-text("สรุปยอด")');
  await expect(summary).toBeVisible();
  await summary.locator('button:has-text("1000 ฿")').click();
  await summary.locator('button.btn-primary:has-text("ชำระเงิน")').click();
  await expect(page.locator('text=บันทึกรายการขายเสร็จสิ้น')).toBeVisible({ timeout: 20_000 });
  await expect.poll(() => ref).not.toBe('');
  await page.waitForTimeout(3000);
  const finishModal = page.locator('.modal.show').first();
  const finish = (await finishModal.innerText()).replace(/\s+/g, ' ').slice(0, 400);
  await page.screenshot({ path: path.join(EV, 'R1-BUG-TAX-05_finish.png') });
  const printBtn = finishModal.locator('button:has-text("พิมพ์"), a:has-text("พิมพ์")').first();
  if (!popups.length && (await printBtn.isVisible().catch(() => false))) { await printBtn.click(); await page.waitForTimeout(4000); }
  context.off('page', onPage);
  await page.locator('button:has-text("ทำรายการต่อไป")').first().click().catch(() => {});
  await page.waitForTimeout(1200);
  return { ref, finish, saleSlip: popups.map((t) => t.slice(0, 800)) };
}

phase('b3')('R1 ชุดที่ 3 งานพิมพ์', async ({ page, context }) => {
  test.setTimeout(1_200_000);
  await enter(page);
  const R: Record<string, any> = fs.existsSync(B3) ? JSON.parse(fs.readFileSync(B3, 'utf8')) : {};
  const save = () => fs.writeFileSync(B3, JSON.stringify(R, null, 2));
  const only = process.env.R1_ONLY?.split(',');
  const run = (k: string) => !R[k]?.done && (!only || only.includes(k));
  await restoreCfg1(page);

  if (run('bug09')) {
    await page.goto('/companies/reports/sales?report=taxInvoiceSummary', { waitUntil: 'networkidle' });
    await page.addStyleTag({ content: HIDE });
    const d = page.locator('input.hasDatepicker:visible');
    for (const [i, v] of [[0, '2026-11-01'], [1, '2026-11-30']] as const) await d.nth(i).evaluate((e: HTMLInputElement, x) => { e.value = x; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); (window as any).$?.(e).trigger('change'); }, v);
    const merge = page.getByLabel('รวมทุกสาขาที่ใช้เลขผู้เสียภาษีเดียวกัน');
    await merge.check();
    const scope = { options: [{ v: '', t: (await merge.isChecked()) ? 'ติ๊ก รวมทุกสาขาที่ใช้เลขผู้เสียภาษีเดียวกัน' : 'ติ๊กไม่ได้' }] };
    const res = page.waitForResponse((r) => r.url().includes('/taxinvoice-summary/') && r.url().includes('from_date=2026-11-01'));
    await page.locator('#search-btn').click();
    const j = await (await res).json();
    await page.waitForTimeout(1500);
    const size = page.locator('select:visible').last();
    const maxOpt = await size.locator('option').evaluateAll((o) => o.map((x: any) => x.value).sort((a, b) => Number(b) - Number(a))[0]);
    await size.selectOption(maxOpt).catch(() => {});
    await page.waitForTimeout(1500);
    await page.screenshot({ path: path.join(EV, 'R1-BUG-TAX-09_2.png'), fullPage: true });
    const screen = { url: page.url(), scopeOption: scope.options[0].t, apiReport: { branch: j.report?.branch, total: j.report?.total_amount, vat: j.report?.total_vat_amount }, header: await page.locator('table th').allInnerTexts().then((x) => x.filter((t) => t && !['Params', 'Metadata'].includes(t)).slice(0, 14)), iv0001: (await page.locator('table tbody tr', { hasText: 'IV26110001' }).allInnerTexts()).map((t) => t.replace(/\s+/g, ' ').slice(0, 160)), apiRows: list(j).length };
    const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 30_000 }), page.getByRole('button', { name: 'บันทึกเป็น Excel' }).click()]);
    const xlsx = path.join(OUT, `b3-report-merged${path.extname(dl.suggestedFilename()) || '.xlsx'}`);
    await dl.saveAs(xlsx);
    const buttons = await page.locator('button:visible, a.btn:visible').allInnerTexts();
    let print: any = { buttons: buttons.map((b) => b.trim()).filter(Boolean).slice(0, 20) };
    const printBtn = page.locator('button:visible, a.btn:visible').filter({ hasText: /^\s*พิมพ์/ }).first();
    if (await printBtn.count()) {
      const popup = context.waitForEvent('page', { timeout: 8000 }).catch(() => null);
      await printBtn.click();
      await page.waitForTimeout(6000);
      for (const f of page.frames()) await f.addStyleTag({ content: HIDE }).catch(() => {});
      const pop = await popup;
      const target = pop ?? page;
      if (pop) await pop.waitForLoadState().catch(() => {});
      let text = '';
      for (const f of target.frames()) { const t = await f.locator('body').innerText({ timeout: 2000 }).catch(() => ''); if (t.includes('IV26110001') && t.length > text.length) text = t; }
      await target.screenshot({ path: path.join(EV, 'R1-BUG-TAX-09_3.png') });
      print = { ...print, opened: pop ? 'แท็บใหม่' : 'หน้าเดิม/modal', hasIssuerHeader: text.includes('สาขาผู้ออก'), iv0001Lines: text.split('\n').filter((l) => l.includes('IV26110001')).slice(0, 4), sample: text.replace(/\s+/g, ' ').slice(0, 600) };
      if (pop) await pop.close();
    }
    R.bug09 = { screen, excel: path.relative(process.cwd(), xlsx), print, done: true };
    save();
  }

  if (run('bug06')) {
    try {
      const normal = await printDraft(page, 1714, 'R1-BUG-TAX-06_normal.png');
      const vteg = await printDraft(page, 1713, 'R1-BUG-TAX-06_vteg.png');
      const data = JSON.parse(JSON.stringify(CFG1)); data.tax_legal_name = LONG_NAME;
      const put = await putSettings(page, data);
      must(put.status === 200, `ตั้งชื่อยาวไม่ได้ ${put.status} ${put.body}`);
      const long = await printDraft(page, 1714, 'R1-BUG-TAX-06_long.png');
      R.bug06 = { nameLength: LONG_NAME.length, put: put.status, normalHasName: normal.includes('Watcharin TestTest Co., Ltd.'), longHasFullName: long.replace(/\s/g, '').includes(LONG_NAME.replace(/\s/g, '')), vtegPrinted: vteg.length > 0, images: ['R1-BUG-TAX-06_normal.png', 'R1-BUG-TAX-06_long.png', 'R1-BUG-TAX-06_vteg.png'], done: true };
    } finally { await restoreCfg1(page); }
    save();
  }

  if (run('bug05')) {
    const backup = path.join(OUT, 'b3-vteg-branch.restore');
    const original = fs.existsSync(backup) ? fs.readFileSync(backup, 'utf8') : await captureVteg(page);
    fs.writeFileSync(backup, original, { mode: 0o600 });
    const orig = new URLSearchParams(original);
    R.bug05 = { ...(R.bug05 ?? {}), vtegAbbBefore: orig.get('is_using_abb') };
    try {
      if (orig.get('is_using_abb') !== '1') { const q = new URLSearchParams(original); q.set('is_using_abb', '1'); must((await putVteg(page, q.toString())).status === 200, 'เปิด ABB สาขา Vteg ไม่สำเร็จ'); }
      const vtegDone = R.bug05.sale && R.bug05.oldBillReprint && (process.env.R1_SKIP_NEW ? true : String(R.bug05.newBillReprint ?? '').includes(R.bug05.sale.ref));
      if (!vtegDone) {
      const pos = await context.newPage();
      const reg = new PosRegisterPage(pos);
      await reg.goto();
      await reg.loginToPos({ company: 'Watcharin TestTest', branch: 'Vteg company' });
      if (!R.bug05.sale) { R.bug05.sale = await sell(pos, context); save(); }
      if (!R.bug05.oldBillReprint) R.bug05.oldBillReprint = await slipText(pos, context, 'SR261123-114353377', 'R1-BUG-TAX-05_old.png');
      save();
      R.bug05.newBillReprint = process.env.R1_SKIP_NEW ? `ยังพิมพ์ซ้ำไม่ได้: บิลค้างสถานะ "กำลังซิงค์ข้อมูลสินค้า" (${new Date().toISOString()})` : await slipText(pos, context, R.bug05.sale.ref, 'R1-BUG-TAX-05_new.png');
      await pos.close();
      }
      if (!R.bug05.hqReprint || !R.bug05.hqAbbOn) {
        const HQ_SLUG = 'LO6ri2vcZj';
        const hqBackup = path.join(OUT, 'b3-hq-branch.restore');
        const hqOrig = fs.existsSync(hqBackup) ? fs.readFileSync(hqBackup, 'utf8') : await captureBranch(page, HQ_SLUG);
        fs.writeFileSync(hqBackup, hqOrig, { mode: 0o600 });
        const ho = new URLSearchParams(hqOrig);
        R.bug05.hqAbbBefore = ho.get('is_using_abb');
        const ctx2 = await page.context().browser()!.newContext({ userAgent: UA, viewport: { width: 1440, height: 1000 } });
        const hq = await ctx2.newPage();
        try {
          if (ho.get('is_using_abb') !== '1') { const q = new URLSearchParams(hqOrig); q.set('is_using_abb', '1'); must((await putBranch(page, HQ_SLUG, q.toString())).status === 200, 'เปิด ABB สาขา HQ ไม่สำเร็จ'); }
          const reg2 = new PosRegisterPage(hq);
          await reg2.goto();
          await reg2.loginToPos({ company: 'Watcharin TestTest', branch: 'สำนักงานใหญ่' });
          R.bug05.hqReprint = await slipText(hq, ctx2, 'SR261123-114234581', 'R1-BUG-TAX-05_hq.png');
          R.bug05.hqAbbOn = true;
        } catch (e) { await hq.screenshot({ path: path.join(OUT, 'b3-hq-pos-fail.png') }).catch(() => {}); throw e; } finally {
          await ctx2.close();
          if (ho.get('is_using_abb') !== '1') {
            const r = await putBranch(page, HQ_SLUG, hqOrig);
            const now = new URLSearchParams(await captureBranch(page, HQ_SLUG));
            must(r.status === 200 && ADDR_KEYS.every((k) => now.get(k) === ho.get(k)), `STOP คืนค่าสาขา HQ ไม่ครบ ไฟล์สำรองอยู่ที่ ${hqBackup}`);
          }
          fs.unlinkSync(hqBackup);
        }
      }
      const has = (t = '', s2: string) => t.includes(s2);
      R.bug05.check = { saleSlipHas00001: (R.bug05.sale.saleSlip ?? []).some((t: string) => has(t, 'สาขาที่ 00001')), newReprintHas00001: has(R.bug05.newBillReprint, 'สาขาที่ 00001'), oldReprintHas00001: has(R.bug05.oldBillReprint, 'สาขาที่ 00001'), hqReprintHasHQLine: /ผู้เสียภาษี[^\n]*\n\s*สำนักงานใหญ่/.test(R.bug05.hqReprint ?? '') };
      R.bug05.done = true;
    } finally {
      if (orig.get('is_using_abb') !== '1') {
        const r = await putVteg(page, original);
        const now = new URLSearchParams(await captureVteg(page));
        must(r.status === 200 && ADDR_KEYS.every((k) => now.get(k) === orig.get(k)), `STOP คืนค่าสาขา Vteg ไม่ครบ ไฟล์สำรองอยู่ที่ ${backup}`);
      }
      fs.unlinkSync(backup);
      save();
    }
  }
  await restoreCfg1(page);
});

// ── Regression รายงานใบกำกับภาษีฉบับเต็ม (อ่านอย่างเดียว) ดึงข้อมูลดิบ ตัดสินผลใน rpt.json ──
phase('rpt')('R1 regression รายงานใบเต็ม', async ({ page }) => {
  test.setTimeout(300_000);
  await enter(page);
  const rows = (j: any) => list(j).map((x) => ({ id: x.id, ref: x.reference_code, sid: x.current_status_id, st: x.tax_invoice_statuses_name, branch: x.branch_id, issuer: x.issuer_branch_id, issuerName: x.issuer_branch_name, abb: x.abb_reference_code, total: Number(x.total_amount), net: Number(x.net_amount), vat: Number(x.vat_amount), name: x.seller_name, tax: x.seller_tax_id, code: x.seller_branch_code }));
  const out: Record<string, any> = { at: new Date().toISOString() };
  for (const [k, b, scope] of [['hq', HQ, ''], ['vteg', VTEG, ''], ['merged', HQ, 'tax_id']] as const) { const j = await taxReport(page, b, '2026-11-01', '2026-11-30', scope); out[k] = { report: { branch: j.report.branch, total: j.report.total_amount, vat: j.report.total_vat_amount, records: j.report.total_records, tax_id: j.report.tax_id }, rows: rows(j) }; }
  const empty = await taxReport(page, VTEG, '2026-02-01', '2026-02-02');
  out.empty = { rows: list(empty).length, total: empty.report.total_amount, vat: empty.report.total_vat_amount };
  out.invoices = {};
  for (const r of [...out.hq.rows, ...out.vteg.rows].filter((x: any) => x.ref)) { const o = await invoice(page, r.id); out.invoices[r.id] = { ref: o.reference_code, name: o.seller_name, tax: o.seller_tax_id, code: o.seller_branch_code, branch: o.branch_id, issuer: o.issuer_branch_id, total: Number(o.total_amount), vat: Number(o.vat_amount) }; }
  fs.writeFileSync(path.join(OUT, 'rpt.json'), JSON.stringify(out, null, 2));
});

// ── ชุดที่ 4: ชำระเงิน + E2E ผ่านหน้าจอ + เคสใช้งานแปลก ──
const B4 = path.join(OUT, 'b4.json');
const E2E_BILL = 'SR261123-101947714';
const LIST = (n = 1) => `/companies/tax-invoices?from_date=2015-01-01&to_date=${TODAY}&page=${n}`;
const snap = async (page: Page, id: number) => { const o = await invoice(page, id); return { id, ref: o.reference_code, status: o.status?.slug, sid: o.current_status_id, total: o.total_amount, vat: o.vat_amount, net: o.net_amount, name: o.seller_name, tax: o.seller_tax_id, code: o.seller_branch_code, address: o.seller_address, note: o.tax_note }; };
const dec = async (page: Page) => { const j = await taxReport(page, HQ, '2026-12-01', TODAY); return { total: j.report.total_amount, vat: j.report.total_vat_amount, rows: list(j).map((x) => `${x.id}:${x.reference_code ?? '-'}:${x.current_status_id}`) }; };
async function findRow(page: Page, id: number) {
  for (let n = 1; n <= 8; n++) {
    await page.goto(LIST(n), { waitUntil: 'networkidle' });
    await page.addStyleTag({ content: HIDE });
    const row = page.locator('table:has(th:has-text("เลขที่เอกสาร")) tbody tr').filter({ has: page.locator(`a[href="/companies/tax-invoices/${id}"]`) }).first();
    if (await row.count()) return row;
  }
  throw new Error(`ไม่พบใบ ${id} ในรายการ`);
}
/** เปลี่ยนสถานะผ่าน dropdown สถานะในหน้ารายการ (เหมือนผู้ใช้) */
async function uiStatus(page: Page, id: number, label: string, shot?: string) {
  const row = await findRow(page, id);
  await row.locator('[class*="text-status-"]').click();
  const menu = row.locator('.dropdown-menu a');
  const items = (await menu.allInnerTexts()).map((t) => t.trim()).filter(Boolean);
  const item = menu.filter({ hasText: label }).first();
  if (!(await item.count())) return { label, items, status: 'ไม่มีตัวเลือกนี้' as any };
  await item.click();
  const modal = page.locator('.modal:visible').last();
  await expect(modal).toBeVisible();
  for (const f of await modal.locator('textarea:visible, input[type=text]:visible').all()) if (!(await f.inputValue())) await f.fill(`QA R1 ${label}`);
  if (shot) await page.screenshot({ path: path.join(EV, shot) });
  const put = page.waitForResponse((r) => r.url().includes(`/tax-invoice/${id}/put-status`), { timeout: 15_000 });
  await modal.locator('button:has-text("ยืนยัน"), button:has-text("บันทึก"), button.btn-success, button.btn-primary').first().click();
  const r = await put;
  const body = unescape((await r.text()).slice(0, 300));
  await page.waitForTimeout(800);
  return { label, items, status: r.status(), body: r.ok() ? 'ok' : body };
}

phase('b4')('R1 ชุดที่ 4 ชำระเงิน + E2E + เคสแปลก', async ({ page }) => {
  test.setTimeout(1_200_000);
  await enter(page);
  const R: Record<string, any> = fs.existsSync(B4) ? JSON.parse(fs.readFileSync(B4, 'utf8')) : {};
  const save = () => fs.writeFileSync(B4, JSON.stringify(R, null, 2));
  const step = async (k: string, fn: () => Promise<any>) => {
    if (R[k]?.done) return;
    try { R[k] = { ...(await fn()), done: true }; } catch (e: any) { R[k] = { error: String(e.message).slice(0, 400), done: false }; }
    save();
  };

  // 1) ชำระเงินผ่านหน้าจอ (ใบ 1736)
  await step('pay_ui', async () => {
    const before = await snap(page, 1736); const repBefore = await dec(page);
    must(before.status === 'INVOICE_ISSUED', `1736 ไม่อยู่สถานะวางบิล: ${before.status}`);
    const ui = await uiStatus(page, 1736, 'ชำระเงิน', 'R1-B4-pay-modal.png');
    const after = await snap(page, 1736); const repAfter = await dec(page);
    const row = await findRow(page, 1736);
    await row.screenshot({ path: path.join(EV, 'R1-B4-pay-row.png') });
    const same = ['ref', 'total', 'vat', 'net', 'name', 'tax', 'code', 'address'].every((k) => (before as any)[k] === (after as any)[k]);
    return { ui, before: before.status, after: after.status, dataUnchanged: same, report: { before: repBefore.total + '/' + repBefore.vat, after: repAfter.total + '/' + repAfter.vat }, pass: ui.status === 200 && after.status === 'PAID' && same && repBefore.total === repAfter.total && repBefore.vat === repAfter.vat };
  });

  // 2) เคสแปลกกับใบที่เก็บเงินแล้ว (1736)
  await step('paid_again', async () => {
    const first = await putStatus(page, 1736, 'MARK_AS_PAID', 'QA R1 ชำระ (หลังคืนยอด)');
    const a = await putStatus(page, 1736, 'MARK_AS_PAID', 'QA R1 ชำระซ้ำ');
    const b = { status: 'ไม่ทดสอบซ้ำ: รอบก่อน ISSUE_INVOICE กับใบเก็บเงินแล้วได้ 200 = ถอยกลับเป็นวางบิลแล้ว ตรงกับเมนู "วางบิล" ที่หน้าจอมีให้', body: '' } as any;
    const o = await snap(page, 1736);
    const menu = await (async () => { const row = await findRow(page, 1736); await row.locator('[class*="text-status-"]').click(); return (await row.locator('.dropdown-menu a').allInnerTexts()).map((t) => t.trim()).filter(Boolean); })();
    return { payFirst: first.status, payAgain: a, issueAgain: b, after: { ref: o.ref, status: o.status }, menuWhenPaid: menu, pass: first.status === 200 && a.status === 422 && o.status === 'PAID' && o.ref === 'IV26120001' };
  });
  await step('edit_paid', async () => {
    const before = await snap(page, 1736); must(before.status === 'PAID', `1736 สถานะ ${before.status}`);
    const r = await page.request.put(`${API}/v2/companies/${COMPANY}/tax-invoice`, { headers: h(), form: invoiceForm(await invoice(page, 1736), { tax_note: 'QA R1 แก้ใบที่เก็บเงินแล้ว' }) });
    const after = await snap(page, 1736);
    let restored: any = null;
    if (after.note !== before.note) { const rr = await page.request.put(`${API}/v2/companies/${COMPANY}/tax-invoice`, { headers: h(), form: invoiceForm(await invoice(page, 1736), { tax_note: before.note ?? '' }) }); restored = { status: rr.status(), note: (await snap(page, 1736)).note, st: (await snap(page, 1736)).status }; }
    return { status: r.status(), body: unescape((await r.text()).slice(0, 200)), before: { status: before.status, note: before.note }, after: { status: after.status, note: after.note }, restored, pass: r.status() >= 400 && r.status() < 500 && after.note === before.note };
  });
  // 3) กดชำระเงินรัว 5 ครั้ง (1738)
  await step('pay_race', async () => {
    const before = await snap(page, 1738); must(before.status === 'INVOICE_ISSUED', `1738 สถานะ ${before.status}`);
    const res = await Promise.all(Array.from({ length: 5 }, () => putStatus(page, 1738, 'MARK_AS_PAID', 'QA R1 ชำระรัว')));
    const after = await snap(page, 1738);
    return { statuses: res.map((r) => r.status), rejected: [...new Set(res.filter((r) => r.status !== 200).map((r) => r.body))], after: after.status, ref: after.ref, pass: res.filter((r) => r.status === 200).length === 1 && res.every((r) => r.status < 500) && after.status === 'PAID' && after.ref === before.ref };
  });

  // 4) ชำระเงินใบที่ยกเลิกแล้ว / ใบร่าง
  await step('pay_cancelled', async () => {
    const a = await putStatus(page, 1737, 'MARK_AS_PAID', 'QA R1 ชำระใบยกเลิก');
    const b = await putStatus(page, 1737, 'ISSUE_INVOICE', 'QA R1 ออกเลขใบยกเลิก');
    const o = await snap(page, 1737);
    return { pay: a, issue: b, after: o.status, pass: a.status === 422 && b.status === 422 && o.status === 'CANCELED' };
  });
  await step('pay_draft', async () => {
    const before = await snap(page, 1714); must(!before.ref && before.sid === 1, `1714 ไม่ใช่ใบร่าง ${JSON.stringify(before)}`);
    const nextBefore = await nextRef(page, HQ);
    const a = await putStatus(page, 1714, 'MARK_AS_PAID', 'QA R1 ชำระใบร่าง');
    const o = await snap(page, 1714);
    return { pay: a, after: { ref: o.ref, status: o.status }, nextBefore, nextAfter: await nextRef(page, HQ), pass: a.status === 422 && !o.ref && o.sid === 1 };
  });

  // 5) E2E ผ่านหน้าจอ: สร้าง → ออกเลข → พิมพ์ → ชำระเงิน → ยกเลิก
  await step('e2e_create', async () => {
    must((await rowsOf(page, E2E_BILL)).length === 0, `STOP บิล ${E2E_BILL} มีใบแล้ว`);
    await page.goto('/companies/tax-invoices/create', { waitUntil: 'networkidle' });
    await page.addStyleTag({ content: HIDE });
    await page.locator('select:visible').nth(0).selectOption(String(HQ));
    await page.locator(':is(a, button):visible', { hasText: 'เลือกใบเสร็จรับเงิน' }).first().click();
    const modal = page.locator('.modal:visible').filter({ hasText: 'ค้นหาใบเสร็จ' }).last();
    await modal.locator('input.datepicker-from').evaluate((e: HTMLInputElement) => { e.value = '2024-01-01'; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); });
    await modal.locator('input[placeholder*="ค้นหาจากเลขที่ใบเสร็จ"]').fill(E2E_BILL);
    const search = page.waitForResponse((r) => r.url().includes('/sales-receipts-tax-invoice?'));
    await modal.getByRole('button', { name: 'ค้นหา' }).click(); await search;
    const row = modal.locator('tbody tr', { hasText: E2E_BILL }).first();
    await expect(row).toBeVisible();
    const detail = page.waitForResponse((r) => r.url().includes('/sales-receipts-tax-invoice-detail'));
    await row.getByRole('button', { name: 'เลือก' }).click(); await detail;
    await page.waitForTimeout(700);
    await page.locator('select:visible').nth(1).selectOption(String(HQ));
    await page.locator('input[placeholder="วันที่"]:visible').evaluate((e: HTMLInputElement, d) => { e.value = d; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); }, TODAY);
    const buyer = page.locator('input[placeholder="ลูกค้า / ผู้ซื้อ"]:visible'); if (!(await buyer.inputValue())) await buyer.fill('QA R1 E2E ผู้ซื้อ');
    const bt = page.locator('input[placeholder="เลขประจำตัวผู้เสียภาษี"]:visible'); if (!(await bt.inputValue())) await bt.fill('0999990000036');
    await page.waitForTimeout(400);
    await page.screenshot({ path: path.join(EV, 'R1-B4-e2e-1-create.png'), fullPage: true });
    const saved = page.waitForResponse((r) => r.request().method() === 'POST' && /\/tax-invoice$/.test(new URL(r.url()).pathname));
    await page.locator('button:visible').filter({ hasText: /^\s*บันทึก\s*$/ }).last().click();
    const r = await saved;
    const rows = await rowsOf(page, E2E_BILL);
    R.e2eId = rows[0]?.id; save();
    return { status: r.status(), id: R.e2eId, rows, pass: r.status() < 300 && rows.length === 1 && rows[0].sid === 1 };
  });
  const id = R.e2eId as number;
  if (id) {
    await step('e2e_issue', async () => {
      const expected = await nextRef(page, HQ);
      const row = await findRow(page, id); await row.locator('[class*="text-status-"]').click();
      const items = (await row.locator('.dropdown-menu a').allInnerTexts()).map((t) => t.trim()).filter(Boolean);
      const label = items.find((t) => /วางบิล|ออกใบ|ออกเลข/.test(t)) ?? 'วางบิล';
      const ui = await uiStatus(page, id, label, 'R1-B4-e2e-2-issue.png');
      const o = await snap(page, id);
      const abb = (await rowsOf(page, E2E_BILL))[0]?.abb;
      return { draftMenu: items, ui, ref: o.ref, expected, status: o.status, abb, name: o.name, tax: o.tax, code: o.code, address: o.address, pass: ui.status === 200 && o.ref === expected && o.status === 'INVOICE_ISSUED' && o.tax === '0999990000010' && o.code === '00000' };
    });
    await step('e2e_print', async () => {
      const text = await printDraft(page, id, 'R1-B4-e2e-3-print.png');
      const o = await snap(page, id);
      return { hasRef: text.includes(o.ref), hasTax: text.includes('0999990000010'), hasHQ: text.includes('สำนักงานใหญ่'), pass: text.includes(o.ref) && text.includes('0999990000010') };
    });
    await step('e2e_pay', async () => {
      const ui = await uiStatus(page, id, 'ชำระเงิน');
      const o = await snap(page, id);
      return { ui, status: o.status, pass: ui.status === 200 && o.status === 'PAID' };
    });
    await step('e2e_cancel_paid', async () => {
      const abbRef = R.e2e_issue?.abb;
      const abbBefore = abbRef ? list(await abbReport(page, HQ, '2026-11-01', '2026-11-30')).map((x) => x.reference_code).includes(abbRef) : null;
      const repBefore = await dec(page);
      const ui = await uiStatus(page, id, 'ยกเลิก', 'R1-B4-e2e-4-cancel.png');
      const o = await snap(page, id);
      const abbAfter = abbRef ? list(await abbReport(page, HQ, '2026-11-01', '2026-11-30')).map((x) => x.reference_code).includes(abbRef) : null;
      const repAfter = await dec(page);
      const row = await findRow(page, id); await row.screenshot({ path: path.join(EV, 'R1-B4-e2e-5-cancelled-row.png') });
      return { ui, status: o.status, ref: o.ref, abb: abbRef, abbInReportBefore: abbBefore, abbInReportAfter: abbAfter, report: { before: repBefore.total + '/' + repBefore.vat, after: repAfter.total + '/' + repAfter.vat }, pass: ui.status === 200 && o.status === 'CANCELED' && o.ref === R.e2e_issue?.ref && (abbRef ? abbAfter === true : true) };
    });
  }
  await step('pay_cancelled_solo', async () => {
    const before = await snap(page, 1739); must(before.status === 'CANCELED', `1739 สถานะ ${before.status}`);
    must((await rowsOf(page, E2E_BILL)).length === 1, 'บิล E2E มีใบอื่น');
    const a = await putStatus(page, 1739, 'MARK_AS_PAID', 'QA R1 ชำระใบยกเลิก');
    const b = await putStatus(page, 1739, 'ISSUE_INVOICE', 'QA R1 วางบิลใบยกเลิก');
    const o = await snap(page, 1739);
    let revert: any = null;
    if (o.status !== 'CANCELED') revert = await putStatus(page, 1739, 'CANCEL', 'QA R1 คืนสถานะยกเลิก');
    return { pay: { status: a.status, body: unescape(a.body).slice(0, 220) }, issue: { status: b.status, body: unescape(b.body).slice(0, 220) }, after: o.status, revert, pass: a.status === 422 && b.status === 422 && o.status === 'CANCELED' };
  });
  R.final = { dec: await dec(page), next: await nextRef(page, HQ) };
  save();
});

phase('fix1736')('R1 คืนยอดใบ 1736 + หา action ชำระเงิน', async ({ page }) => {
  await enter(page);
  const before = await snap(page, 1736);
  const r = await page.request.put(`${API}/v2/companies/${COMPANY}/tax-invoice`, { headers: h(), form: invoiceForm(await invoice(page, 1736), { net_amount: 20, tax_note: '' }) });
  const after = await snap(page, 1736);
  // ดักคำขอชำระเงินจากหน้าจอโดยไม่ส่งจริง
  let body = '';
  const url = `${API}/v2/companies/${COMPANY}/tax-invoice/1736/put-status`;
  await page.route(url, async (route) => { body = route.request().postData() ?? ''; await route.abort(); });
  const row = await findRow(page, 1736);
  await row.locator('[class*="text-status-"]').click();
  const items = (await row.locator('.dropdown-menu a').allInnerTexts()).map((t) => t.trim()).filter(Boolean);
  await row.locator('.dropdown-menu a', { hasText: 'ชำระเงิน' }).first().click();
  const modal = page.locator('.modal:visible').last();
  await modal.locator('button:has-text("ยืนยัน"), button:has-text("บันทึก"), button.btn-success, button.btn-primary').first().click();
  await expect.poll(() => body).not.toBe('');
  fs.writeFileSync(path.join(OUT, 'fix1736.json'), JSON.stringify({ restore: { status: r.status(), before, after }, issuedMenu: items, payRequest: decodeURIComponent(body) }, null, 2));
});

phase('chk1739')('R1 เช็คใบยกเลิก 1739 หลังถูกปลุก', async ({ page }) => {
  await enter(page);
  const out: Record<string, any> = {};
  for (const id of [1739, 1737]) {
    const row = await findRow(page, id);
    await row.locator('[class*="text-status-"]').click().catch(() => {});
    out[`menu${id}`] = (await row.locator('.dropdown-menu a').allInnerTexts().catch(() => [])).map((t) => t.trim()).filter(Boolean);
    await row.screenshot({ path: path.join(EV, `R1-B4-cancelled-menu-${id}.png`) });
  }
  out.inv1739 = await snap(page, 1739);
  out.abbNovHQ_has_ABB2611000007 = list(await abbReport(page, HQ, '2026-11-01', '2026-11-30')).map((x) => x.reference_code).includes('ABB2611000007');
  out.billRows = await rowsOf(page, E2E_BILL);
  const hist = await page.request.get(`${API}/v2/companies/${COMPANY}/tax-invoice/1739/histories`, { headers: h() });
  out.histHttp = hist.status();
  if (hist.ok()) out.hist = (await hist.text()).slice(0, 1500);
  fs.writeFileSync(path.join(OUT, 'chk1739.json'), JSON.stringify(out, null, 2));
});

phase('cards15')('R1 การ์ดหลักฐาน BUG-TAX-15/16', async ({ page }) => {
  const rd = (f: string) => JSON.parse(fs.readFileSync(path.join(OUT, f), 'utf8'));
  const b4 = rd('b4.json'), c = rd('chk1739.json'), fx = rd('fix1736.json');
  const s15 = b4.pay_cancelled_solo;
  await card(page, 'BUG-TAX-15_1', 'BUG-TAX-15: ใบที่ยกเลิกแล้ว (1739 IV26120004) ถูกทำให้กลับมาใช้ได้ผ่าน put-status', {
    ก่อน: 'สถานะยกเลิก (ยกเลิกผ่านหน้าจอ 14:15) บิล SR261123-101947714 ไม่มีใบอื่น ABB2611000007 กลับเข้ารายงาน ABB แล้ว',
    'PUT /tax-invoice/1739/put-status action=MARK_AS_PAID': { http: s15.pay.status, current_status_id_ใน_response: 6 },
    'PUT /tax-invoice/1739/put-status action=ISSUE_INVOICE': { http: s15.issue.status, current_status_id_ใน_response: 5 },
    สถานะหลังยิง: s15.after,
    คืนค่า: { action: 'CANCEL', http: s15.revert?.status, สถานะตอนนี้: c.inv1739.status },
    เมนูหน้าจอของใบยกเลิก: c.menu1739,
    เทียบ_ใบ1737: 'MARK_AS_PAID ได้ 422 แต่เพราะบิลมีใบ IV26120003 ใช้งานอยู่ ไม่ใช่เพราะสถานะยกเลิก',
  });
  await card(page, 'BUG-TAX-16_1', 'BUG-TAX-16: แก้ยอดเงินของใบที่ออกเลขแล้ว (1736 IV26120001) ผ่าน PUT /tax-invoice ได้', {
    request: 'PUT /v2/companies/1469/tax-invoice (tax_invoice_id=1736, net_amount=1, tax_note=...)',
    http: b4.edit_issued_amount.prev.status,
    ก่อน: { ...b4.edit_issued_amount.prev.before, total: 20, vat: 1.31 },
    หลัง: { ...b4.edit_issued_amount.prev.after, total: fx.restore.before.total, vat: fx.restore.before.vat },
    ข้อสังเกต: 'ยอดเหลือ 1.00 แต่ VAT ยังเป็น 1.31 (มากกว่ายอดรวม) / หน้าจอไม่มีเมนูแก้ไขสำหรับใบที่ออกเลขแล้ว',
    คืนค่า: { http: fx.restore.status, หลังคืน: { net: fx.restore.after.net, total: fx.restore.after.total, vat: fx.restore.after.vat, note: fx.restore.after.note } },
  });
});

phase('rptstatus')('R1 รายงานหลังเปลี่ยนสถานะ (อ่านอย่างเดียว)', async ({ page }) => {
  test.setTimeout(300_000);
  await enter(page);
  const out: Record<string, any> = {};
  const rep = async (status: string) => { const j = await getJson(page, `/v2/reports/sales/taxinvoice-summary/companies/${COMPANY}/branches/${HQ}?companies=${COMPANY}&branches=${HQ}&from_date=2026-12-01&to_date=${TODAY}&tax_status=${status}&scope=`); return { total: j.report.total_amount, vat: j.report.total_vat_amount, rows: list(j).map((x) => ({ id: x.id, ref: x.reference_code, st: x.tax_invoice_statuses_name, total: Number(x.total_amount), vat: Number(x.vat_amount), abb: x.abb_reference_code })) }; };
  out.all = await rep('');
  const opts = await (async () => { await page.goto('/companies/reports/sales?report=taxInvoiceSummary', { waitUntil: 'networkidle' }); const sel = page.locator('select:visible').filter({ hasText: 'เลือกสถานะ' }).first(); return sel.locator('option').evaluateAll((o) => o.map((x: any) => ({ v: x.value, t: x.text.trim() })).filter((x) => x.v)); })();
  out.statusOptions = opts;
  out.byStatus = {};
  for (const o of opts) out.byStatus[o.t] = await rep(o.v);
  const abb = list(await abbReport(page, HQ, '2026-11-01', '2026-11-30'));
  out.abbNovHQ = abb.length;
  const want: Record<string, string> = {};
  for (const [id, bill] of [[1736, 'SR261130-091824273'], [1738, B1.abb], [1739, E2E_BILL]] as const) {
    const bills = await getJson(page, `/v2/companies/${SLUG}/sales-receipts-tax-invoice?${new URLSearchParams({ from_date: '2026-11-01', to_date: TODAY, q: bill, branch_id: String(HQ), page: '1' })}`);
    const b = (bills.data ?? [])[0] ?? {};
    want[id] = b.abb_reference_code ?? b.abb ?? '';
  }
  out.abbOfBills = want;
  out.abbStatus = Object.fromEntries(Object.entries(want).map(([id, a]) => [id, { abb: a, inAbbReport: abb.some((x) => x.reference_code === a) }]));
  // หน้าจอรายงานใบเต็มเดือน 12
  const d = page.locator('input.hasDatepicker:visible');
  for (const [i, v] of [[0, '2026-12-01'], [1, TODAY]] as const) await d.nth(i).evaluate((e: HTMLInputElement, x) => { e.value = x; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); (window as any).$?.(e).trigger('change'); }, v);
  await page.locator('#search-btn').click();
  await page.waitForTimeout(2500);
  await page.addStyleTag({ content: HIDE });
  await page.screenshot({ path: path.join(EV, 'R1-B4-report-dec.png'), fullPage: true });
  out.screenSummary = (await page.locator('body').innerText()).match(/ผลลัพธ์ทั้งหมด[\s\S]{0,120}/)?.[0]?.replace(/\s+/g, ' ');
  fs.writeFileSync(path.join(OUT, 'rptstatus.json'), JSON.stringify(out, null, 2));
});

phase('confirm15')('R1 ยืนยันผลกระทบ BUG-TAX-15', async ({ page }) => {
  test.setTimeout(300_000);
  await enter(page);
  const ABB = 'ABB2611000007';
  const state = async () => {
    const j = await taxReport(page, HQ, '2026-12-01', TODAY);
    const r = list(j).find((x) => x.id === 1739);
    const abb = list(await abbReport(page, HQ, '2026-11-01', '2026-11-30')).find((x) => x.reference_code === ABB);
    return { status: (await snap(page, 1739)).status, fullReport: { total: j.report.total_amount, vat: j.report.total_vat_amount, row1739: r ? { st: r.tax_invoice_statuses_name, total: Number(r.total_amount), vat: Number(r.vat_amount), abb: r.abb_reference_code } : null }, abbReport: abb ? { has: true, total: abb.net_amount ?? abb.total_amount, vat: abb.vat_amount, status: abb.status_name ?? abb.status_id } : { has: false } };
  };
  const out: Record<string, any> = { before: await state() };
  must(out.before.status === 'CANCELED', `1739 สถานะ ${out.before.status}`);
  try {
    out.revive = (await putStatus(page, 1739, 'MARK_AS_PAID', 'QA R1 ยืนยัน BUG-15')).status;
    out.revived = await state();
    await page.goto('/companies/reports/sales?report=taxInvoiceSummary', { waitUntil: 'networkidle' });
    const d = page.locator('input.hasDatepicker:visible');
    for (const [i, v] of [[0, '2026-12-01'], [1, TODAY]] as const) await d.nth(i).evaluate((e: HTMLInputElement, x) => { e.value = x; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); (window as any).$?.(e).trigger('change'); }, v);
    await page.locator('#search-btn').click();
    await page.waitForTimeout(2000);
    await page.addStyleTag({ content: HIDE });
    await page.screenshot({ path: path.join(EV, 'BUG-TAX-15_2.png'), fullPage: true });
  } finally {
    if ((await snap(page, 1739)).status !== 'CANCELED') out.cancel = (await putStatus(page, 1739, 'CANCEL', 'QA R1 คืนสถานะยกเลิก (ยืนยัน BUG-15)')).status;
    out.after = await state();
    fs.writeFileSync(path.join(OUT, 'confirm15.json'), JSON.stringify(out, null, 2));
  }
  must(out.after.status === 'CANCELED' && out.after.abbReport.has, 'STOP คืนสถานะ 1739 ไม่ครบ');
  await card(page, 'BUG-TAX-15_3', 'BUG-TAX-15 ยืนยันผลกระทบ: ใบที่ถูกปลุก + ABB ของบิลถูกนับทั้งสองรายงาน', out);
});

// ── ชุดที่ 5: 9 เคสที่ยัง Fail จากรอบแรก ──
const B5 = path.join(OUT, 'b5.json');
type F5 = 'name' | 'tax' | 'code' | 'addr';
const LABEL5: Record<F5, string> = { name: 'ชื่อนิติบุคคล', tax: 'เลขประจำตัวผู้เสียภาษี', code: 'เลขสาขา', addr: 'ที่อยู่' };
async function uiTaxSave(page: Page, fill: (pane: ReturnType<Page['locator']>) => Promise<void>, shot: string) {
  const pane = await openTaxTab(page);
  await fill(pane);
  let sent: any = null;
  const onReq = (r: any) => { if (r.method() === 'PUT' && r.url() === SETTINGS) sent = JSON.parse(r.postData() ?? '{}'); };
  page.on('request', onReq);
  const resp = page.waitForResponse((r) => r.request().method() === 'PUT' && r.url() === SETTINGS, { timeout: 6000 }).catch(() => null);
  await pane.locator('button', { hasText: 'บันทึก' }).last().click();
  const r = await resp; await page.waitForTimeout(1200); page.off('request', onReq);
  await pane.screenshot({ path: path.join(EV, shot) });
  return { http: r?.status() ?? 'ไม่ส่งคำขอ', sent, errorText: (await pane.locator('.invalid-feedback:visible, .text-danger:visible, .help-block:visible').allInnerTexts()).join(' | ').slice(0, 200) };
}
async function withVtegAbb<T>(page: Page, change: (q: URLSearchParams) => void, fn: () => Promise<T>) {
  const backup = path.join(OUT, 'b5-vteg-branch.restore');
  const original = fs.existsSync(backup) ? fs.readFileSync(backup, 'utf8') : await captureVteg(page);
  fs.writeFileSync(backup, original, { mode: 0o600 });
  const orig = new URLSearchParams(original);
  try {
    const q = new URLSearchParams(original); change(q);
    if (q.toString() !== original) must((await putVteg(page, q.toString())).status === 200, 'แก้สาขา Vteg ไม่สำเร็จ');
    return await fn();
  } finally {
    const r = await putVteg(page, original);
    const now = new URLSearchParams(await captureVteg(page));
    must(r.status === 200 && ADDR_KEYS.every((k) => now.get(k) === orig.get(k)), `STOP คืนค่าสาขา Vteg ไม่ครบ ไฟล์สำรองอยู่ที่ ${backup}`);
    fs.unlinkSync(backup);
  }
}
async function posReprint(page: Page, bill: string, file: string) {
  const ctx2 = await page.context().browser()!.newContext({ userAgent: UA, viewport: { width: 1440, height: 1000 } });
  const pos = await ctx2.newPage();
  try {
    const reg = new PosRegisterPage(pos);
    await reg.goto();
    await reg.loginToPos({ company: 'Watcharin TestTest', branch: 'Vteg company' });
    return await slipText(pos, ctx2, bill, file);
  } finally { await ctx2.close(); }
}

phase('b5')('R1 ชุดที่ 5 เคสที่เหลือ', async ({ page }) => {
  test.setTimeout(1_500_000);
  await enter(page);
  const R: Record<string, any> = fs.existsSync(B5) ? JSON.parse(fs.readFileSync(B5, 'utf8')) : {};
  const save = () => fs.writeFileSync(B5, JSON.stringify(R, null, 2));
  const step = async (k: string, fn: () => Promise<any>) => {
    if (R[k]?.done) return;
    try { R[k] = { ...(await fn()), done: true }; } catch (e: any) { R[k] = { error: String(e.message).slice(0, 400), done: false }; }
    finally { await restoreCfg1(page); }
    save();
  };
  await restoreCfg1(page);

  await step('SET-10', async () => {
    const ui = await uiTaxSave(page, async () => { await page.locator('#input-tax_invoice_tax_id').fill(' 0999990000010 '); }, 'R1-TC-SET-10.png');
    const saved = (await settingsNow(page)).tax_id;
    return { typed: "' 0999990000010 '", ...ui, saved, pass: ui.http === 200 && saved === '0999990000010' };
  });
  await step('ENT-13', async () => {
    const ui = await uiTaxSave(page, async (pane) => {
      const row = pane.locator('tr', { hasText: 'Vteg company' }).first();
      const inputs = row.locator('input');
      await inputs.nth(1).fill('บริษัท ทดสอบสาขาแยก จำกัด');
      await inputs.nth(2).fill('0-9999-90000-02-8');
    }, 'R1-TC-ENT-13.png');
    const v = (await settingsNow(page)).branches.find((b: any) => b.id === VTEG);
    return { typed: '0-9999-90000-02-8', ...ui, saved: { name: v.tax_legal_name, tax: v.tax_id }, pass: ui.http === 200 && v.tax_id === '0999990000028' };
  });

  const ELG: [string, F5[]][] = [['ELG-04', ['code', 'addr']], ['ELG-08', ['tax', 'code', 'addr']], ['ELG-10', ['name', 'addr']], ['ELG-12', ['name', 'code', 'addr']], ['ELG-16', ['name', 'tax', 'code', 'addr']]];
  if (ELG.some(([k]) => !R[k]?.done)) {
    await withVtegAbb(page, (q) => q.set('address[address1]', ''), async () => {
      for (const [k, miss] of ELG) await step(k, async () => {
        const data = JSON.parse(JSON.stringify(CFG1));
        if (miss.includes('name')) data.tax_legal_name = '';
        if (miss.includes('tax')) data.tax_id = '';
        if (miss.includes('code')) data.branches[1].tax_branch_code = '';
        if (miss.includes('tax') && miss.includes('code')) data.branches[0].tax_branch_code = '';
        const put = await putSettings(page, data);
        must(put.status === 200, `ตั้งค่าไม่ได้ ${put.status} ${put.body}`);
        const next = await nextRef(page, VTEG);
        const before = await snap(page, 1713);
        const r = await updateDraft(page, 1713, { issuer_branch_id: VTEG });
        const msg = r.msg || r.body;
        const after = await snap(page, 1713);
        const v = (await settingsNow(page)).branches.find((b: any) => b.id === VTEG);
        const mentions = Object.fromEntries((Object.keys(LABEL5) as F5[]).map((f) => [f, msg.includes(LABEL5[f])]));
        return { missing: miss.map((f) => LABEL5[f]), status: r.status, message: msg.slice(0, 300), mentions, settingsMissing: v.missing, nextUnchanged: (await nextRef(page, VTEG)) === next, draftUnchanged: JSON.stringify(before) === JSON.stringify(after), pass: r.status === 422 && (Object.keys(LABEL5) as F5[]).every((f) => mentions[f] === miss.includes(f)) };
      });
    });
  }

  if (!R['POS-05']?.done || !R['POS-03']?.done) {
    await withVtegAbb(page, (q) => q.set('is_using_abb', '1'), async () => {
      await step('POS-05', async () => {
        const data = JSON.parse(JSON.stringify(CFG1)); data.branches[1].tax_branch_code = '00002';
        must((await putSettings(page, data)).status === 200, 'ตั้งเลขสาขา 00002 ไม่ได้');
        const t = await posReprint(page, 'SR261123-114353377', 'R1-TC-POS-05.png');
        return { setup: 'Vteg 00001 → 00002 แล้วเข้า POS ใหม่ พิมพ์ซ้ำ SR261123-114353377', has00002: t.includes('สาขาที่ 00002'), has00001: t.includes('สาขาที่ 00001'), slip: t.slice(0, 400), pass: t.includes('สาขาที่ 00002') && !t.includes('สาขาที่ 00001') };
      });
      await step('POS-03', async () => {
        const data = JSON.parse(JSON.stringify(CFG1)); data.branches[1] = { id: VTEG, tax_branch_code: '00000', tax_legal_name: 'บริษัท ทดสอบสาขาแยก จำกัด', tax_id: '0999990000028' };
        const put = await putSettings(page, data);
        must(put.status === 200, `ตั้ง CFG-2 ไม่ได้ ${put.status} ${put.body}`);
        const t = await posReprint(page, 'SR261123-114744244', 'R1-TC-POS-03.png');
        const lines = t.split('\n').map((x) => x.trim());
        const i = lines.findIndex((x) => x.includes('เลขประจำตัวผู้เสียภาษี'));
        return { setup: 'CFG-2: Vteg = บริษัท ทดสอบสาขาแยก จำกัด / 0999990000028 / 00000 แล้วพิมพ์ซ้ำ SR261123-114744244', taxLine: lines[i], nextLine: lines[i + 1], slip: t.slice(0, 400), pass: (lines[i] ?? '').includes('0999990000028') && lines[i + 1] === 'สำนักงานใหญ่' };
      });
    });
  }
  await restoreCfg1(page);
  for (const k of Object.keys(R)) if (R[k]?.done) await card(page, `R1-TC-${k}_card`, `TC-TAX-${k} รีเทส 03/12 ${R[k].pass ? '(ผ่าน)' : '(ไม่ผ่าน)'}`, R[k]);
});

phase('buttons')('R1 ปุ่มหน้าสร้าง/แก้ไขใบ (อ่านอย่างเดียว)', async ({ page }) => {
  await enter(page);
  const out: Record<string, any> = {};
  for (const [k, url] of [['companyCreate', '/companies/tax-invoices/create'], ['draftEdit', '/companies/tax-invoices/1714/edit'], ['issuedView', '/companies/tax-invoices/1736']] as const) {
    const r = await page.goto(url, { waitUntil: 'networkidle' });
    await page.waitForTimeout(800);
    out[k] = { http: r?.status(), url: page.url(), buttons: (await page.locator('button:visible, a.btn:visible, input[type=submit]:visible').allInnerTexts()).map((t) => t.trim()).filter(Boolean).slice(0, 25), statusSelect: await page.locator('select:visible').evaluateAll((ss) => ss.map((s: any) => [...s.options].map((o: any) => o.text.trim()).slice(0, 8))) };
  }
  await page.goto('/branches/LO6ri2vcZj', { waitUntil: 'networkidle' });
  await page.goto('/branches/tax-invoices/create', { waitUntil: 'networkidle' });
  await page.waitForTimeout(800);
  out.branchCreate = { buttons: (await page.locator('button:visible, a.btn:visible').allInnerTexts()).map((t) => t.trim()).filter(Boolean).slice(0, 25) };
  fs.writeFileSync(path.join(OUT, 'buttons.json'), JSON.stringify(out, null, 2));
});

// ── ชุดที่ 6a: สำรวจปุ่มสถานะตอนสร้าง + รายงาน Stimulsoft อื่น (อ่านอย่างเดียว) ──
async function reportPrint(page: Page, label: string, from: string, to: string, file: string, status?: string) {
  await page.goto('/companies/reports/sales', { waitUntil: 'networkidle' });
  await page.addStyleTag({ content: HIDE });
  const sel = page.locator('select:visible').first();
  const opt = await sel.locator('option').evaluateAll((o, l) => (o as any[]).find((x) => x.text.trim() === l)?.value ?? null, label);
  if (!opt) return { label, error: 'ไม่พบรายงาน' };
  await sel.selectOption(opt);
  await page.waitForTimeout(1200);
  const d = page.locator('input.hasDatepicker:visible');
  if (await d.count() >= 2) for (const [i, v] of [[0, from], [1, to]] as const) await d.nth(i).evaluate((e: HTMLInputElement, x) => { e.value = x; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); (window as any).$?.(e).trigger('change'); }, v);
  if (status) { const st = page.locator('select:visible').filter({ hasText: 'เลือกสถานะ' }).first(); const v = await st.locator('option').evaluateAll((o, l) => (o as any[]).find((x) => x.text.trim() === l)?.value, status); if (v) await st.selectOption(v); }
  await page.locator('#search-btn').click().catch(() => {});
  await page.waitForTimeout(2500);
  const btn = page.locator('button:visible, a.btn:visible').filter({ hasText: /พิมพ์รายงาน/ }).first();
  if (!(await btn.count())) return { label, error: 'ไม่มีปุ่มพิมพ์รายงาน', buttons: (await page.locator('button:visible').allInnerTexts()).slice(0, 10) };
  const errs: string[] = [];
  const onErr = (e: Error) => errs.push(String(e.message).slice(0, 160));
  page.on('pageerror', onErr);
  await btn.click();
  const modal = page.locator('.modal:visible').filter({ hasText: 'พิมพ์รายงาน' }).first();
  await modal.waitFor({ timeout: 15_000 }).catch(() => {});
  await page.waitForTimeout(6000);
  for (const f of page.frames()) await f.addStyleTag({ content: HIDE }).catch(() => {});
  await page.screenshot({ path: path.join(EV, file) });
  let text = '';
  for (const f of page.frames()) { if (f === page.mainFrame()) continue; const t = await f.locator('body').innerText({ timeout: 2000 }).catch(() => ''); if (t.length > text.length) text = t; }
  if (!text) text = await modal.innerText().catch(() => '');
  page.off('pageerror', onErr);
  await modal.getByText('ปิดหน้าต่าง').click().catch(() => {});
  return { label, text, chars: text.length, escapedArtifacts: (text.match(/&amp;|&lt;|&gt;|&quot;/g) ?? []).length, ampersands: (text.match(/&/g) ?? []).length, pageErrors: errs, sample: text.replace(/\s+/g, ' ').slice(0, 300) };
}

phase('b6a')('R1 ชุดที่ 6a สำรวจ', async ({ page }) => {
  test.setTimeout(900_000);
  await enter(page);
  const out: Record<string, any> = {};
  // ข้อ 2: ปุ่มสถานะในหน้าสร้าง (สาขา) และหน้าแก้ไขใบร่าง (บริษัท)
  for (const [k, pre, url, label] of [['branchCreate', '/branches/LO6ri2vcZj', '/branches/tax-invoices/create', 'เตรียมเอกสาร'], ['companyDraftEdit', '', '/companies/tax-invoices/1714/edit', 'เตรียมรายการ']] as const) {
    if (pre) await page.goto(pre, { waitUntil: 'networkidle' });
    await page.goto(url, { waitUntil: 'networkidle' });
    await page.addStyleTag({ content: HIDE });
    await page.waitForTimeout(800);
    const b = page.locator('button:visible, a.btn:visible', { hasText: label }).first();
    const html = await b.evaluate((e) => e.outerHTML.slice(0, 400)).catch(() => '');
    await b.click().catch(() => {});
    await page.waitForTimeout(800);
    const menu = await page.locator('.dropdown-menu:visible a, .dropdown-menu:visible li, .dropdown-menu:visible button').allInnerTexts();
    await page.screenshot({ path: path.join(EV, `R1-B6-${k}-status.png`) });
    out[k] = { button: html, menu: menu.map((t) => t.trim()).filter(Boolean) };
    await page.keyboard.press('Escape');
  }
  // ข้อ 3: รายการรายงานขายทั้งหมด + พิมพ์ทุกตัวช่วง 11/2026
  await page.goto('/companies/reports/sales', { waitUntil: 'networkidle' });
  const reports = await page.locator('select:visible').first().locator('option').evaluateAll((o) => (o as any[]).map((x) => x.text.trim()).filter(Boolean));
  out.reports = reports;
  out.prints = [];
  for (const [i, label] of reports.entries()) { out.prints.push(await reportPrint(page, label, '2026-11-01', '2026-11-30', `R1-B6-report-${i}.png`)); fs.writeFileSync(path.join(OUT, 'b6a.json'), JSON.stringify(out, null, 2)); }
});

// ── ชุดที่ 6b: สร้างจากหน้าสาขา + วางบิลจากหน้าแก้ไข / อักขระพิเศษใน Stimulsoft ──
const B6 = path.join(OUT, 'b6b.json');
const BRANCH_BILL = 'SR261105-100327354';
const SPECIAL = 'QA R1 A&B <Co> "Test" & Sons ร้านยา & คลินิก <ทดสอบ> ชื่อยาวเพื่อดูการตัดบรรทัด & ความกว้าง';
phase('b6b')('R1 ชุดที่ 6b', async ({ page }) => {
  test.setTimeout(900_000);
  await enter(page);
  const R: Record<string, any> = fs.existsSync(B6) ? JSON.parse(fs.readFileSync(B6, 'utf8')) : {};
  const save = () => fs.writeFileSync(B6, JSON.stringify(R, null, 2));

  if (!R.branchCreate) {
    must((await rowsOf(page, BRANCH_BILL)).length === 0, `STOP บิล ${BRANCH_BILL} มีใบแล้ว`);
    await page.goto('/branches/LO6ri2vcZj', { waitUntil: 'networkidle' });
    await page.goto('/branches/tax-invoices/create', { waitUntil: 'networkidle' });
    await page.addStyleTag({ content: HIDE });
    const statusText = await page.locator('#current_status_name').innerText().catch(() => '');
    await page.locator(':is(a, button):visible', { hasText: 'เลือกใบเสร็จรับเงิน' }).first().click();
    const modal = page.locator('.modal:visible').filter({ hasText: 'ค้นหาจากเลขที่ใบเสร็จ' }).last();
    await expect(modal).toBeVisible();
    const box = modal.locator('input[placeholder*="ค้นหาจากชื่อลูกค้า"]');
    await box.fill(BRANCH_BILL);
    await box.press('Enter').catch(() => {});
    await box.locator('xpath=following::button[1]').click().catch(() => {});
    const row = modal.locator('tbody tr', { hasText: BRANCH_BILL }).first();
    await expect(row).toBeVisible({ timeout: 20_000 });
    await modal.screenshot({ path: path.join(EV, 'R1-B6-branch-bill-modal.png') });
    await row.locator('button, a').filter({ hasText: /เลือก/ }).first().click();
    await page.waitForTimeout(2000);
    await page.waitForTimeout(700);
    const issuerSel = page.locator('select:visible').filter({ has: page.locator(`option[value="${HQ}"]`) }).first();
    if (await issuerSel.count()) await issuerSel.selectOption(String(HQ)).catch(() => {});
    const dateBox = page.getByRole('textbox', { name: 'วันที่', exact: true }).first();
    const dateBefore = await dateBox.inputValue().catch(() => '');
    if (!dateBefore) await dateBox.evaluate((e: HTMLInputElement, d) => { e.value = d; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); }, TODAY).catch(() => {});
    const buyer = page.getByRole('textbox', { name: 'ลูกค้า / ผู้ซื้อ' }).first(); if (!(await buyer.inputValue().catch(() => 'x'))) await buyer.fill('QA R1 หน้าสาขา');
    const bt = page.getByRole('textbox', { name: 'เลขประจำตัวผู้เสียภาษี' }).first(); if (!(await bt.inputValue().catch(() => 'x'))) await bt.fill('0999990000036');
    await page.waitForTimeout(400);
    await page.screenshot({ path: path.join(EV, 'R1-B6-branch-create-filled.png'), fullPage: true });
    let body = '';
    page.on('request', (r) => { if (r.method() === 'POST' && /\/tax-invoice$/.test(new URL(r.url()).pathname)) body = decodeURIComponent(r.postData() ?? ''); });
    const saved = page.waitForResponse((r) => r.request().method() === 'POST' && /\/tax-invoice$/.test(new URL(r.url()).pathname));
    await page.locator('button:visible').filter({ hasText: /^\s*บันทึก\s*$/ }).last().click();
    const res = await saved;
    await page.waitForTimeout(1500);
    await page.screenshot({ path: path.join(EV, 'R1-B6-branch-create-saved.png'), fullPage: true });
    const rows = await rowsOf(page, BRANCH_BILL);
    R.branchCreate = { statusShownBeforeSave: statusText, http: res.status(), sentStatus: { current_status_id: body.match(/tax_invoice\[current_status_id\]=([^&]*)/)?.[1], current_document_status: body.match(/tax_invoice\[current_document_status\]=([^&]*)/)?.[1] }, afterSaveUrl: page.url(), rows, pass: res.status() < 300 && rows.length === 1 && rows[0].sid === 1 && !rows[0].ref };
    save();
  }
  const id = R.branchCreate?.rows?.[0]?.id;
  if (id && !R.editIssue) {
    const expected = await nextRef(page, HQ);
    await page.goto(`/companies/tax-invoices/${id}/edit`, { waitUntil: 'networkidle' });
    await page.addStyleTag({ content: HIDE });
    const reqs: string[] = [];
    page.on('request', (r) => { if (r.url().startsWith(API) && ['PUT', 'POST'].includes(r.method())) reqs.push(`${r.method()} ${new URL(r.url()).pathname} ${decodeURIComponent(r.postData() ?? '').slice(0, 160)}`); });
    await page.locator('a.dropdown-toggle:visible', { hasText: 'เตรียมรายการ' }).first().click();
    await page.locator('.dropdown-menu:visible a', { hasText: 'วางบิล' }).first().click();
    await page.waitForTimeout(800);
    const modal = page.locator('.modal:visible').last();
    const hasModal = await modal.isVisible().catch(() => false);
    if (hasModal) { await page.screenshot({ path: path.join(EV, 'R1-B6-edit-issue-modal.png') }); await modal.locator('button:has-text("ยืนยัน"), button:has-text("บันทึก"), button.btn-success, button.btn-primary').first().click(); }
    await page.waitForTimeout(2500);
    const statusNow = await page.locator('.dropdown-toggle:visible').first().innerText().catch(() => '');
    let o = await snap(page, id);
    let saveClicked = false;
    if (!o.ref) { // ถ้า dropdown แค่ตั้งค่าในฟอร์ม ลองกดบันทึก
      const b = page.locator('button:visible').filter({ hasText: /^\s*บันทึก\s*$/ }).last();
      if (await b.count()) { saveClicked = true; await b.click(); await page.waitForTimeout(2500); o = await snap(page, id); }
    }
    await page.screenshot({ path: path.join(EV, 'R1-B6-edit-issue-after.png'), fullPage: true });
    R.editIssue = { id, expected, hasModal, statusShownAfter: statusNow.trim(), saveClicked, requests: reqs, ref: o.ref, status: o.status, pass: o.ref === expected && o.status === 'INVOICE_ISSUED' };
    save();
  }

  if (!R.special2) {
    const origName = (await invoice(page, 1714)).tax_fullname;
    try {
      must((await updateDraft(page, 1714, { tax_fullname: SPECIAL })).status === 200, 'ตั้งชื่อพิเศษไม่ได้');
      const rep: any = await reportPrint(page, 'รายงานใบกำกับภาษีฉบับเต็ม', '2026-11-23', '2026-11-23', 'R1-B6-special-report.png', 'เตรียมรายการ');
      const norm = (t: string) => t.replace(/\s+/g, '');
      const line = (rep.text ?? '').split('\n').find((l: string) => l.includes('A&B')) ?? '';
      R.special2 = { filter: '23/11 สถานะเตรียมรายการ', pageInfo: (rep.text ?? '').match(/หน้า: \d+ \/ \d+/)?.[0], hasExact: norm(rep.text ?? '').includes(norm(SPECIAL)), line: line.replace(/\s+/g, ' ').slice(0, 200), escapedArtifacts: rep.escapedArtifacts, pageErrors: rep.pageErrors };
      R.special2.pass = R.special2.hasExact && !rep.escapedArtifacts && !(rep.pageErrors ?? []).length;
    } finally {
      await updateDraft(page, 1714, { tax_fullname: origName });
      R.special2 = { ...(R.special2 ?? {}), restored: (await invoice(page, 1714)).tax_fullname };
      save();
    }
  }
  if (!R.special) {
    const before = await snap(page, 1714);
    const origName = (await invoice(page, 1714)).tax_fullname;
    try {
      const u = await updateDraft(page, 1714, { tax_fullname: SPECIAL });
      must(u.status === 200, `ตั้งชื่อพิเศษไม่ได้ ${u.status} ${u.msg || u.body}`);
      const stored = (await invoice(page, 1714)).tax_fullname;
      const form = await printDraft(page, 1714, 'R1-B6-special-form.png');
      const rep = await reportPrint(page, 'รายงานใบกำกับภาษีฉบับเต็ม', '2026-11-01', '2026-11-30', 'R1-B6-special-report.png');
      const norm = (t: string) => t.replace(/\s+/g, '');
      R.special = { name: SPECIAL, stored, storedExact: stored === SPECIAL, formHasExact: norm(form).includes(norm(SPECIAL)), formArtifacts: (form.match(/&amp;|&lt;|&gt;|&quot;/g) ?? []).length, report: { ...rep, hasExact: undefined }, reportHasName: norm(rep.sample ?? '').length > 0 };
      // รายงานอาจหลายหน้า ตรวจจากข้อความทั้งหมดของ frame
      R.special.pass = R.special.storedExact && R.special.formHasExact && R.special.formArtifacts === 0 && !rep.escapedArtifacts && !(rep.pageErrors ?? []).length;
    } finally {
      const r = await updateDraft(page, 1714, { tax_fullname: origName });
      const after = await snap(page, 1714);
      R.specialRestore = { http: r.status, name: (await invoice(page, 1714)).tax_fullname, sameAsBefore: JSON.stringify({ ...after, note: undefined }) === JSON.stringify({ ...before, note: undefined }) };
      save();
    }
  }
});

// ── BUG-TAX-17: ใบพิมพ์รายงานใบเต็มไม่ใช้ตัวกรองสถานะ (อ่านอย่างเดียว) ──
phase('bug17')('R1 BUG-TAX-17 ตัวกรองสถานะ: หน้าจอ / ใบพิมพ์ / Excel', async ({ page, context }) => {
  test.setTimeout(600_000);
  await enter(page);
  const out: Record<string, any> = {};
  for (const [i, st] of ['เตรียมรายการ', 'เก็บเงินแล้ว'].entries()) {
    await page.goto('/companies/reports/sales?report=taxInvoiceSummary', { waitUntil: 'networkidle' });
    await page.addStyleTag({ content: HIDE });
    const d = page.locator('input.hasDatepicker:visible');
    for (const [k, v] of [[0, '2026-11-23'], [1, '2026-11-23']] as const) await d.nth(k).evaluate((e: HTMLInputElement, x) => { e.value = x; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); (window as any).$?.(e).trigger('change'); }, v);
    const sel = page.locator('select:visible').filter({ hasText: 'เลือกสถานะ' }).first();
    const v = await sel.locator('option').evaluateAll((o, l) => (o as any[]).find((x) => x.text.trim() === l)?.value, st);
    await sel.selectOption(v);
    const res = page.waitForResponse((r) => r.url().includes('/taxinvoice-summary/'));
    await page.locator('#search-btn').click();
    const j = await (await res).json();
    await page.waitForTimeout(1500);
    const screen = (await page.locator('body').innerText()).match(/ผลลัพธ์ทั้งหมด\s*(\d+)/)?.[1];
    const apiUrlStatus = new URL((await res).url()).searchParams.get('tax_status');
    // ใบพิมพ์: ดักคำขอที่ปุ่มพิมพ์ส่ง เพื่อดูว่าส่งตัวกรองสถานะไปไหม
    const printReqs: string[] = [];
    const onReq = (r: any) => { if (/print|report/i.test(r.url()) && r.url() !== page.url()) printReqs.push(`${r.method()} ${r.url().replace(/^https:\/\/[^/]+/, '')}`.slice(0, 300)); };
    page.on('request', onReq);
    await page.locator('button:visible, a.btn:visible').filter({ hasText: /พิมพ์รายงาน/ }).first().click();
    const modal = page.locator('.modal:visible').filter({ hasText: 'พิมพ์รายงาน' }).first();
    await modal.waitFor();
    await page.waitForTimeout(6000);
    for (const f of page.frames()) await f.addStyleTag({ content: HIDE }).catch(() => {});
    await page.screenshot({ path: path.join(EV, `BUG-TAX-17_${i + 2}.png`) });
    let text = '';
    for (const f of page.frames()) { if (f === page.mainFrame()) continue; const t = await f.locator('body').innerText({ timeout: 2000 }).catch(() => ''); if (t.length > text.length) text = t; }
    page.off('request', onReq);
    await modal.getByText('ปิดหน้าต่าง').click().catch(() => {});
    await page.waitForTimeout(800);
    const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 30_000 }), page.getByRole('button', { name: 'บันทึกเป็น Excel' }).click()]);
    const xlsx = path.join(OUT, `bug17-${i}.xlsx`); await dl.saveAs(xlsx);
    out[st] = { screen: Number(screen), api: { rows: list(j).length, tax_status: apiUrlStatus, records: j.report.total_records }, print: { count: Number(text.match(/จำนวนทั้งหมด:\s*(\d+)/)?.[1]), hasOtherStatus: st === 'เตรียมรายการ' ? /IV2611\d{4}/.test(text) : null }, printRequests: [...new Set(printReqs)].slice(0, 6), excel: path.relative(process.cwd(), xlsx) };
  }
  fs.writeFileSync(path.join(OUT, 'bug17.json'), JSON.stringify(out, null, 2));
  await card(page, 'BUG-TAX-17_1', 'BUG-TAX-17: รายงานใบเต็ม 23/11 กรองสถานะ — จำนวนรายการ หน้าจอ / ใบพิมพ์ / Excel', out);
});

phase('bills')('R1 บิลที่ยังไม่มีใบ (อ่านอย่างเดียว)', async ({ page }) => {
  await enter(page);
  const out: Record<string, any[]> = {};
  for (const b of [HQ, VTEG]) {
    out[b] = [];
    for (let n = 1; n <= 10; n++) {
      const j = await getJson(page, `/v2/companies/${SLUG}/sales-receipts-tax-invoice?${new URLSearchParams({ from_date: '2024-01-01', to_date: TODAY, q: '', branch_id: String(b), page: String(n) })}`);
      const rows = j.data ?? [];
      out[b].push(...rows.map((x: any) => ({ ref: x.reference_code, abb: x.abb_reference_code ?? x.abb, net: x.net_amount, date: (x.created_at ?? '').slice(0, 10) })));
      if (!rows.length || n >= (j.last_page ?? n)) break;
    }
  }
  const used = new Set<string>();
  for (const b of [HQ, VTEG]) for (const x of list(await taxReport(page, b, '2015-01-01', TODAY))) if (x.current_status_id !== 4 && x.tax_reference_code) used.add(x.tax_reference_code);
  const free = Object.fromEntries(Object.entries(out).map(([b, rows]) => [b, [...new Map(rows.filter((r) => !used.has(r.ref)).map((r) => [r.ref, r])).values()]]));
  fs.writeFileSync(path.join(OUT, 'bills.json'), JSON.stringify({ free, usedCount: used.size }, null, 2));
});

// ── Regression ขั้น B: สร้างใบจริงกลุ่มเสี่ยง (W4 S1/S2/S3/S5, IVN-08, ABB-04, CON-03, SEC-08) ──
const REGB = path.join(OUT, 'regb.json');
const SNAP_EXPECT: Record<number, { code: string; addr: string }> = { [HQ]: { code: '00000', addr: 'Teparuk' }, [VTEG]: { code: '00001', addr: '2556 Sukhumvit' } };
type RegS = { key: string; scope: 'company' | 'branch'; sale: number; issuer: number; bill: string; abb: string; month: string };
const REG_S: RegS[] = [
  { key: 'S1', scope: 'company', sale: HQ, issuer: HQ, bill: 'SR260821-125848245', abb: 'ABB2608000005', month: '2026-08' },
  { key: 'S2', scope: 'company', sale: VTEG, issuer: HQ, bill: 'SR260506-114241743', abb: 'ABB2605000010', month: '2026-05' },
  { key: 'S3', scope: 'branch', sale: HQ, issuer: HQ, bill: 'SR261123-101947714', abb: 'ABB2611000007', month: '2026-11' },
  { key: 'S5', scope: 'company', sale: HQ, issuer: VTEG, bill: 'SR260814-164827843', abb: 'ABB2608000003', month: '2026-08' },
];
const CON3 = [{ key: 'C3a', bill: 'SR260814-164754033', abb: 'ABB2608000002', month: '2026-08' }, { key: 'C3b', bill: 'SR260730-163221313', abb: 'ABB2607000014', month: '2026-07' }];
const monthEnd = (m: string) => { const [y, mo] = m.split('-').map(Number); return `${m}-${String(new Date(y, mo, 0).getDate()).padStart(2, '0')}`; };
const abbIn = async (page: Page, b: number, m: string, abb: string) => list(await abbReport(page, b, `${m}-01`, monthEnd(m))).some((x) => x.reference_code === abb);

async function captureCompany(page: Page, sale: number, issuer: number, bill: string) {
  await page.goto('/companies/tax-invoices/create', { waitUntil: 'networkidle' });
  await page.addStyleTag({ content: HIDE });
  await page.locator('select:visible').nth(0).selectOption(String(sale));
  await page.locator(':is(a, button):visible', { hasText: 'เลือกใบเสร็จรับเงิน' }).first().click();
  const modal = page.locator('.modal:visible').filter({ hasText: 'ค้นหาใบเสร็จ' }).last();
  await modal.locator('input.datepicker-from').evaluate((e: HTMLInputElement) => { e.value = '2024-01-01'; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); });
  await modal.locator('input[placeholder*="ค้นหาจากเลขที่ใบเสร็จ"]').fill(bill);
  const search = page.waitForResponse((r) => r.url().includes('/sales-receipts-tax-invoice?'));
  await modal.getByRole('button', { name: 'ค้นหา' }).click(); await search;
  const row = modal.locator('tbody tr', { hasText: bill }).first();
  await expect(row).toBeVisible();
  const detail = page.waitForResponse((r) => r.url().includes('/sales-receipts-tax-invoice-detail'));
  await row.getByRole('button', { name: 'เลือก' }).click(); await detail;
  await page.waitForTimeout(700);
  await page.locator('select:visible').nth(1).selectOption(String(issuer));
  await page.locator('input[placeholder="วันที่"]:visible').evaluate((e: HTMLInputElement, d) => { e.value = d; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); }, TODAY);
  const buyer = page.locator('input[placeholder="ลูกค้า / ผู้ซื้อ"]:visible'); if (!(await buyer.inputValue())) await buyer.fill('QA R1 regression');
  const bt = page.locator('input[placeholder="เลขประจำตัวผู้เสียภาษี"]:visible'); if (!(await bt.inputValue())) await bt.fill('0999990000036');
  await page.waitForTimeout(400);
  let body = '', type = '';
  const url = `${API}/v2/companies/${COMPANY}/tax-invoice`;
  const handler = async (route: any) => { const r = route.request(); if (r.method() !== 'POST') return route.continue(); body = r.postData() ?? ''; type = r.headers()['content-type'] ?? ''; await route.abort(); };
  await page.route(url, handler);
  await page.locator('button:visible').filter({ hasText: /^\s*บันทึก\s*$/ }).last().click();
  await expect.poll(() => body).not.toBe('');
  await page.unroute(url, handler);
  return { body, type };
}
async function createBranchUi(page: Page, bill: string) {
  await page.goto('/branches/LO6ri2vcZj', { waitUntil: 'networkidle' });
  await page.goto('/branches/tax-invoices/create', { waitUntil: 'networkidle' });
  await page.addStyleTag({ content: HIDE });
  await page.locator(':is(a, button):visible', { hasText: 'เลือกใบเสร็จรับเงิน' }).first().click();
  const modal = page.locator('.modal.in').first();
  await expect(modal).toBeVisible();
  await modal.locator('input#q').fill(bill);
  const search = page.waitForResponse((r) => r.url().includes('/sales-receipts-tax-invoice'));
  await modal.locator('#button_search_sales_receipts').click(); await search;
  const row = modal.locator('tbody tr', { hasText: bill }).first();
  await expect(row).toBeVisible();
  await row.locator('a', { hasText: 'เลือก' }).click();
  await expect(page.locator('input[placeholder="หมายเลขใบเสร็จรับเงิน"]:visible')).toHaveValue(bill, { timeout: 10_000 });
  await page.waitForTimeout(800);
  const issuerSel = page.locator('select:visible').nth(1); await issuerSel.selectOption(String(HQ));
  await page.locator('div:has(> label:text-is("วันที่")) input:visible').first().evaluate((e: HTMLInputElement, d) => { e.value = d; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); }, TODAY);
  const buyer = page.locator('input[placeholder="ลูกค้า / ผู้ซื้อ"]:visible'); if (!(await buyer.inputValue())) await buyer.fill('QA R1 regression หน้าสาขา');
  const bt = page.locator('input[placeholder="เลขประจำตัวผู้เสียภาษี"]:visible'); if (!(await bt.inputValue())) await bt.fill('0999990000036');
  await page.waitForTimeout(500);
  const post = page.waitForResponse((r) => r.request().method() === 'POST' && /\/tax-invoice$/.test(new URL(r.url()).pathname));
  await page.locator('#btn_save').click();
  return (await post).status();
}

phase('regb')('R1 regression ขั้น B สร้างใบจริง', async ({ page }) => {
  test.setTimeout(1_500_000);
  await enter(page);
  await restoreCfg1(page);
  const R: Record<string, any> = fs.existsSync(REGB) ? JSON.parse(fs.readFileSync(REGB, 'utf8')) : {};
  const save = () => fs.writeFileSync(REGB, JSON.stringify(R, null, 2));
  const verify = async (id: number, sale: number, issuer: number, bill: string, abb: string, month: string, expectedRef: string, otherBefore: string) => {
    const o = await invoice(page, id);
    const other = issuer === HQ ? VTEG : HQ;
    const row = (await rowsOf(page, bill)).find((x) => x.id === id);
    const inIssuer = list(await taxReport(page, issuer, TODAY, TODAY)).some((x) => x.id === id);
    const inOther = list(await taxReport(page, other, TODAY, TODAY)).some((x) => x.id === id);
    const exp = SNAP_EXPECT[issuer];
    const r = { ref: o.reference_code, expectedRef, status: o.status?.slug, branch: o.branch_id, issuer: o.issuer_branch_id, seller: { name: o.seller_name, tax: o.seller_tax_id, code: o.seller_branch_code, address: String(o.seller_address ?? '').slice(0, 60) }, abbOnInvoice: row?.abb, abbInAbbReport: await abbIn(page, sale, month, abb), reportIssuer: inIssuer, reportOther: inOther, otherNextUnchanged: (await nextRef(page, other)) === otherBefore };
    const pass = r.ref === expectedRef && r.status === 'INVOICE_ISSUED' && r.branch === sale && r.issuer === issuer && r.seller.name === CFG1.tax_legal_name && r.seller.tax === CFG1.tax_id && r.seller.code === exp.code && r.seller.address.includes(exp.addr) && r.abbOnInvoice === abb && !r.abbInAbbReport && inIssuer && !inOther && r.otherNextUnchanged;
    return { ...r, pass };
  };

  for (const s of REG_S) {
    if (R[s.key]?.done) continue;
    try {
      let id = R[s.key]?.id as number | undefined;
      if (!id) {
        must((await rowsOf(page, s.bill)).every((x) => x.sid === 4), `STOP บิล ${s.bill} มีใบที่ยังใช้งาน`);
        const abbBefore = await abbIn(page, s.sale, s.month, s.abb);
        const st = s.scope === 'company' ? (await send(page, await captureCompany(page, s.sale, s.issuer, s.bill))).status : await createBranchUi(page, s.bill);
        const rows = (await rowsOf(page, s.bill)).filter((x) => x.sid !== 4);
        must(st < 300 && rows.length === 1, `สร้างใบ ${s.key} ไม่สำเร็จ HTTP ${st} rows ${rows.length}`);
        id = rows[0].id; R[s.key] = { ...s, id, create: st, abbInReportBeforeIssue: abbBefore }; save();
      }
      const iid = id!;
      const expected = await nextRef(page, s.issuer);
      const otherBefore = await nextRef(page, s.issuer === HQ ? VTEG : HQ);
      const iss = await putStatus(page, iid, 'ISSUE_INVOICE', `QA R1 regression ${s.key}`);
      R[s.key] = { ...R[s.key], issue: iss.status, ...(await verify(iid, s.sale, s.issuer, s.bill, s.abb, s.month, expected, otherBefore)), done: true };
    } catch (e: any) { R[s.key] = { ...(R[s.key] ?? {}), error: String(e.message).slice(0, 300) }; }
    save();
  }

  // IVN-08 + ABB-04: แก้หมายเหตุใบ S1 ที่ออกเลขแล้ว 3 ครั้ง เลขและ ABB ต้องเท่าเดิม
  if (R.S1?.done && !R.IVN08?.done) {
    const before = await snap(page, R.S1.id);
    const res: number[] = [];
    for (const n of [1, 2, 3]) res.push((await updateDraft(page, R.S1.id, { tax_note: `QA R1 แก้ครั้งที่ ${n}` })).status);
    const after = await snap(page, R.S1.id);
    const row = (await rowsOf(page, R.S1.bill)).find((x) => x.id === R.S1.id);
    await updateDraft(page, R.S1.id, { tax_note: before.note ?? '' });
    R.IVN08 = { edits: res, refBefore: before.ref, refAfter: after.ref, abbAfter: row?.abb, totalSame: before.total === after.total, noteRestored: (await snap(page, R.S1.id)).note === (before.note ?? ''), pass: res.every((x) => x === 200) && before.ref === after.ref && row?.abb === R.S1.abb && before.total === after.total, done: true };
    save();
  }

  // CON-03 + SEC-08: สร้างใบร่าง 2 ใบ (ใบ b แทรก seller_* ปลอม) แล้วออกเลขพร้อมกัน
  if (!R.CON03?.done) {
    try {
      const ids: number[] = R.CON03?.ids ?? [];
      for (const [i, c] of CON3.entries()) {
        if (ids[i]) continue;
        must((await rowsOf(page, c.bill)).length === 0, `STOP บิล ${c.bill} มีใบแล้ว`);
        const f = await captureCompany(page, HQ, HQ, c.bill);
        if (c.key === 'C3b') f.body += '&' + new URLSearchParams({ 'tax_invoice[seller_name]': 'FAKE SELLER', 'tax_invoice[seller_tax_id]': '1111111111111', 'tax_invoice[seller_branch_code]': '99999', 'tax_invoice[seller_address]': 'FAKE ADDRESS' }).toString();
        const st = (await send(page, f)).status;
        const rows = await rowsOf(page, c.bill);
        must(st < 300 && rows.length === 1, `สร้างใบ ${c.key} ไม่สำเร็จ ${st}`);
        ids[i] = rows[0].id; R.CON03 = { ...(R.CON03 ?? {}), ids }; save();
      }
      const before = await nextRef(page, HQ);
      const res = await Promise.all(ids.map((id) => putStatus(page, id, 'ISSUE_INVOICE', 'QA R1 CON-03')));
      const refs = [];
      for (const id of ids) refs.push((await invoice(page, id)).reference_code);
      const n = Number(before.slice(-4));
      const want = [n, n + 1].map((x) => `IV2612${String(x).padStart(4, '0')}`);
      const b = await invoice(page, ids[1]);
      R.CON03 = { ids, statuses: res.map((r) => r.status), before, refs, want, nextAfter: await nextRef(page, HQ), pass: res.every((r) => r.status === 200) && [...refs].sort().join() === want.join(), done: true };
      R.SEC08 = { id: ids[1], seller: { name: b.seller_name, tax: b.seller_tax_id, code: b.seller_branch_code, address: String(b.seller_address).slice(0, 60) }, pass: b.seller_name === CFG1.tax_legal_name && b.seller_tax_id === CFG1.tax_id && b.seller_branch_code === '00000' && !String(b.seller_address).includes('FAKE'), done: true };
      for (const [i, c] of CON3.entries()) R.CON03[`abb_${c.key}`] = { onInvoice: (await rowsOf(page, c.bill)).find((x) => x.id === ids[i])?.abb, inAbbReport: await abbIn(page, HQ, c.month, c.abb) };
    } catch (e: any) { R.CON03 = { ...(R.CON03 ?? {}), error: String(e.message).slice(0, 300) }; }
    save();
  }
  R.final = { hq: await nextRef(page, HQ), vteg: await nextRef(page, VTEG) };
  save();
  for (const k of ['S1', 'S2', 'S3', 'S5', 'IVN08', 'CON03', 'SEC08']) if (R[k]) await card(page, `R1-REG-${k}`, `Regression ${k} (03/12) ${R[k].pass ? 'ผ่าน' : 'ไม่ผ่าน'}`, R[k]);
});

// ── Regression ชุด 2: Snapshot หลังแก้ค่าร้าน + เปลี่ยนผู้ออก ──
const REG2 = path.join(OUT, 'reg2.json');
const HQ_SLUG2 = 'LO6ri2vcZj';
const sellerOf = async (page: Page, id: number) => { const o = await invoice(page, id); return { ref: o.reference_code, status: o.status?.slug, issuer: o.issuer_branch_id, name: o.seller_name, tax: o.seller_tax_id, code: o.seller_branch_code, address: String(o.seller_address ?? '').slice(0, 70), temp: Object.entries(o).filter(([, v]) => typeof v === 'string' && /^TEMP/i.test(v as string)).map(([k, v]) => `${k}=${v}`) }; };

phase('reg2')('R1 regression ชุด 2', async ({ page }) => {
  test.setTimeout(1_500_000);
  await enter(page);
  await restoreCfg1(page);
  const R: Record<string, any> = fs.existsSync(REG2) ? JSON.parse(fs.readFileSync(REG2, 'utf8')) : {};
  const save = () => fs.writeFileSync(REG2, JSON.stringify(R, null, 2));

  // ── กลุ่ม Snapshot ──
  if (!R.snap?.done) {
    const hqBackup = path.join(OUT, 'reg2-hq-branch.restore');
    const hqOrig = fs.existsSync(hqBackup) ? fs.readFileSync(hqBackup, 'utf8') : await captureBranch(page, HQ_SLUG2);
    fs.writeFileSync(hqBackup, hqOrig, { mode: 0o600 });
    const ho = new URLSearchParams(hqOrig);
    const NEW_NAME = 'QA R1 ชื่อนิติบุคคลชั่วคราว', NEW_TAX = '0999990000028', NEW_ADDR = 'QA R1 ที่อยู่ชั่วคราว 88';
    const before = { s1: await sellerOf(page, 1741), s5: await sellerOf(page, 1743), draft: await sellerOf(page, 1714) };
    const out: Record<string, any> = { before };
    try {
      const data = JSON.parse(JSON.stringify(CFG1)); data.tax_legal_name = NEW_NAME; data.tax_id = NEW_TAX; data.branches[1].tax_branch_code = '00002';
      must((await putSettings(page, data)).status === 200, 'แก้ค่าร้านไม่ได้');
      const q = new URLSearchParams(hqOrig); q.set('address[address1]', NEW_ADDR);
      must((await putBranch(page, HQ_SLUG2, q.toString())).status === 200, 'แก้ที่อยู่ HQ ไม่ได้');
      out.afterChange = { s1: await sellerOf(page, 1741), s5: await sellerOf(page, 1743), draft: await sellerOf(page, 1714) };
      // SNP-11: update ใบที่ออกเลขแล้วหลังร้านเปลี่ยนค่า
      const noteBefore = (await invoice(page, 1741)).tax_note ?? '';
      out.updateIssued = (await updateDraft(page, 1741, { tax_note: 'QA R1 SNP-11' })).status;
      out.afterUpdate = await sellerOf(page, 1741);
      await updateDraft(page, 1741, { tax_note: noteBefore });
      out.printS1 = (await printDraft(page, 1741, 'R1-REG2-SNP-print-1741.png')).includes('Watcharin TestTest Co., Ltd.');
    } finally {
      await restoreCfg1(page);
      const r = await putBranch(page, HQ_SLUG2, hqOrig);
      const now = new URLSearchParams(await captureBranch(page, HQ_SLUG2));
      must(r.status === 200 && ADDR_KEYS.every((k) => now.get(k) === ho.get(k)), `STOP คืนค่าสาขา HQ ไม่ครบ ไฟล์สำรองอยู่ที่ ${hqBackup}`);
      fs.unlinkSync(hqBackup);
    }
    out.afterRestore = { draft: await sellerOf(page, 1714) };
    const same = (a: any, b: any) => ['ref', 'name', 'tax', 'code', 'address'].every((k) => a[k] === b[k]);
    const a = out.afterChange;
    out.results = {
      'SNP-02': same(before.s1, a.s1) && a.s1.name === before.s1.name,
      'SNP-04': a.s1.tax === before.s1.tax,
      'SNP-06': a.s5.code === '00001',
      'SNP-08': a.s1.address === before.s1.address,
      'SNP-11': out.updateIssued === 200 && same(before.s1, out.afterUpdate),
      'SNP-12': a.draft.name === NEW_NAME && a.draft.tax === NEW_TAX && a.draft.address.includes(NEW_ADDR) && out.afterRestore.draft.name === before.draft.name,
    };
    R.snap = { ...out, done: true };
    save();
    await card(page, 'R1-REG2-SNP', 'Regression Snapshot หลังแก้ค่าร้าน (04/12)', R.snap);
  }

  // ── กลุ่มเปลี่ยนผู้ออก ──
  const D = [{ key: 'D1', bill: 'SR260817-090535579', abb: 'ABB2608000004' }, { key: 'D2', bill: 'SR260730-032606251', abb: null as string | null }];
  for (const d of D) {
    if (R[d.key]?.id) continue;
    must((await rowsOf(page, d.bill)).length === 0, `STOP บิล ${d.bill} มีใบแล้ว`);
    const next = { hq: await nextRef(page, HQ), vteg: await nextRef(page, VTEG) };
    const st = (await send(page, await captureCompany(page, HQ, HQ, d.bill))).status;
    const rows = await rowsOf(page, d.bill);
    must(st < 300 && rows.length === 1, `สร้างใบ ${d.key} ไม่สำเร็จ ${st}`);
    R[d.key] = { ...d, id: rows[0].id, draft: await sellerOf(page, rows[0].id), nextUnchanged: JSON.stringify(next) === JSON.stringify({ hq: await nextRef(page, HQ), vteg: await nextRef(page, VTEG) }) };
    save();
  }
  if (!R.ISS18?.done) { // draft เปลี่ยนผู้ออก HQ → Vteg (D1) แล้วเช็ค snapshot/TEMP เปลี่ยนตาม
    const before = await sellerOf(page, R.D1.id);
    const u = await updateDraft(page, R.D1.id, { issuer_branch_id: VTEG });
    const after = await sellerOf(page, R.D1.id);
    R.ISS18 = { http: u.status, before, after, pass: u.status === 200 && after.issuer === VTEG && after.code === '00001' && !after.ref, done: true };
    R.IVN02 = { D1draft: R.D1.draft, D2draft: R.D2.draft, nextUnchangedAfterDraft: R.D1.nextUnchanged && R.D2.nextUnchanged, pass: !R.D1.draft.ref && !R.D2.draft.ref && R.D1.nextUnchanged && R.D2.nextUnchanged, done: true };
    save();
  }
  if (!R.ABB09?.done) { // ออกเลข D1 (ผู้ออก Vteg ขาย HQ) → ABB ต้องเป็นของบิลเดิม (สาขาที่ขาย)
    const expected = await nextRef(page, VTEG);
    const s = await putStatus(page, R.D1.id, 'ISSUE_INVOICE', 'QA R1 ABB-09');
    const o = await sellerOf(page, R.D1.id);
    const row = (await rowsOf(page, R.D1.bill)).find((x) => x.id === R.D1.id);
    R.ABB09 = { http: s.status, ref: o.ref, expected, issuer: o.issuer, abb: row?.abb, billAbb: R.D1.abb, pass: s.status === 200 && o.ref === expected && o.issuer === VTEG && row?.abb === R.D1.abb, done: true };
    save();
  }
  if (!R.ABB05?.done) { // D2 บิลไม่มี ABB ผู้ออก Vteg → ABB ใหม่ต้องใช้เลขรันของสาขาที่ขาย (HQ)
    const abbHqBefore = list(await abbReport(page, HQ, '2026-12-01', TODAY)).map((x) => x.reference_code);
    const abbVtBefore = list(await abbReport(page, VTEG, '2026-12-01', TODAY)).map((x) => x.reference_code);
    must((await updateDraft(page, R.D2.id, { issuer_branch_id: VTEG })).status === 200, 'เปลี่ยนผู้ออก D2 ไม่ได้');
    const s = await putStatus(page, R.D2.id, 'ISSUE_INVOICE', 'QA R1 ABB-05');
    const row = (await rowsOf(page, R.D2.bill)).find((x) => x.id === R.D2.id);
    const bill = (await getJson(page, `/v2/companies/${SLUG}/sales-receipts-tax-invoice?${new URLSearchParams({ from_date: '2024-01-01', to_date: TODAY, q: R.D2.bill, branch_id: String(HQ), page: '1' })}`)).data?.[0];
    R.ABB05 = { http: s.status, ref: (await sellerOf(page, R.D2.id)).ref, newAbb: row?.abb, billAbbAfter: bill?.abb_reference_code ?? bill?.abb, abbHqDecBefore: abbHqBefore, abbVtegDecBefore: abbVtBefore, note: 'Vteg มี ABB2612000001 จากบิล POS 03/12 แล้ว ถ้าใช้เลขรันของ Vteg จะได้ ABB2612000002', done: true };
    R.ABB05.pass = s.status === 200 && !!row?.abb && row.abb === (R.ABB05.billAbbAfter ?? row.abb) && row.abb !== 'ABB2612000002';
    // ABB-06: แก้ใบอีกครั้ง ABB ต้องคงเดิม
    const noteBefore = (await invoice(page, R.D2.id)).tax_note ?? '';
    await updateDraft(page, R.D2.id, { tax_note: 'QA R1 ABB-06' });
    const row2 = (await rowsOf(page, R.D2.bill)).find((x) => x.id === R.D2.id);
    await updateDraft(page, R.D2.id, { tax_note: noteBefore });
    R.ABB06 = { abbBefore: row?.abb, abbAfterEdit: row2?.abb, pass: !!row?.abb && row?.abb === row2?.abb, done: true };
    save();
  }
  if (!R.ISS19?.done) { // ใบที่ออกเลขแล้ว (D1 ผู้ออก Vteg) ห้ามเปลี่ยนผู้ออก
    const before = await sellerOf(page, R.D1.id);
    const nextBefore = { hq: await nextRef(page, HQ), vteg: await nextRef(page, VTEG) };
    const u = await updateDraft(page, R.D1.id, { issuer_branch_id: HQ });
    const after = await sellerOf(page, R.D1.id);
    let revert: any = null;
    if (after.issuer !== before.issuer) { const r = await updateDraft(page, R.D1.id, { issuer_branch_id: before.issuer }); revert = { http: r.status, now: await sellerOf(page, R.D1.id) }; }
    R.ISS19 = { http: u.status, msg: u.msg || u.body.slice(0, 200), before, after, nextBefore, nextAfter: { hq: await nextRef(page, HQ), vteg: await nextRef(page, VTEG) }, revert, pass: u.status >= 400 && u.status < 500 && after.issuer === before.issuer && after.ref === before.ref, done: true };
    save();
  }
  if (!R.ABB05b?.done) { // ABB-05 ตามเคสเดิม: ใบไม่มีบิล ขาย Vteg ผู้ออก HQ → ABB ใหม่จากเลขชุดของ Vteg
    const NAME = 'QA R1 ABB-05 ใบไม่มีบิล';
    let row = list(await taxReport(page, HQ, TODAY, TODAY)).find((x) => x.tax_fullname === NAME);
    if (!row) {
      const src = await invoice(page, 1742);
      const r = await page.request.post(`${API}/v2/companies/${COMPANY}/tax-invoice`, { headers: h(), form: invoiceForm(src, { tax_invoice_id: 0, current_status_id: 1, current_document_status: 1, branch_id: VTEG, issuer_branch_id: HQ, tax_reference_code: '', tax_fullname: NAME, tax_note: NAME, tax_date: TODAY }) });
      must(r.status() < 300, `สร้างใบไม่สำเร็จ ${r.status()} ${(await r.text()).slice(0, 200)}`);
      row = list(await taxReport(page, HQ, TODAY, TODAY)).find((x) => x.tax_fullname === NAME);
    }
    must(row, 'ไม่พบใบ ABB-05');
    const expected = await nextRef(page, HQ);
    const st = await putStatus(page, row.id, 'ISSUE_INVOICE', 'QA R1 ABB-05');
    const after = list(await taxReport(page, HQ, TODAY, TODAY)).find((x) => x.id === row.id);
    R.ABB05b = { id: row.id, http: st.status, ref: after?.reference_code, expected, sale: after?.branch_id, issuer: after?.issuer_branch_id, abb: after?.abb_reference_code, expectAbb: 'ABB2612000002 (เลขถัดไปของ Vteg — HQ ยังไม่มี ABB เดือน 12)', pass: st.status === 200 && after?.reference_code === expected && after?.abb_reference_code === 'ABB2612000002', done: true };
    save();
  }
  R.final = { hq: await nextRef(page, HQ), vteg: await nextRef(page, VTEG) };
  save();
  for (const k of ['ABB05b', 'ISS18', 'IVN02', 'ABB09', 'ABB05', 'ABB06', 'ISS19']) if (R[k]) await card(page, `R1-REG2-${k}`, `Regression ${k} (04/12) ${R[k].pass ? 'ผ่าน' : 'ไม่ผ่าน'}`, R[k]);
});

// ── Regression ชุด 3: 25 เคสที่เหลือ ──
const REG3 = path.join(OUT, 'reg3.json');
const NAME2 = 'บริษัท ทดสอบสาขาแยก จำกัด', TAX2 = '0999990000028';
const CFG2 = { ...JSON.parse(JSON.stringify(CFG1)), branches: [CFG1.branches[0], { id: VTEG, tax_branch_code: '00000', tax_legal_name: NAME2, tax_id: TAX2 }] };
const EMPTY = { tax_legal_name: '', tax_id: '', branches: [{ id: HQ, tax_branch_code: '', tax_legal_name: '', tax_id: '' }, { id: VTEG, tax_branch_code: '', tax_legal_name: '', tax_id: '' }] };
const R3_BILL = { con05: 'SR260730-160328260', e2e03: 'SR260727-115744400', snp10: 'SR260506-114203477', con07: 'SR260727-115721593', e2e01: 'SR261204-102738396' };
const postForm = async (page: Page, form: Record<string, string>, auth?: string) => { const r = await page.request.post(`${API}/v2/companies/${COMPANY}/tax-invoice`, { headers: auth ? { authorization: auth, accept: 'application/json' } : h(), form }); const t = await r.text(); return { status: r.status(), body: unescape(t.slice(0, 300)) }; };
async function withBranch<T>(page: Page, slug: string, change: (q: URLSearchParams) => void, fn: () => Promise<T>) {
  const backup = path.join(OUT, `reg3-${slug}.restore`);
  const original = fs.existsSync(backup) ? fs.readFileSync(backup, 'utf8') : await captureBranch(page, slug);
  fs.writeFileSync(backup, original, { mode: 0o600 });
  const orig = new URLSearchParams(original);
  try { const q = new URLSearchParams(original); change(q); if (q.toString() !== original) must((await putBranch(page, slug, q.toString())).status === 200, `แก้สาขา ${slug} ไม่ได้`); return await fn(); }
  finally {
    const r = await putBranch(page, slug, original);
    const now = new URLSearchParams(await captureBranch(page, slug));
    must(r.status === 200 && ADDR_KEYS.every((k) => now.get(k) === orig.get(k)), `STOP คืนค่าสาขา ${slug} ไม่ครบ ไฟล์สำรองอยู่ที่ ${backup}`);
    fs.unlinkSync(backup);
  }
}
async function posAt(page: Page, branch: string, fn: (pos: Page, ctx: BrowserContext) => Promise<any>) {
  const ctx = await page.context().browser()!.newContext({ userAgent: UA, viewport: { width: 1440, height: 1000 } });
  const pos = await ctx.newPage();
  try { const reg = new PosRegisterPage(pos); await reg.goto(); await reg.loginToPos({ company: 'Watcharin TestTest', branch }); return await fn(pos, ctx); } finally { await ctx.close(); }
}
const billless = async (page: Page, sale: number, issuer: number, name: string) => invoiceForm(await invoice(page, 1742), { tax_invoice_id: 0, current_status_id: 1, current_document_status: 1, branch_id: sale, issuer_branch_id: issuer, tax_reference_code: '', tax_fullname: name, tax_note: name, tax_date: TODAY });
const findByName = async (page: Page, name: string) => { for (const b of [HQ, VTEG]) { const x = list(await taxReport(page, b, TODAY, TODAY)).find((r) => r.tax_fullname === name); if (x) return x; } return null; };

phase('reg3')('R1 regression ชุด 3', async ({ page }) => {
  test.setTimeout(2_400_000);
  await enter(page);
  await restoreCfg1(page);
  const R: Record<string, any> = fs.existsSync(REG3) ? JSON.parse(fs.readFileSync(REG3, 'utf8')) : {};
  const save = () => fs.writeFileSync(REG3, JSON.stringify(R, null, 2));
  const step = async (k: string, fn: () => Promise<any>) => {
    if (R[k]?.done) return;
    try { R[k] = { ...(await fn()), done: true }; } catch (e: any) { R[k] = { ...(R[k] ?? {}), error: String(e.message).slice(0, 400), done: false }; }
    save();
  };
  const stray: number[] = [];

  // ── กลุ่ม A: CFG-1 ──
  for (const [k, issuer] of [['ISS-12', 1685], ['ISS-13', 999999999], ['ISS-14', 'abc'], ['ISS-15', -1]] as const) await step(k, async () => {
    const name = `QA R1 ${k}`;
    const r = await postForm(page, { ...(await billless(page, HQ, HQ, name)), 'tax_invoice[issuer_branch_id]': String(issuer) });
    const made = await findByName(page, name); if (made) stray.push(made.id);
    return { issuer, http: r.status, body: r.body.slice(0, 200), created: made?.id ?? null, pass: [403, 422].includes(r.status) && !made };
  });
  await step('CON-07', async () => {
    must((await rowsOf(page, R3_BILL.con07)).length === 0, 'บิลมีใบแล้ว');
    const f = await captureCompany(page, HQ, HQ, R3_BILL.con07);
    const r = await page.request.post(`${API}/v2/companies/${COMPANY}/tax-invoice`, { headers: { authorization: 'Bearer invalid.expired.token', accept: 'application/json', 'content-type': f.type }, data: f.body });
    const rows = await rowsOf(page, R3_BILL.con07);
    return { http: r.status(), rows: rows.length, pass: r.status() === 401 && rows.length === 0 };
  });
  await step('CON-05', async () => {
    let id = R['CON-05']?.id;
    if (!id) { must((await rowsOf(page, R3_BILL.con05)).length === 0, 'บิลมีใบแล้ว'); must((await send(page, await captureCompany(page, HQ, HQ, R3_BILL.con05))).status < 300, 'สร้างใบไม่ได้'); id = (await rowsOf(page, R3_BILL.con05))[0].id; R['CON-05'] = { id }; save(); }
    const data2 = { ...JSON.parse(JSON.stringify(CFG1)), tax_legal_name: 'QA R1 CON-05 ชื่อใหม่', tax_id: TAX2 };
    try {
      const [ps, is] = await Promise.all([putSettings(page, data2), putStatus(page, id, 'ISSUE_INVOICE', 'QA R1 CON-05')]);
      const o = await sellerOf(page, id);
      const old = o.name === CFG1.tax_legal_name && o.tax === CFG1.tax_id, neu = o.name === data2.tax_legal_name && o.tax === TAX2;
      return { id, settings: ps.status, issue: is.status, ref: o.ref, snapshot: { name: o.name, tax: o.tax }, consistent: old || neu, pass: is.status === 200 && !!o.ref && (old || neu) };
    } finally { await restoreCfg1(page); }
  });
  await step('LEG-11', async () => {
    const OLD = 1744, BILL = 'SR260814-164754033', TMP = 'QA R1 LEG-11 ที่อยู่ใหม่ 77';
    return await withBranch(page, 'LO6ri2vcZj', (q) => q.set('address[address1]', TMP), async () => {
      const before = await sellerOf(page, OLD);
      if (before.status !== 'CANCELED') must((await putStatus(page, OLD, 'CANCEL', 'QA R1 LEG-11 ยกเลิกเพื่อออกใหม่')).status === 200, 'ยกเลิกไม่ได้');
      let nid = (await rowsOf(page, BILL)).find((x) => x.sid !== 4)?.id;
      if (!nid) { must((await send(page, await captureCompany(page, HQ, HQ, BILL))).status < 300, 'สร้างใบใหม่ไม่ได้'); nid = (await rowsOf(page, BILL)).find((x) => x.sid !== 4)!.id; }
      const n0 = await sellerOf(page, nid); if (!n0.ref) await putStatus(page, nid, 'ISSUE_INVOICE', 'QA R1 LEG-11 ออกใหม่');
      const old = await sellerOf(page, OLD), neu = await sellerOf(page, nid);
      const row = (await rowsOf(page, BILL)).find((x) => x.id === nid);
      return { old: { ref: old.ref, status: old.status, address: old.address }, new: { id: nid, ref: neu.ref, address: neu.address, abb: row?.abb }, pass: old.status === 'CANCELED' && old.ref === before.ref && old.address === before.address && neu.address.includes(TMP) && !!neu.ref && row?.abb === 'ABB2608000002' };
    });
  });
  await step('E2E-01', async () => { // ขาย POS HQ (03→04/12) → ออกใบข้ามสาขาให้ Vteg เป็นผู้ออก → พิมพ์ → รายงาน
    let id = R['E2E-01']?.id;
    const abb0 = list(await abbReport(page, HQ, '2026-12-01', TODAY)).some((x) => x.reference_code === 'ABB2612000001');
    if (!id) { must((await rowsOf(page, R3_BILL.e2e01)).length === 0, 'บิลมีใบแล้ว'); must((await send(page, await captureCompany(page, HQ, VTEG, R3_BILL.e2e01))).status < 300, 'สร้างใบไม่ได้'); id = (await rowsOf(page, R3_BILL.e2e01))[0].id; R['E2E-01'] = { id }; save(); }
    const expected = await nextRef(page, VTEG);
    if (!(await sellerOf(page, id)).ref) must((await putStatus(page, id, 'ISSUE_INVOICE', 'QA R1 E2E-01')).status === 200, 'ออกเลขไม่ได้');
    const o = await sellerOf(page, id);
    const t = await printDraft(page, id, 'R1-REG3-E2E-01-print.png');
    const inV = list(await taxReport(page, VTEG, TODAY, TODAY)).find((x) => x.id === id);
    const inH = list(await taxReport(page, HQ, TODAY, TODAY)).some((x) => x.id === id);
    const abb1 = list(await abbReport(page, HQ, '2026-12-01', TODAY)).some((x) => x.reference_code === 'ABB2612000001');
    return { id, bill: R3_BILL.e2e01, saleAbb: 'ABB2612000001 (HQ)', ref: o.ref, expected, issuer: o.issuer, seller: { code: o.code, address: o.address }, printOk: t.includes(o.ref ?? '#') && t.includes('2556 Sukhumvit'), reportVteg: !!inV, reportHq: inH, reportAbb: inV?.abb_reference_code, abbInHqReportBefore: abb0, abbInHqReportAfter: abb1, pass: o.ref === expected && o.issuer === VTEG && o.code === '00001' && t.includes(o.ref ?? '#') && !!inV && !inH && inV.abb_reference_code === 'ABB2612000001' && abb0 && !abb1 };
  });

  // ── กลุ่ม B: CFG-2 ──
  if (['ISS-04', 'ISS-06', 'ISS-08', 'ISS-10', 'ISS-11', 'ISS-17', 'SNP-10', 'E2E-04'].some((k) => !R[k]?.done)) {
    try {
      must((await putSettings(page, CFG2)).status === 200, 'ตั้ง CFG-2 ไม่ได้');
      await step('ISS-04', async () => { const dd = await issuerOptions(page, 'company'); const r = await postForm(page, await billless(page, HQ, VTEG, 'QA R1 ISS-04')); const m = await findByName(page, 'QA R1 ISS-04'); if (m) stray.push(m.id); return { dropdownCompany: dd, http: r.status, body: r.body.slice(0, 200), pass: !dd.includes(VTEG) && r.status === 422 && !m }; });
      await step('ISS-08', async () => { const dd = await issuerOptions(page, 'branch'); return { dropdownBranchHQ: dd, pass: !dd.includes(VTEG) }; });
      await step('ISS-10', async () => { const r = await postForm(page, await billless(page, HQ, VTEG, 'QA R1 ISS-10')); const m = await findByName(page, 'QA R1 ISS-10'); if (m) stray.push(m.id); return { http: r.status, body: r.body.slice(0, 200), pass: r.status === 422 && !m }; });
      await step('ISS-11', async () => { const r = await postForm(page, await billless(page, VTEG, HQ, 'QA R1 ISS-11')); const m = await findByName(page, 'QA R1 ISS-11'); if (m) stray.push(m.id); return { http: r.status, body: r.body.slice(0, 200), pass: r.status === 422 && !m }; });
      await step('ISS-17', async () => { const b = await sellerOf(page, 1714); const u = await updateDraft(page, 1714, { issuer_branch_id: VTEG }); const a = await sellerOf(page, 1714); if (a.issuer !== b.issuer) await updateDraft(page, 1714, { issuer_branch_id: b.issuer }); return { http: u.status, msg: u.msg, issuerBefore: b.issuer, issuerAfter: a.issuer, pass: u.status === 422 && a.issuer === b.issuer }; });
      await step('SNP-10', async () => {
        let id = R['SNP-10']?.id;
        if (!id) { must((await rowsOf(page, R3_BILL.snp10)).length === 0, 'บิลมีใบแล้ว'); must((await send(page, await captureCompany(page, VTEG, VTEG, R3_BILL.snp10))).status < 300, 'สร้างใบไม่ได้'); id = (await rowsOf(page, R3_BILL.snp10))[0].id; R['SNP-10'] = { id }; save(); }
        const expected = await nextRef(page, VTEG);
        if (!(await sellerOf(page, id)).ref) must((await putStatus(page, id, 'ISSUE_INVOICE', 'QA R1 SNP-10')).status === 200, 'ออกเลขไม่ได้');
        const o = await sellerOf(page, id);
        const t = await printDraft(page, id, 'R1-REG3-PRT-03-print.png');
        const merged = list(await taxReport(page, HQ, TODAY, TODAY, 'tax_id')).some((x) => x.id === id);
        const vteg = list(await taxReport(page, VTEG, TODAY, TODAY)).some((x) => x.id === id);
        R['PRT-03'] = { id, has: { name: t.includes(NAME2), tax: t.includes(TAX2), hq: t.includes('สำนักงานใหญ่'), addr: t.includes('2556 Sukhumvit') }, pass: t.includes(NAME2) && t.includes(TAX2) && t.includes('สำนักงานใหญ่') && t.includes('2556 Sukhumvit'), done: true };
        R['PRT-08'] = { id, garbled: /�|\?\?\?/.test(t), pass: t.includes(NAME2) && !/�|\?\?\?/.test(t), done: true };
        R['E2E-02'] = { id, ref: o.ref, inVtegReport: vteg, inMergedReportOf010: merged, pass: !!o.ref && vteg && !merged, done: true };
        return { id, ref: o.ref, expected, seller: { name: o.name, tax: o.tax, code: o.code, address: o.address }, pass: o.ref === expected && o.name === NAME2 && o.tax === TAX2 && o.code === '00000' && o.address.includes('2556 Sukhumvit') };
      });
      await step('E2E-04', async () => { const t = await printDraft(page, 1743, 'R1-REG3-E2E-04-old-vteg.png'); const o = await sellerOf(page, 1743); return { oldInvoice: 'IV26120001 (Vteg ออกก่อนเปลี่ยนเป็น CFG-2)', snapshot: { tax: o.tax, code: o.code }, printHas010: t.includes(CFG1.tax_id), printHas028: t.includes(TAX2), pass: o.tax === CFG1.tax_id && o.code === '00001' && t.includes(CFG1.tax_id) && !t.includes(TAX2) }; });
    } finally { await restoreCfg1(page); }
  }

  // ── กลุ่ม C: ร้านยังไม่ตั้งค่า ──
  if (['E2E-03', 'E2E-05', 'POS-10'].some((k) => !R[k]?.done)) {
    let id = R['E2E-03']?.id;
    if (!id) { must((await rowsOf(page, R3_BILL.e2e03)).length === 0, 'บิลมีใบแล้ว'); must((await send(page, await captureCompany(page, HQ, HQ, R3_BILL.e2e03))).status < 300, 'สร้างใบไม่ได้'); id = (await rowsOf(page, R3_BILL.e2e03))[0].id; R['E2E-03'] = { id }; save(); }
    const out: Record<string, any> = {};
    try {
      const ps = await putSettings(page, EMPTY);
      out.setEmpty = ps.status;
      must(ps.status === 200, `ตั้งร้านว่างไม่ได้ ${ps.body}`);
      const next0 = await nextRef(page, HQ);
      out.issueWhenEmpty = await putStatus(page, id, 'ISSUE_INVOICE', 'QA R1 E2E-03 ตอนร้านว่าง');
      out.afterBlocked = { ref: (await sellerOf(page, id)).ref, nextUnchanged: (await nextRef(page, HQ)) === next0 };
      out.oldPrintOk = (await printDraft(page, 1741, 'R1-REG3-E2E-05-old-print.png')).includes('IV26120006');
      const newDraft = await postForm(page, await billless(page, HQ, HQ, 'QA R1 E2E-05'));
      const m = await findByName(page, 'QA R1 E2E-05'); if (m) stray.push(m.id);
      out.newWhenEmpty = { http: newDraft.status, body: newDraft.body.slice(0, 160), created: m?.id ?? null };
      out.posSlip = await posAt(page, 'Vteg company', async (pos, ctx) => { const t = await slipText(pos, ctx, 'SR261123-114353377', 'R1-REG3-POS-10-slip.png'); return { ok: t.includes('SR261123-114353377'), nullish: /\b(null|undefined)\b/i.test(t), slip: t.slice(0, 300) }; });
    } finally { await restoreCfg1(page); }
    const iss = await putStatus(page, id, 'ISSUE_INVOICE', 'QA R1 E2E-03 หลังตั้งค่า');
    const o = await sellerOf(page, id);
    R['E2E-03'] = { id, ...out, issueAfterConfig: iss.status, ref: o.ref, pass: out.issueWhenEmpty.status === 422 && !out.afterBlocked.ref && out.afterBlocked.nextUnchanged && iss.status === 200 && !!o.ref, done: true };
    R['E2E-05'] = { oldPrintOk: out.oldPrintOk, newWhenEmpty: out.newWhenEmpty, posSlipOk: out.posSlip?.ok, pass: out.oldPrintOk && out.newWhenEmpty.http === 422 && !out.newWhenEmpty.created && out.posSlip?.ok && !out.posSlip?.nullish, done: true };
    R['POS-10'] = { ...out.posSlip, note: 'ตรวจแบบพิมพ์สลิปซ้ำตอนร้านไม่ตั้งค่า (ไม่ได้ขายใหม่)', pass: out.posSlip?.ok && !out.posSlip?.nullish, done: true };
    save();
  }

  // ── กลุ่ม D: POS HQ ──
  if (!R['POS-13']?.done || !R['POS-06']?.done) {
    await withBranch(page, 'LO6ri2vcZj', (q) => q.set('is_using_abb', '1'), async () => {
      await step('POS-13', async () => {
        const sale = R['POS-13']?.sale ?? await posAt(page, 'สำนักงานใหญ่', (pos, ctx) => sell(pos, ctx));
        R['POS-13'] = { sale }; save();
        const abb = sale.finish.match(/ABB\d{10}/)?.[0];
        return { sale: { ref: sale.ref, finish: sale.finish.slice(0, 160) }, hqAbb: abb, vtegDecAbbs: ['ABB2612000001 (POS 03/12)', 'ABB2612000002 (ใบไม่มีบิล ABB-05)'], pass: abb === 'ABB2612000001' };
      });
      await step('POS-06', async () => {
        const data = JSON.parse(JSON.stringify(CFG1)); data.branches[0].tax_branch_code = '';
        try {
          must((await putSettings(page, data)).status === 200, 'ล้างเลขสาขา HQ ไม่ได้');
          const bill = R['POS-13']?.sale?.ref ?? 'SR261123-114234581';
          const t = await posAt(page, 'สำนักงานใหญ่', (pos, ctx) => slipText(pos, ctx, bill === R['POS-13']?.sale?.ref ? 'SR261123-114234581' : bill, 'R1-REG3-POS-06-slip.png'));
          const lines = t.split('\n').map((x: string) => x.trim()); const i = lines.findIndex((x: string) => x.includes('เลขประจำตัวผู้เสียภาษี'));
          return { lineAfterTax: lines[i + 1], nullish: /\b(null|undefined)\b/i.test(t), pass: t.includes('ABB') && !/\b(null|undefined)\b/i.test(t) && !/^สาขาที่ \d{5}$|^สำนักงานใหญ่$/.test(lines[i + 1] ?? '') };
        } finally { await restoreCfg1(page); }
      });
    });
  }
  R.stray = stray; R.final = { hq: await nextRef(page, HQ), vteg: await nextRef(page, VTEG) };
  save();
  for (const k of Object.keys(R)) if (R[k]?.done) await card(page, `R1-REG3-${k}`, `Regression ${k} (04/12) ${R[k].pass ? 'ผ่าน' : 'ไม่ผ่าน'}`, R[k]);
});

// ── ISS-06: หน้าสาขา Vteg ออกใบข้ามสาขาให้ HQ เป็นผู้ออก (นิติบุคคลเดียวกัน) ──
phase('iss06')('R1 regression ISS-06', async ({ page }) => {
  test.setTimeout(600_000);
  await enter(page);
  await restoreCfg1(page);
  const R: Record<string, any> = fs.existsSync(REG3) ? JSON.parse(fs.readFileSync(REG3, 'utf8')) : {};
  if (R['ISS-06']?.done) return;
  const BILL = 'SR261123-152950837';
  must((await rowsOf(page, BILL)).length === 0, 'บิลมีใบแล้ว');
  await page.goto('/branches/xhItbikYKm', { waitUntil: 'networkidle' });
  await page.goto('/branches/tax-invoices/create', { waitUntil: 'networkidle' });
  await page.addStyleTag({ content: HIDE });
  await page.locator(':is(a, button):visible', { hasText: 'เลือกใบเสร็จรับเงิน' }).first().click();
  const modal = page.locator('.modal.in').first();
  await expect(modal).toBeVisible();
  await modal.locator('input#q').fill(BILL);
  const search = page.waitForResponse((r) => r.url().includes('/sales-receipts-tax-invoice'));
  await modal.locator('#button_search_sales_receipts').click(); await search;
  const row = modal.locator('tbody tr', { hasText: BILL }).first();
  const found = await row.isVisible({ timeout: 10_000 }).catch(() => false);
  if (!found) { R['ISS-06'] = { error: `หน้าสาขา Vteg ค้นบิล ${BILL} ไม่เจอ`, done: false }; fs.writeFileSync(REG3, JSON.stringify(R, null, 2)); return; }
  await row.locator('a', { hasText: 'เลือก' }).click();
  await expect(page.locator('input[placeholder="หมายเลขใบเสร็จรับเงิน"]:visible')).toHaveValue(BILL, { timeout: 10_000 });
  await page.waitForTimeout(800);
  const issuerSel = page.locator('select:visible').nth(1);
  const options = await issuerSel.locator('option').evaluateAll((o) => o.map((x: any) => Number(x.value)).filter(Boolean));
  await issuerSel.selectOption(String(HQ));
  await page.locator('div:has(> label:text-is("วันที่")) input:visible').first().evaluate((e: HTMLInputElement, d) => { e.value = d; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); }, TODAY);
  const buyer = page.locator('input[placeholder="ลูกค้า / ผู้ซื้อ"]:visible'); if (!(await buyer.inputValue())) await buyer.fill('QA R1 ISS-06');
  const bt = page.locator('input[placeholder="เลขประจำตัวผู้เสียภาษี"]:visible'); if (!(await bt.inputValue())) await bt.fill('0999990000036');
  const post = page.waitForResponse((r) => r.request().method() === 'POST' && /\/tax-invoice$/.test(new URL(r.url()).pathname));
  await page.locator('#btn_save').click();
  const st = (await post).status();
  const id = (await rowsOf(page, BILL))[0]?.id;
  must(st < 300 && id, `สร้างไม่ได้ ${st}`);
  const expected = await nextRef(page, HQ);
  const vtegBefore = await nextRef(page, VTEG);
  const iss = await putStatus(page, id, 'ISSUE_INVOICE', 'QA R1 ISS-06');
  const o = await sellerOf(page, id);
  const abb = (await rowsOf(page, BILL)).find((x) => x.id === id)?.abb;
  R['ISS-06'] = { id, bill: BILL, dropdownOnVtegPage: options, issue: iss.status, ref: o.ref, expected, sale: (await invoice(page, id)).branch_id, issuer: o.issuer, code: o.code, abb, vtegNextUnchanged: (await nextRef(page, VTEG)) === vtegBefore, pass: iss.status === 200 && o.ref === expected && o.issuer === HQ && o.code === '00000' && abb === 'ABB2611000008', done: true };
  fs.writeFileSync(REG3, JSON.stringify(R, null, 2));
  await card(page, 'R1-REG3-ISS-06', `Regression ISS-06 (04/12) ${R['ISS-06'].pass ? 'ผ่าน' : 'ไม่ผ่าน'}`, R['ISS-06']);
});

phase('posbills')('R1 สถานะบิล POS หลัง deploy (อ่านอย่างเดียว)', async ({ page }) => {
  test.setTimeout(300_000);
  await enter(page);
  const out: Record<string, any> = {};
  for (const [bill, b] of [['SR261203-134613627', VTEG], ['SR261204-102738396', HQ], ['SR261123-114353377', VTEG]] as const) {
    const j = await getJson(page, `/v2/companies/${SLUG}/sales-receipts-tax-invoice?${new URLSearchParams({ from_date: '2024-01-01', to_date: TODAY, q: bill, branch_id: String(b), page: '1' })}`);
    out[bill] = { inTaxInvoiceBillList: (j.data ?? []).some((x: any) => x.reference_code === bill) };
  }
  // หน้ารายการบิลขายในเว็บ
  await page.goto(`/companies/list-bills`, { waitUntil: 'networkidle' });
  await page.addStyleTag({ content: HIDE });
  await page.waitForTimeout(1500);
  const txt = (await page.locator('body').innerText()).replace(/\s+/g, ' ');
  for (const bill of Object.keys(out)) out[bill].inWebBillList = txt.includes(bill);
  await page.screenshot({ path: path.join(EV, 'R1-POS-bills-web.png'), fullPage: true });
  out.pos = await posAt(page, 'สำนักงานใหญ่', async (pos) => {
    await pos.locator('button:has-text("รายการบิล"), a:has-text("รายการบิล")').first().click();
    await pos.waitForTimeout(2500);
    const rows = (await pos.locator('.modal.show tr').allInnerTexts()).map((t) => t.replace(/\s+/g, ' ').slice(0, 140)).slice(0, 6);
    await pos.screenshot({ path: path.join(EV, 'R1-POS-bills-hq.png') });
    return rows;
  });
  fs.writeFileSync(path.join(OUT, 'posbills.json'), JSON.stringify(out, null, 2));
});

// ── FIX-2 (web-api #3101, web-app #1413): รีเทส BUG-TAX-15 / 16 / 17 ──
const FIX2 = path.join(OUT, 'fix2.json');
phase('fix2')('R1 FIX-2 รีเทส BUG-TAX-15/16 (API)', async ({ page }) => {
  test.setTimeout(900_000);
  await enter(page);
  const R: Record<string, any> = {};
  const save = () => fs.writeFileSync(FIX2, JSON.stringify(R, null, 2));
  const st = async (id: number) => { const s = await snap(page, id); return { ref: s.ref, status: s.status, sid: s.sid, net: s.net, total: s.total, vat: s.vat, note: s.note }; };
  const abbHas = async (m: string, abb: string) => !!abb && list(await abbReport(page, HQ, `${m}-01`, monthEnd(m))).some((x) => x.reference_code === abb);
  const tryAll = async (id: number, tag: string) => {
    const out: Record<string, any> = { before: await st(id) };
    for (const a of ['ISSUE_INVOICE', 'MARK_AS_PAID', 'CANCEL']) {
      const r = await putStatus(page, id, a, `QA FIX-2 ${tag} ${a}`);
      out[a] = { http: r.status, body: unescape(r.body).slice(0, 160), after: (await st(id)).status };
      // ถ้ายังปลุกได้ ให้ยกเลิกคืนทันที
      if (out[a].after !== 'CANCELED') out[a].revert = (await putStatus(page, id, 'CANCEL', 'QA FIX-2 คืนสถานะยกเลิก')).status;
    }
    out.after = await st(id);
    out.pass = ['ISSUE_INVOICE', 'MARK_AS_PAID', 'CANCEL'].every((a) => out[a].http === 422 && out[a].after === 'CANCELED') && out.after.ref === out.before.ref;
    return out;
  };
  const editTry = async (id: number, tag: string) => {
    const before = await st(id);
    const r = await updateDraft(page, id, { net_amount: 1, tax_note: `QA FIX-2 ${tag}` });
    const after = await st(id);
    let restore: number | undefined;
    if (after.net !== before.net || after.note !== before.note) restore = (await updateDraft(page, id, { net_amount: before.net, tax_note: before.note ?? '' })).status;
    return { before, http: r.status, msg: r.msg, after, restore, pass: r.status === 422 && after.net === before.net && after.note === before.note };
  };
  try {
    // BUG-15 ใบยกเลิกเดิม: 1739 (บิลไม่มีใบอื่น = เคสที่เคยปลุกได้), 1737 (บิลมีใบอื่นใช้งานอยู่)
    R.abb1739_before = await abbHas('2026-11', 'ABB2611000007');
    R.b15_1739 = await tryAll(1739, '1739'); save();
    R.b15_1737 = await tryAll(1737, '1737'); save();
    R.abb1739_after = await abbHas('2026-11', 'ABB2611000007');
    // BUG-16 ใบเดิม: 1736 เก็บเงินแล้ว, 1751 วางบิลแล้ว, 1744 ยกเลิก
    for (const id of [1736, 1751, 1744]) { R[`b16_${id}`] = await editTry(id, String(id)); save(); }
    // วงจรเต็มบนใบใหม่ (ไม่มีบิล) HQ: ร่างแก้ได้ → ออกเลข → แก้ไม่ได้ → ชำระ → แก้ไม่ได้ → ยกเลิก → แก้/ปลุกไม่ได้
    const name = `QA FIX-2 ${TODAY} lifecycle${process.env.R1_RUN ?? ""}`;
    const made0 = await findByName(page, name);
    if (!made0) R.create = await postForm(page, await billless(page, HQ, HQ, name));
    const m = await findByName(page, name);
    must(m, 'สร้างใบร่างไม่สำเร็จ');
    const id = m.id as number; R.newId = id;
    const L: Record<string, any> = (R.life = {});
    L.draft = await st(id);
    const de = await updateDraft(page, id, { tax_note: 'QA FIX-2 แก้ใบร่าง' });
    L.editDraft = { http: de.status, msg: de.msg, note: (await st(id)).note, pass: de.status === 200 && (await st(id)).note === 'QA FIX-2 แก้ใบร่าง' }; save();
    L.issue = { http: (await putStatus(page, id, 'ISSUE_INVOICE', 'QA FIX-2 ออกเลข')).status, ...(await st(id)) };
    L.editIssued = await editTry(id, 'issued'); save();
    L.issueAgain = { http: (await putStatus(page, id, 'ISSUE_INVOICE', 'QA FIX-2 ออกเลขซ้ำ')).status, status: (await st(id)).status };
    L.pay = { http: (await putStatus(page, id, 'MARK_AS_PAID', 'QA FIX-2 ชำระ')).status, ...(await st(id)) };
    L.editPaid = await editTry(id, 'paid'); save();
    const abb = (await invoice(page, id)).abb_reference_code ?? (list(await taxReport(page, HQ, TODAY, TODAY)).find((x) => x.id === id)?.abb_reference_code ?? '');
    L.abb = abb;
    L.cancel = { http: (await putStatus(page, id, 'CANCEL', 'QA FIX-2 ยกเลิก')).status, ...(await st(id)) };
    L.abbBackInReport = await abbHas(TODAY.slice(0, 7), abb);
    L.editCancelled = await editTry(id, 'cancelled'); save();
    L.revive = await tryAll(id, 'new');
    L.abbAfterRevive = await abbHas(TODAY.slice(0, 7), abb);
    L.pass = L.editDraft.pass && L.issue.http === 200 && L.issue.status !== 'PRE_PROGRESS' && L.editIssued.pass && L.issueAgain.http === 422 && L.pay.http === 200 && L.editPaid.pass && L.cancel.http === 200 && L.editCancelled.pass && L.revive.pass;
  } finally { save(); }
  await card(page, 'FIX2-BUG-TAX-15', 'FIX-2 รีเทส BUG-TAX-15: put-status กับใบที่ยกเลิกแล้ว', { '1739 (บิลไม่มีใบอื่น)': R.b15_1739, '1737': R.b15_1737, 'ABB2611000007 ในรายงาน ABB ก่อน/หลัง': [R.abb1739_before, R.abb1739_after], 'ใบใหม่หลังยกเลิก': R.life?.revive });
  await card(page, 'FIX2-BUG-TAX-16', 'FIX-2 รีเทส BUG-TAX-16: PUT /tax-invoice กับใบที่ไม่ใช่ร่าง', { '1736 เก็บเงินแล้ว': R.b16_1736, '1751 วางบิลแล้ว': R.b16_1751, '1744 ยกเลิก': R.b16_1744, ใบใหม่: R.life && { id: R.newId, แก้ร่าง: R.life.editDraft, ออกเลข: R.life.issue, แก้หลังออกเลข: R.life.editIssued, แก้หลังชำระ: R.life.editPaid, แก้หลังยกเลิก: R.life.editCancelled } });
});

phase('fix2rpt')('R1 FIX-2 รีเทส BUG-TAX-17 ใบพิมพ์รายงาน', async ({ page }) => {
  test.setTimeout(900_000);
  await enter(page);
  const out: Record<string, any> = {};
  const FROM = '2026-11-23', TO = '2026-11-23';
  await page.goto('/companies/reports/sales?report=taxInvoiceSummary', { waitUntil: 'networkidle' });
  const opts: { v: string; t: string }[] = await page.locator('select:visible').filter({ hasText: 'เลือกสถานะ' }).first().locator('option').evaluateAll((o) => o.map((x: any) => ({ v: x.value, t: x.text.trim() })));
  for (const [i, o] of opts.entries()) {
    await page.goto('/companies/reports/sales?report=taxInvoiceSummary', { waitUntil: 'networkidle' });
    await page.addStyleTag({ content: HIDE });
    const d = page.locator('input.hasDatepicker:visible');
    for (const [k, v] of [[0, FROM], [1, TO]] as const) await d.nth(k).evaluate((e: HTMLInputElement, x) => { e.value = x; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); (window as any).$?.(e).trigger('change'); }, v);
    await page.locator('select:visible').filter({ hasText: 'เลือกสถานะ' }).first().selectOption(o.v);
    const res = page.waitForResponse((r) => r.url().includes('/taxinvoice-summary/'));
    await page.locator('#search-btn').click();
    const j = await (await res).json();
    await page.waitForTimeout(1500);
    const screen = Number((await page.locator('body').innerText()).match(/ผลลัพธ์ทั้งหมด\s*(\d+)/)?.[1]);
    const printReqs: string[] = [];
    const onReq = (r: any) => { if (/reports\/sales\/print|taxinvoice-summary/i.test(r.url())) printReqs.push(r.url().replace(/^https:\/\/[^/]+/, '').slice(0, 400)); };
    page.on('request', onReq);
    await page.locator('button:visible, a.btn:visible').filter({ hasText: /พิมพ์รายงาน/ }).first().click();
    const modal = page.locator('.modal:visible').filter({ hasText: 'พิมพ์รายงาน' }).first();
    await modal.waitFor();
    await page.waitForTimeout(6000);
    for (const f of page.frames()) await f.addStyleTag({ content: HIDE }).catch(() => {});
    await page.screenshot({ path: path.join(EV, `FIX2-BUG-TAX-17_${i}.png`) });
    let text = '';
    for (const f of page.frames()) { if (f === page.mainFrame()) continue; const t = await f.locator('body').innerText({ timeout: 2000 }).catch(() => ''); if (t.length > text.length) text = t; }
    page.off('request', onReq);
    await modal.getByText('ปิดหน้าต่าง').click().catch(() => {});
    await page.waitForTimeout(800);
    const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 30_000 }), page.getByRole('button', { name: 'บันทึกเป็น Excel' }).click()]);
    const xlsx = path.join(OUT, `fix2-bug17-${i}.xlsx`); await dl.saveAs(xlsx);
    out[o.t || '(ไม่เลือกสถานะ)'] = { value: o.v, screen, api: list(j).length, print: Number(text.match(/จำนวนทั้งหมด:\s*(\d+)/)?.[1]), printUrls: [...new Set(printReqs)].slice(0, 4), excel: path.relative(process.cwd(), xlsx) };
    fs.writeFileSync(path.join(OUT, 'fix2-bug17.json'), JSON.stringify(out, null, 2));
  }
  await card(page, 'FIX2-BUG-TAX-17', 'FIX-2 รีเทส BUG-TAX-17: รายงานใบเต็ม 23/11 จำนวนรายการ หน้าจอ / ใบพิมพ์ / Excel', out);
});

phase('fix2msg')('R1 FIX-2 ข้อความ 422 เต็ม (ใบยกเลิก)', async ({ page }) => {
  await enter(page);
  const out: Record<string, any> = {};
  for (const [id, a] of [[1739, 'MARK_AS_PAID'], [1739, 'CANCEL'], [1755, 'CANCEL']] as const) {
    const o = await invoice(page, id);
    const r = await page.request.put(`${API}/v2/companies/${COMPANY}/tax-invoice/${id}/put-status`, { headers: h(), form: { employee_id: String(o.employee_id), employee_name: o.employee_name ?? '', note: 'QA FIX-2 msg', action: a } });
    const t = unescape(await r.text());
    out[`${id}_${a}`] = { http: r.status(), validation: (() => { try { return JSON.parse(t).validation; } catch { return t.slice(0, 300); } })(), statusAfter: (await invoice(page, id)).status?.slug };
    if (out[`${id}_${a}`].statusAfter !== 'CANCELED') out[`${id}_${a}`].revert = (await putStatus(page, id, 'CANCEL', 'QA FIX-2 คืนสถานะยกเลิก')).status;
  }
  const i1755 = await invoice(page, 1755);
  out.inv1755 = short(i1755);
  out.headers = Object.fromEntries(Object.entries((await page.request.get(`${API}/v2/companies/${COMPANY}/tax-invoice/1755`, { headers: h() })).headers()).filter(([k]) => /date|server|x-/i.test(k)));
  fs.writeFileSync(path.join(OUT, 'fix2msg.json'), JSON.stringify(out, null, 2));
});
