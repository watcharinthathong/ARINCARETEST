/**
 * W7 — สิทธิ์และการทำงานพร้อมกัน (ClickUp 14ynekyfepp)
 * รันเมื่อสั่ง W7_RUN=1 ผลอยู่ใน docs/tax-invoice-discovery/w7/ ใบที่สร้างถูกจดใน ledger.json รันซ้ำจะไม่สร้างใหม่
 * ⚠️ เขียนเฉพาะร้าน Watcharin TestTest และคืน CFG-1 หลังทุกเคส ห้ามเพิ่มเคสที่เขียนข้อมูลบริษัทอื่น
 */
import { test, expect, request as pwRequest, Page } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { LoginPage } from '../../pages/LoginPage.js';

const SLUG = 'Rms1aiDKlL';
const COMPANY = 1469;
const HQ = 1769;
const VTEG = 1770;
const XSS_DRAFT = 1714;
const API = 'https://api-stg.arincare.com';
const OUT = path.resolve(process.env.REG_DIR ? `${process.env.REG_DIR}/w7` : 'docs/tax-invoice-discovery/w7');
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
const XSS = '<img src=x onerror=alert(1)>';
const CFG1 = { tax_legal_name: NAME, tax_id: TAX, branches: [{ id: HQ, tax_branch_code: '00000', tax_legal_name: '', tax_id: '' }, { id: VTEG, tax_branch_code: '00001', tax_legal_name: '', tax_id: '' }] };
const BILLS = { con01: 'SR260902-144440292', con02: 'SR260902-144342710', con03a: 'SR260902-143003607', con03b: 'SR260902-142826255', con05: 'SR260902-142632024', con06: 'SR260902-142432698', con08: 'SR260902-131756839', sec08: 'SR260831-112053187' };

test.use({ userAgent: UA, viewport: { width: 1440, height: 1000 } });
test.skip(process.env.W7_RUN !== '1', 'ตั้ง W7_RUN=1 เพื่อรัน');

let token = '';
const h = () => ({ authorization: token, accept: 'application/json' });
const must = (ok: unknown, msg: string) => { if (!ok) throw new Error(msg); };
const readJson = (f: string): Record<string, any> => (fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : {});
const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x));
const getJson = async (page: Page, url: string) => { const r = await page.request.get(`${API}${url}`, { headers: h() }); expect(r.status(), url).toBe(200); return r.json(); };
const invoice = (page: Page, id: number) => getJson(page, `/v2/companies/${COMPANY}/tax-invoice/${id}`);
const nextRef = async (page: Page, b = HQ) => (await getJson(page, `/v2/companies/${COMPANY}/branches/${b}/tax-invoice/reference-code/new`)).reference_code as string;
const settings = async (page: Page) => (await (await page.request.get(SETTINGS, { headers: h() })).json()).data;
const putSettings = (page: Page, data: unknown) => page.request.put(SETTINGS, { headers: { ...h(), 'content-type': 'application/json' }, data });
async function restore(page: Page) {
  const r = await putSettings(page, CFG1);
  must(r.ok(), `STOP คืน CFG-1 ไม่สำเร็จ HTTP ${r.status()}`);
  const s = await settings(page);
  must(s.tax_legal_name === NAME && s.tax_id === TAX && s.branches.find((b: any) => b.id === HQ).tax_branch_code === '00000' && s.branches.find((b: any) => b.id === VTEG).tax_branch_code === '00001', 'STOP ค่าร้านไม่กลับเป็น CFG-1');
}
async function allRows(page: Page) {
  const out: any[] = [];
  for (const b of [HQ, VTEG]) { const j = await getJson(page, `/v2/reports/sales/taxinvoice-summary/companies/${COMPANY}/branches/${b}?companies=${COMPANY}&branches=${b}&from_date=2024-01-01&to_date=2026-11-30&tax_status=&scope=`); out.push(...(Array.isArray(j.lists) ? j.lists : j.lists.data)); }
  return out;
}
const rowsOf = async (page: Page, bill: string) => (await allRows(page)).filter((x) => x.tax_reference_code === bill);
const issue = async (page: Page, id: number, note = 'QA W7') => {
  const o = await invoice(page, id);
  return page.request.put(`${API}/v2/companies/${COMPANY}/tax-invoice/${id}/put-status`, { headers: h(), form: { employee_id: String(o.employee_id), employee_name: o.employee_name ?? '', note, action: 'ISSUE_INVOICE' } });
};

/** กรอกฟอร์มจริงแล้วเก็บ body ของคำขอบันทึกโดยไม่ส่งถึง server */
async function captureForm(page: Page, bill: string) {
  await page.goto('/companies/tax-invoices/create', { waitUntil: 'networkidle' });
  await page.addStyleTag({ content: HIDE });
  const sale = page.locator('select:visible').nth(0);
  const issuer = page.locator('select:visible').nth(1);
  await sale.selectOption(String(HQ));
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
  await issuer.selectOption(String(HQ));
  await page.locator('input[placeholder="วันที่"]:visible').evaluate((e: HTMLInputElement) => { e.value = '2026-11-23'; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); });
  const buyer = page.locator('input[placeholder="ลูกค้า / ผู้ซื้อ"]:visible');
  if (!(await buyer.inputValue())) await buyer.fill('QA W7 ผู้ซื้อทดสอบ');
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
  must(type.includes('x-www-form-urlencoded') || type.includes('json'), `ไม่รู้จักรูปแบบ body: ${type}`);
  return { body, type };
}
const send = (page: Page, f: { body: string; type: string }, auth = token) => page.request.post(`${API}/v2/companies/${COMPANY}/tax-invoice`, { headers: { authorization: auth, accept: 'application/json', 'content-type': f.type }, data: f.body });

async function card(page: Page, id: string, n: number, title: string, data: unknown) {
  const p = await page.context().newPage();
  await p.setViewportSize({ width: 980, height: 620 });
  const body = JSON.stringify(data, null, 2).replace(/&/g, '&amp;').replace(/</g, '&lt;');
  await p.setContent(`<meta charset="utf-8"><body style="margin:0;background:#fff;color:#1f2933;font:15px Tahoma,sans-serif"><div style="background:#1F4E78;color:#fff;padding:12px 16px;font-weight:bold">TC-TAX-${id}: ${title}</div><pre style="padding:16px;margin:0;font:13px/1.4 Menlo,monospace;white-space:pre-wrap">${body}</pre></body>`);
  await p.screenshot({ path: path.join(EV, `TC-TAX-${id}_${n}.png`), fullPage: true });
  await p.close();
}

test('W7 สิทธิ์และการทำงานพร้อมกัน', async ({ page }) => {
  test.setTimeout(1_500_000);
  fs.mkdirSync(OUT, { recursive: true });
  page.on('request', (r) => { const a = r.headers().authorization; if (a && r.url().startsWith(API)) token = a; });
  const login = new LoginPage(page);
  await login.goto();
  await login.login(process.env.TEST_USERNAME!, process.env.TEST_PASSWORD!);
  await page.goto(`/companies/${SLUG}`, { waitUntil: 'networkidle' });
  await expect(page).toHaveTitle(/Watcharin TestTest/);
  await page.goto('/companies/tax-invoices/create', { waitUntil: 'networkidle' });
  await expect.poll(() => token).not.toBe('');
  await restore(page);

  const done = readJson(CHECKS);
  const L = readJson(LEDGER);
  const save = () => fs.writeFileSync(LEDGER, JSON.stringify(L, null, 2));
  const only = process.env.W7_ONLY?.split(',');
  const check = async (id: string, title: string, fn: () => Promise<{ actual: string; data: unknown; note?: string }>) => {
    const key = `TC-TAX-${id}`;
    if (done[key] || (only && !only.includes(id))) return;
    let detail: unknown, stop = '';
    try {
      const r = await fn();
      detail = r.data;
      done[key] = { status: 'Pass', actual: r.actual, note: r.note ?? 'W7 2026-11-23' };
    } catch (e: any) {
      const msg = String(e.message).slice(0, 600);
      if (msg.startsWith('STOP')) stop = msg;
      detail = { error: msg };
      done[key] = { status: 'Fail', actual: msg, note: 'W7 2026-11-23' };
    }
    await restore(page);
    await card(page, id, 1, title, detail);
    fs.writeFileSync(CHECKS, JSON.stringify(done, null, 2));
    if (stop) throw new Error(stop);
  };
  /** สร้างใบร่างหนึ่งใบจากบิล ถ้าบิลมีใบอยู่แล้วจะใช้ใบเดิม */
  const draftOf = async (key: string, bill: string, extra = '') => {
    if (L[key]) return L[key] as number;
    const existing = await rowsOf(page, bill);
    if (existing.length === 1) { L[key] = existing[0].id; save(); return L[key] as number; }
    must(!existing.length, `STOP บิล ${bill} มีหลายใบอยู่แล้ว`);
    const f = await captureForm(page, bill);
    const r = await send(page, { ...f, body: f.body + extra });
    must(r.status() < 300, `สร้างใบร่างไม่สำเร็จ HTTP ${r.status()}: ${(await r.text()).slice(0, 220)}`);
    const rows = await rowsOf(page, bill);
    must(rows.length === 1, `STOP บิล ${bill} ได้ ${rows.length} ใบ`);
    L[key] = rows[0].id; save();
    return L[key] as number;
  };

  await check('SEC-01', 'ผู้มีสิทธิ์แก้ค่าตั้งค่าได้', async () => {
    const data = clone(CFG1); data.tax_legal_name = `${NAME} QA`;
    const r = await putSettings(page, data);
    const s = await settings(page);
    must(r.status() === 200 && s.tax_legal_name === data.tax_legal_name, `HTTP ${r.status()} ชื่อ ${s.tax_legal_name}`);
    return { actual: 'บัญชีเจ้าของร้านบันทึกได้ และค่าหลังอ่านใหม่ตรงกัน', data: { status: r.status(), saved: s.tax_legal_name }, note: 'บัญชีทดสอบมี role SUPER_ADMINISTRATOR ด้วย' };
  });
  await check('SEC-05', 'ยังไม่ login เรียก API ไม่ได้', async () => {
    const c = await pwRequest.newContext({ userAgent: UA, extraHTTPHeaders: { accept: 'application/json' } });
    const out = { settingsGet: (await c.get(SETTINGS)).status(), settingsPut: (await c.put(SETTINGS, { data: CFG1 })).status(), invoiceGet: (await c.get(`${API}/v2/companies/${COMPANY}/tax-invoice/1701`)).status(), invoicePost: (await c.post(`${API}/v2/companies/${COMPANY}/tax-invoice`, { form: { 'tax_invoice[company_id]': String(COMPANY) } })).status() };
    await c.dispose();
    must(Object.values(out).every((x) => x === 401), `พบสถานะอื่น: ${JSON.stringify(out)}`);
    return { actual: 'ทุกคำขอที่ไม่มี token ได้ HTTP 401', data: out };
  });
  await check('SEC-08', 'ส่ง seller_* มาเองไม่ถูกบันทึก', async () => {
    const fake = '&' + new URLSearchParams({ 'tax_invoice[seller_name]': 'QA FAKE SELLER', 'tax_invoice[seller_tax_id]': '1234567890121', 'tax_invoice[seller_branch_code]': '99999', 'tax_invoice[seller_address]': 'QA FAKE ADDRESS' }).toString();
    const id = await draftOf('sec08', BILLS.sec08, fake);
    let o = await invoice(page, id);
    if (!o.reference_code) { const r = await issue(page, id, 'QA W7 SEC-08'); must(r.status() === 200, `ออกเลขไม่สำเร็จ HTTP ${r.status()}`); o = await invoice(page, id); }
    const snap = { id, ref: o.reference_code, name: o.seller_name, tax: o.seller_tax_id, code: o.seller_branch_code, address: o.seller_address };
    must(o.seller_name === NAME && o.seller_tax_id === TAX && o.seller_branch_code === '00000' && !String(o.seller_address).includes('FAKE'), `snapshot รับค่าปลอม: ${JSON.stringify(snap)}`);
    return { actual: `${o.reference_code} ใช้ snapshot จากระบบ ไม่รับ seller_* ที่ส่งมา`, data: snap, note: `ออกเลขจริงจากบิล ${BILLS.sec08}` };
  });
  await check('SEC-09', 'XSS ในชื่อนิติบุคคลไม่ทำงาน', async () => {
    let dialogs = 0;
    const dialogLog: { type: string; message: string; url: string }[] = [];
    const onDialog = async (d: any) => { dialogs++; dialogLog.push({ type: d.type(), message: d.message().slice(0, 120), url: new URL(page.url()).pathname }); await d.dismiss(); };
    page.on('dialog', onDialog);
    try {
      const data = clone(CFG1); data.tax_legal_name = XSS;
      const r = await putSettings(page, data);
      if (r.status() >= 400 && r.status() < 500) return { actual: `ระบบปฏิเสธค่า HTTP ${r.status()}`, data: { status: r.status() } };
      must(r.ok(), `HTTP ${r.status()}`);
      await page.goto(`/companies/${SLUG}/edit?tab=general`, { waitUntil: 'networkidle' });
      await page.locator('a[href="#tax_invoice"]').first().click({ force: true });
      await page.locator('#input-tax_legal_name').waitFor();
      await page.waitForTimeout(800);
      const field = await page.locator('#input-tax_legal_name').inputValue();
      await page.goto('/companies/reports/sales?report=taxInvoiceSummary', { waitUntil: 'networkidle' });
      await page.addStyleTag({ content: HIDE });
      await page.locator('#search-btn').click();
      await page.waitForTimeout(1500);
      const reportImg = await page.locator('img[src="x"]').count();
      await page.screenshot({ path: path.join(EV, 'TC-TAX-SEC-09_2.png') });
      let printImg = 0, printed = false, printText = '';
      for (let n = 1; n <= 5 && !printed; n++) {
        await page.goto(`/companies/tax-invoices?from_date=2015-01-01&to_date=2026-11-30&page=${n}`, { waitUntil: 'networkidle' });
        await page.addStyleTag({ content: HIDE });
        const row = page.locator('table:has(th:has-text("เลขที่เอกสาร")) tbody tr').filter({ has: page.locator(`a[href="/companies/tax-invoices/${XSS_DRAFT}"]`) }).first();
        if (!(await row.count())) continue;
        await row.locator('a:has-text("เลือกดำเนินการ")').click();
        await row.locator('a:has-text("พิมพ์")').click();
        const modal = page.locator('.modal:visible').filter({ hasText: 'พิมพ์รายงาน' }).first();
        await modal.waitFor();
        await page.waitForTimeout(4500);
        for (const f of page.frames()) {
          await f.addStyleTag({ content: HIDE }).catch(() => {});
          printImg += await f.locator('img[src="x"]').count().catch(() => 0);
          if (f !== page.mainFrame()) { const t = await f.locator('body').innerText({ timeout: 1500 }).catch(() => ''); if (t.includes('ใบกำกับภาษี') && t.length > printText.length) printText = t; }
        }
        await page.screenshot({ path: path.join(EV, 'TC-TAX-SEC-09_3.png') });
        await modal.getByText('ปิดหน้าต่าง').click();
        printed = true;
      }
      must(printed && printText.includes(XSS), `ตรวจใบพิมพ์ไม่ได้: เปิดใบ=${printed} พบข้อความ payload=${printText.includes(XSS)}`);
      const out = { field, dialogs, dialogLog, reportImg, printImg, printedAsText: printText.includes(XSS) };
      must(!dialogs && !reportImg && !printImg, `พบการ render HTML: ${JSON.stringify(out)}`);
      return { actual: 'หน้าตั้งค่า รายงาน และใบพิมพ์แสดงเป็นข้อความ script ไม่ทำงาน', data: out };
    } finally { page.off('dialog', onDialog); }
  });
  await check('SEC-10', 'SQL pattern ไม่ทำให้ระบบพัง', async () => {
    const before = await allRows(page);
    const data = clone(CFG1); data.tax_legal_name = "' OR 1=1 --";
    const r = await putSettings(page, data);
    const s = await settings(page);
    const after = await allRows(page);
    must(r.status() < 500 && before.length === after.length && s.tax_id === TAX, `HTTP ${r.status()} / แถว ${before.length} > ${after.length}`);
    return { actual: `HTTP ${r.status()} เก็บเป็นข้อความ และข้อมูลอื่นไม่เปลี่ยน`, data: { status: r.status(), saved: s.tax_legal_name, rows: after.length } };
  });

  await check('CON-01', 'กดออกใบรัว 5 ครั้งได้ใบเดียว', async () => {
    const id = await draftOf('con01', BILLS.con01);
    const o = await invoice(page, id);
    const before = await nextRef(page);
    must(!o.reference_code, 'ใบถูกออกเลขแล้ว ตรวจซ้ำไม่ได้');
    const form = { employee_id: String(o.employee_id), employee_name: o.employee_name ?? '', note: 'QA W7 CON-01', action: 'ISSUE_INVOICE' };
    const res = await Promise.all(Array.from({ length: 5 }, () => page.request.put(`${API}/v2/companies/${COMPANY}/tax-invoice/${id}/put-status`, { headers: h(), form })));
    const statuses = res.map((r) => r.status());
    const after = await invoice(page, id);
    const next = await nextRef(page);
    const rows = await rowsOf(page, BILLS.con01);
    const expectNext = `IV2611${String(Number(before.slice(-4)) + 1).padStart(4, '0')}`;
    const data = { statuses, ref: after.reference_code, before, next, rows: rows.length };
    must(after.reference_code === before && next === expectNext && rows.length === 1, `ผลไม่ถูกต้อง: ${JSON.stringify(data)}`);
    return { actual: `ได้ ${after.reference_code} ใบเดียว เลขถัดไปขยับ 1 เลข`, data };
  });
  await check('CON-02', 'สองแท็บออกใบจากบิลเดียว', async () => {
    must(!(await rowsOf(page, BILLS.con02)).length, `STOP บิล ${BILLS.con02} มีใบอยู่แล้ว`);
    const f = await captureForm(page, BILLS.con02);
    const res = await Promise.all([send(page, f), send(page, f)]);
    const rows = await rowsOf(page, BILLS.con02);
    L.con02 = rows.map((x) => x.id); save();
    const data = { statuses: res.map((r) => r.status()), invoices: L.con02 };
    must(rows.length === 1, `บิลเดียวได้ ${rows.length} ใบ: ${JSON.stringify(data)}`);
    return { actual: 'สำเร็จใบเดียว อีกคำขอถูกปฏิเสธ', data };
  });
  await check('CON-03', 'ออกพร้อมกันได้เลข IV ไม่ซ้ำ', async () => {
    const a = await draftOf('con03a', BILLS.con03a);
    const b = await draftOf('con03b', BILLS.con03b);
    const before = await nextRef(page);
    const res = await Promise.all([issue(page, a, 'QA W7 CON-03'), issue(page, b, 'QA W7 CON-03')]);
    const refs = [(await invoice(page, a)).reference_code, (await invoice(page, b)).reference_code];
    const n = Number(before.slice(-4));
    const want = [n, n + 1].map((x) => `IV2611${String(x).padStart(4, '0')}`);
    const data = { statuses: res.map((r) => r.status()), refs, before };
    must(new Set(refs).size === 2 && [...refs].sort().join() === want.join(), `เลขไม่ถูกต้อง: ${JSON.stringify(data)}`);
    return { actual: `ได้เลขไม่ซ้ำและเรียงกัน ${refs.join(', ')}`, data };
  });
  await check('CON-04', 'สองคนตั้งเลขสาขาเดียวกันพร้อมกัน', async () => {
    const rounds: unknown[] = [];
    for (let i = 0; i < 3; i++) {
      const a = clone(CFG1); a.branches[0].tax_branch_code = '00002';
      const b = clone(CFG1); b.branches[1].tax_branch_code = '00002';
      const res = await Promise.all([putSettings(page, a), putSettings(page, b)]);
      const s = await settings(page);
      const codes = s.branches.map((x: any) => x.tax_branch_code);
      rounds.push({ statuses: res.map((r) => r.status()), codes });
      must(new Set(codes).size === codes.length, `พบเลขสาขาซ้ำใน DB: ${JSON.stringify(rounds)}`);
      await restore(page);
    }
    return { actual: 'รัน 3 รอบ ไม่พบเลขสาขาซ้ำใน DB', data: rounds, note: 'API บันทึกทั้งฟอร์ม ทั้งสองคำขอจึงอาจสำเร็จแบบคำขอหลังทับคำขอแรก' };
  });
  await check('CON-05', 'แก้ค่าร้านพร้อมกับกำลังออกใบ', async () => {
    const id = await draftOf('con05', BILLS.con05);
    const o = await invoice(page, id);
    must(!o.reference_code, 'ใบถูกออกเลขแล้ว ตรวจซ้ำไม่ได้');
    const data2 = clone(CFG1); data2.tax_legal_name = NAME2; data2.tax_id = TAX2;
    const [s, r] = await Promise.all([putSettings(page, data2), issue(page, id, 'QA W7 CON-05')]);
    await restore(page);
    const after = await invoice(page, id);
    const data = { settings: s.status(), issue: r.status(), ref: after.reference_code, name: after.seller_name, tax: after.seller_tax_id };
    must(r.status() === 200 && ((after.seller_name === NAME && after.seller_tax_id === TAX) || (after.seller_name === NAME2 && after.seller_tax_id === TAX2)), `snapshot ปนกัน: ${JSON.stringify(data)}`);
    return { actual: `${after.reference_code} เก็บ snapshot ชุดเดียว: ${after.seller_name} / ${after.seller_tax_id}`, data };
  });
  await check('CON-06', 'กด Back แล้วส่งซ้ำไม่สร้างใบใหม่', async () => {
    must(!(await rowsOf(page, BILLS.con06)).length, `STOP บิล ${BILLS.con06} มีใบอยู่แล้ว`);
    const f = await captureForm(page, BILLS.con06);
    const first = await send(page, f);
    must(first.status() < 300, `ส่งครั้งแรกไม่สำเร็จ HTTP ${first.status()}`);
    const second = await send(page, f);
    const rows = await rowsOf(page, BILLS.con06);
    L.con06 = rows.map((x) => x.id); save();
    const data = { statuses: [first.status(), second.status()], invoices: L.con06 };
    must(rows.length === 1, `ส่งซ้ำแล้วได้ ${rows.length} ใบ: ${JSON.stringify(data)}`);
    return { actual: 'ส่งซ้ำแล้วยังมีใบเดียว', data };
  });
  await check('CON-07', 'Session หมดอายุระหว่างบันทึก', async () => {
    must(!(await rowsOf(page, BILLS.con08)).length, `STOP บิล ${BILLS.con08} มีใบอยู่แล้ว`);
    const f = await captureForm(page, BILLS.con08);
    const r = await send(page, f, 'Bearer invalid.expired.token');
    const rows = await rowsOf(page, BILLS.con08);
    must(r.status() === 401 && !rows.length, `HTTP ${r.status()} / ใบ ${rows.length}`);
    return { actual: 'token หมดอายุได้ HTTP 401 และไม่สร้างใบ', data: { status: r.status(), rows: rows.length }, note: 'ตรวจระดับ API ไม่ได้ตรวจการพากลับหน้า login' };
  });
  await check('CON-08', 'เครือข่ายล้มตอนบันทึกแล้วส่งใหม่', async () => {
    must(!(await rowsOf(page, BILLS.con08)).length, `STOP บิล ${BILLS.con08} มีใบอยู่แล้ว`);
    const f = await captureForm(page, BILLS.con08);
    const url = `${API}/v2/companies/${COMPANY}/tax-invoice`;
    let reached = 0;
    const drop = async (route: any) => { if (route.request().method() !== 'POST') return route.continue(); await route.fetch(); reached++; await route.abort('connectionreset'); };
    await page.route(url, drop);
    const lost = await page.evaluate(async ({ url, auth, f }) => { try { const r = await fetch(url, { method: 'POST', headers: { authorization: auth, accept: 'application/json', 'content-type': f.type }, body: f.body }); return `HTTP ${r.status}`; } catch { return 'network error'; } }, { url, auth: token, f });
    await page.unroute(url, drop);
    must(reached === 1 && lost === 'network error', `จำลองเครือข่ายล้มไม่สำเร็จ: ${lost}`);
    const retry = await send(page, f);
    const rows = await rowsOf(page, BILLS.con08);
    L.con08 = rows.map((x) => x.id); save();
    const data = { firstAttempt: lost, retry: retry.status(), invoices: L.con08 };
    must(rows.length === 1, `ส่งใหม่แล้วได้ ${rows.length} ใบ: ${JSON.stringify(data)}`);
    return { actual: 'หลังเครือข่ายล้มและส่งใหม่ยังมีใบเดียว', data };
  });
  await restore(page);
});
