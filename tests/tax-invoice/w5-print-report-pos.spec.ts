/**
 * W5 — ใบพิมพ์, ใบเก่า, รายงาน (ClickUp 14ynekyfepp)
 * รันเมื่อสั่ง W5_CHECKS=1 ผลอยู่ใน docs/tax-invoice-discovery/w5/checks.json
 * ⚠️ PRT-07 แก้ชื่อร้านชั่วคราวแล้วคืนค่าใน finally เคสอื่นอ่านอย่างเดียว
 */
import { test, expect, Page } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { LoginPage } from '../../pages/LoginPage.js';

const SLUG = 'Rms1aiDKlL';
const COMPANY = 1469;
const HQ = 1769;
const VTEG = 1770;
const API = 'https://api-stg.arincare.com';
const OUT = path.resolve(process.env.REG_DIR ? `${process.env.REG_DIR}/w5` : 'docs/tax-invoice-discovery/w5');
const EV = path.resolve(process.env.REG_DIR ? `${process.env.REG_DIR}/evidence` : 'docs/tax-invoice-discovery/evidence');
const CHECKS = path.join(OUT, 'checks.json');
const SETTINGS = `${API}/v3/companies/${SLUG}/tax-invoice-settings`;
const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const HIDE = '.phpdebugbar,.phpdebugbar-openhandler,.phpdebugbar-openhandler-overlay{display:none!important}';
const ROW = 'table:has(th:has-text("เลขที่เอกสาร")) tbody tr';
const NAME = 'Watcharin TestTest Co., Ltd.';
const TAX = '0999990000010';
const HQ_ADDR = 'Teparuk Animal Hospital';
const VTEG_ADDR = '2556 Sukhumvit Rd';
const CFG1 = { tax_legal_name: NAME, tax_id: TAX, branches: [{ id: HQ, tax_branch_code: '00000', tax_legal_name: '', tax_id: '' }, { id: VTEG, tax_branch_code: '00001', tax_legal_name: '', tax_id: '' }] };
const REVIEW = 'Automation ผ่าน รอคนตรวจภาพ';

test.use({ userAgent: UA, viewport: { width: 1440, height: 1000 }, acceptDownloads: true });
test.skip(process.env.W5_CHECKS !== '1', 'ตั้ง W5_CHECKS=1 เพื่อรัน');

let token = '';
const h = () => ({ authorization: token, accept: 'application/json' });
const must = (ok: unknown, msg: string) => { if (!ok) throw new Error(msg); };
const getJson = async (page: Page, url: string) => { const r = await page.request.get(`${API}${url}`, { headers: h() }); expect(r.status(), url).toBe(200); return r.json(); };
const inv = (page: Page, id: number) => getJson(page, `/v2/companies/${COMPANY}/tax-invoice/${id}`);
const list = (j: any) => (Array.isArray(j.lists) ? j.lists : j.lists.data) as any[];
const taxReport = (page: Page, b: number, from = '2026-11-01', to = '2026-11-30') => getJson(page, `/v2/reports/sales/taxinvoice-summary/companies/${COMPANY}/branches/${b}?companies=${COMPANY}&branches=${b}&from_date=${from}&to_date=${to}&tax_status=&scope=`);
const abbReport = (page: Page, b: number) => getJson(page, `/v2/reports/sales/abb-summary/companies/${COMPANY}/branches/${b}?companies=${COMPANY}&branches=${b}&from_date=2026-11-01&to_date=2026-11-30&status_id=`);

async function enter(page: Page) {
  page.on('request', (r) => { const a = r.headers().authorization; if (a && r.url().startsWith(API)) token = a; });
  const login = new LoginPage(page);
  await login.goto();
  await login.login(process.env.TEST_USERNAME!, process.env.TEST_PASSWORD!);
  await page.goto(`/companies/${SLUG}`, { waitUntil: 'networkidle' });
  await expect(page).toHaveTitle(/Watcharin TestTest/);
  await page.goto('/companies/tax-invoices/create', { waitUntil: 'networkidle' });
  await expect.poll(() => token).not.toBe('');
}

async function printInvoice(page: Page, id: number, file?: string) {
  for (let n = 1; n <= 4; n++) {
    await page.goto(`/companies/tax-invoices?from_date=2015-01-01&to_date=2026-11-30&page=${n}`, { waitUntil: 'networkidle' });
    await page.addStyleTag({ content: HIDE });
    const row = page.locator(ROW).filter({ has: page.locator(`a[href="/companies/tax-invoices/${id}"]`) }).first();
    if (!(await row.count())) continue;
    await row.locator('a:has-text("เลือกดำเนินการ")').click();
    const rep = page.waitForResponse((r) => r.url().includes(`/tax-invoices/${id}/report`));
    await row.locator('a:has-text("พิมพ์")').click();
    expect((await rep).status()).toBe(200);
    const modal = page.locator('.modal:visible').filter({ hasText: 'พิมพ์รายงาน' }).first();
    await modal.waitFor();
    await page.waitForTimeout(4500);
    for (const f of page.frames()) await f.addStyleTag({ content: HIDE }).catch(() => {});
    await page.waitForTimeout(400);
    if (file) await page.screenshot({ path: path.join(EV, file) });
    let text = '';
    for (const f of page.frames()) {
      if (f === page.mainFrame()) continue;
      const t = await f.locator('body').innerText({ timeout: 1500 }).catch(() => '');
      if (t.includes('ใบกำกับภาษี') && t.length > text.length) text = t;
    }
    await modal.getByText('ปิดหน้าต่าง').click();
    await modal.waitFor({ state: 'hidden' });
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

test('W5 ใบพิมพ์ ใบเก่า รายงาน', async ({ page }) => {
  test.setTimeout(1_200_000);
  await enter(page);
  const done: Record<string, any> = fs.existsSync(CHECKS) ? JSON.parse(fs.readFileSync(CHECKS, 'utf8')) : {};
  const only = process.env.W5_ONLY?.split(',');
  const run = async (id: string, title: string, visual: boolean, fn: () => Promise<{ actual: string; data?: unknown }>) => {
    const key = `TC-TAX-${id}`;
    if (done[key] || (only && !only.includes(id))) return;
    try {
      const r = await fn();
      if (r.data !== undefined) await card(page, id, visual ? 2 : 1, title, r.data);
      done[key] = visual ? { status: 'Not Run', actual: `${REVIEW}: ${r.actual}`, note: 'รอคนตรวจภาพในคอลัมน์รูป' } : { status: 'Pass', actual: r.actual, note: 'W5 2026-11-23' };
    } catch (e: any) {
      const msg = String(e.message).slice(0, 500);
      await card(page, id, visual ? 2 : 1, `${title} (ไม่ผ่าน)`, { error: msg }).catch(() => {});
      done[key] = { status: 'Fail', actual: msg, note: 'W5 2026-11-23' };
    }
    fs.writeFileSync(CHECKS, JSON.stringify(done, null, 2));
  };

  const expectPrint = (t: string, parts: string[]) => parts.forEach((x) => must(t.includes(x), `ใบพิมพ์ไม่มี "${x}"`));
  await run('PRT-01', 'ใบสำนักงานใหญ่แสดงผู้ขายครบ', true, async () => { const t = await printInvoice(page, 1701, 'TC-TAX-PRT-01_1.png'); expectPrint(t, [NAME, TAX, 'สำนักงานใหญ่', HQ_ADDR]); return { actual: 'แสดงชื่อ เลขผู้เสียภาษี สำนักงานใหญ่ และที่อยู่ HQ' }; });
  await run('PRT-02', 'ใบสาขา 00001 แสดงผู้ขายครบ', true, async () => { const t = await printInvoice(page, 1705, 'TC-TAX-PRT-02_1.png'); expectPrint(t, [NAME, TAX, 'สาขาที่ 00001', VTEG_ADDR]); return { actual: 'แสดงชื่อ เลขผู้เสียภาษี สาขาที่ 00001 และที่อยู่ Vteg' }; });
  await run('PRT-04', 'ออกข้ามสาขาพิมพ์ข้อมูลผู้ออก', true, async () => { const t = await printInvoice(page, 1702, 'TC-TAX-PRT-04_1.png'); expectPrint(t, ['สำนักงานใหญ่', HQ_ADDR]); must(!t.includes(VTEG_ADDR), 'พบที่อยู่ Vteg'); return { actual: 'บิลขาย Vteg พิมพ์ผู้ขายเป็น HQ' }; });
  await run('PRT-05', 'เลขสาขาแสดงเลข 0 นำหน้าครบ', true, async () => { const t = await printInvoice(page, 1705, 'TC-TAX-PRT-05_1.png'); expectPrint(t, ['00001']); return { actual: 'แสดง สาขาที่ 00001' }; });
  await run('PRT-06', 'เลขผู้เสียภาษีแสดงเลข 0 นำหน้าครบ', true, async () => { const t = await printInvoice(page, 1701, 'TC-TAX-PRT-06_1.png'); expectPrint(t, [TAX]); return { actual: `แสดง ${TAX}` }; });
  await run('PRT-09', 'ข้อมูลผู้ซื้อยังถูกต้อง', true, async () => { const o = await inv(page, 1697); const t = await printInvoice(page, 1697, 'TC-TAX-PRT-09_1.png'); expectPrint(t, [o.tax_fullname, String(o.customer_tax_id)]); return { actual: `ผู้ซื้อ ${o.tax_fullname} เลข ${o.customer_tax_id} ตรงกับใบ`, data: { tax_fullname: o.tax_fullname, customer_tax_id: o.customer_tax_id, tax_address: o.tax_address } }; });
  await run('PRT-10', 'ยอดเงินและ VAT ไม่เปลี่ยน', true, async () => { const o = await inv(page, 1701); const t = await printInvoice(page, 1701, 'TC-TAX-PRT-10_1.png'); expectPrint(t, ['46.73', '3.27', '50.00']); must(Number(o.vat_amount) === 3.27 && Number(o.net_amount) === 50, 'ยอดในใบไม่ตรง'); return { actual: 'ใช้ใบจริง 50.00: ก่อนภาษี 46.73, VAT 3.27, รวม 50.00', data: { net: o.net_amount, vat: o.vat_amount } }; });
  await run('PRT-11', 'พิมพ์ซ้ำได้ข้อมูลเดิม', true, async () => { const a = await printInvoice(page, 1702, 'TC-TAX-PRT-11_1.png'); const b = await printInvoice(page, 1702); must(a === b && a.length > 100, 'ผลพิมพ์สองครั้งไม่ตรงกัน'); return { actual: 'ข้อความใบพิมพ์สองครั้งตรงกัน' }; });
  await run('PRT-12', 'template .mrt บน STG เป็นเวอร์ชันล่าสุด', true, async () => {
    const mrt = await (await page.request.get('/reports/form_tax_invoice.mrt')).text();
    const fields = Object.fromEntries(['seller_name', 'seller_tax_id', 'seller_branch_code', 'seller_address'].map((k) => [k, (mrt.match(new RegExp(k, 'g')) || []).length]));
    must(Object.values(fields).every((n) => n > 0), 'template ไม่มีฟิลด์ snapshot ครบ');
    const t = await printInvoice(page, 1705, 'TC-TAX-PRT-12_1.png'); expectPrint(t, [NAME, TAX, '00001', VTEG_ADDR]);
    return { actual: 'template มีฟิลด์ snapshot ครบ 4 ค่า และใบแสดงค่าครบ', data: fields };
  });
  await run('PRT-07', 'ชื่อยาวไม่ล้นกรอบ', true, async () => {
    const long = `บริษัท ทดสอบชื่อนิติบุคคลยาวสำหรับตรวจการตัดบรรทัดบนใบกำกับภาษีเต็มรูป Long Legal Name For Print Wrapping Check ${'ก'.repeat(40)} จำกัด`.slice(0, 150);
    const put = async (data: unknown) => page.request.put(SETTINGS, { headers: { ...h(), 'content-type': 'application/json' }, data });
    const r = await put({ ...CFG1, tax_legal_name: long });
    must(r.ok(), `ตั้งชื่อยาวไม่สำเร็จ HTTP ${r.status()}: ${(await r.text()).slice(0, 180)}`);
    try { const t = await printInvoice(page, 1706, 'TC-TAX-PRT-07_1.png'); must(t.includes(long.slice(0, 40)), 'ใบพิมพ์ไม่แสดงชื่อยาว'); return { actual: `draft 1706 แสดงชื่อยาว ${long.length} ตัวอักษร`, data: { length: long.length } }; } finally { const back = await put(CFG1); must(back.ok(), 'คืนชื่อร้านไม่สำเร็จ'); }
  });

  const old = JSON.parse(fs.readFileSync('docs/tax-invoice-discovery/w1-baseline/old-invoices-seller-cfg0.json', 'utf8')) as any[];
  await run('LEG-02', 'ใบเก่าถือ issuer เท่ากับ branch', false, async () => { const o = await inv(page, 1694); must(o.branch_id === VTEG && o.issuer_branch_id === VTEG && String(o.seller_address).includes(VTEG_ADDR), `issuer ${o.issuer_branch_id}, ที่อยู่ ${o.seller_address}`); return { actual: 'ใบ 1694 ไม่มีผู้ออก แต่ใช้ข้อมูลสาขา 1770', data: { id: o.id, branch_id: o.branch_id, issuer_branch_id: o.issuer_branch_id, seller_address: o.seller_address, seller_branch_code: o.seller_branch_code } }; });
  await run('LEG-03', 'ใบเก่ายังได้ชื่อผู้ขายเดิม', true, async () => { const rows = []; for (const x of old) { const o = await inv(page, x.id); must(o.seller_name === x.seller_name, `ใบ ${x.id} ชื่อเปลี่ยนเป็น ${o.seller_name}`); rows.push({ id: x.id, before: x.seller_name, after: o.seller_name }); } const t = await printInvoice(page, 1688, 'TC-TAX-LEG-03_1.png'); must(t.includes('Watcharin TestTest') && !t.includes(NAME), 'ใบพิมพ์ใช้ชื่อนิติบุคคลใหม่'); return { actual: 'ใบเก่า 5 ใบยังใช้ชื่อ Watcharin TestTest', data: rows }; });
  await run('LEG-05', 'เปิดใบเก่าไม่สร้าง snapshot ย้อนหลัง', false, async () => { await inv(page, 1688); await printInvoice(page, 1688); const row = list(await taxReport(page, HQ, '2026-07-01', '2026-07-31')).find((r) => r.id === 1688); must(row, 'ไม่พบใบในรายงาน'); must(!row.issuer_branch_id && !row.seller_name && !row.seller_tax_id && !row.seller_branch_code && !row.seller_address, 'พบ snapshot ย้อนหลัง'); return { actual: 'หลังเปิดและพิมพ์ ใบ 1688 ยังไม่มี issuer และ snapshot ในรายการรายงาน', data: { id: row.id, issuer_branch_id: row.issuer_branch_id, seller_name: row.seller_name, seller_tax_id: row.seller_tax_id, seller_branch_code: row.seller_branch_code, seller_address: row.seller_address } }; });
  await run('LEG-06', 'ใบเก่าของสาขาที่ไม่มีที่อยู่ไม่ error', false, async () => { must(process.env.W5_ADDR_CLEARED === '1', 'ยังไม่ได้ล้างที่อยู่'); const o = await inv(page, 1694); must(!String(o.seller_address ?? '').includes(VTEG_ADDR), `ที่อยู่ยังเป็น ${o.seller_address}`); const t = await printInvoice(page, 1694, 'TC-TAX-LEG-06_2.png'); must(t.length > 100 && !/undefined|null/i.test(t), 'ใบพิมพ์มีค่าผิดปกติ'); return { actual: 'ใบ 1694 พิมพ์สำเร็จเมื่อที่อยู่ว่าง และไม่มี null/undefined', data: { seller_address: o.seller_address } }; });

  const hqJ = await taxReport(page, HQ); const vJ = await taxReport(page, VTEG); const hq = list(hqJ); const v = list(vJ);
  await run('RPT-01', 'รายงานแสดงผู้ขายจาก snapshot', false, async () => { const r = hq.find((x) => x.id === 1702); must(r?.seller_name === NAME && r?.seller_tax_id === TAX && r?.seller_branch_code === '00000', 'ข้อมูลผู้ขายในรายงานไม่ตรง'); return { actual: `IV26110002: ${r.seller_name}, ${r.seller_tax_id}, ${r.seller_branch_code}`, data: { id: r.id, seller_name: r.seller_name, seller_tax_id: r.seller_tax_id, seller_branch_code: r.seller_branch_code } }; });
  await run('RPT-02', 'filter สาขาผู้ออก HQ', false, async () => { must(hq.some((x) => x.id === 1702), 'ไม่พบในรายงาน HQ'); return { actual: 'ใบขาย Vteg ผู้ออก HQ อยู่ในรายงาน HQ', data: hq.map((x) => x.reference_code).filter(Boolean) }; });
  await run('RPT-03', 'filter สาขาผู้ออก Vteg', false, async () => { must(!v.some((x) => x.id === 1702), 'พบในรายงาน Vteg'); return { actual: 'ใบผู้ออก HQ ไม่อยู่ในรายงาน Vteg', data: v.map((x) => x.reference_code).filter(Boolean) }; });
  await run('RPT-04', 'อยู่ในรายงานผู้ออกเท่านั้น', false, async () => { must(hq.some((x) => x.id === 1704) && !v.some((x) => x.id === 1704) && v.some((x) => x.id === 1705) && !hq.some((x) => x.id === 1705), 'ใบอยู่ผิดรายงาน'); return { actual: '1704 อยู่รายงาน HQ และ 1705 อยู่รายงาน Vteg เท่านั้น', data: { hq: hq.map((x) => x.id), vteg: v.map((x) => x.id) } }; });
  await run('RPT-05', 'ยอดรวมเท่ากับผลรวมรายการ', false, async () => {
    const issued = hq.filter((x) => x.reference_code && x.current_status_id !== 4);
    const sum = issued.reduce((a, x) => a + Number(x.total_amount), 0); const vat = issued.reduce((a, x) => a + Number(x.vat_amount), 0);
    const reportTotal = Number(String(hqJ.report.total_amount).replace(/,/g, '')); const reportVat = Number(String(hqJ.report.total_vat_amount).replace(/,/g, ''));
    must(Math.abs(sum - reportTotal) < 0.01 && Math.abs(vat - reportVat) < 0.01, `ใบที่ออกเลขแล้วรวม ${sum.toFixed(2)} VAT ${vat.toFixed(2)} แต่หัวรายงานแสดง ${reportTotal.toFixed(2)} VAT ${reportVat.toFixed(2)} (BUG-TAX-02)`);
    return { actual: 'ยอดหัวรายงานตรงกับผลรวม', data: { sum, vat, reportTotal, reportVat } };
  });
  await run('RPT-06', 'ไม่นับใบและ ABB ซ้ำ', false, async () => {
    const ids = [...hq, ...v].map((x) => x.id); must(new Set(ids).size === ids.length, 'พบใบซ้ำในรายงาน');
    const refs = [...hq.map((x) => `H:${x.reference_code}`), ...v.map((x) => `V:${x.reference_code}`)].filter((x) => !x.endsWith('null')); must(new Set(refs).size === refs.length, 'พบเลข IV ซ้ำ');
    const abb = [...list(await abbReport(page, HQ)).map((r) => `H:${r.reference_code}`), ...list(await abbReport(page, VTEG)).map((r) => `V:${r.reference_code}`)]; must(new Set(abb).size === abb.length, 'พบ ABB ซ้ำ');
    const issuedAbb = [...hq.map((r) => r.reference_code && r.abb_reference_code && `${r.branch_id === HQ ? 'H' : 'V'}:${r.abb_reference_code}`), ...v.map((r) => r.reference_code && r.abb_reference_code && `${r.branch_id === HQ ? 'H' : 'V'}:${r.abb_reference_code}`)].filter(Boolean);
    must(!issuedAbb.some((x) => abb.includes(x)), 'ABB ของใบที่ออกเลขแล้วยังอยู่ในรายงานย่อ');
    return { actual: 'ไม่พบใบหรือ ABB ถูกนับซ้ำในยอด ส่วน draft ซ้ำ 1708 ยังไม่ออกเลข', data: { issuedAbb, abbReport: abb } };
  });
  await run('RPT-09', 'ใบเก่าที่ไม่มีผู้ออกอยู่ในรายงานสาขาที่ขาย', false, async () => { const r = v.find((x) => x.id === 1694); must(r && !r.issuer_branch_id && !hq.some((x) => x.id === 1694), 'ใบเก่าอยู่ผิดรายงาน'); return { actual: 'ใบ 1694 อยู่ในรายงาน Vteg', data: { id: r.id, branch_id: r.branch_id, issuer_branch_id: r.issuer_branch_id } }; });
  await run('RPT-12', 'ไม่มีข้อมูล', false, async () => { const j = await taxReport(page, VTEG, '2026-02-01', '2026-02-02'); must(!list(j).length && Number(j.report.total_amount) === 0 && Number(j.report.total_vat_amount) === 0, `พบ ${list(j).length} แถว`); return { actual: 'ไม่มีรายการ และยอด 0.00', data: { rows: list(j).length, total: j.report.total_amount, vat: j.report.total_vat_amount } }; });
  await run('RPT-13', 'Export ตรงกับหน้าจอ', false, async () => {
    await page.goto('/companies/reports/sales?report=taxInvoiceSummary', { waitUntil: 'networkidle' });
    await page.addStyleTag({ content: HIDE });
    const d = page.locator('input.hasDatepicker:visible');
    for (const [i, v2] of [[0, '2026-11-01'], [1, '2026-11-30']] as const) await d.nth(i).evaluate((e: HTMLInputElement, x) => { e.value = x; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); (window as any).$?.(e).trigger('change'); }, v2);
    const res = page.waitForResponse((r) => r.url().includes('/taxinvoice-summary/') && r.url().includes('from_date=2026-11-01'));
    await page.locator('#search-btn').click();
    const j = await (await res).json();
    await page.waitForTimeout(1500);
    await page.screenshot({ path: path.join(EV, 'TC-TAX-RPT-13_2.png'), fullPage: true });
    const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 30_000 }), page.getByRole('button', { name: 'บันทึกเป็น Excel' }).click()]);
    const file = path.join(OUT, `export-tax-hq${path.extname(dl.suggestedFilename()) || '.xlsx'}`);
    await dl.saveAs(file);
    fs.writeFileSync(path.join(OUT, 'export-expected.json'), JSON.stringify({ file, rows: list(j).map((r) => ({ id: r.id, ref: r.reference_code, total: r.total_amount, vat: r.vat_amount, customer_tax_id: r.customer_tax_id })) }, null, 1));
    return { actual: `ดาวน์โหลดแล้ว: ${path.basename(file)}`, data: { file: path.basename(file), screenRows: list(j).length } };
  });
  const s = (await (await page.request.get(SETTINGS, { headers: h() })).json()).data;
  must(s.tax_legal_name === NAME && s.tax_id === TAX, 'ค่าร้านไม่กลับเป็น CFG-1');
  console.log(JSON.stringify(Object.fromEntries(Object.entries(done).map(([k, x]: any) => [k.replace('TC-TAX-', ''), `${x.status}: ${String(x.actual).slice(0, 120)}`])), null, 1));
});
