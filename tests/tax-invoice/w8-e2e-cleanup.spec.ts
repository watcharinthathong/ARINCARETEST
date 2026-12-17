/**
 * W8 — E2E (ClickUp 14ynekyfepp)
 * รันเมื่อสั่ง W8_PHASE=sale1|sale2|core|final ผลอยู่ใน docs/tax-invoice-discovery/w8/
 * ⚠️ สร้างบิลขายและออกเลข IV จริง ทุกรายการถูกจดใน ledger.json รันซ้ำจะไม่สร้างใหม่
 * phase sale1, sale2 ต้องเปิด ABB ก่อนรัน และคืนค่าหลังรัน
 */
import { test, expect, Page } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { LoginPage } from '../../pages/LoginPage.js';
import { PosRegisterPage } from '../../pages/PosRegisterPage.js';

const SLUG = 'Rms1aiDKlL';
const COMPANY = 1469;
const HQ = 1769;
const VTEG = 1770;
const OLD_VTEG_INVOICE = 1705;
const API = 'https://api-stg.arincare.com';
const OUT = path.resolve(process.env.REG_DIR ? `${process.env.REG_DIR}/w8` : 'docs/tax-invoice-discovery/w8');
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
const HQ_ADDR = 'Teparuk Animal Hospital';
const VTEG_ADDR = '2556 Sukhumvit Rd';
const CFG1 = { tax_legal_name: NAME, tax_id: TAX, branches: [{ id: HQ, tax_branch_code: '00000', tax_legal_name: '', tax_id: '' }, { id: VTEG, tax_branch_code: '00001', tax_legal_name: '', tax_id: '' }] };
const UNSET = { tax_legal_name: '', tax_id: '', branches: [{ id: HQ, tax_branch_code: '', tax_legal_name: '', tax_id: '' }, { id: VTEG, tax_branch_code: '', tax_legal_name: '', tax_id: '' }] };
const FREE_BILL = 'SR261123-114353377';
const OLD_INVOICE = 1688;
const CFG2 = { tax_legal_name: NAME, tax_id: TAX, branches: [{ id: HQ, tax_branch_code: '00000', tax_legal_name: '', tax_id: '' }, { id: VTEG, tax_branch_code: '00000', tax_legal_name: NAME2, tax_id: TAX2 }] };

test.use({ userAgent: UA, viewport: { width: 1440, height: 1000 } });
test.skip(!['sale1', 'sale2', 'core', 'final'].includes(process.env.W8_PHASE ?? ''), 'ตั้ง W8_PHASE ก่อนรัน');

let token = '';
const h = () => ({ authorization: token, accept: 'application/json' });
const must = (ok: unknown, msg: string) => { if (!ok) throw new Error(msg); };
const readJson = (f: string): Record<string, any> => (fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : {});
const getJson = async (page: Page, url: string) => { const r = await page.request.get(`${API}${url}`, { headers: h() }); expect(r.status(), url).toBe(200); return r.json(); };
const invoice = (page: Page, id: number) => getJson(page, `/v2/companies/${COMPANY}/tax-invoice/${id}`);
const nextRef = async (page: Page, b: number) => (await getJson(page, `/v2/companies/${COMPANY}/branches/${b}/tax-invoice/reference-code/new`)).reference_code as string;
const list = (j: any) => (Array.isArray(j.lists) ? j.lists : j.lists.data) as any[];
const taxRows = async (page: Page, b: number, scope = '') => list(await getJson(page, `/v2/reports/sales/taxinvoice-summary/companies/${COMPANY}/branches/${b}?companies=${COMPANY}&branches=${b}&from_date=2026-11-01&to_date=2026-11-30&tax_status=&scope=${scope}`));
const abbRows = async (page: Page, b: number) => list(await getJson(page, `/v2/reports/sales/abb-summary/companies/${COMPANY}/branches/${b}?companies=${COMPANY}&branches=${b}&from_date=2026-11-01&to_date=2026-11-30&status_id=`));
const seller = (o: any) => ({ id: o.id, ref: o.reference_code, sale: o.branch_id, issuer: o.issuer_branch_id, name: o.seller_name, tax: o.seller_tax_id, code: o.seller_branch_code, address: o.seller_address, net: o.net_amount, vat: o.vat_amount });
async function putCfg(page: Page, data: typeof CFG1) {
  const r = await page.request.put(SETTINGS, { headers: { ...h(), 'content-type': 'application/json' }, data });
  must(r.ok(), `STOP ตั้งค่าร้านไม่สำเร็จ HTTP ${r.status()}: ${(await r.text()).slice(0, 220)}`);
  const s = (await (await page.request.get(SETTINGS, { headers: h() })).json()).data;
  must((s.tax_id ?? '') === data.tax_id && data.branches.every((b) => (s.branches.find((x: any) => x.id === b.id).tax_branch_code ?? '') === b.tax_branch_code), 'STOP ค่าร้านไม่ตรงหลังบันทึก');
}
async function receipt(page: Page, ref: string) {
  const q = new URLSearchParams({ from_date: '2026-11-23', to_date: '2026-11-23', q: ref, branch_id: String(VTEG), page: '1' });
  return (await getJson(page, `/v2/companies/${SLUG}/sales-receipts-tax-invoice?${q}`)).data.find((x: any) => x.reference_code === ref);
}
async function sell(page: Page) {
  let ref = '';
  page.on('response', async (res) => {
    if (res.request().method() === 'POST' && /pos\/sales-receipts$/.test(new URL(res.url()).pathname)) ref = (await res.text().catch(() => '')).match(/"reference_code"\s*:\s*"([^"]+)"/)?.[1] ?? ref;
  });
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
  await summary.locator('button:has-text("1000 ฿")').click();
  await summary.locator('button.btn-primary:has-text("ชำระเงิน")').click();
  await expect(page.locator('text=บันทึกรายการขายเสร็จสิ้น')).toBeVisible({ timeout: 20_000 });
  await expect.poll(() => ref).not.toBe('');
  const finish = (await page.locator('.modal.show').first().innerText()).replace(/\s+/g, ' ');
  await page.locator('button:has-text("ทำรายการต่อไป")').first().click();
  return { ref, abb: finish.match(/ABB\d+/)?.[0] ?? '' };
}
async function createDraft(page: Page, bill: string, issuerId: number) {
  await page.goto('/companies/tax-invoices/create', { waitUntil: 'networkidle' });
  await page.addStyleTag({ content: HIDE });
  await page.locator('select:visible').nth(0).selectOption(String(VTEG));
  await page.locator(':is(a, button):visible', { hasText: 'เลือกใบเสร็จรับเงิน' }).first().click();
  const modal = page.locator('.modal:visible').filter({ hasText: 'ค้นหาใบเสร็จ' }).last();
  await expect(modal).toBeVisible();
  await modal.locator('input.datepicker-from').evaluate((e: HTMLInputElement) => { e.value = '2026-11-01'; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); });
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
  await page.locator('select:visible').nth(1).selectOption(String(issuerId));
  await page.locator('input[placeholder="วันที่"]:visible').evaluate((e: HTMLInputElement) => { e.value = '2026-11-23'; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); });
  const buyer = page.locator('input[placeholder="ลูกค้า / ผู้ซื้อ"]:visible');
  if (!(await buyer.inputValue())) await buyer.fill('QA W8 ผู้ซื้อทดสอบ');
  const buyerTax = page.locator('input[placeholder="เลขประจำตัวผู้เสียภาษี"]:visible');
  if (!(await buyerTax.inputValue())) await buyerTax.fill('0999990000036');
  await page.waitForTimeout(400);
  const saved = page.waitForResponse((r) => r.request().method() === 'POST' && /\/tax-invoice$/.test(new URL(r.url()).pathname));
  await page.locator('button:visible').filter({ hasText: /^\s*บันทึก\s*$/ }).last().click();
  const res = await saved;
  must(res.status() < 300, `สร้างใบไม่สำเร็จ HTTP ${res.status()}`);
}
async function printInvoice(page: Page, id: number, file: string) {
  for (let n = 1; n <= 5; n++) {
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
async function card(page: Page, id: string, n: number, title: string, data: unknown) {
  const p = await page.context().newPage();
  await p.setViewportSize({ width: 980, height: 620 });
  const body = JSON.stringify(data, null, 2).replace(/&/g, '&amp;').replace(/</g, '&lt;');
  await p.setContent(`<meta charset="utf-8"><body style="margin:0;background:#fff;color:#1f2933;font:15px Tahoma,sans-serif"><div style="background:#1F4E78;color:#fff;padding:12px 16px;font-weight:bold">TC-TAX-${id}: ${title}</div><pre style="padding:16px;margin:0;font:13px/1.4 Menlo,monospace;white-space:pre-wrap">${body}</pre></body>`);
  await p.screenshot({ path: path.join(EV, `TC-TAX-${id}_${n}.png`), fullPage: true });
  await p.close();
}

test('W8 E2E', async ({ page, context }) => {
  test.setTimeout(900_000);
  const phase = process.env.W8_PHASE!;
  fs.mkdirSync(OUT, { recursive: true });
  page.on('request', (r) => { const a = r.headers().authorization; if (a && r.url().startsWith(API)) token = a; });
  const login = new LoginPage(page);
  await login.goto();
  await login.login(process.env.TEST_USERNAME!, process.env.TEST_PASSWORD!);
  await page.goto(`/companies/${SLUG}`, { waitUntil: 'networkidle' });
  await expect(page).toHaveTitle(/Watcharin TestTest/);
  await page.goto('/companies/tax-invoices/create', { waitUntil: 'networkidle' });
  await expect.poll(() => token).not.toBe('');
  const L = readJson(LEDGER);
  const saveL = () => fs.writeFileSync(LEDGER, JSON.stringify(L, null, 2));
  const done = readJson(CHECKS);

  try {
    if (phase === 'sale1' || phase === 'sale2') {
      if (L[phase]?.ref) return;
      await putCfg(page, phase === 'sale1' ? CFG1 : CFG2);
      const posPage = await context.newPage();
      const pos = new PosRegisterPage(posPage);
      await pos.goto();
      await pos.loginToPos({ company: 'Watcharin TestTest', branch: 'Vteg company' });
      L[phase] = await sell(posPage);
      saveL();
      await posPage.close();
      must(L[phase].abb, `บิล ${L[phase].ref} ไม่มี ABB`);
    }

    if (phase === 'core') {
      must(L.sale1?.ref && L.sale2?.ref, 'ยังไม่มีบิลขายของ W8');
      const check = async (id: string, title: string, fn: () => Promise<{ actual: string; data: unknown; note?: string }>) => {
        const key = `TC-TAX-${id}`;
        if (done[key]) return;
        try {
          const r = await fn();
          await card(page, id, 1, title, r.data);
          done[key] = { status: 'Pass', actual: r.actual, note: r.note ?? 'W8 2026-11-23' };
        } catch (e: any) {
          const msg = String(e.message).slice(0, 600);
          await card(page, id, 1, `${title} (ไม่ผ่าน)`, { error: msg }).catch(() => {});
          done[key] = { status: 'Fail', actual: msg, note: 'W8 2026-11-23' };
        }
        fs.writeFileSync(CHECKS, JSON.stringify(done, null, 2));
      };
      const issued = async (key: 'inv1' | 'inv2', sale: 'sale1' | 'sale2', issuerId: number) => {
        if (!L[key]) {
          const rows = [...(await taxRows(page, HQ)), ...(await taxRows(page, VTEG))].filter((x) => x.tax_reference_code === L[sale].ref);
          must(rows.length <= 1, `STOP บิล ${L[sale].ref} มี ${rows.length} ใบ`);
          const next = await nextRef(page, issuerId);
          if (!rows.length) await createDraft(page, L[sale].ref, issuerId);
          const after = [...(await taxRows(page, HQ)), ...(await taxRows(page, VTEG))].filter((x) => x.tax_reference_code === L[sale].ref);
          must(after.length === 1, `STOP บิล ${L[sale].ref} ได้ ${after.length} ใบ`);
          L[key] = { id: after[0].id, next }; saveL();
        }
        let o = await invoice(page, L[key].id);
        if (!o.reference_code) {
          must(o.tax_reference_code === L[sale].ref && o.branch_id === VTEG && o.issuer_branch_id === issuerId && (await nextRef(page, issuerId)) === L[key].next, `STOP ใบ ${L[key].id} ไม่พร้อมออกเลข`);
          const put = await page.request.put(`${API}/v2/companies/${COMPANY}/tax-invoice/${L[key].id}/put-status`, { headers: h(), form: { employee_id: String(o.employee_id), employee_name: o.employee_name ?? '', note: 'QA W8', action: 'ISSUE_INVOICE' } });
          must(put.status() === 200, `ออกเลขไม่สำเร็จ HTTP ${put.status()}`);
          o = await invoice(page, L[key].id);
        }
        return o;
      };

      await putCfg(page, CFG1);
      const o1 = await issued('inv1', 'sale1', HQ);
      await check('E2E-01', 'ตั้งค่า > ขาย POS > ออกใบข้ามสาขา > พิมพ์ > รายงาน', async () => {
        const text = await printInvoice(page, o1.id, 'TC-TAX-E2E-01_2.png');
        const hq = await taxRows(page, HQ), v = await taxRows(page, VTEG), abb = await abbRows(page, VTEG);
        const rec = await receipt(page, L.sale1.ref);
        const data = { ...seller(o1), expectedIv: L.inv1.next, saleAbb: L.sale1.abb, receiptAbb: rec?.abb_reference_code, inHq: hq.filter((x) => x.id === o1.id).length, inVteg: v.filter((x) => x.id === o1.id).length, abbStillInReport: abb.filter((x) => x.reference_code === L.sale1.ref || x.abb_reference_code === L.sale1.abb).length };
        must(o1.reference_code === L.inv1.next && o1.branch_id === VTEG && o1.issuer_branch_id === HQ && o1.seller_name === NAME && o1.seller_tax_id === TAX && o1.seller_branch_code === '00000', `ใบไม่ตรง: ${JSON.stringify(data)}`);
        must(rec?.abb_reference_code === L.sale1.abb, `ABB เปลี่ยน: ${JSON.stringify(data)}`);
        must(text.includes(NAME) && text.includes(TAX) && text.includes('สำนักงานใหญ่') && text.includes(HQ_ADDR), 'ใบพิมพ์ไม่แสดงผู้ขาย HQ');
        must(data.inHq === 1 && data.inVteg === 0 && data.abbStillInReport === 0, `VAT อาจนับซ้ำ: ${JSON.stringify(data)}`);
        return { actual: `${o1.reference_code} ของ HQ อ้าง ${L.sale1.abb} ของ Vteg ผู้ขายเป็น HQ และ VAT อยู่ในรายงานใบเต็มครั้งเดียว`, data, note: `บิล ${L.sale1.ref} / ใบ ${o1.id}` };
      });

      await putCfg(page, CFG2);
      const o2 = await issued('inv2', 'sale2', VTEG);
      await check('E2E-02', 'สาขานิติบุคคลแยกออกใบของตัวเอง', async () => {
        const text = await printInvoice(page, o2.id, 'TC-TAX-E2E-02_2.png');
        const merged = await taxRows(page, VTEG, 'tax_id'), hqMerged = await taxRows(page, HQ, 'tax_id');
        const data = { ...seller(o2), expectedIv: L.inv2.next, inVtegTaxReport: merged.filter((x) => x.id === o2.id).length, inCompanyTaxReport: hqMerged.filter((x) => x.id === o2.id).length };
        must(o2.reference_code === L.inv2.next && o2.branch_id === VTEG && o2.issuer_branch_id === VTEG && o2.seller_name === NAME2 && o2.seller_tax_id === TAX2 && o2.seller_branch_code === '00000', `ใบไม่ตรง: ${JSON.stringify(data)}`);
        must(text.includes(NAME2) && text.includes(TAX2) && text.includes(VTEG_ADDR) && !text.includes(TAX), 'ใบพิมพ์ไม่แสดงนิติบุคคลแยก');
        must(data.inVtegTaxReport === 1 && data.inCompanyTaxReport === 0, `รายงานไม่แยกนิติบุคคล: ${JSON.stringify(data)}`);
        return { actual: `${o2.reference_code}: ${NAME2} / ${TAX2} และแยกจากรายงานของบริษัท`, data, note: `บิล ${L.sale2.ref} / ใบ ${o2.id}` };
      });
      await check('E2E-04', 'เปลี่ยนข้อมูลร้านหลังออกใบ', async () => {
        const oldHq = await invoice(page, o1.id);
        const oldV = await invoice(page, OLD_VTEG_INVOICE);
        const t1 = await printInvoice(page, o1.id, 'TC-TAX-E2E-04_2.png');
        const t2 = await printInvoice(page, OLD_VTEG_INVOICE, 'TC-TAX-E2E-04_3.png');
        const data = { oldHq: seller(oldHq), oldVteg: seller(oldV), oldVtegPrintHasOriginalTax: t2.includes(TAX), oldVtegPrintHasNewTax: t2.includes(TAX2), newInvoice: seller(o2) };
        must(oldHq.seller_name === NAME && oldHq.seller_tax_id === TAX && t1.includes(TAX), `ใบเก่า HQ เปลี่ยน: ${JSON.stringify(data.oldHq)}`);
        must(oldV.seller_name === NAME && oldV.seller_tax_id === TAX && oldV.seller_branch_code === '00001' && t2.includes(TAX) && !t2.includes(TAX2) && !t2.includes(NAME2), `ใบเก่า Vteg เปลี่ยน: ${JSON.stringify(data)}`);
        must(o2.seller_tax_id === TAX2, 'ใบใหม่ไม่ใช้ค่าใหม่');
        return { actual: `หลังเปลี่ยนเป็น CFG-2 ใบเก่า ${oldHq.reference_code} และ ${oldV.reference_code} ยังพิมพ์ ${TAX} ส่วนใบใหม่ ${o2.reference_code} ใช้ ${TAX2}`, data };
      });
    }
    if (phase === 'final') {
      const record = async (id: string, title: string, status: string, actual: string, data: unknown, note: string) => {
        await card(page, id, 1, title, data);
        done[`TC-TAX-${id}`] = { status, actual, note };
        fs.writeFileSync(CHECKS, JSON.stringify(done, null, 2));
      };
      const attempt = async (name: string) => {
        const values: Record<string, unknown> = { tax_invoice_id: 0, current_status_id: 0, current_document_status: 0, company_id: COMPANY, branch_id: VTEG, issuer_branch_id: VTEG, customer_id: '', tax_fullname: name, tax_address: '', customer_tax_id: '0999990000036', customer_tax_branch: '', tax_contact_name: '', tax_mobile_number: '', tax_email: '', tax_project: '', tax_reference_code: '', tax_date: '2026-11-23', tax_due_date: '', employee_id: '', employee_name: 'QA W8', tax_note: '', company_note: '', vat_type: 'no_vat', total_amount: 0, net_amount: 0, discount_amount: 0, total_amount_after_discount: 0, total_amount_with_tax: 0, is_withhold: false, withhold_percent: 3, withhold_amount: 0, vat_amount: 0, remaining_amount: 0 };
        const r = await page.request.post(`${API}/v2/companies/${COMPANY}/tax-invoice`, { headers: h(), form: Object.fromEntries(Object.entries(values).map(([k, v]) => [`tax_invoice[${k}]`, String(v)])) });
        const body = await r.json().catch(() => ({}));
        return { status: r.status(), message: (body?.validation?.issuer_branch_id ?? []).join(' ') };
      };
      const complete = (m: string) => ['ชื่อนิติบุคคล', 'เลขประจำตัวผู้เสียภาษี', 'เลขสาขา'].every((x) => m.includes(x));

      if (!done['TC-TAX-E2E-05']) {
        await putCfg(page, UNSET);
        const posPage = await context.newPage();
        const pos = new PosRegisterPage(posPage);
        await pos.goto();
        await pos.loginToPos({ company: 'Watcharin TestTest', branch: 'Vteg company' });
        if (!L.sale5?.ref) { L.sale5 = await sell(posPage); saveL(); }
        await posPage.waitForTimeout(1200);
        await posPage.locator('button:has-text("รายการบิล"), a:has-text("รายการบิล")').first().click();
        const billRow = posPage.locator('tr', { hasText: L.sale5.ref }).first();
        await expect(billRow).toBeVisible({ timeout: 15_000 });
        const [slip] = await Promise.all([context.waitForEvent('page'), billRow.locator('.fa-print').click()]);
        await slip.waitForLoadState();
        await expect(slip.locator('body')).toContainText(L.sale5.ref);
        const slipText = await slip.locator('body').innerText();
        await slip.screenshot({ path: path.join(EV, 'TC-TAX-E2E-05_2.png'), fullPage: true });
        await slip.close();
        await posPage.close();
        const oldText = await printInvoice(page, OLD_INVOICE, 'TC-TAX-E2E-05_3.png');
        const old = await invoice(page, OLD_INVOICE);
        const r = await attempt('QA W8 ไม่ควรถูกสร้าง');
        const stray = (await taxRows(page, VTEG)).filter((x) => x.tax_fullname === 'QA W8 ไม่ควรถูกสร้าง').length;
        const ok = !/\b(null|undefined)\b/i.test(slipText) && oldText.includes(String(old.seller_name)) && !/\b(null|undefined)\b/i.test(oldText) && r.status === 422 && complete(r.message) && !stray;
        await record('E2E-05', 'Go-live: ร้านเดิมที่ไม่ตั้งค่า', ok ? 'Pass' : 'Fail', ok ? `ขาย POS ${L.sale5.ref} และพิมพ์สลิปได้, ใบเก่า ${old.reference_code} พิมพ์ได้, ใบใหม่ได้ 422: ${r.message}` : `ผลไม่ตรง: HTTP ${r.status} ${r.message} / ใบค้าง ${stray}`, { bill: L.sale5.ref, oldInvoice: old.reference_code, oldSeller: old.seller_name, oldTaxOnApi: old.seller_tax_id, issue: r, stray }, 'จำลองร้านไม่ตั้งค่าด้วยค่าว่าง เพราะตั้งเลข 27 หลักเดิมกลับผ่านระบบไม่ได้');
      }

      if (!done['TC-TAX-E2E-03']) {
        await putCfg(page, UNSET);
        const first = await attempt('QA W8 ไม่ควรถูกสร้าง');
        const stray = (await taxRows(page, VTEG)).filter((x) => x.tax_fullname === 'QA W8 ไม่ควรถูกสร้าง').length;
        must(first.status === 422 && complete(first.message) && !stray, `ครั้งแรกไม่ถูกบล็อก: HTTP ${first.status} ${first.message} / ใบค้าง ${stray}`);
        await putCfg(page, CFG1);
        if (!L.inv3) {
          const rows = [...(await taxRows(page, HQ)), ...(await taxRows(page, VTEG))].filter((x) => x.tax_reference_code === FREE_BILL);
          must(rows.length <= 1, `STOP บิล ${FREE_BILL} มี ${rows.length} ใบ`);
          const next = await nextRef(page, VTEG);
          if (!rows.length) await createDraft(page, FREE_BILL, VTEG);
          const after = [...(await taxRows(page, HQ)), ...(await taxRows(page, VTEG))].filter((x) => x.tax_reference_code === FREE_BILL);
          must(after.length === 1, `STOP บิล ${FREE_BILL} ได้ ${after.length} ใบ`);
          L.inv3 = { id: after[0].id, next }; saveL();
        }
        let o = await invoice(page, L.inv3.id);
        if (!o.reference_code) {
          must(o.branch_id === VTEG && o.issuer_branch_id === VTEG && o.tax_reference_code === FREE_BILL && (await nextRef(page, VTEG)) === L.inv3.next, `STOP ใบ ${L.inv3.id} ไม่พร้อมออกเลข`);
          const put = await page.request.put(`${API}/v2/companies/${COMPANY}/tax-invoice/${L.inv3.id}/put-status`, { headers: h(), form: { employee_id: String(o.employee_id), employee_name: o.employee_name ?? '', note: 'QA W8 E2E-03', action: 'ISSUE_INVOICE' } });
          must(put.status() === 200, `ออกเลขไม่สำเร็จ HTTP ${put.status()}`);
          o = await invoice(page, L.inv3.id);
        }
        const text = await printInvoice(page, o.id, 'TC-TAX-E2E-03_2.png');
        const ok = o.reference_code === L.inv3.next && o.seller_name === NAME && o.seller_tax_id === TAX && o.seller_branch_code === '00001' && text.includes(TAX);
        await record('E2E-03', 'ร้านยังไม่ตั้งค่า > ถูกบล็อก > ตั้งค่า > ออกได้', ok ? 'Pass' : 'Fail', ok ? `ครั้งแรก 422 ไม่สร้างใบ หลังตั้งค่าออก ${o.reference_code} สำเร็จ` : `ผลไม่ตรง: ${JSON.stringify(seller(o))}`, { first, invoice: seller(o) }, `จำลองร้านไม่ตั้งค่าด้วยค่าว่าง / ออกเลขจริงจากบิล ${FREE_BILL}`);
      }

      await putCfg(page, CFG1);
      const baseline = JSON.parse(fs.readFileSync(path.resolve('docs/tax-invoice-discovery/w1-baseline/settings-cfg0.json'), 'utf8')).body.data;
      const put = await page.request.put(SETTINGS, { headers: { ...h(), 'content-type': 'application/json' }, data: { ...UNSET, tax_id: baseline.tax_id } });
      const j = await put.json().catch(() => ({}));
      await putCfg(page, CFG1);
      await page.goto(`/companies/${SLUG}/edit?tab=general`, { waitUntil: 'networkidle' });
      await page.addStyleTag({ content: HIDE });
      const readonly = await page.locator('#input-tax_id').getAttribute('readonly');
      await page.screenshot({ path: path.join(EV, 'TC-TAX-E2E-06_2.png') });
      const blocked = put.status() === 422 && readonly !== null;
      await record('E2E-06', 'Cleanup: คืนค่าร้านหลังเทส', blocked ? 'Blocked' : 'Fail', blocked ? 'คืน CFG-0 ผ่านระบบไม่ได้: หน้าตั้งค่าไม่รับเลข 27 หลักเดิม และช่องในแท็บทั่วไปเป็น read-only ร้านจึงคงอยู่ที่ CFG-1' : `ผลไม่คาดคิด HTTP ${put.status()} readonly=${readonly}`, { originalTaxLength: String(baseline.tax_id).length, settingsPut: put.status(), validation: j.validation, generalTaxReadonly: readonly !== null, current: 'CFG-1' }, 'ต้องให้ Dev คืนค่าใน DB staging ถ้าต้องการกลับเป็น CFG-0');
    }
  } finally {
    await putCfg(page, CFG1);
  }
});
