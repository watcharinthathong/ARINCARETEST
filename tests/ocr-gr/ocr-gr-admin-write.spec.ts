/**
 * Admin › OCR GR เคสเขียนข้อมูล (TC-AOR-007/010, TC-APK-004..006) + TC-PKG-021
 * ยิง API เดียวกับปุ่มในหน้าแอดมิน (POST/PUT/DELETE /v3/admin/ocr-gr/credits/{orders,packages}) ด้วยบัญชี SUPER_ADMINISTRATOR
 * เขียนข้อมูลจริง: เติมเครดิตร้าน A +1, แพ็กเกจทดสอบ QA-PKG-* (ร้านอื่นเห็นชั่วคราว ลบทิ้งตอนจบ) — ตั้ง OCR_ADMIN_WRITE=1
 */
import { test, expect, APIRequestContext } from '@playwright/test';
import * as fs from 'fs';
import { OcrGrPage, DESKTOP_UA, API_BASE, apiToken, apiGet, Credits } from '../../pages/OcrGrPage.js';

const OUT = 'results/ocr-gr/admin-write';
const ADM = `${API_BASE}/v3/admin/ocr-gr/credits`;
const A_ID = 1469; // company id ร้าน A (Watcharin TestTest)
const H = (t: string) => ({ Authorization: `Bearer ${t}`, Accept: 'application/json' });
const rec = (id: string, ok: boolean, actual: string) => {
  fs.appendFileSync(`${OUT}/results.jsonl`, JSON.stringify({ id, status: ok ? 'Pass' : 'Fail', actual }) + '\n');
  expect.soft(ok, `${id}: ${actual}`).toBe(true);
};
test.use({ userAgent: DESKTOP_UA, viewport: { width: 1280, height: 720 } });

test.describe('แอดมินเขียนข้อมูล', () => {
  test.skip(process.env.OCR_ADMIN_WRITE !== '1', 'เติมเครดิต/สร้างแพ็กเกจจริงบน staging — ตั้ง OCR_ADMIN_WRITE=1');
  let t = '';
  const made: number[] = []; // แพ็กเกจทดสอบที่ต้องลบ
  const cancel: number[] = []; // order ทดสอบที่ต้องยกเลิก
  const orders = (r: APIRequestContext) => apiGet<any[]>(r, t, '/orders');
  const wallet = async (r: APIRequestContext) => (await apiGet<Credits>(r, t, '/credits')).wallet_balance;
  const storePkgs = (r: APIRequestContext) => apiGet<any[]>(r, t, '/packages');
  const newPkg = async (r: APIRequestContext, body: Record<string, unknown>) => {
    const res = await r.post(`${ADM}/packages`, { data: body, headers: H(t) });
    const id = res.ok() ? (await res.json()).data?.id : undefined;
    if (id) made.push(id);
    return { status: res.status(), id };
  };
  const topup = (r: APIRequestContext, body: Record<string, unknown>) =>
    r.post(`${ADM}/orders`, { data: { company_id: A_ID, ocr_gr_package_id: null, credit: 1, price: 1, payment_type: 'cash', status: 'PENDING', ...body }, headers: H(t) });

  test.beforeEach(async ({ request }) => { t ||= await apiToken(request); fs.mkdirSync(OUT, { recursive: true }); });
  test.afterAll(async ({ playwright }) => {
    const r = await playwright.request.newContext();
    for (const id of cancel) console.log('ยกเลิก order', id, (await r.put(`${ADM}/orders/${id}`, { form: { status: 'CANCELLED' }, headers: H(t) })).status());
    for (const id of made) {
      const d = await r.delete(`${ADM}/packages/${id}`, { headers: H(t) });
      // แพ็กเกจที่มี order ลบไม่ได้ (422) → ปิดใช้งานแทน ไม่ให้ร้านอื่นบน staging เห็น
      const off = d.ok() ? null : await r.put(`${ADM}/packages/${id}`, { data: { id, name: `QA-PKG-${id}`, credit: 7, price: 7, note: 'QA test', is_active: false }, headers: H(t) });
      console.log('ลบแพ็กเกจ', id, d.status(), off ? `ปิดใช้งาน ${off.status()}` : '');
    }
    await r.dispose();
  });

  test('TC-AOR-007 เติมเครดิตสถานะ "ชำระเงินแล้ว" → เครดิตเข้าทันที', async ({ page, request }) => {
    const w0 = await wallet(request);
    const res = await topup(request, { status: 'PAID' });
    const o = (await res.json()).data ?? {};
    const w1 = await wallet(request);
    const mine = (await orders(request)).find(x => x.id === o.id);
    const hist: any[] = await apiGet(request, t, '/credits/history').catch(() => []);
    await new OcrGrPage(page).login();
    await page.goto('/companies/packages/gr-ocr', { waitUntil: 'networkidle' }).catch(() => {});
    const row = page.locator('tr', { hasText: o.reference_code ?? '-' });
    const seen = await row.count() > 0;
    if (seen) await row.first().scrollIntoViewIfNeeded();
    await page.screenshot({ path: `${OUT}/TC-AOR-007.png` });
    rec('TC-AOR-007', res.status() === 200 && o.status === 'PAID' && w1 === w0 + 1 && !!mine && seen,
      `POST /orders status=PAID credit=1 → ${res.status()} ${o.reference_code} สถานะ ${o.status}, payment_type ${o.payment_type}; wallet ${w0}→${w1}; ` +
      `ร้านเห็นใน /orders=${!!mine} (${mine?.status}), ตารางหน้าเว็บ=${seen}, history ${Array.isArray(hist) ? hist.length : '?'} แถว`);
  });

  test('TC-AOR-010 เติมเครดิตค่าติดลบ / 0 / ราคาติดลบ → ถูกปฏิเสธ', async ({ request }) => {
    const w0 = await wallet(request);
    const out: string[] = [];
    let created = 0;
    const cases: [string, Record<string, unknown>][] = [
      ['credit=-5', { credit: -5 }], ['credit=0', { credit: 0 }], ['price=-100', { price: -100 }],
      ['credit=abc', { credit: 'abc' }], ['credit=1.5', { credit: 1.5 }], ['ไม่มี company_id', { company_id: null }],
      ['status=PAID credit=-5', { status: 'PAID', credit: -5 }],
    ];
    for (const [k, body] of cases) {
      const res = await topup(request, body);
      const d = res.ok() ? (await res.json()).data : null;
      if (d?.id) { created++; cancel.push(d.id); }
      out.push(`${k}=${res.status()}${d?.id ? ` (${d.reference_code} credit ${d.credit} ${d.status})` : ''}`);
    }
    const w1 = await wallet(request);
    rec('TC-AOR-010', created === 0 && w1 === w0, `${out.join(', ')} · wallet ${w0}→${w1}`);
  });

  test('TC-APK-004 เพิ่มแพ็กเกจ / ปิดใช้งาน → ร้านเห็น/ไม่เห็นทันที', async ({ page, request }) => {
    const name = `QA-PKG-${Date.now() % 100000}`;
    const { status, id } = await newPkg(request, { name, credit: 7, price: 7, note: 'QA test — ลบอัตโนมัติ', is_active: true });
    expect(id, `สร้างแพ็กเกจ ${status}`).toBeTruthy();
    const seenOn = (await storePkgs(request)).some(p => p.id === id);
    await new OcrGrPage(page).login();
    await page.goto('/companies/packages/gr-ocr', { waitUntil: 'networkidle' }).catch(() => {});
    const card = page.getByText(name);
    const uiOn = await card.count() > 0;
    if (uiOn) await card.first().scrollIntoViewIfNeeded();
    await page.screenshot({ path: `${OUT}/TC-APK-004.png` });
    const put = await request.put(`${ADM}/packages/${id}`, { data: { id, name, credit: 7, price: 7, note: '', is_active: false }, headers: H(t) });
    const seenOff = (await storePkgs(request)).some(p => p.id === id);
    await page.reload({ waitUntil: 'networkidle' }).catch(() => {});
    const uiOff = await page.getByText(name).count() > 0;
    await page.screenshot({ path: `${OUT}/TC-APK-004a.png` });
    rec('TC-APK-004', seenOn && uiOn && put.ok() && !seenOff && !uiOff,
      `สร้าง ${name} (id ${id}) → API ร้าน=${seenOn}, หน้าซื้อ=${uiOn}; ปิดใช้งาน PUT ${put.status()} → API ร้าน=${seenOff}, หน้าซื้อ=${uiOff}`);
  });

  test('TC-APK-005 ลบแพ็กเกจที่มีคำสั่งซื้อแล้ว', async ({ request }) => {
    const name = `QA-PKG-DEL-${Date.now() % 100000}`;
    const { id } = await newPkg(request, { name, credit: 7, price: 7, note: '', is_active: true });
    const before = await orders(request);
    const buy = await request.post(`${API_BASE}/v3/companies/${process.env.OCR_COMPANY_SLUG ?? 'Rms1aiDKlL'}/ocr-gr/packages/purchase`,
      { form: { package_id: String(id), payment_type: 'transfer' }, headers: H(t) });
    const o = (await orders(request)).find(x => !before.some(b => b.id === x.id));
    expect(o, `ซื้อแพ็กเกจทดสอบ ${buy.status()}`).toBeTruthy();
    cancel.push(o.id);
    const del = await request.delete(`${ADM}/packages/${id}`, { headers: H(t) });
    if (del.ok()) made.splice(made.indexOf(id), 1);
    const after = (await orders(request)).find(x => x.id === o.id);
    const adm = await request.get(`${ADM}/orders/${o.id}`, { headers: H(t) });
    const a = adm.ok() ? (await adm.json()).data : null;
    const pkgName = after?.package?.name ?? after?.package_name ?? null;
    const intact = !!after && after.credit === o.credit && Number(after.total_price) === Number(o.total_price);
    rec('TC-APK-005', !del.ok() || (intact && !!pkgName),
      `แพ็กเกจ ${name} มี order ${o.reference_code}; DELETE → ${del.status()}; order หลังลบ: มีอยู่=${!!after}, credit ${after?.credit}, ยอด ${after?.total_price}, ` +
      `ชื่อแพ็กเกจฝั่งร้าน=${JSON.stringify(pkgName)}, ฝั่งแอดมิน=${JSON.stringify(a?.package?.name ?? null)} (GET ${adm.status()})`);
  });

  test('TC-APK-006 ชื่อว่าง / เครดิต 0 / ราคาติดลบ → ถูกปฏิเสธ', async ({ request }) => {
    const base = { name: `QA-PKG-BAD-${Date.now() % 100000}`, credit: 7, price: 7, note: '', is_active: false };
    const out: string[] = [];
    let created = 0;
    for (const [k, v] of [['ชื่อว่าง', { name: '' }], ['credit=0', { credit: 0 }], ['credit=-5', { credit: -5 }], ['price=-1', { price: -1 }],
      ['credit=1.5', { credit: 1.5 }], ['credit=abc', { credit: 'abc' }], ['ชื่อ <script>', { name: '<script>alert(1)</script>' }]] as const) {
      const { status, id } = await newPkg(request, { ...base, ...v });
      if (id && k !== 'ชื่อ <script>') created++;
      out.push(`${k}=${status}`);
    }
    rec('TC-APK-006', created === 0, out.join(', ') + ' (ชื่อ <script> บันทึกได้เป็นข้อความ ไม่นับเป็น fail)');
  });

  test('TC-PKG-021 แอดมินแก้ราคาแพ็กเกจระหว่างลูกค้าเปิด modal ค้าง', async ({ page, request }) => {
    const name = `QA-PKG-PRICE-${Date.now() % 100000}`;
    const { id } = await newPkg(request, { name, credit: 7, price: 10, note: '', is_active: true });
    await new OcrGrPage(page).login();
    await page.goto('/companies/packages/gr-ocr', { waitUntil: 'networkidle' }).catch(() => {});
    await page.getByTestId(`btn-buy-pkg-${id}`).click();
    const pay = page.getByRole('button', { name: /ชำระเงิน ฿/ });
    await expect(pay).toBeVisible();
    const shown = (await pay.innerText()).trim();
    const put = await request.put(`${ADM}/packages/${id}`, { data: { id, name, credit: 7, price: 20, note: '', is_active: true }, headers: H(t) });
    const before = await orders(request);
    const [res] = await Promise.all([page.waitForResponse(r => r.url().endsWith('/packages/purchase')), pay.click()]);
    await page.waitForTimeout(2000);
    await page.screenshot({ path: `${OUT}/TC-PKG-021.png` });
    const o = (await orders(request)).find(x => !before.some(b => b.id === x.id));
    if (o) cancel.push(o.id);
    const msg = (await page.locator('.swal2-popup, .toast, [role="alert"], .modal.show').allInnerTexts()).join(' | ').replace(/\s+/g, ' ').slice(0, 200);
    // ราคาใหม่ 20 + VAT = 21.40; ลูกค้าเห็นปุ่ม 10.70 — ต้องได้ราคาใหม่พร้อมแจ้งให้เห็น หรือปฏิเสธให้โหลดใหม่ ไม่ใช่คิดราคาเก่าเงียบ ๆ
    const total = o ? Number(o.total_price) : null;
    rec('TC-PKG-021', !o || total === 21.4,
      `ปุ่มก่อนแก้ "${shown}"; แอดมินแก้ราคา 10→20 (PUT ${put.status()}); กดชำระ → ${res.status()} ${(await res.text()).slice(0, 160)}, order ${o?.reference_code ?? '-'} ยอด ${total ?? '-'}; ข้อความบนจอ: ${msg || '(ไม่มี)'}`);
  });
});
