/**
 * OCR GR — หน้าซื้อเครดิต (แพ็คเกจเสริม › Arincare OCR Credit)
 * URL: https://app-stg.arincare.com/companies/packages/gr-ocr
 * API: /v3/companies/{slug}/ocr-gr/{packages,credits,orders} · POST /packages/purchase
 *
 * ชุดนี้ไม่มีใน SRS v1.0 (SRS ระบุ "ซื้อ/เติมเครดิต" อยู่นอกขอบเขต) — TC-ID ใช้ prefix TC-PKG-xxx
 *
 * Default: อ่านอย่างเดียว — มี guard ดัก POST /packages/purchase ทุกเทส
 * ชุดสร้างคำสั่งซื้อจริง (staging): OCR_PURCHASE=1 → สร้าง order Package S (฿160.50) 3 รายการ
 *
 * ⚠️ พบ 2026-11-04: ปุ่ม "ชำระเงิน" ส่ง instant_credit=1 จาก client (ทั้ง QR และโอนเงิน)
 *    และ order โอนเงิน OCR-ORD-20261104-CABADD เป็น PAID ทันทีตอนสร้าง (created_at = paid_at)
 *    → ถ้า server เชื่อค่านี้ = ได้เครดิตโดยไม่ต้องจ่ายเงิน (TC-PKG-011 / TC-PKG-012)
 */
import { test, expect, Page } from '@playwright/test';
import { OcrGrPage, DESKTOP_UA, OCR_API, apiToken, apiGet, Credits } from '../../pages/OcrGrPage.js';

const PKG_URL = '/companies/packages/gr-ocr';
type Pkg = { id: number; name: string; price: number; credit: number; tax_amount: number; total_amount: number; price_per_credit: number; is_active: boolean };
type Order = { id: number; reference_code: string; package_name: string; credit: number; price: number; vat_amount: number; total_price: number; payment_type: string; status: string; created_at: string; paid_at: string | null };

const baht = (n: number) => n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const round2 = (n: number) => Math.round(n * 100) / 100;

test.use({ userAgent: DESKTOP_UA });

async function gotoPackages(page: Page, guard = true) {
  if (guard) {
    page.on('request', r => {
      if (r.method() === 'POST' && r.url().includes('/packages/purchase')) throw new Error('ชุดอ่านอย่างเดียว ห้ามสร้างคำสั่งซื้อ');
    });
  }
  await new OcrGrPage(page).login();
  await page.goto(PKG_URL, { waitUntil: 'networkidle' }).catch(() => {});
  await expect(page.getByTestId('gr-ocr-packages-page')).toBeVisible();
}

test.describe('หน้าซื้อเครดิต — อ่านอย่างเดียว', () => {
  test('TC-PKG-001 แพ็กเกจแสดงตาม API: เครดิต, ราคา, VAT 7%, ยอดสุทธิ, ราคาเฉลี่ย/เครดิต', async ({ page, request }) => {
    const pkgs = (await apiGet<Pkg[]>(request, await apiToken(request), '/packages')).filter(p => p.is_active);
    await gotoPackages(page);
    await expect(page.locator('[data-testid^="pkg-card-"]')).toHaveCount(pkgs.length);
    for (const p of pkgs) {
      // ตรวจคณิตของ API ก่อน แล้วค่อยตรวจว่าหน้าจอแสดงตรง
      expect.soft(p.tax_amount, `${p.name} VAT 7%`).toBe(round2(p.price * 0.07));
      expect.soft(p.total_amount, `${p.name} ยอดสุทธิ`).toBe(round2(p.price + p.tax_amount));
      expect.soft(p.price_per_credit, `${p.name} ราคาเฉลี่ย`).toBe(round2(p.price / p.credit));
      const card = page.getByTestId(`pkg-card-${p.id}`);
      await expect.soft(card).toContainText(p.name);
      await expect.soft(card).toContainText(`${p.credit}`);
      await expect.soft(card).toContainText(`฿${baht(p.total_amount)}`);
      await expect.soft(card).toContainText(`฿${p.price_per_credit.toFixed(2)}`);
      await expect.soft(page.getByTestId(`btn-buy-pkg-${p.id}`)).toContainText(`${p.credit} เครดิต`);
    }
  });

  test('TC-PKG-002 การ์ดเครดิตคงเหลือ = API และ คงเหลือรวม = ฟรีคงเหลือ + ที่ซื้อคงเหลือ', async ({ page, request }) => {
    const c = await apiGet<Credits & { total_credit_purchased: number; total_credit_used: number }>(request, await apiToken(request), '/credits');
    expect(c.quota_remaining, 'API: รวม = ฟรี + wallet').toBe(c.free_credit_remaining + c.wallet_balance);
    await gotoPackages(page);
    await expect(page.getByTestId('gr-ocr-remaining-credits')).toHaveText(String(c.quota_remaining));
    await expect(page.getByTestId('gr-ocr-free-credits-remaining')).toHaveText(String(c.free_credit_remaining));
    await expect(page.getByTestId('gr-ocr-free-credits-limit')).toContainText(String(c.free_credit_limit));
    await expect(page.getByTestId('gr-ocr-wallet-balance')).toHaveText(String(c.wallet_balance));
    await expect(page.getByTestId('gr-ocr-total-purchased')).toHaveText(String(c.total_credit_purchased));
    await expect(page.getByTestId('gr-ocr-total-used')).toHaveText(String(c.total_credit_used));
  });

  test('TC-PKG-003 ประวัติคำสั่งซื้อ = API และรายละเอียดคำสั่งซื้อถูกต้อง', async ({ page, request }) => {
    const orders = await apiGet<Order[]>(request, await apiToken(request), '/orders');
    await gotoPackages(page);
    await expect(page.locator('[data-testid^="order-row-"]')).toHaveCount(orders.length);
    test.skip(orders.length === 0, 'ยังไม่มีคำสั่งซื้อ');
    for (const o of orders) {
      expect.soft(o.vat_amount, `${o.reference_code} VAT`).toBe(round2(o.price * 0.07));
      expect.soft(o.total_price, `${o.reference_code} ยอดสุทธิ`).toBe(round2(o.price + o.vat_amount));
      const row = page.getByTestId(`order-row-${o.reference_code}`);
      await expect.soft(row).toContainText(o.package_name);
      await expect.soft(row).toContainText(`+${o.credit}`);
      await expect.soft(row).toContainText(`฿${baht(o.total_price)}`);
    }
    const o = orders[0];
    await page.getByTestId(`btn-view-order-${o.reference_code}`).click();
    const dlg = page.getByTestId('btn-ack-order-info').locator('xpath=ancestor::*[contains(@class,"modal-content")][1]');
    await expect(dlg).toContainText(o.reference_code);
    await expect(dlg).toContainText(`฿${baht(o.price)}`);
    await expect(dlg).toContainText(`฿${baht(o.vat_amount)}`);
    await expect(dlg).toContainText(`฿${baht(o.total_price)}`);
    await page.getByTestId('btn-ack-order-info').click();
    await expect(dlg).toBeHidden();
  });

  test('TC-PKG-004 ประวัติการใช้เครดิต: จำนวนรวม = เพิ่ม + ลด, มีรายการตัดเครดิตทุกเอกสารที่อัปโหลด, ตัวกรองทำงาน', async ({ page, request }) => {
    const token = await apiToken(request);
    const docs = await apiGet(request, token, '/documents?per_page=100');
    const list: any[] = docs.data ?? docs;
    const charged = list.filter(d => d.credit_charged);
    const refunded = list.filter(d => d.histories?.some((h: any) => h.action === 'CREDIT_REFUND') ?? d.status === 'FAILED');
    await gotoPackages(page);
    await page.getByTestId('btn-open-credit-history').click();
    await expect(page.getByTestId('credit-history-row-0')).toBeVisible();
    const count = async (tid: string) => Number((await page.getByTestId(tid).innerText()).match(/\((\d+)\)/)![1]);
    const [all, add, deduct] = [await count('filter-credit-all'), await count('filter-credit-add'), await count('filter-credit-deduct')];
    expect(all).toBe(add + deduct);
    await expect(page.getByTestId('credit-history-pagination-info')).toContainText(`ทั้งหมด ${all} รายการ`);

    await page.getByTestId('filter-credit-deduct').click();
    const rows = page.locator('[data-testid^="credit-history-row-"]');
    await expect(rows).toHaveCount(Math.min(deduct, 10));
    for (const t of await rows.allInnerTexts()) expect(t).toContain('ใช้เครดิต');
    const text = (await rows.allInnerTexts()).join('\n');
    // รายการตัดเครดิตต้องอ้างเลขเอกสารของระบบ (document_code) ไม่ใช่เลขบิลที่ OCR อ่านได้ — ตรวจทุกแถวในหน้าแรก (10 แถวล่าสุด)
    for (const t of await rows.allInnerTexts()) expect.soft(t, 'แถวตัดเครดิตต้องมีเลข DOC ของระบบ').toMatch(/DOC-\d{8}-\d{3}/);
    const codes = new Set(list.map(d => d.document_code)); // ใบที่ FAILED ถูกหักแล้วคืน → credit_charged = false แต่ยังมีแถวตัดเครดิต
    for (const c of text.match(/DOC-\d{8}-\d{3}/g) ?? []) expect.soft(codes.has(c), `${c} ในประวัติต้องเป็นเอกสารที่ถูกหักเครดิตจริง`).toBe(true);

    await page.getByTestId('filter-credit-add').click();
    const addRows = await rows.allInnerTexts();
    for (const t of addRows) expect(t).toContain('เพิ่มเครดิต');
    // FR-012: เอกสารที่ล้มเหลวต้องมีรายการ "คืนเครดิตเนื่องจาก OCR ไม่สำเร็จ" ครบทุกใบ
    const refundRows = addRows.filter(t => t.includes('คืนเครดิต'));
    expect.soft(refundRows.length, 'หน้าแรกมีรายการคืนเครดิต').toBeGreaterThan(0);
    for (const t of refundRows) expect.soft(t, 'รายการคืนเครดิตต้องอ้างเลข DOC').toMatch(/DOC-\d{8}-\d{3}/);
    console.log(`คืนเครดิตทั้งหมด ${refunded.length} ใบ, แสดงหน้าแรก ${refundRows.length} แถว`);
    await page.getByTestId('btn-close-credit-history-footer').click();
    await expect(page.getByTestId('credit-history-table')).toBeHidden();
  });

  test('TC-PKG-005 กดสั่งซื้อ → modal ยืนยัน แสดงแพ็กเกจ ช่องทางชำระ 2 แบบ และยอดถูกต้อง / ยกเลิกแล้วไม่สร้างคำสั่งซื้อ', async ({ page, request }) => {
    const p = (await apiGet<Pkg[]>(request, await apiToken(request), '/packages')).find(x => x.is_active)!;
    await gotoPackages(page);
    await page.getByTestId(`btn-buy-pkg-${p.id}`).click();
    const modal = page.getByTestId('gr-ocr-purchase-modal');
    await expect(modal).toBeVisible();
    await expect(modal).toContainText(p.name);
    await expect(modal).toContainText(`+${p.credit}`);
    await expect(page.getByTestId('pm-method-thai-qr')).toBeVisible();
    await expect(page.getByTestId('pm-method-transfer')).toBeVisible();
    await expect(modal).toContainText(`฿${baht(p.price)}`);
    await expect(modal).toContainText(`฿${baht(p.tax_amount)}`);
    await expect(page.getByTestId('purchase-total-amount')).toHaveText(`฿${baht(p.total_amount)}`);
    await expect(page.getByTestId('btn-confirm-purchase')).toContainText(`฿${baht(p.total_amount)}`);
    // โอนเงิน → ไม่มีปุ่ม QR
    await page.getByTestId('pm-method-transfer').click();
    await expect(page.getByTestId('btn-open-qr-modal')).toBeHidden();
    await page.getByTestId('btn-cancel-purchase').click();
    await expect(modal).toBeHidden();
  });

  test('TC-PKG-006 ลิงก์ "รายการเอกสาร OCR" / "อัปโหลดเอกสาร" ไปหน้า OCR และเปิด modal อัปโหลด', async ({ page }) => {
    await gotoPackages(page);
    await page.getByTestId('btn-go-to-ocr-upload').click();
    await expect(page).toHaveURL(/goods-receipts\/ocr/); // ?open_upload=1 ถูกตัดออกหลังเปิด modal
    await expect(page.getByTestId('btn-submit-upload')).toBeVisible();
    await page.goto(PKG_URL);
    await page.getByTestId('btn-go-to-ocr-page').click();
    await expect(page).toHaveURL(/goods-receipts\/ocr$/);
  });

  test('TC-PKG-007 การ์ดแพ็กเกจระบุชนิดไฟล์ตรงกับ modal อัปโหลด (มี HEIC)', async ({ page }) => {
    await gotoPackages(page);
    await expect(page.getByTestId('pkg-card-1'), 'modal อัปโหลดรองรับ WEBP, JPG, PNG, HEIC + PDF').toContainText('HEIC');
  });

  test('TC-PKG-008 POST /packages/purchase ไม่มี token → 401 / package ไม่มีอยู่ → 4xx', async ({ request }) => {
    const form = { package_id: '1', payment_type: 'transfer', instant_credit: '0' };
    const noAuth = await request.post(`${OCR_API}/packages/purchase`, { form, headers: { Accept: 'application/json' } });
    expect.soft(noAuth.status(), 'ไม่มี token').toBe(401);
    const token = await apiToken(request);
    const bad = await request.post(`${OCR_API}/packages/purchase`, {
      form: { ...form, package_id: '999999' }, headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
    });
    expect.soft(bad.status(), 'package_id ไม่มีอยู่').toBeGreaterThanOrEqual(400);
    expect.soft(bad.status()).toBeLessThan(500);
  });
});

// ───────── สร้างคำสั่งซื้อจริงบน staging (OCR_PURCHASE=1) ─────────
test.describe.serial('หน้าซื้อเครดิต — สร้างคำสั่งซื้อ', () => {
  test.skip(process.env.OCR_PURCHASE !== '1', 'สร้างคำสั่งซื้อจริง — ตั้ง OCR_PURCHASE=1 เพื่อรัน');

  async function buy(page: Page, method: 'pm-method-thai-qr' | 'pm-method-transfer', btn: 'btn-open-qr-modal' | 'btn-confirm-purchase') {
    await gotoPackages(page, false);
    await page.getByTestId('btn-buy-pkg-1').click();
    await page.getByTestId(method).click();
    const [res] = await Promise.all([
      page.waitForResponse(r => r.url().endsWith('/packages/purchase') && r.request().method() === 'POST'),
      page.getByTestId(btn).click(),
    ]);
    await page.screenshot({ path: `screenshots/ocr-gr/purchase-${method}-${btn}.png`, fullPage: true });
    return { status: res.status(), body: await res.json().catch(() => ({})) };
  }

  // 2026-11-09: ปุ่ม "แสดง QR Code" ถูกเอาออก — QR ใช้ปุ่ม "ชำระเงิน" เหมือนโอนเงิน และ client ไม่ส่ง instant_credit แล้ว
  test('TC-PKG-010 QR พร้อมเพย์ กด "ชำระเงิน" (ยังไม่สแกนจ่าย) → order รอชำระ (PENDING) เครดิตยังไม่เพิ่ม', async ({ page, request }) => {
    const token = await apiToken(request);
    const before = await apiGet<Credits>(request, token, '/credits');
    const r = await buy(page, 'pm-method-thai-qr', 'btn-confirm-purchase');
    expect(r.status).toBe(200);
    console.log('QR order:', JSON.stringify(r.body).slice(0, 500));
    const order = (await apiGet<Order[]>(request, token, '/orders'))[0];
    expect(order.status).not.toBe('PAID');
    expect((await apiGet<Credits>(request, token, '/credits')).wallet_balance).toBe(before.wallet_balance);
  });

  test('TC-PKG-011 โอนเงิน กด "ชำระเงิน" โดยยังไม่โอน/แนบสลิป → ต้องยังไม่ได้เครดิต', async ({ page, request }) => {
    const token = await apiToken(request);
    const before = await apiGet<Credits>(request, token, '/credits');
    const r = await buy(page, 'pm-method-transfer', 'btn-confirm-purchase');
    console.log('transfer order:', JSON.stringify(r.body).slice(0, 500));
    const order = (await apiGet<Order[]>(request, token, '/orders'))[0];
    const after = await apiGet<Credits>(request, token, '/credits');
    expect.soft(order.status, 'ยังไม่มีหลักฐานการโอน ต้องไม่เป็น PAID').not.toBe('PAID');
    expect.soft(after.wallet_balance, 'เครดิตต้องยังไม่เพิ่มจนกว่ายืนยันการชำระ').toBe(before.wallet_balance);
  });

  test('TC-PKG-012 [Security] ยิง API ด้วย instant_credit=1 เอง → server ต้องไม่เติมเครดิตทันที', async ({ request }) => {
    const token = await apiToken(request);
    const before = await apiGet<Credits>(request, token, '/credits');
    const res = await request.post(`${OCR_API}/packages/purchase`, {
      form: { package_id: '1', payment_type: 'thai_qr', instant_credit: '1' },
      headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
    });
    console.log('instant_credit=1:', res.status(), (await res.text()).slice(0, 400));
    const after = await apiGet<Credits>(request, token, '/credits');
    expect(after.wallet_balance, 'client ต้องสั่งเติมเครดิตเองไม่ได้').toBe(before.wallet_balance);
  });
});
