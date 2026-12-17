/**
 * W3 — ข้อมูลนิติบุคคลไม่ครบต้องออกใบไม่ได้ (ClickUp 14ynekyfepp)
 * รันเมื่อสั่ง W3_PHASE=noaddr|addr|pos ผลอยู่ใน docs/tax-invoice-discovery/w3/checks.json รันซ้ำจะข้ามเคสที่ตรวจแล้ว
 * ⚠️ แก้ค่าร้านชั่วคราวแล้วคืน CFG-1 ใน finally / ELG-01 ออกเลข IV จริงจาก draft 1706
 * phase addr ต้องล้างที่อยู่ Vteg ก่อนรัน และ phase pos ต้องเปิด ABB ก่อนรัน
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
const DRAFT = 1706;
const POS_BILL = 'SR261123-114234581';
const API = 'https://api-stg.arincare.com';
const OUT = path.resolve(process.env.REG_DIR ? `${process.env.REG_DIR}/w3` : 'docs/tax-invoice-discovery/w3');
const EV = path.resolve(process.env.REG_DIR ? `${process.env.REG_DIR}/evidence` : 'docs/tax-invoice-discovery/evidence');
const CHECKS = path.join(OUT, 'checks.json');
const SETTINGS = `${API}/v3/companies/${SLUG}/tax-invoice-settings`;
const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const HIDE = '.phpdebugbar,.phpdebugbar-openhandler,.phpdebugbar-openhandler-overlay{display:none!important}';
const MARKER = 'QA W3 ไม่ควรถูกสร้าง';
const CFG1 = { tax_legal_name: 'Watcharin TestTest Co., Ltd.', tax_id: '0999990000010', branches: [{ id: HQ, tax_branch_code: '00000', tax_legal_name: '', tax_id: '' }, { id: VTEG, tax_branch_code: '00001', tax_legal_name: '', tax_id: '' }] };
type Cfg = typeof CFG1;
type Field = 'name' | 'tax' | 'code' | 'addr';
const LABEL: Record<Field, string> = { name: 'ชื่อนิติบุคคล', tax: 'เลขประจำตัวผู้เสียภาษี', code: 'เลขสาขา', addr: 'ที่อยู่' };
const MATRIX: [string, Field[]][] = [
  ['ELG-02', ['addr']], ['ELG-03', ['code']], ['ELG-04', ['code', 'addr']], ['ELG-05', ['tax']], ['ELG-06', ['tax', 'addr']], ['ELG-07', ['tax', 'code']], ['ELG-08', ['tax', 'code', 'addr']],
  ['ELG-09', ['name']], ['ELG-10', ['name', 'addr']], ['ELG-11', ['name', 'code']], ['ELG-12', ['name', 'code', 'addr']], ['ELG-13', ['name', 'tax']], ['ELG-14', ['name', 'tax', 'addr']], ['ELG-15', ['name', 'tax', 'code']], ['ELG-16', ['name', 'tax', 'code', 'addr']],
];
const PAGES: [string, 'company' | 'branch', Field][] = [
  ['ELG-21', 'company', 'name'], ['ELG-22', 'company', 'tax'], ['ELG-23', 'company', 'addr'], ['ELG-24', 'company', 'code'],
  ['ELG-25', 'branch', 'name'], ['ELG-26', 'branch', 'tax'], ['ELG-27', 'branch', 'addr'], ['ELG-28', 'branch', 'code'],
];

test.use({ userAgent: UA, viewport: { width: 1440, height: 1000 } });
test.skip(!['noaddr', 'addr', 'addrprobe', 'pos'].includes(process.env.W3_PHASE ?? ''), 'ตั้ง W3_PHASE ก่อนรัน');

let token = '';
const h = () => ({ authorization: token, accept: 'application/json' });
const must = (ok: unknown, msg: string) => { if (!ok) throw new Error(msg); };
const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x));
const getJson = async (page: Page, url: string) => { const r = await page.request.get(`${API}${url}`, { headers: h() }); expect(r.status(), url).toBe(200); return r.json(); };
const invoice = (page: Page, id: number) => getJson(page, `/v2/companies/${COMPANY}/tax-invoice/${id}`);
const nextRef = async (page: Page, b: number) => (await getJson(page, `/v2/companies/${COMPANY}/branches/${b}/tax-invoice/reference-code/new`)).reference_code as string;
const refs = async (page: Page) => ({ hq: await nextRef(page, HQ), vteg: await nextRef(page, VTEG) });
const taxRows = async (page: Page, b: number) => { const j = await getJson(page, `/v2/reports/sales/taxinvoice-summary/companies/${COMPANY}/branches/${b}?companies=${COMPANY}&branches=${b}&from_date=2026-11-01&to_date=2026-11-30&tax_status=&scope=`); return (Array.isArray(j.lists) ? j.lists : j.lists.data) as any[]; };
const seller = (o: any) => ({ id: o.id, reference_code: o.reference_code, status: o.status?.slug, branch_id: o.branch_id, issuer_branch_id: o.issuer_branch_id, seller_name: o.seller_name, seller_tax_id: o.seller_tax_id, seller_branch_code: o.seller_branch_code, seller_address: o.seller_address, tax_note: o.tax_note });

async function putSettings(page: Page, data: unknown) {
  const r = await page.request.put(SETTINGS, { headers: { ...h(), 'content-type': 'application/json' }, data });
  if (!r.ok()) {
    const j = await r.json().catch(() => ({}));
    throw new Error(`SETUP ตั้งสถานะนี้ผ่านหน้าตั้งค่าไม่ได้ HTTP ${r.status()}: ${[...new Set(Object.values(j.validation ?? {}).flat())].join(', ')}`);
  }
}
async function assertCfg1(page: Page) {
  const s = (await (await page.request.get(SETTINGS, { headers: h() })).json()).data;
  must(s.tax_legal_name === CFG1.tax_legal_name && s.tax_id === CFG1.tax_id, 'ค่าบริษัทไม่กลับเป็น CFG-1');
  for (const b of CFG1.branches) { const x = s.branches.find((y: any) => y.id === b.id); must(x.tax_branch_code === b.tax_branch_code && !x.tax_legal_name && !x.tax_id, `ค่าสาขา ${b.id} ไม่กลับเป็น CFG-1`); }
}
async function withSettings<T>(page: Page, change: (c: Cfg) => void, fn: () => Promise<T>) {
  const data = clone(CFG1);
  change(data);
  try {
    await putSettings(page, data);
    return await fn();
  } finally {
    await putSettings(page, CFG1);
    await assertCfg1(page);
  }
}
const clear = (fields: Field[]) => (c: Cfg) => {
  if (fields.includes('name')) c.tax_legal_name = '';
  if (fields.includes('tax')) c.tax_id = '';
  if (fields.includes('code')) c.branches[1].tax_branch_code = '';
  // ระบบบังคับว่าสาขาที่มีเลขสาขาต้องมีเลขผู้เสียภาษี จึงต้องล้าง HQ ด้วยเมื่อบริษัทไม่มีเลข
  if (fields.includes('tax') && fields.includes('code')) c.branches[0].tax_branch_code = '';
};

function form(values: Record<string, unknown>) {
  return Object.fromEntries(Object.entries(values).map(([k, v]) => [`tax_invoice[${k}]`, String(v ?? '')]));
}
async function tryIssue(page: Page, name = MARKER, sale = HQ, status = 0) {
  const r = await page.request.post(`${API}/v2/companies/${COMPANY}/tax-invoice`, { headers: h(), form: form({
    tax_invoice_id: 0, current_status_id: status, current_document_status: status, company_id: COMPANY, branch_id: sale, issuer_branch_id: VTEG, customer_id: '', tax_fullname: name, tax_address: '', customer_tax_id: '0999990000036', customer_tax_branch: '',
    tax_contact_name: '', tax_mobile_number: '', tax_email: '', tax_project: '', tax_reference_code: '', tax_date: '2026-11-23', tax_due_date: '', employee_id: '', employee_name: 'QA W3', tax_note: '', company_note: '', vat_type: 'no_vat',
    total_amount: 0, net_amount: 0, discount_amount: 0, total_amount_after_discount: 0, total_amount_with_tax: 0, is_withhold: false, withhold_percent: 3, withhold_amount: 0, vat_amount: 0, remaining_amount: 0,
  }) });
  return { status: r.status(), body: await r.json().catch(() => ({})) };
}
function draftForm(o: any, overrides: Record<string, unknown>) {
  const net = Number(o.net_amount), vat = Number(o.vat_amount), discount = Number(o.discount_amount || 0);
  const f = form({
    tax_invoice_id: o.id, company_id: COMPANY, branch_id: o.branch_id, issuer_branch_id: o.issuer_branch_id, current_status_id: o.current_status_id, current_document_status: o.current_document_status ?? 0,
    customer_id: o.customer_id ?? '', tax_fullname: o.tax_fullname ?? '', tax_address: o.tax_address ?? '', customer_tax_id: o.customer_tax_id ?? '', customer_tax_branch: o.customer_tax_branch ?? '',
    tax_contact_name: o.tax_contact_name ?? '', tax_mobile_number: o.tax_mobile_number ?? '', tax_email: o.tax_email ?? '', tax_project: o.tax_project ?? '', tax_reference_code: o.tax_reference_code ?? '',
    tax_date: String(o.tax_date ?? '').slice(0, 10), tax_due_date: o.tax_due_date && !String(o.tax_due_date).startsWith('0000') ? String(o.tax_due_date).slice(0, 10) : '', employee_id: o.employee_id, employee_name: o.employee_name ?? '',
    tax_note: o.tax_note ?? '', company_note: o.company_note ?? '', vat_type: o.vat_type, total_amount: o.total_amount, net_amount: net, discount_amount: discount,
    total_amount_after_discount: net - discount - vat, total_amount_with_tax: net - discount, is_withhold: Boolean(o.is_withhold), withhold_percent: o.withhold_percent ?? 3, withhold_amount: o.withhold_amount ?? 0, vat_amount: vat, remaining_amount: o.remaining_amount ?? 0, ...overrides,
  });
  (o.details ?? []).forEach((d: any, i: number) => {
    const row = { tax_invoice_detail_id: d.id, product_id: d.product_id, product_reference_code: d.product_reference_code, product_name: d.product_name, quantity: d.quantity, price_per_unit: d.price_per_unit, net_amount: d.net_amount, unit_id: d.unit_id };
    for (const [k, v] of Object.entries(row)) f[`tax_invoice[details][${i}][${k}]`] = String(v ?? '');
  });
  return f;
}
async function updateDraft(page: Page, overrides: Record<string, unknown>, id = DRAFT) {
  const r = await page.request.put(`${API}/v2/companies/${COMPANY}/tax-invoice`, { headers: h(), form: draftForm(await invoice(page, id), overrides) });
  return { status: r.status(), body: await r.json().catch(() => ({})) };
}
async function issuerOptions(page: Page, scope: 'company' | 'branch') {
  if (scope === 'branch') await page.goto(`/branches/LO6ri2vcZj`, { waitUntil: 'networkidle' });
  await page.goto(scope === 'company' ? '/companies/tax-invoices/create' : '/branches/tax-invoices/create', { waitUntil: 'networkidle' });
  await page.addStyleTag({ content: HIDE });
  await page.waitForTimeout(800);
  const select = page.locator('select:visible').nth(1);
  if (!(await select.count())) return [] as number[];
  return select.locator('option').evaluateAll((o) => o.map((x: any) => Number(x.value)).filter(Boolean));
}
async function card(page: Page, id: string, n: number, title: string, data: unknown) {
  const p = await page.context().newPage();
  await p.setViewportSize({ width: 980, height: 620 });
  const body = JSON.stringify(data, null, 2).replace(/&/g, '&amp;').replace(/</g, '&lt;');
  await p.setContent(`<meta charset="utf-8"><body style="margin:0;background:#fff;color:#1f2933;font:15px Tahoma,sans-serif"><div style="background:#1F4E78;color:#fff;padding:12px 16px;font-weight:bold">TC-TAX-${id}: ${title}</div><pre style="padding:16px;margin:0;font:13px/1.4 Menlo,monospace;white-space:pre-wrap">${body}</pre></body>`);
  await p.screenshot({ path: path.join(EV, `TC-TAX-${id}_${n}.png`), fullPage: true });
  await p.close();
}
async function slip(page: Page, context: BrowserContext, ref: string, file: string) {
  await page.locator('button:has-text("รายการบิล"), a:has-text("รายการบิล")').first().click();
  const row = page.locator('tr', { hasText: ref }).first();
  await expect(row).toBeVisible({ timeout: 15_000 });
  const [s] = await Promise.all([context.waitForEvent('page'), row.locator('.fa-print').click()]);
  await s.waitForLoadState();
  await expect(s.locator('body')).toContainText(ref);
  const text = await s.locator('body').innerText();
  await s.screenshot({ path: file, fullPage: true });
  await s.close();
  return text;
}

test('W3 ข้อมูลไม่ครบออกใบไม่ได้', async ({ page, context }) => {
  test.setTimeout(1_200_000);
  const phase = process.env.W3_PHASE!;
  fs.mkdirSync(OUT, { recursive: true });
  page.on('request', (r) => { const a = r.headers().authorization; if (a && r.url().startsWith(API)) token = a; });
  const login = new LoginPage(page);
  await login.goto();
  await login.login(process.env.TEST_USERNAME!, process.env.TEST_PASSWORD!);
  await page.goto(`/companies/${SLUG}`, { waitUntil: 'networkidle' });
  await expect(page).toHaveTitle(/Watcharin TestTest/);
  await page.goto('/companies/tax-invoices/create', { waitUntil: 'networkidle' });
  await expect.poll(() => token).not.toBe('');
  await assertCfg1(page);
  if (phase === 'addr') {
    const s = (await (await page.request.get(SETTINGS, { headers: h() })).json()).data;
    // ล้างจังหวัด/เขต/แขวงไม่ได้ (API 500) phase นี้จึงทดสอบสาขาที่ไม่มีเลขที่และถนน
    must(!String((await invoice(page, 1713)).seller_address ?? '').includes('2556'), 'ยังไม่ได้ล้างเลขที่และถนนของ Vteg');
  }

  if (phase === 'addrprobe') {
    const ids: Record<number, number> = {};
    for (const id of [1710, 1711, 1712]) ids[id] = (await page.request.get(`${API}/v2/companies/${COMPANY}/tax-invoice/${id}`, { headers: h() })).status();
    const s = (await (await page.request.get(SETTINGS, { headers: h() })).json()).data;
    const before = seller(await invoice(page, 1713));
    const res = await updateDraft(page, { issuer_branch_id: VTEG }, 1713);
    const after = seller(await invoice(page, 1713));
    fs.writeFileSync(path.join(OUT, `addr-probe-${process.env.W3_PROBE ?? 'cleared'}.json`), JSON.stringify({ ids, hasAddress: s.branches.find((x: any) => x.id === VTEG).has_address, status: res.status, validation: res.body?.validation, before, after }, null, 2));
    return;
  }

  const done: Record<string, any> = fs.existsSync(CHECKS) ? JSON.parse(fs.readFileSync(CHECKS, 'utf8')) : {};
  const check = async (id: string, title: string, fn: () => Promise<{ actual: string; data: unknown; note?: string }>) => {
    const key = `TC-TAX-${id}`;
    if (done[key]) return;
    let stop = '';
    try {
      const r = await fn();
      await card(page, id, 1, title, r.data);
      done[key] = { status: 'Pass', actual: r.actual, note: r.note ?? 'W3 2026-11-23' };
    } catch (e: any) {
      const msg = String(e.message).slice(0, 500);
      if (msg.startsWith('STOP')) stop = msg;
      await card(page, id, 1, `${title} (ไม่ผ่าน)`, { error: msg }).catch(() => {});
      done[key] = { status: msg.startsWith('SETUP') ? 'Blocked' : 'Fail', actual: msg, note: 'W3 2026-11-23' };
    }
    fs.writeFileSync(CHECKS, JSON.stringify(done, null, 2));
    if (stop) throw new Error(stop);
  };
  const rejected = async (id: string, missing: Field[], shot?: () => Promise<number[]>) => {
    const before = await refs(page);
    const out = await withSettings(page, clear(missing), async () => {
      const dropdown = shot ? await shot() : undefined;
      if (shot) await page.screenshot({ path: path.join(EV, `TC-TAX-${id}_2.png`) });
      if (missing.join() === 'addr') {
        // payload ปกติของ tryIssue จะ 500 เมื่อผ่าน validation จึงตรวจกับใบร่าง 1713 เพื่อไม่สร้างใบเพิ่ม
        const r = await updateDraft(page, { issuer_branch_id: VTEG }, 1713);
        const o = await invoice(page, 1713);
        must(r.status === 422, `ระบบยอมบันทึกใบเมื่อสาขาไม่มีเลขที่และถนน (HTTP ${r.status}) ที่อยู่ผู้ขายเหลือ "${o.seller_address}" / dropdown ผู้ออก: ${dropdown?.join(',') ?? 'ไม่ได้ตรวจ'}`);
      }
      return { dropdown, res: await tryIssue(page) };
    });
    const { res, dropdown } = out;
    must(res.status >= 300, `STOP ระบบยอมสร้างใบทั้งที่ขาด ${missing.map((f) => LABEL[f]).join(', ')} (HTTP ${res.status})`);
    const message = (res.body?.validation?.issuer_branch_id ?? []).join(' ');
    must(res.status === 422, `HTTP ${res.status}`);
    for (const f of Object.keys(LABEL) as Field[]) must(message.includes(LABEL[f]) === missing.includes(f), `ข้อความไม่ตรงรายการที่ขาด: ${message}`);
    const after = await refs(page);
    must(JSON.stringify(before) === JSON.stringify(after), 'เลข IV ถัดไปเปลี่ยน');
    const stray = [...(await taxRows(page, HQ)), ...(await taxRows(page, VTEG))].filter((x) => x.tax_fullname === MARKER);
    must(!stray.length, `STOP พบใบที่ไม่ควรถูกสร้าง ${stray.map((x) => x.id)}`);
    return { actual: `HTTP 422: ${message}${dropdown ? ` / dropdown ผู้ออก: ${dropdown.join(',') || 'ว่าง'}` : ''} / ไม่สร้างใบและเลข IV ไม่เปลี่ยน`, data: { status: res.status, message, dropdown, before, after } };
  };

  if (phase !== 'pos') {
    for (const [id, missing] of MATRIX) {
      if (missing.includes('addr') === (phase === 'addr')) await check(id, `ขาด ${missing.map((f) => LABEL[f]).join(' + ')}`, () => rejected(id, missing));
    }
    for (const [id, scope, field] of PAGES) {
      if ((field === 'addr') === (phase === 'addr')) await check(id, `${scope === 'company' ? 'หน้าบริษัท' : 'หน้าสาขา'}: ขาด${LABEL[field]}`, () => rejected(id, [field], () => issuerOptions(page, scope)));
    }
  }

  if (phase === 'noaddr') {
    const original = seller(await invoice(page, DRAFT));
    const restoreDraft = async () => {
      const r = await updateDraft(page, { issuer_branch_id: HQ });
      must(r.status < 300, `คืนผู้ออกของ draft ไม่สำเร็จ HTTP ${r.status}`);
      const now = seller(await invoice(page, DRAFT));
      must(JSON.stringify(now) === JSON.stringify(original), 'draft ไม่กลับเป็นค่าเดิม');
    };
    await check('ELG-29', 'แก้ใบที่ร่างไว้หลังข้อมูลร้านไม่ครบ', async () => {
      must(!original.reference_code && original.issuer_branch_id === HQ, 'draft 1706 ไม่อยู่ในสถานะที่ใช้ทดสอบ');
      const res = await withSettings(page, (c) => { c.branches[0].tax_branch_code = ''; }, () => updateDraft(page, { tax_note: 'QA W3 ไม่ควรถูกบันทึก' }));
      const now = seller(await invoice(page, DRAFT));
      must(res.status === 422, `HTTP ${res.status}`);
      must(JSON.stringify(now) === JSON.stringify(original), 'ข้อมูล draft เปลี่ยน');
      return { actual: `HTTP 422: ${(res.body?.validation?.issuer_branch_id ?? []).join(' ')} / ข้อมูลใบเดิมไม่เปลี่ยน`, data: { status: res.status, validation: res.body?.validation, draft: now } };
    });
    await check('ELG-17', 'ใช้ชื่อและเลขจากบริษัทแล้วถือว่าครบ', async () => {
      try {
        const r = await updateDraft(page, { issuer_branch_id: VTEG });
        const o = seller(await invoice(page, DRAFT));
        must(r.status < 300 && o.issuer_branch_id === VTEG && o.seller_name === CFG1.tax_legal_name && o.seller_tax_id === CFG1.tax_id && o.seller_branch_code === '00001', `HTTP ${r.status}: ${JSON.stringify(o)}`);
        return { actual: `Vteg ไม่มีชื่อและเลขของตัวเอง แต่ใช้ได้จากบริษัท: ${o.seller_name}, ${o.seller_tax_id}, ${o.seller_branch_code}`, data: o, note: 'ทดสอบบน draft 1706 แล้วคืนค่า ไม่ออกเลข IV' };
      } finally { await restoreDraft(); }
    });
    await check('ELG-18', 'ชื่อและเลขจากสาขาแล้วถือว่าครบแม้บริษัทว่าง', async () => {
      const NAME = 'QA W3 ELG-18';
      const out = await withSettings(page, (c) => { c.tax_legal_name = ''; c.tax_id = ''; c.branches[0].tax_branch_code = ''; c.branches[1] = { id: VTEG, tax_branch_code: '00001', tax_legal_name: 'บริษัท ทดสอบสาขาแยก จำกัด', tax_id: '0999990000028' }; }, async () => {
        const exists = (await taxRows(page, VTEG)).find((x) => x.tax_fullname === NAME);
        const res = exists ? { status: 200, body: {} } : await tryIssue(page, NAME, VTEG, 1);
        const row = (await taxRows(page, VTEG)).find((x) => x.tax_fullname === NAME);
        return { res, o: row ? seller(await invoice(page, row.id)) : null };
      });
      must(out.res.status < 300 && out.o, `HTTP ${out.res.status}: ${JSON.stringify(out.res.body).slice(0, 260)}`);
      must(out.o!.issuer_branch_id === VTEG && out.o!.seller_name === 'บริษัท ทดสอบสาขาแยก จำกัด' && out.o!.seller_tax_id === '0999990000028' && out.o!.seller_branch_code === '00001', `ผลไม่ตรง: ${JSON.stringify(out.o)}`);
      return { actual: `บริษัทว่าง แต่ Vteg บันทึกใบร่าง ${out.o!.id} ด้วยข้อมูลของสาขาได้: ${out.o!.seller_name}, ${out.o!.seller_tax_id}`, data: out.o, note: `สร้างใบร่างยอด 0 บาท id ${out.o!.id} ไม่ออกเลข IV` };
    });
    await check('ELG-01', 'ออกใบได้เมื่อข้อมูลครบ', async () => {
      const before = await invoice(page, DRAFT);
      must(!before.reference_code && before.issuer_branch_id === HQ, 'draft 1706 ไม่พร้อมออกเลข');
      const expected = await nextRef(page, HQ);
      const put = await page.request.put(`${API}/v2/companies/${COMPANY}/tax-invoice/${DRAFT}/put-status`, { headers: h(), form: { employee_id: String(before.employee_id), employee_name: before.employee_name ?? '', note: 'QA W3 ELG-01', action: 'ISSUE_INVOICE' } });
      must(put.status() === 200, `ออกเลขไม่สำเร็จ HTTP ${put.status()}`);
      const o = seller(await invoice(page, DRAFT));
      must(o.reference_code === expected && o.issuer_branch_id === HQ && o.seller_name === CFG1.tax_legal_name && o.seller_tax_id === CFG1.tax_id && o.seller_branch_code === '00000' && o.seller_address, `ผลไม่ตรง: ${JSON.stringify(o)}`);
      return { actual: `ออกเลข ${o.reference_code} สำเร็จ และเก็บผู้ออก HQ กับ snapshot ครบ`, data: o, note: 'ออกเลขจริงจาก draft 1706' };
    });
  }

  if (phase === 'pos') {
    await check('POS-06', 'สาขาที่ไม่มีเลขสาขายังพิมพ์สลิปได้', async () => {
      const file = path.join(EV, 'TC-TAX-POS-06_2.png');
      const text = await withSettings(page, (c) => { c.branches[0].tax_branch_code = ''; }, async () => {
        const posPage = await context.newPage();
        const pos = new PosRegisterPage(posPage);
        await pos.goto();
        await pos.loginToPos({ company: 'Watcharin TestTest', branch: 'สำนักงานใหญ่' });
        const t = await slip(posPage, context, POS_BILL, file);
        await posPage.close();
        return t;
      });
      must(text.includes('ABB2611000008'), 'สลิปไม่แสดงเลข ABB');
      must(!/\b(null|undefined)\b/i.test(text), 'สลิปแสดง null หรือ undefined');
      return { actual: 'ล้างเลขสาขา HQ และเปิด ABB แล้ว พิมพ์สลิป ABB2611000008 ได้ ไม่มี null/undefined', data: { bill: POS_BILL, text: text.slice(0, 500) }, note: 'เปิด ABB และล้างเลขสาขาชั่วคราว แล้วคืนค่า' };
    });
  }
  await assertCfg1(page);
});
