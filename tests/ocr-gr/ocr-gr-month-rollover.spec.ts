/**
 * OCR GR — เคสข้ามเดือนจริง คืน 30/11 → 1/12/2026 (ร้าน A)
 *   TC-UPL-027  อัปใบจริง 23:59:00 และ 00:01:00 → เลข DOC-20261130-NNN / DOC-20261201-001 (running เริ่มใหม่)
 *   TC-CRD-011  อัปภาพขาว 23:59:45 → FAILED หลังเที่ยงคืน → ดูว่าคืนเครดิตเข้าถังไหน (wallet / ฟรีเดือนใหม่)
 *   TC-CRD-010  snapshot /credits ก่อน-หลังเที่ยงคืน → เครดิตฟรีรีเซ็ตเป็น limit, wallet ไม่เปลี่ยนเพราะการรีเซ็ต
 * ใช้เครดิตจริง ~2 (ใบที่ FAILED ต้องถูกคืน) — ตั้ง OCR_ROLLOVER=1
 * ลองระบบก่อน: OCR_ROLLOVER=1 OCR_ROLLOVER_DRY=1 → แค่ login + อ่าน /credits /credits/history ไม่อัปโหลด
 * รัน: OCR_ROLLOVER=1 npx playwright test tests/ocr-gr/ocr-gr-month-rollover.spec.ts --project=chromium (สั่งเมื่อไรก็ได้ก่อน 23:58 — สเปกรอเวลาเอง; กันเครื่องหลับ: caffeinate -i)
 */
import { test, expect, APIRequestContext } from '@playwright/test';
import * as fs from 'fs';
import { OCR_API, DESKTOP_UA, OcrGrPage, apiToken, apiGet, Credits } from '../../pages/OcrGrPage.js';
import { ocrJpg } from '../../pages/ocrTestFiles.js';

const OUT = 'results/ocr-gr/rollover';
const DRY = process.env.OCR_ROLLOVER_DRY === '1';
// เวลาเครื่อง = +07 (ตรวจแล้ว); ทับได้ด้วย OCR_ROLLOVER_AT=ISO สำหรับทดลอง
const MIDNIGHT = new Date(process.env.OCR_ROLLOVER_AT ?? '2026-12-01T00:00:00+07:00').getTime();
const at = (sec: number) => MIDNIGHT + sec * 1000;
const now = () => new Date().toLocaleString('sv-SE', { timeZone: 'Asia/Bangkok' });
const log = (k: string, v: unknown) => {
  fs.mkdirSync(OUT, { recursive: true });
  fs.appendFileSync(`${OUT}/log.jsonl`, JSON.stringify({ t: now(), k, v }) + '\n');
  console.log(now(), k, JSON.stringify(v));
};
const rec = (id: string, ok: boolean, actual: string) => {
  fs.appendFileSync(`${OUT}/results.jsonl`, JSON.stringify({ id, status: ok ? 'Pass' : 'Fail', actual }) + '\n');
  expect.soft(ok, `${id}: ${actual}`).toBe(true);
};
async function waitUntil(ts: number) {
  for (let ms = ts - Date.now(); ms > 0; ms = ts - Date.now()) await new Promise(r => setTimeout(r, Math.min(ms, 30_000)));
}

test.use({ userAgent: DESKTOP_UA, viewport: { width: 1440, height: 900 } });
test.describe.configure({ timeout: 9 * 3600_000 });
test.skip(process.env.OCR_ROLLOVER !== '1', 'ใช้เครดิตจริงตอนข้ามเดือน — ตั้ง OCR_ROLLOVER=1');

test('TC-UPL-027 / TC-CRD-010 / TC-CRD-011 ข้ามเดือน 30/11 → 1/12', async ({ request, page }) => {
  let t = await apiToken(request);
  const H = () => ({ Authorization: `Bearer ${t}`, Accept: 'application/json' });
  const credits = () => apiGet<Credits & Record<string, any>>(request, t, '/credits');
  const history = async () => { const h = await apiGet<any>(request, t, '/credits/history?per_page=20'); return Array.isArray(h) ? h : h.data ?? []; };
  const doc = (id: number) => apiGet<any>(request, t, `/documents/${id}`);
  const sup = await apiGet<any>(request, t, '/suppliers?limit=1');
  const supplierId = String((Array.isArray(sup) ? sup : sup.data)[0].id);
  const upload = async (r: APIRequestContext, f: { name: string; mimeType: string; buffer: Buffer }) => {
    const res = await r.post(`${OCR_API}/upload`, { headers: H(), multipart: { 'files[]': f, supplier_id: supplierId, upload_source: 'WEB' } });
    const body = await res.json().catch(() => ({}));
    const d = Array.isArray(body.data) ? body.data[0] : body.data;
    log('upload', { file: f.name, http: res.status(), id: d?.id, code: d?.document_code, created_at: d?.created_at, msg: body.message });
    expect(res.status(), `อัปโหลด ${f.name}`).toBeLessThan(300);
    return d as { id: number; document_code: string };
  };

  log('credits@start', await credits());
  log('history@start', (await history()).slice(0, 5));
  if (DRY) return console.log('DRY — ไม่อัปโหลด');

  const good = () => ({ name: 'dksh.jpg', mimeType: 'image/jpeg', buffer: fs.readFileSync(ocrJpg('DKSH', 'IMG_5053.HEIC')) });
  await page.setViewportSize({ width: 600, height: 800 });
  await page.setContent('<body style="background:#fff"></body>');
  const blank = { name: 'blank.jpg', mimeType: 'image/jpeg', buffer: await page.screenshot({ type: 'jpeg' }) };
  await page.setViewportSize({ width: 1440, height: 900 });

  // 23:58:30 token ใหม่ + snapshot ก่อนเที่ยงคืน
  await waitUntil(at(-90));
  t = await apiToken(request);
  const c0 = await credits(); log('credits@23:58:30', c0);

  await waitUntil(at(-60));
  const a = await upload(request, good());            // TC-UPL-027 ใบ 30/11
  const cA = await credits(); log('credits@after-A', cA);

  await waitUntil(at(-15));
  const f = await upload(request, blank);             // TC-CRD-011 ภาพขาว
  const cF = await credits(); log('credits@after-blank', cF);

  // snapshot ทุก 10 วิ ช่วง 23:59:50–00:00:40 เพื่อจับจังหวะรีเซ็ต + การคืนเครดิต
  for (let s = -10; s <= 40; s += 10) { await waitUntil(at(s)); log(`credits@${s}s`, await credits().catch(e => String(e))); }

  await waitUntil(at(60));
  const b = await upload(request, good());            // TC-UPL-027 ใบ 1/12
  const cB = await credits(); log('credits@after-B', cB);

  // รอภาพขาว FAILED + ใบจริงอ่านเสร็จ
  let fd: any;
  await expect.poll(async () => (fd = await doc(f.id)).status, { timeout: 600_000, intervals: [5000] }).toMatch(/FAILED|READY|COMPLETED/);
  for (const x of [a, b]) await expect.poll(async () => (await doc(x.id)).status, { timeout: 600_000, intervals: [5000] }).toMatch(/FAILED|READY|COMPLETED/);
  const cEnd = await credits(); log('credits@end', cEnd);
  const hist = await history(); log('history@end', hist.slice(0, 10));
  log('blank-doc', { code: fd.document_code, status: fd.status, err: fd.error_message, updated_at: fd.updated_at, histories: fd.histories });

  await new OcrGrPage(page).gotoList().catch(() => {});
  await page.screenshot({ path: `${OUT}/list-after-midnight.png` }).catch(() => {});

  // ── ตัดสินผล (เกณฑ์ตาม test plan; รายละเอียดดิบอยู่ใน log.jsonl) ──
  rec('TC-UPL-027', /^DOC-20261130-\d{3}$/.test(a.document_code) && b.document_code === 'DOC-20261201-001',
    `23:59:00 → ${a.document_code}; 00:01:00 → ${b.document_code}`);
  const reset = cB.free_credit_limit > 0 && cB.free_credit_remaining === cB.free_credit_limit - 1; // ใบ B ควรกินเครดิตฟรีเดือนใหม่ 1
  rec('TC-CRD-010', reset,
    `ก่อนเที่ยงคืน ฟรี ${c0.free_credit_remaining}/${c0.free_credit_limit} wallet ${c0.wallet_balance}; หลังอัป 00:01 ฟรี ${cB.free_credit_remaining}/${cB.free_credit_limit} wallet ${cB.wallet_balance}` +
    (c0.billing_month ? `; billing_month ${c0.billing_month}→${cB.billing_month}` : ''));
  // ร้าน A เครดิตฟรีเดือน 11 หมดแล้ว → ภาพขาวหักจาก wallet ต้องคืนเข้า wallet; ถ้าหักจากถังฟรีให้ตรวจเองจาก log
  const fromWallet = cF.wallet_balance < cA.wallet_balance;
  const afterMidnight = new Date(fd.updated_at).getTime() >= MIDNIGHT;
  const refunded = fd.status === 'FAILED' && fromWallet && cEnd.wallet_balance === cF.wallet_balance + 1
    && cEnd.free_credit_remaining === cB.free_credit_remaining;
  rec('TC-CRD-011', refunded && afterMidnight,
    `${afterMidnight ? '' : '⚠ FAILED ก่อนเที่ยงคืน — เงื่อนไขเคสไม่ครบ; '}หักจาก ${fromWallet ? 'wallet' : 'ถังฟรี (ตรวจเอง)'}; ` +
    `ภาพขาว ${fd.document_code} อัป ${now().slice(0, 10)} 23:59:45 → ${fd.status} (${fd.error_message ?? '-'}) updated_at ${fd.updated_at}; ` +
    `หลังอัป ฟรี ${cF.free_credit_remaining} wallet ${cF.wallet_balance} → จบ ฟรี ${cEnd.free_credit_remaining} wallet ${cEnd.wallet_balance}; ดูถังที่คืนใน log.jsonl`);
});
