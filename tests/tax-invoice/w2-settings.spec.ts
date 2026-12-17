/**
 * W2 — ตั้งค่าใบกำกับภาษี: เลขผู้เสียภาษี เลขสาขา นิติบุคคลแยก (ClickUp 14ynekyfepp)
 * รันเมื่อสั่ง W2_RUN=1 ผลอยู่ใน docs/tax-invoice-discovery/w2/checks.json รันซ้ำจะข้ามเคสที่ตรวจแล้ว
 * ⚠️ แก้ค่าร้านชั่วคราวและคืน CFG-1 หลังจบทุกเคส ไม่สร้างใบกำกับภาษี
 */
import { test, expect, Page } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { LoginPage } from '../../pages/LoginPage.js';

const SLUG = 'Rms1aiDKlL';
const COMPANY = 1469;
const HQ = 1769;
const VTEG = 1770;
const VTEG_DRAFT = 1713;
const HQ_DRAFT = 1708;
const API = 'https://api-stg.arincare.com';
const OUT = path.resolve(process.env.REG_DIR ? `${process.env.REG_DIR}/w2` : 'docs/tax-invoice-discovery/w2');
const EV = path.resolve(process.env.REG_DIR ? `${process.env.REG_DIR}/evidence` : 'docs/tax-invoice-discovery/evidence');
const CHECKS = path.join(OUT, 'checks.json');
const SETTINGS = `${API}/v3/companies/${SLUG}/tax-invoice-settings`;
const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const HIDE = '.phpdebugbar,.phpdebugbar-openhandler,.phpdebugbar-openhandler-overlay{display:none!important}';
const NAME = 'Watcharin TestTest Co., Ltd.';
const TAX = '0999990000010';
const TAX2 = '0999990000028';
const NAME2 = 'บริษัท ทดสอบสาขาแยก จำกัด';

type Branch = { id: number; tax_branch_code: string; tax_legal_name: string; tax_id: string };
type Cfg = { tax_legal_name: string; tax_id: string; branches: Branch[] };
const cfg = (name: string, tax: string, hq: Partial<Branch>, v: Partial<Branch>): Cfg => ({ tax_legal_name: name, tax_id: tax, branches: [{ id: HQ, tax_branch_code: '00000', tax_legal_name: '', tax_id: '', ...hq }, { id: VTEG, tax_branch_code: '00001', tax_legal_name: '', tax_id: '', ...v }] });
const CFG1 = cfg(NAME, TAX, {}, {});
const CFG2 = cfg(NAME, TAX, {}, { tax_branch_code: '00000', tax_legal_name: NAME2, tax_id: TAX2 });
const companyTax = (tax: string) => cfg(NAME, tax, {}, {});
const code = (c: string) => cfg(NAME, TAX, {}, { tax_branch_code: c });
const entTax = (tax: string) => cfg(NAME, TAX, {}, { tax_branch_code: '00000', tax_legal_name: NAME2, tax_id: tax });

test.use({ userAgent: UA, viewport: { width: 1440, height: 1100 } });
test.skip(process.env.W2_RUN !== '1', 'ตั้ง W2_RUN=1 เพื่อรัน');

let token = '';
const h = () => ({ authorization: token, accept: 'application/json' });
const must = (ok: unknown, msg: string) => { if (!ok) throw new Error(msg); };
const flat = (j: any) => [...new Set(Object.values(j?.validation ?? {}).flat())] as string[];
const norm = (s: any): Cfg => ({ tax_legal_name: s.tax_legal_name ?? '', tax_id: s.tax_id ?? '', branches: [HQ, VTEG].map((id) => { const b = s.branches.find((x: any) => x.id === id); return { id, tax_branch_code: b.tax_branch_code ?? '', tax_legal_name: b.tax_legal_name ?? '', tax_id: b.tax_id ?? '' }; }) });
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const state = async (page: Page) => norm((await (await page.request.get(SETTINGS, { headers: h() })).json()).data);
async function putRaw(page: Page, data: Cfg) {
  const r = await page.request.put(SETTINGS, { headers: { ...h(), 'content-type': 'application/json' }, data });
  return { status: r.status(), messages: flat(await r.json().catch(() => ({}))) };
}
async function setCfg(page: Page, data: Cfg) {
  const r = await putRaw(page, data);
  must(r.status < 300, `SETUP ตั้งค่าเริ่มต้นไม่สำเร็จ HTTP ${r.status}: ${r.messages.join(', ')}`);
}
const invoice = async (page: Page, id: number) => (await page.request.get(`${API}/v2/companies/${COMPANY}/tax-invoice/${id}`, { headers: h() })).json();

async function openTab(page: Page) {
  await page.goto(`/companies/${SLUG}/edit?tab=general`, { waitUntil: 'networkidle' });
  await page.addStyleTag({ content: HIDE });
  await page.locator('a[href="#tax_invoice"]').first().click({ force: true });
  await page.locator('#input-tax_invoice_tax_id').waitFor();
  await page.waitForTimeout(700);
  return page.locator('#input-tax_invoice_tax_id').locator('xpath=ancestor::*[.//button[contains(.,"บันทึก")]][1]');
}
const branchRow = (pane: ReturnType<Page['locator']>, id: number) => pane.locator('tbody tr').filter({ hasText: id === HQ ? 'สำนักงานใหญ่' : 'Vteg company' }).first();

async function uiSave(page: Page, id: string, data: Cfg) {
  const pane = await openTab(page);
  await page.locator('#input-tax_legal_name').fill(data.tax_legal_name);
  await page.locator('#input-tax_invoice_tax_id').fill(data.tax_id);
  for (const b of data.branches) {
    const inputs = branchRow(pane, b.id).locator('input');
    await inputs.nth(0).fill(b.tax_branch_code);
    await inputs.nth(1).fill(b.tax_legal_name);
    await inputs.nth(2).fill(b.tax_id);
  }
  const wait = page.waitForResponse((r) => r.request().method() === 'PUT' && r.url() === SETTINGS, { timeout: 4000 }).catch(() => null);
  await pane.locator('button:visible', { hasText: 'บันทึก' }).last().click();
  const res = await wait;
  await page.waitForTimeout(800);
  const sent = res ? JSON.parse(res.request().postData() ?? '{}') : null;
  const messages = res ? flat(await res.json().catch(() => ({}))) : [];
  const shown: { message: string; atField: boolean }[] = [];
  for (const message of messages) {
    const el = page.getByText(message, { exact: false }).first();
    if (!(await el.isVisible().catch(() => false))) continue;
    shown.push({ message, atField: await el.evaluate((x) => Boolean(x.closest('td, .form-group')?.querySelector('input'))) });
  }
  const invalidFields = await pane.locator('.is-invalid, .has-error input').count();
  await page.screenshot({ path: path.join(EV, `TC-TAX-${id}_2.png`), fullPage: true });
  return { status: res?.status() ?? null, sent: sent ? { tax_id: sent.tax_id, branches: sent.branches?.map((b: Branch) => [b.tax_branch_code, b.tax_id]) } : null, messages, shown, invalidFields };
}

async function card(page: Page, id: string, n: number, title: string, data: unknown) {
  const p = await page.context().newPage();
  await p.setViewportSize({ width: 980, height: 620 });
  const body = JSON.stringify(data, null, 2).replace(/&/g, '&amp;').replace(/</g, '&lt;');
  await p.setContent(`<meta charset="utf-8"><body style="margin:0;background:#fff;color:#1f2933;font:15px Tahoma,sans-serif"><div style="background:#1F4E78;color:#fff;padding:12px 16px;font-weight:bold">TC-TAX-${id}: ${title}</div><pre style="padding:16px;margin:0;font:13px/1.4 Menlo,monospace;white-space:pre-wrap">${body}</pre></body>`);
  await p.screenshot({ path: path.join(EV, `TC-TAX-${id}_${n}.png`), fullPage: true });
  await p.close();
}

test('W2 ตั้งค่าใบกำกับภาษี', async ({ page }) => {
  test.setTimeout(1_800_000);
  fs.mkdirSync(OUT, { recursive: true });
  page.on('request', (r) => { const a = r.headers().authorization; if (a && r.url().startsWith(API)) token = a; });
  const login = new LoginPage(page);
  await login.goto();
  await login.login(process.env.TEST_USERNAME!, process.env.TEST_PASSWORD!);
  await page.goto(`/companies/${SLUG}`, { waitUntil: 'networkidle' });
  await expect(page).toHaveTitle(/Watcharin TestTest/);
  await openTab(page);
  await expect.poll(() => token).not.toBe('');
  must(same(await state(page), CFG1), 'ร้านไม่ได้อยู่ที่ CFG-1 จึงไม่เริ่ม W2');

  const only = process.env.W2_ONLY?.split(',');
  const done: Record<string, any> = fs.existsSync(CHECKS) ? JSON.parse(fs.readFileSync(CHECKS, 'utf8')) : {};
  const check = async (id: string, title: string, fn: () => Promise<{ actual: string; data: unknown }>) => {
    const key = `TC-TAX-${id}`;
    if (done[key] || (only && !only.includes(id))) return;
    let detail: unknown;
    try {
      const r = await fn();
      detail = r.data;
      done[key] = { status: 'Pass', actual: r.actual, note: 'W2 2026-11-23' };
    } catch (e: any) {
      const msg = String(e.message).slice(0, 600);
      detail = { error: msg };
      done[key] = { status: msg.startsWith('SETUP') ? 'Blocked' : 'Fail', actual: msg, note: 'W2 2026-11-23' };
    } finally {
      await setCfg(page, CFG1);
      must(same(await state(page), CFG1), `STOP คืนค่า CFG-1 หลัง ${id} ไม่สำเร็จ`);
    }
    await card(page, id, 1, title, detail);
    fs.writeFileSync(CHECKS, JSON.stringify(done, null, 2));
  };

  const negative = (id: string, title: string, base: Cfg, bad: Cfg) => check(id, title, async () => {
    await setCfg(page, base);
    const before = await state(page);
    const api = await putRaw(page, bad);
    const afterApi = await state(page);
    if (!same(afterApi, before)) await setCfg(page, base);
    const ui = await uiSave(page, id, bad);
    const afterUi = await state(page);
    const data = { api: { status: api.status, messages: api.messages, unchanged: same(afterApi, before) }, ui: { ...ui, unchanged: same(afterUi, before) } };
    must(api.status === 422 && same(afterApi, before), `API ไม่ปฏิเสธ: HTTP ${api.status} ค่าเปลี่ยน=${!same(afterApi, before)}`);
    must(same(afterUi, before), `หน้าจอบันทึกค่าเปลี่ยน: ส่ง ${JSON.stringify(ui.sent)} ได้ HTTP ${ui.status}`);
    if (ui.status === 422) must(ui.shown.length || ui.invalidFields, `หน้าจอไม่แสดง error: ${ui.messages.join(', ')}`);
    const how = ui.status === 422 ? `หน้าจอแสดง error: ${ui.shown.map((x) => x.message).join(', ') || 'ไฮไลต์ช่อง'}` : ui.status === null ? 'หน้าจอไม่ส่งคำขอบันทึก' : 'ช่องจำกัดความยาวจึงตัดค่าที่เกิน และค่าในระบบไม่เปลี่ยน';
    return { actual: `API 422: ${api.messages.join(', ')} / ${how}`, data };
  });
  const positive = (id: string, title: string, base: Cfg, input: Cfg, expected: Cfg = input) => check(id, title, async () => {
    await setCfg(page, base);
    const ui = await uiSave(page, id, input);
    const afterUi = await state(page);
    await setCfg(page, base);
    const api = await putRaw(page, input);
    const afterApi = await state(page);
    const data = { expected: { tax_id: expected.tax_id, branches: expected.branches.map((b) => [b.tax_branch_code, b.tax_id]) }, ui: { ...ui, ok: same(afterUi, expected) }, api: { ...api, ok: same(afterApi, expected) } };
    must(ui.status !== null && ui.status < 300 && same(afterUi, expected), `หน้าจอบันทึกไม่สำเร็จหรือไม่ตรง: ส่ง ${JSON.stringify(ui.sent)} ได้ HTTP ${ui.status} ${ui.messages.join(', ')}`);
    must(api.status < 300 && same(afterApi, expected), `API บันทึกไม่ตรง: HTTP ${api.status} ${api.messages.join(', ')}`);
    return { actual: `หน้าจอและ API บันทึกสำเร็จ: ${expected.tax_id} / ${expected.branches.map((b) => b.tax_branch_code).join(', ')}`, data };
  });
  const missingName = (id: string, title: string, value: string) => check(id, title, async () => {
    const input = cfg(value, TAX, {}, {});
    const ui = await uiSave(page, id, input);
    const s = await state(page);
    const pane = await openTab(page);
    const hq = (await branchRow(pane, HQ).innerText()).replace(/\s+/g, ' ');
    const v = (await branchRow(pane, VTEG).innerText()).replace(/\s+/g, ' ');
    await page.screenshot({ path: path.join(EV, `TC-TAX-${id}_2.png`), fullPage: true });
    must(ui.status !== null && ui.status < 300, `บันทึกไม่สำเร็จ HTTP ${ui.status}: ${ui.messages.join(', ')}`);
    must(!s.tax_legal_name.trim(), `ระบบเก็บชื่อเป็น "${s.tax_legal_name}"`);
    must(hq.includes('ชื่อนิติบุคคล') && v.includes('ชื่อนิติบุคคล'), `สถานะไม่แจ้งขาดชื่อ: ${hq} / ${v}`);
    return { actual: `ถือว่าไม่มีชื่อ และสถานะทั้งสองสาขาแจ้งขาดชื่อนิติบุคคล`, data: { saved: s.tax_legal_name, hq, vteg: v } };
  });

  await positive('SET-01', 'เลขถูกต้อง 13 หลัก', CFG1, CFG1);
  for (const [id, title, value] of [
    ['SET-02', '12 หลัก', '099999000001'], ['SET-03', '14 หลัก', '09999900000100'], ['SET-04', 'check digit ผิด', '0999990000011'], ['SET-05', 'เลขศูนย์ทั้งหมด', '0000000000000'],
    ['SET-06', 'มีตัวอักษร', '099999000001A'], ['SET-07', 'เลขไทย', '๐๙๙๙๙๙๐๐๐๐๐๑๐'], ['SET-08', 'อักขระพิเศษ 13 ตัว', "0999990000'--"], ['SET-11', 'มีขีดคั่นแต่เหลือ 12 หลัก', '0-9999-90000-01'], ['SET-12', 'มีขีดคั่นแต่ check digit ผิด', '0-9999-90000-01-1'],
  ]) await negative(id, `เลขผู้เสียภาษีบริษัท: ${title}`, CFG1, companyTax(value));
  await positive('SET-09', 'มีขีดคั่น ตัดแล้วเก็บ 13 หลัก', CFG1, companyTax('0-9999-90000-01-0'), CFG1);
  await positive('SET-10', 'มีช่องว่างหน้าหลัง ตัดแล้วเก็บ 13 หลัก', CFG1, companyTax(' 0999990000010 '), CFG1);
  await check('SET-15', 'เลขในแท็บใบกำกับภาษีกับแท็บข้อมูลทั่วไปตรงกัน', async () => {
    const ui = await uiSave(page, 'SET-15', CFG1);
    await page.goto(`/companies/${SLUG}/edit?tab=general`, { waitUntil: 'networkidle' });
    await page.addStyleTag({ content: HIDE });
    const value = await page.locator('#input-tax_id').inputValue();
    await page.screenshot({ path: path.join(EV, 'TC-TAX-SET-15_2.png') });
    must(ui.status === 200 && value === TAX, `แท็บข้อมูลทั่วไปแสดง ${value}`);
    return { actual: `แท็บข้อมูลทั่วไปแสดง ${value}`, data: { general_tax_id: value } };
  });
  await check('SET-16', 'บันทึกแท็บใบกำกับภาษีไม่ล้างค่าแท็บอื่น', async () => {
    const read = async () => {
      await page.goto(`/companies/${SLUG}/edit?tab=general`, { waitUntil: 'networkidle' });
      await page.waitForTimeout(600);
      return page.locator('input[name], select[name], textarea[name]').evaluateAll((els) => Object.fromEntries(els.filter((x: any) => x.name !== '_token' && x.type !== 'password' && x.type !== 'file').map((x: any, i) => [`${x.name}#${i}`, x.type === 'checkbox' || x.type === 'radio' ? String(x.checked) : x.value])));
    };
    const before = await read();
    const ui = await uiSave(page, 'SET-16', CFG1);
    const after = await read();
    const changed = Object.keys({ ...before, ...after }).filter((k) => before[k] !== after[k]);
    must(ui.status === 200 && !changed.length, `ค่าที่เปลี่ยน: ${changed.join(', ')}`);
    return { actual: `เทียบ ${Object.keys(before).length} ช่องในหน้าตั้งค่าบริษัท ไม่มีค่าเปลี่ยน`, data: { fields: Object.keys(before).length, changed } };
  });
  await positive('SET-17', 'ชื่อนิติบุคคลภาษาไทย', CFG1, cfg(NAME2, TAX, {}, {}));
  await positive('SET-18', 'ชื่อนิติบุคคลภาษาอังกฤษและจุด', CFG1, CFG1);
  await missingName('SET-19', 'ชื่อนิติบุคคลบริษัท: ว่าง', '');
  await missingName('SET-20', 'ชื่อนิติบุคคลบริษัท: ช่องว่างล้วน', '   ');
  await positive('SET-22', "ชื่อมีเครื่องหมาย & ' \" ( )", CFG1, cfg(`บริษัท A&B (ไทย) 'จำกัด' "ทดสอบ"`, TAX, {}, {}));

  await negative('BRC-01', 'เลขสาขา Vteg: 00000 ซ้ำกับสำนักงานใหญ่', CFG1, code('00000'));
  for (const [id, value] of [['BRC-02', '00001'], ['BRC-03', '99998'], ['BRC-04', '99999']]) await positive(id, `เลขสาขา Vteg: ${value}`, CFG1, code(value));
  for (const [id, title, value] of [['BRC-05', '4 หลัก', '0001'], ['BRC-06', '6 หลัก', '000001'], ['BRC-07', 'ตัวอักษร', 'ABCDE'], ['BRC-08', 'เลขปนตัวอักษร', '0000A'], ['BRC-09', 'เลขไทย', '๐๐๐๐๑'], ['BRC-10', 'ติดลบ', '-0001'], ['BRC-11', 'ทศนิยม', '000.1'], ['BRC-12', 'มีช่องว่าง', '000 1']]) await negative(id, `เลขสาขา Vteg: ${title}`, CFG1, code(value));
  await check('BRC-13', 'ล้างเลขสาขาแล้วสาขาออกใบไม่ได้', async () => {
    const ui = await uiSave(page, 'BRC-13', code(''));
    const pane = await openTab(page);
    const status = (await branchRow(pane, VTEG).innerText()).replace(/\s+/g, ' ');
    await page.goto('/companies/tax-invoices/create', { waitUntil: 'networkidle' });
    await page.addStyleTag({ content: HIDE });
    await page.waitForTimeout(800);
    const options = await page.locator('select:visible').nth(1).locator('option').evaluateAll((o) => o.map((x: any) => Number(x.value)).filter(Boolean));
    await page.screenshot({ path: path.join(EV, 'TC-TAX-BRC-13_3.png') });
    must(ui.status === 200 && status.includes('เลขสาขา') && !options.includes(VTEG), `HTTP ${ui.status} / ${status} / ตัวเลือก ${options}`);
    return { actual: `บันทึกได้ สถานะแจ้งขาดเลขสาขา และตัวเลือกผู้ออกเหลือ ${options.join(',')}`, data: { status, options } };
  });
  await negative('BRC-14', 'เลขสาขาซ้ำในเลขผู้เสียภาษีเดียวกัน', CFG1, cfg(NAME, TAX, { tax_branch_code: '00001' }, { tax_branch_code: '00001' }));
  await negative('BRC-15', '00000 สองสาขาในเลขผู้เสียภาษีเดียวกัน', CFG1, cfg(NAME, TAX, {}, { tax_branch_code: '00000' }));
  await positive('BRC-16', 'อนุญาต 00000 ซ้ำเมื่อเลขผู้เสียภาษีต่างกัน', CFG1, CFG2);
  await negative('BRC-17', 'ตรวจซ้ำจากเลขจริงเมื่อสาขากรอกเลขเดียวกับบริษัท', CFG1, cfg(NAME, TAX, { tax_branch_code: '00001' }, { tax_branch_code: '00001', tax_legal_name: NAME2, tax_id: TAX }));
  await negative('BRC-19', 'เปลี่ยนสาขาแยกกลับมาใช้ของบริษัทแล้วเลขชนกัน', CFG2, cfg(NAME, TAX, {}, { tax_branch_code: '00000' }));
  await negative('BRC-20', 'เปลี่ยนเลขบริษัทให้ชนกับสาขาแยก', CFG2, cfg(NAME, TAX2, {}, { tax_branch_code: '00000', tax_legal_name: NAME2, tax_id: TAX2 }));
  await negative('BRC-21', 'บันทึกไม่สำเร็จต้องไม่บันทึกบางส่วน', CFG1, cfg('QA W2 ต้องไม่ถูกบันทึก', TAX, {}, { tax_branch_code: '00000' }));

  await positive('ENT-01', 'นิติบุคคลสาขา: เว้นว่างทั้งคู่', CFG1, CFG1);
  await positive('ENT-02', 'นิติบุคคลสาขา: กรอกครบทั้งคู่', CFG1, cfg(NAME, TAX, {}, { tax_legal_name: NAME2, tax_id: TAX2 }));
  await negative('ENT-03', 'นิติบุคคลสาขา: กรอกชื่ออย่างเดียว', CFG1, cfg(NAME, TAX, {}, { tax_legal_name: NAME2 }));
  await negative('ENT-04', 'นิติบุคคลสาขา: กรอกเลขอย่างเดียว', CFG1, cfg(NAME, TAX, {}, { tax_id: TAX2 }));
  await negative('ENT-05', 'นิติบุคคลสาขา: ชื่อเป็นช่องว่าง + มีเลข', CFG1, cfg(NAME, TAX, {}, { tax_legal_name: '   ', tax_id: TAX2 }));
  for (const [id, title, value] of [['ENT-06', '12 หลัก', '099999000001'], ['ENT-07', '14 หลัก', '09999900000100'], ['ENT-08', 'check digit ผิด', '0999990000011'], ['ENT-09', 'เลขศูนย์ทั้งหมด', '0000000000000'], ['ENT-10', 'มีตัวอักษร', '099999000001A'], ['ENT-11', 'เลขไทย', '๐๙๙๙๙๙๐๐๐๐๐๑๐'], ['ENT-12', 'อักขระพิเศษ 13 ตัว', "0999990000'--"]]) await negative(id, `เลขผู้เสียภาษีสาขา: ${title}`, CFG2, entTax(value));
  await positive('ENT-13', 'เลขผู้เสียภาษีสาขาที่มีขีดคั่น', CFG1, entTax('0-9999-90000-02-8'), CFG2);
  await check('ENT-14', 'สาขาที่เว้นว่างใช้ข้อมูลบริษัท', async () => {
    const o = await invoice(page, HQ_DRAFT);
    must(o.seller_name === NAME && o.seller_tax_id === TAX, `ผู้ขายเป็น ${o.seller_name} / ${o.seller_tax_id}`);
    return { actual: `ใบร่าง ${HQ_DRAFT} ของ HQ ใช้ ${o.seller_name} / ${o.seller_tax_id}`, data: { id: o.id, seller_name: o.seller_name, seller_tax_id: o.seller_tax_id, seller_branch_code: o.seller_branch_code } };
  });
  await check('ENT-15', 'สาขาที่มีข้อมูลเองใช้ข้อมูลสาขา', async () => {
    await setCfg(page, CFG2);
    const o = await invoice(page, VTEG_DRAFT);
    must(o.seller_name === NAME2 && o.seller_tax_id === TAX2, `ผู้ขายเป็น ${o.seller_name} / ${o.seller_tax_id}`);
    return { actual: `ใบร่าง ${VTEG_DRAFT} ของ Vteg ใช้ ${o.seller_name} / ${o.seller_tax_id}`, data: { id: o.id, seller_name: o.seller_name, seller_tax_id: o.seller_tax_id, seller_branch_code: o.seller_branch_code } };
  });
  await check('ENT-16', 'สลับใช้ของบริษัทและนิติบุคคลแยกไปกลับ', async () => {
    const steps: unknown[] = [];
    for (const [label, c, n, t] of [['CFG-1', CFG1, NAME, TAX], ['CFG-2', CFG2, NAME2, TAX2], ['CFG-1', CFG1, NAME, TAX]] as const) {
      await setCfg(page, c);
      const o = await invoice(page, VTEG_DRAFT);
      steps.push({ label, seller_name: o.seller_name, seller_tax_id: o.seller_tax_id });
      must(o.seller_name === n && o.seller_tax_id === t, `${label}: ${o.seller_name} / ${o.seller_tax_id}`);
    }
    return { actual: 'ใบร่าง Vteg เปลี่ยนตาม CFG-1 > CFG-2 > CFG-1 และไม่มีค่าเก่าค้าง', data: steps };
  });
  await check('ENT-17', 'ค่าจากหน้าแก้ไขสาขาตรงกับแท็บบริษัท', async () => {
    await page.goto('/companies/branches/xhItbikYKm/edit?tab=settings', { waitUntil: 'networkidle' });
    await page.addStyleTag({ content: HIDE });
    const fields = await page.locator('input, select, textarea').evaluateAll((e) => e.map((x: any) => `${x.id} ${x.name}`).filter((x) => /tax|legal/i.test(x)));
    await page.screenshot({ path: path.join(EV, 'TC-TAX-ENT-17_2.png') });
    must(fields.length, 'SETUP หน้าแก้ไขสาขาไม่มีช่องเลขสาขาหรือนิติบุคคล จึงแก้ค่าจากหน้านี้ไม่ได้ ต้องให้ Dev/PO ยืนยันว่าแก้ได้เฉพาะแท็บบริษัทหรือไม่');
    return { actual: `พบช่อง ${fields.join(', ')}`, data: fields };
  });
  must(same(await state(page), CFG1), 'ค่าร้านไม่กลับเป็น CFG-1');
});
