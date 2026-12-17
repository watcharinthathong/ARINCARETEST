/**
 * OCR GR — หน้าซื้อเครดิต: เคสใช้งานจริงแปลก ๆ + Security (TC-PKG-013..052)
 * เลขเคส = 012 + ลำดับในรายการ · ผลเขียนลง results/ocr-gr/pkg-edge/results.jsonl
 *
 * ชุดนี้สร้าง order PENDING จริงบน staging จึงต้องตั้ง OCR_PURCHASE=1
 * ไม่ทดสอบสิทธิ์ข้ามร้านที่นี่: บัญชีทดสอบเป็น SUPER_ADMINISTRATOR เข้าได้ทุกร้านตามสิทธิ์
 */
import { test, expect, Page, APIRequestContext } from '@playwright/test';
import * as fs from 'fs';
import { OcrGrPage, DESKTOP_UA, API_BASE, OCR_API, USER2, STORE_B, apiToken, apiGet, Credits } from '../../pages/OcrGrPage.js';

type Order = { id: number; reference_code: string; credit: number; total_price: number; status: string; paid_at: string | null; [k: string]: any };
const OUT = 'results/ocr-gr/pkg-edge';
const LEAK = /SQLSTATE|syntax error|\/var\/www|stack ?trace|"trace"|\.php\b|AIza[\w-]{10,}/i;
const H = (t: string) => ({ Authorization: `Bearer ${t}`, Accept: 'application/json' });
const buy = (r: APIRequestContext, t: string, form: Record<string, string>) =>
  r.post(`${OCR_API}/packages/purchase`, { form: { package_id: '1', payment_type: 'transfer', ...form }, headers: H(t) });
const orders = (r: APIRequestContext, t: string) => apiGet<Order[]>(r, t, '/orders');
const wallet = async (r: APIRequestContext, t: string) => (await apiGet<Credits>(r, t, '/credits')).wallet_balance;
const fresh = (after: Order[], before: Order[]) => after.filter(o => !before.some(b => b.id === o.id));

function rec(id: string, ok: boolean, actual: string) {
  fs.appendFileSync(`${OUT}/results.jsonl`, JSON.stringify({ id, status: ok ? 'Pass' : 'Fail', actual }) + '\n');
  expect.soft(ok, `${id}: ${actual}`).toBe(true);
}
const b64 = (o: unknown) => Buffer.from(JSON.stringify(o)).toString('base64url');

test.use({ userAgent: DESKTOP_UA });

async function openBuy(page: Page) {
  await new OcrGrPage(page).login();
  await page.goto('/companies/packages/gr-ocr', { waitUntil: 'networkidle' }).catch(() => {});
  await page.getByTestId('btn-buy-pkg-1').click();
  await page.getByTestId('pm-method-transfer').click();
}

test.describe('อ่านอย่างเดียว — Security', () => {

  test('TC-PKG-045 JWT ถูกแก้', async ({ request }) => {
    const t = await apiToken(request);
    const [h, p, s] = t.split('.');
    const body = JSON.parse(Buffer.from(p, 'base64url').toString());
    const cases: Record<string, string> = {
      'ลายเซ็นผิด': `${h}.${p}.${s.slice(0, -2)}${s.endsWith('AA') ? 'BB' : 'AA'}`,
      'alg=none': `${b64({ alg: 'none', typ: 'JWT' })}.${p}.`,
      'แก้ sub': `${h}.${b64({ ...body, sub: String(Number(body.sub) + 1) })}.${s}`,
      'exp ย้อนหลัง': `${h}.${b64({ ...body, exp: 1000000000 })}.${s}`,
    };
    const res: string[] = [];
    for (const [k, v] of Object.entries(cases)) res.push(`${k}=${(await request.get(`${OCR_API}/credits`, { headers: H(v) })).status()}`);
    rec('TC-PKG-045', res.every(x => x.endsWith('=401')), res.join(', '));
  });

  test('TC-PKG-046 SQLi ในตัวกรอง', async ({ request }) => {
    const t = await apiToken(request);
    const base = (await apiGet<any>(request, t, '/credits/history?per_page=500'));
    const n = (base.data ?? base).length;
    const bad: string[] = [];
    for (const v of [`'`, `' OR '1'='1`, `1) OR 1=1-- -`, `1 UNION SELECT NULL-- -`])
      for (const q of ['page', 'per_page', 'type', 'sort', 'search', 'from_date']) {
        const r = await request.get(`${OCR_API}/credits/history?${q}=${encodeURIComponent(v)}`, { headers: H(t) });
        const x = await r.text();
        if (r.status() >= 500 || LEAK.test(x)) bad.push(`${q}=${v} → ${r.status()}`);
      }
    rec('TC-PKG-046', bad.length === 0, bad.length ? bad.slice(0, 6).join('; ') : `24 คำขอ ไม่มี 5xx/SQL error (baseline ${n} แถว)`);
  });

  test('TC-PKG-051 CORS / Cache-Control', async ({ request }) => {
    const t = await apiToken(request);
    const r = await request.get(`${OCR_API}/orders`, { headers: { ...H(t), Origin: 'https://evil.example' } });
    const acao = r.headers()['access-control-allow-origin'], cred = r.headers()['access-control-allow-credentials'], cc = r.headers()['cache-control'] ?? '-';
    rec('TC-PKG-051', acao !== 'https://evil.example' && acao !== '*' && /no-store|private/.test(cc), `ACAO=${acao}, credentials=${cred}, Cache-Control=${cc}`);
  });
});

test.describe('สร้าง order PENDING', () => {
  test.skip(process.env.OCR_PURCHASE !== '1', 'สร้าง order จริง — ตั้ง OCR_PURCHASE=1');

  test('TC-PKG-033 แก้ราคาใน request', async ({ request }) => {
    const t = await apiToken(request), b = await orders(request, t), w = await wallet(request, t);
    const r = await buy(request, t, { price: '1', amount: '1', total: '1', total_price: '1', vat: '0', vat_amount: '0', credit: '9999' });
    const n = fresh(await orders(request, t), b);
    rec('TC-PKG-033', n.length <= 1 && n.every(o => o.total_price === 160.5 && o.credit === 30) && await wallet(request, t) === w,
      `HTTP ${r.status()} order=${n.map(o => `${o.reference_code} ฿${o.total_price} ${o.credit}เครดิต`).join() || '-'}`);
  });

  test('TC-PKG-034 Mass assignment', async ({ request }) => {
    const t = await apiToken(request), b = await orders(request, t), w = await wallet(request, t);
    const r = await buy(request, t, { status: 'PAID', paid_at: '2026-11-24 10:00:00', credit: '9999', wallet_balance: '9999', is_paid: '1' });
    const n = fresh(await orders(request, t), b), w2 = await wallet(request, t);
    rec('TC-PKG-034', n.every(o => o.status === 'PENDING' && !o.paid_at && o.credit === 30) && w2 === w,
      `HTTP ${r.status()} status=${n.map(o => o.status).join() || '-'} wallet ${w}→${w2}`);
  });

  test('TC-PKG-035 package_id ผิดรูปแบบ', async ({ request }) => {
    const t = await apiToken(request), b = await orders(request, t), res: string[] = [];
    for (const v of ['0', '-1', '1.5', 'abc', '1abc', '99999999999999999999', '']) res.push(`${v || '(ว่าง)'}=${(await buy(request, t, { package_id: v })).status()}`);
    const n = fresh(await orders(request, t), b);
    rec('TC-PKG-035', res.every(x => /=4\d\d$/.test(x)) && n.length === 0, `${res.join(', ')} · order ใหม่ ${n.length}`);
  });

  test('TC-PKG-037 payment_type ปลอม', async ({ request }) => {
    const t = await apiToken(request), b = await orders(request, t), w = await wallet(request, t), res: string[] = [];
    for (const v of ['free', 'cash', 'wallet', 'admin', '']) res.push(`${v || '(ว่าง)'}=${(await buy(request, t, { payment_type: v })).status()}`);
    const n = fresh(await orders(request, t), b), w2 = await wallet(request, t);
    rec('TC-PKG-037', res.every(x => /=4\d\d$/.test(x)) && n.length === 0 && w2 === w, `${res.join(', ')} · order ใหม่ ${n.length}, wallet ${w}→${w2}`);
  });

  test('TC-PKG-047 XSS ผ่าน field ข้อความ', async ({ request }) => {
    const t = await apiToken(request), b = await orders(request, t), x = '<img src=x onerror="window.__xss=1">';
    const r = await buy(request, t, { note: x, remark: x, reference: x, description: x });
    const n = fresh(await orders(request, t), b);
    rec('TC-PKG-047', !JSON.stringify(n).includes('onerror'), `HTTP ${r.status()} payload ${JSON.stringify(n).includes('onerror') ? 'ถูกเก็บใน order' : 'ไม่ถูกเก็บใน order'}`);
  });

  test('TC-PKG-050 Response ไม่รั่วข้อมูล', async ({ request }) => {
    const t = await apiToken(request);
    const bad = await (await buy(request, t, { package_id: 'abc' })).text();
    const none = await (await request.get(`${OCR_API}/orders/0`, { headers: H(t) })).text();
    const list = JSON.stringify(await orders(request, t));
    const hit = [bad, none, list].map(x => x.match(LEAK)?.[0]).filter(Boolean);
    rec('TC-PKG-050', hit.length === 0, hit.length ? `พบ ${hit.join(', ')}` : 'error และรายการ order ไม่มี stack trace, path, SQL หรือ key');
  });

  test('TC-PKG-013 ดับเบิลคลิกชำระเงิน', async ({ page, request }) => {
    const t = await apiToken(request), b = await orders(request, t);
    let posts = 0;
    page.on('request', r => { if (r.method() === 'POST' && r.url().endsWith('/packages/purchase')) posts++; });
    await openBuy(page);
    await page.getByTestId('btn-confirm-purchase').dblclick();
    await page.waitForTimeout(3000);
    await page.screenshot({ path: `${OUT}/TC-PKG-013.png` });
    const n = fresh(await orders(request, t), b);
    rec('TC-PKG-013', n.length === 1, `ส่ง POST ${posts} ครั้ง ได้ order ${n.length} รายการ`);
  });

  test('TC-PKG-014 สั่งซื้อพร้อมกัน 2 คำขอ', async ({ request }) => {
    const t = await apiToken(request), b = await orders(request, t);
    const rs = await Promise.all([buy(request, t, {}), buy(request, t, {})]);
    const n = fresh(await orders(request, t), b);
    rec('TC-PKG-014', n.length === 1, `HTTP ${rs.map(r => r.status()).join('/')} ได้ order ${n.length} รายการ`);
  });

  test('TC-PKG-022 ผู้ใช้ 2 คนในร้านเดียวกันซื้อพร้อมกัน', async ({ request }) => {
    const t = await apiToken(request), t2 = await apiToken(request, USER2), b = await orders(request, t);
    await Promise.all([buy(request, t, {}), buy(request, t2, {})]);
    const [a, c] = [fresh(await orders(request, t), b), fresh(await orders(request, t2), b)];
    rec('TC-PKG-022', a.length === c.length && a.length > 0, `ผู้ใช้ 1 เห็น order ใหม่ ${a.length}, ผู้ใช้ 2 เห็น ${c.length}`);
  });

  test('TC-PKG-023 ซื้อที่ร้าน A ไม่กระทบร้าน B', async ({ request }) => {
    const t2 = await apiToken(request, USER2), B = OCR_API.replace(/companies\/[^/]+/, `companies/${STORE_B.slug}`);
    const get = async (p: string) => (await (await request.get(B + p, { headers: H(t2) })).json()).data;
    const [o, c] = [await get('/orders'), await get('/credits')];
    await buy(request, t2, {});
    const [o2, c2] = [await get('/orders'), await get('/credits')];
    rec('TC-PKG-023', o.length === o2.length && c.quota_remaining === c2.quota_remaining, `ร้าน B order ${o.length}→${o2.length}, เครดิต ${c.quota_remaining}→${c2.quota_remaining}`);
  });

  test('TC-PKG-031 Session หมดอายุตอนกดชำระเงิน', async ({ page, request }) => {
    const t = await apiToken(request), b = await orders(request, t);
    await page.route('**/packages/purchase', r => r.request().method() === 'POST'
      ? r.continue({ headers: { ...r.request().headers(), authorization: 'Bearer expired.invalid.token' } }) : r.continue());
    await openBuy(page);
    const [res] = await Promise.all([page.waitForResponse(r => r.url().endsWith('/packages/purchase') && r.request().method() === 'POST'), page.getByTestId('btn-confirm-purchase').click()]);
    await page.waitForTimeout(1500);
    await page.screenshot({ path: `${OUT}/TC-PKG-031.png` });
    const msg = await page.getByText(/เซสชันหมดอายุ|Session Expired/).first().isVisible().catch(() => false);
    const n = fresh(await orders(request, t), b);
    rec('TC-PKG-031', res.status() === 401 && n.length === 0 && msg, `HTTP ${res.status()} order ใหม่ ${n.length}, แจ้งเซสชันหมดอายุ=${msg}`);
  });

  test('TC-PKG-052 สร้าง order ต่อเนื่อง 5 ครั้ง', async ({ request }) => {
    const t = await apiToken(request), res: number[] = [];
    for (let i = 0; i < 5; i++) res.push((await buy(request, t, {})).status());
    const pending = (await orders(request, t)).filter(o => o.status === 'PENDING').length;
    fs.appendFileSync(`${OUT}/results.jsonl`, JSON.stringify({ id: 'TC-PKG-052', status: res.includes(429) ? 'Pass' : 'Observation', actual: `HTTP ${res.join(',')} · PENDING สะสม ${pending}` }) + '\n');
  });
});

// ───────── รอบ 2: จำลองการชำระเงินด้วยแอดมิน (OCR_PKG_PAY=1 — เครดิตร้าน A เพิ่มจริง) ─────────
// staging ไม่มี payment gateway: QR = "PROMPTPAY|ARINCARE|<ref>|<ยอด>" (ไม่ใช่ EMV) และแอดมินยืนยันเองที่ PUT /v3/admin/ocr-gr/credits/orders/{id}
const ADM = `${API_BASE}/v3/admin/ocr-gr/credits`;
const ADMIN = process.env.ADMIN_BASE_URL ?? 'https://admin-stg.arincare.com';
const admPut = (r: APIRequestContext, t: string, id: number, status: string) => r.put(`${ADM}/orders/${id}`, { form: { status }, headers: H(t) });
async function newOrder(r: APIRequestContext, t: string, package_id = '1'): Promise<Order> {
  const b = await orders(r, t);
  expect((await buy(r, t, { package_id })).status()).toBe(200);
  return fresh(await orders(r, t), b)[0];
}
const jpg = async (page: Page, html: string) => { await page.setViewportSize({ width: 600, height: 800 }); await page.setContent(html); return page.screenshot({ type: 'jpeg' }); };
const slip = (r: APIRequestContext, t: string, id: number, f: { name: string; mimeType: string; buffer: Buffer }) =>
  r.post(`${ADM}/orders/${id}/slip`, { multipart: { slip: f }, headers: H(t) });

test.describe('ชำระเงินผ่านแอดมิน', () => {
  test.skip(process.env.OCR_PKG_PAY !== '1', 'แอดมินยืนยันชำระ → เครดิตเพิ่มจริง — ตั้ง OCR_PKG_PAY=1');
  let t = '';
  test.beforeEach(async ({ request }) => { t ||= await apiToken(request); });

  test('TC-PKG-027 ซื้อเสร็จแล้วยอดเครดิตใหม่แสดงโดยไม่ต้อง login ใหม่', async ({ page, request }) => {
    const o1 = await newOrder(request, t);
    const w = await wallet(request, t);
    await new OcrGrPage(page).login();
    await page.goto('/companies/packages/gr-ocr', { waitUntil: 'networkidle' }).catch(() => {});
    expect((await admPut(request, t, o1.id, 'PAID')).status()).toBeLessThan(300);
    await page.waitForTimeout(10_000);
    const auto = await page.getByTestId('gr-ocr-wallet-balance').innerText();
    await page.getByTestId('btn-refresh-orders').click(); await page.waitForTimeout(2000);
    const afterBtn = await page.getByTestId('gr-ocr-wallet-balance').innerText();
    await page.reload({ waitUntil: 'networkidle' }).catch(() => {});
    const afterReload = await page.getByTestId('gr-ocr-wallet-balance').innerText();
    await page.screenshot({ path: `${OUT}/TC-PKG-027.png` });
    rec('TC-PKG-027', Number(afterReload) === w + 30,
      `แอดมินยืนยัน ${o1.reference_code} (wallet API ${w}→${await wallet(request, t)}): รอ 10 วิ หน้าจอแสดง ${auto}, กดรีเฟรชตาราง ${afterBtn}, reload ${afterReload}`);
  });

  test('TC-PKG-015 จ่ายแล้ว reload / back', async ({ page, request }) => {
    const b = await orders(request, t), w = await wallet(request, t);
    await new OcrGrPage(page).login();
    await page.goto('/companies/packages/gr-ocr', { waitUntil: 'networkidle' }).catch(() => {});
    for (let i = 0; i < 2; i++) await page.reload({ waitUntil: 'networkidle' }).catch(() => {});
    await page.goBack().catch(() => {}); await page.goForward().catch(() => {});
    const n = fresh(await orders(request, t), b), w2 = await wallet(request, t);
    rec('TC-PKG-015', n.length === 0 && w2 === w, `reload 2 ครั้ง + back/forward: order ใหม่ ${n.length}, wallet ${w}→${w2}`);
  });

  test('TC-PKG-016 ยืนยันการชำระซ้ำ (พร้อมกัน 2 + ซ้ำอีก 1)', async ({ request }) => {
    const o = await newOrder(request, t), w = await wallet(request, t);
    const rs = await Promise.all([admPut(request, t, o.id, 'PAID'), admPut(request, t, o.id, 'PAID')]);
    const again = await admPut(request, t, o.id, 'PAID');
    const w2 = await wallet(request, t);
    rec('TC-PKG-016', w2 === w + 30, `${o.reference_code}: PUT PAID ${rs.map(r => r.status()).join('/')} + ซ้ำ ${again.status()} → wallet ${w}→${w2} (ควร +30)`);
  });

  test('TC-PKG-018 order ถูกยกเลิกแล้วยืนยันชำระ', async ({ page, request }) => {
    const o = await newOrder(request, t);
    const c = await admPut(request, t, o.id, 'CANCELLED'), w = await wallet(request, t);
    const p = await admPut(request, t, o.id, 'PAID'), w2 = await wallet(request, t);
    const st = (await orders(request, t)).find(x => x.id === o.id)?.status;
    await new OcrGrPage(page).login();
    await page.goto('/companies/packages/gr-ocr', { waitUntil: 'networkidle' }).catch(() => {});
    const qr = await page.getByTestId(`btn-pay-qr-order-${o.reference_code}`).isVisible();
    rec('TC-PKG-018', p.status() >= 400 && w2 === w && st === 'CANCELLED' && !qr,
      `${o.reference_code}: ยกเลิก ${c.status()} → ยืนยันชำระ ${p.status()}, สถานะ ${st}, wallet ${w}→${w2}, ปุ่ม QR ฝั่งร้าน ${qr ? 'ยังแสดง' : 'ซ่อน'}`);
  });

  test('TC-PKG-053 ยกเลิก order ที่จ่ายแล้วหลังใช้เครดิตไปแล้ว (เครดิตติดลบ?)', async ({ request }) => {
    // ร้าน A wallet > 30 จึงไม่ติดลบ — ตรวจแค่ว่าหักคืนถูกจำนวน; กรณีติดลบจริงอยู่ในชุดร้าน B (TC-PKG-054)
    const o1 = await newOrder(request, t);
    await admPut(request, t, o1.id, 'PAID');
    const w = await wallet(request, t);
    const c = await admPut(request, t, o1.id, 'CANCELLED'), w2 = await wallet(request, t);
    rec('TC-PKG-053', w2 === w - 30, `ยกเลิก ${o1.reference_code} ที่ PAID แล้ว (${c.status()}) → wallet ${w}→${w2} (ควร -30)`);
  });

  test('TC-PKG-020 แนบสลิปไฟล์เดียวกันกับ 2 order', async ({ page, request }) => {
    const [a, b] = [await newOrder(request, t), await newOrder(request, t, '2')]; // แพ็กเกจเดียวกันซ้ำจะได้ order เดิม (reused)
    const f = { name: 'slip-qa.jpg', mimeType: 'image/jpeg', buffer: await jpg(page, '<div style="font:24px sans-serif;padding:40px">QA SLIP 160.50 THB<br>ref QA-20261124</div>') };
    const [r1, r2] = [await slip(request, t, a.id, f), await slip(request, t, b.id, f)];
    const body2 = (await r2.text()).slice(0, 200);
    rec('TC-PKG-020', r2.status() >= 400 || /ซ้ำ|duplicate/i.test(body2),
      `แนบสลิปเดียวกัน: ${a.reference_code} ${r1.status()}, ${b.reference_code} ${r2.status()} ${/ซ้ำ|duplicate/i.test(body2) ? '(มีเตือนซ้ำ)' : '(ไม่มีเตือนซ้ำ)'}; หน้าร้านไม่มีปุ่มแนบสลิป — แนบได้เฉพาะแอดมิน`);
  });

  test('TC-PKG-048 แนบสลิปเป็นไฟล์อันตราย', async ({ request }) => {
    const o = await newOrder(request, t), res: string[] = [];
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"><text y="20">x</text></svg>';
    for (const [k, f] of Object.entries({
      svg: { name: 'x.svg', mimeType: 'image/svg+xml', buffer: Buffer.from(svg) },
      html: { name: 'x.html', mimeType: 'text/html', buffer: Buffer.from('<script>alert(1)</script>') },
      'html ปลอม .jpg': { name: 'x.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('<script>alert(1)</script>') },
      php: { name: 'x.php.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('<?php echo 1; ?>') },
    })) res.push(`${k}=${(await slip(request, t, o.id, f)).status()}`);
    const after = (await orders(request, t)).find(x => x.id === o.id);
    rec('TC-PKG-048', res.every(x => /=4\d\d$/.test(x)) && !after?.has_slip, `${res.join(', ')} · has_slip=${after?.has_slip} ${after?.slip_url ?? ''}`);
  });

  test('TC-PKG-049 เปิด URL สลิปโดยไม่ login', async ({ page, request }) => {
    const o = await newOrder(request, t);
    const f = { name: 'slip-qa2.jpg', mimeType: 'image/jpeg', buffer: await jpg(page, '<div style="padding:40px">QA SLIP 2</div>') };
    const up = await slip(request, t, o.id, f);
    const x = (await orders(request, t)).find(y => y.id === o.id)!;
    const res: string[] = [];
    for (const [k, u] of [['slip_url', x.slip_url], ['presigned', x.slip_presigned_url]] as const)
      if (u) { const r = await page.request.get(u, { headers: {} }); res.push(`${k} ไม่ login → ${r.status()} ${r.headers()['content-type'] ?? ''}`); }
    const exp = /X-Amz-Expires=(\d+)/.exec(x.slip_presigned_url ?? '')?.[1];
    rec('TC-PKG-049', !res.some(s => s.startsWith('slip_url') && /→ 2\d\d/.test(s)),
      `แนบ ${up.status()}; ${res.join('; ') || 'ไม่มี URL'}; presigned หมดอายุ ${exp ?? '-'} วินาที`);
  });

  test('TC-PKG-017 QR หมดเวลา 15 นาที', async ({ page, request }) => {
    const o = await newOrder(request, t);
    await new OcrGrPage(page).login();
    await page.goto('/companies/packages/gr-ocr', { waitUntil: 'networkidle' }).catch(() => {});
    // 25/11: dev ถอด QR พร้อมเพย์ออก (BUG-OCR-56) เหลือโอนเงิน + แนบสลิป → ตรวจว่าไม่มี QR ให้สแกนแล้ว
    const qrBtn = await page.getByTestId(`btn-pay-qr-order-${o.reference_code}`).count();
    await page.getByTestId('btn-buy-pkg-1').click();
    await page.waitForTimeout(1000);
    const methods = await page.locator('[data-testid^="pm-method-"]').evaluateAll(es => es.map(e => e.getAttribute('data-testid')));
    const qrImg = await page.locator('img[src*="qrserver"]').count();
    await page.screenshot({ path: `${OUT}/TC-PKG-017.png` });
    const row = (await page.getByTestId(`order-row-${o.reference_code}`).innerText().catch(() => '')).replace(/\s+/g, ' ');
    rec('TC-PKG-017', qrBtn === 0 && qrImg === 0 && !methods.includes('pm-method-thai-qr'),
      `${o.reference_code}: ช่องทางชำระ [${methods.join(', ')}], ปุ่มชำระ QR ในแถว ${qrBtn}, รูป QR (qrserver) ${qrImg}; แถว "${row.slice(0, 100)}" → ไม่มี QR ให้หมดอายุแล้ว`);
  });

  test('TC-PKG-032 มือถือสลับแอปแล้วกลับมา', async ({ page, request }) => {
    const o = await newOrder(request, t);
    await page.setViewportSize({ width: 390, height: 844 });
    await new OcrGrPage(page).login();
    await page.goto('/companies/packages/gr-ocr', { waitUntil: 'networkidle' }).catch(() => {});
    await page.addStyleTag({ content: '.phpdebugbar{display:none!important}' });
    const hide = (v: string) => page.evaluate(s => { Object.defineProperty(document, 'visibilityState', { value: s, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }, v);
    await hide('hidden');
    await admPut(request, t, o.id, 'PAID');
    await page.waitForTimeout(3000); await hide('visible'); await page.waitForTimeout(5000);
    await page.screenshot({ path: `${OUT}/TC-PKG-032.png` });
    const qr = await page.locator('img[src*="qrserver"]:visible').count();
    const row = await page.getByTestId(`order-row-${o.reference_code}`).innerText().catch(() => '');
    rec('TC-PKG-032', /ชำระแล้ว|สำเร็จ/.test(row) || qr === 0,
      `มือถือ 390px เปิดหน้า order ${o.reference_code} (โอนเงิน) → ซ่อนแอป → แอดมินยืนยันชำระ → กลับมา: QR ${qr ? 'ยังเปิดค้าง' : 'ไม่มี'}, การ์ดเครดิต ${await page.getByTestId('gr-ocr-wallet-balance').innerText().catch(() => '-')}, แถวแสดง "${row.replace(/\s+/g, ' ').slice(0, 80)}"`);
  });

  test('TC-PKG-036 ซื้อแพ็กเกจที่ปิดขาย', async ({ page, request }) => {
    const name = `QA-PKG-INACTIVE-${Date.now() % 100000}`;
    page.on('dialog', d => d.accept());
    await page.addInitScript('window.__name = (f) => f');
    const { adminLogin } = await import('../../pages/adminLogin.js');
    await adminLogin(page, ADMIN, process.env.ADMIN_EMAIL!, process.env.ADMIN_PASSWORD!);
    await page.goto(`${ADMIN}/ocr-gr?tab=ocr-gr-packages`, { waitUntil: 'networkidle' });
    await page.getByTestId('btn-admin-new-ocr-pkg').click();
    await page.getByTestId('input-admin-ocr-pkg-name').fill(name);
    await page.getByTestId('input-admin-ocr-pkg-credit').fill('1');
    await page.getByTestId('input-admin-ocr-pkg-price').fill('1');
    await page.getByTestId('checkbox-admin-ocr-pkg-is-active').uncheck();
    const [save] = await Promise.all([page.waitForResponse(r => r.url().includes('/packages') && r.request().method() !== 'GET'), page.getByTestId('btn-admin-ocr-pkg-save').click()]);
    const id = (await save.json()).data?.id;
    expect(id, `สร้างแพ็กเกจ ${save.status()}`).toBeTruthy();
    try {
      const b = await orders(request, t);
      const r = await buy(request, t, { package_id: String(id) });
      const n = fresh(await orders(request, t), b);
      rec('TC-PKG-036', r.status() >= 400 && n.length === 0, `แพ็กเกจปิดขาย id=${id}: ซื้อ → ${r.status()}, order ใหม่ ${n.length}`);
    } finally {
      const d = await request.delete(`${ADM}/packages/${id}`, { headers: H(t) });
      console.log('ลบแพ็กเกจทดสอบ', id, d.status());
    }
  });
});

// ───────── ร้าน B: เครดิตใกล้ 0 (OCR_PKG_B=1 — ใช้เครดิตฟรีร้าน B 3 + wallet 1) ─────────
test.describe('ร้าน B เครดิตใกล้ 0', () => {
  test.skip(process.env.OCR_PKG_B !== '1', 'ใช้เครดิตร้าน B — ตั้ง OCR_PKG_B=1');
  test.describe.configure({ timeout: 600_000 });
  const B = OCR_API.replace(/companies\/[^/]+/, `companies/${STORE_B.slug}`);
  let t = '', sup = 0, req: APIRequestContext, good: () => { name: string; mimeType: string; buffer: Buffer };
  const get = async (p: string) => (await (await req.get(B + p, { headers: H(t) })).json()).data;
  const cr = () => get('/credits') as Promise<Credits>;
  const up = (f: { name: string; mimeType: string; buffer: Buffer }) =>
    req.post(`${B}/upload`, { multipart: { 'files[]': f, supplier_id: String(sup), upload_source: 'WEB' }, headers: H(t) });
  async function settle(id: number) {
    let d: any;
    await expect.poll(async () => (d = await get(`/documents/${id}`)).status, { timeout: 300_000, intervals: [5000] }).toMatch(/READY|FAILED|COMPLETED/);
    return d;
  }
  test.beforeAll(async ({ playwright }) => {
    req = await playwright.request.newContext();
    t = await apiToken(req, USER2);
    const s = await get('/suppliers?limit=10');
    sup = (Array.isArray(s) ? s : s.data)[0].id;
    const { ocrJpg } = await import('../../pages/ocrTestFiles.js');
    const buf = fs.readFileSync(ocrJpg('DKSH', 'IMG_5053.HEIC'));
    good = () => ({ name: 'dksh.jpg', mimeType: 'image/jpeg', buffer: buf });
  });

  test('TC-PKG-028 OCR ล้มเหลวตอนใช้เครดิตใบสุดท้ายของถังฟรี → คืนเข้าถังฟรี', async ({ page }) => {
    const c0 = await cr();
    test.skip(c0.free_credit_remaining < 1, 'เครดิตฟรีร้าน B หมด');
    const blank = { name: 'blank.jpg', mimeType: 'image/jpeg', buffer: await jpg(page, '<body style="background:#fff"></body>') };
    const r = await up(blank);
    const body = (await r.json()).data;
    const id = (Array.isArray(body) ? body[0] : body).id;
    const d = await settle(id), c1 = await cr();
    rec('TC-PKG-028', d.status === 'FAILED' ? c1.free_credit_remaining === c0.free_credit_remaining && c1.wallet_balance === c0.wallet_balance : false,
      `ภาพขาว ${d.document_code} → ${d.status} ${d.error_message ?? ''}; ฟรี ${c0.free_credit_remaining}→${c1.free_credit_remaining}, wallet ${c0.wallet_balance}→${c1.wallet_balance}`);
  });

  test('TC-PKG-026 เครดิตเหลือ 1 แล้วอัปโหลด 2 ไฟล์พร้อมกัน', async () => {
    let c = await cr();
    while (c.quota_remaining > 1) { await up(good()); c = await cr(); }
    test.skip(c.quota_remaining !== 1, `เครดิตคงเหลือ ${c.quota_remaining}`);
    const rs = await Promise.all([up(good()), up(good())]);
    const c2 = await cr();
    rec('TC-PKG-026', rs.filter(r => r.status() < 300).length === 1 && c2.quota_remaining === 0,
      `เหลือ 1 → อัปพร้อมกัน 2: HTTP ${rs.map(r => r.status()).join('/')} → คงเหลือ ${c2.quota_remaining} (ฟรี ${c2.free_credit_remaining}, wallet ${c2.wallet_balance})`);
  });

  test('TC-PKG-054 ยกเลิก order ที่จ่ายแล้วหลังใช้เครดิตที่ซื้อไปแล้ว', async () => {
    const b = await get('/orders');
    await req.post(`${B}/packages/purchase`, { form: { package_id: '1', payment_type: 'transfer' }, headers: H(t) });
    const o = (await get('/orders')).find((x: Order) => !b.some((y: Order) => y.id === x.id));
    await admPut(req, t, o.id, 'PAID');
    const w1 = (await cr()).wallet_balance;
    await up(good());
    const w2 = (await cr()).wallet_balance;
    const c = await admPut(req, t, o.id, 'CANCELLED');
    const w3 = (await cr()).wallet_balance;
    rec('TC-PKG-054', w3 >= 0, `${o.reference_code}: ยืนยันชำระ wallet ${w1}, ใช้ 1 → ${w2}, แอดมินยกเลิก (${c.status()}) → wallet ${w3}`);
  });
});

test('TC-PKG-029 มีทั้งเครดิตฟรีและที่ซื้อ: ตัดเครดิตฟรีก่อน (ดูจากประวัติร้าน A)', async ({ request }) => {
  const h: any = await apiGet(request, await apiToken(request), '/credits/history?per_page=500');
  const rows: any[] = (h.data ?? h).filter((r: any) => r.direction !== 'ADD' && r.created_at >= '2026-11-04').sort((a: any, b: any) => a.created_at.localeCompare(b.created_at));
  const src = rows.map(r => r.credit_source);
  const firstWallet = src.indexOf('WALLET') === -1 ? src.findIndex(s => s !== 'FREE') : src.indexOf('WALLET');
  const ok = firstWallet === -1 || src.slice(firstWallet).every(s => s !== 'FREE');
  rec('TC-PKG-029', ok, `ตัดเครดิตเดือน 11 ตามลำดับเวลา: ${src.slice(0, 12).join(', ')}… (FREE ${src.filter(s => s === 'FREE').length}, อื่น ${src.filter(s => s !== 'FREE').length})`);
});

test('TC-PKG-044 token ของหน้าเว็บหลัง logout', async ({ page, request }) => {
  let auth = '';
  page.on('request', r => { const a = r.headers()['authorization']; if (a && r.url().includes('/ocr-gr/')) auth = a; });
  await new OcrGrPage(page).login();
  await page.goto('/companies/packages/gr-ocr', { waitUntil: 'networkidle' }).catch(() => {});
  test.skip(!auth, 'หน้าเว็บไม่ได้ใช้ Bearer token');
  const before = (await request.get(`${OCR_API}/credits`, { headers: { Authorization: auth, Accept: 'application/json' } })).status();
  await page.goto('/logout', { waitUntil: 'networkidle' }).catch(() => {});
  const after = (await request.get(`${OCR_API}/credits`, { headers: { Authorization: auth, Accept: 'application/json' } })).status();
  rec('TC-PKG-044', after === 401, `token จากหน้าเว็บ: ก่อน logout ${before}, หลัง logout ${after}`);
});
