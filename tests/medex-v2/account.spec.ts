import { test, expect } from '@playwright/test';
import { MedExV2Page } from '../../pages/MedExV2Page.js';
import { useLoggedIn } from './auth.js';

/**
 * MedEx React V2 — โมดูล 13–17 (บัญชี, คำสั่งซื้อ, รายการตะกร้า, รายการโปรด, เอกสาร ขย., Rewards) เฉพาะเคสที่ไม่แก้ข้อมูล
 * ไม่กู้ตะกร้า / ไม่สั่งซื้อซ้ำ / ไม่แก้รายการโปรด-ที่อยู่ / ไม่กด "ข้าม" (LC-261223-LIJLU)
 * รัน: HEADLESS=false npx playwright test tests/medex-v2/account.spec.ts --project=chromium
 */
const ORDER_REF = 'MOR-261217-0006';
const ORDER_ID = 4761;

test.describe('MedEx V2 · บัญชีของฉัน', () => {
  useLoggedIn();

  test('TC-MXV2-145 ภาพรวมบัญชี sidebar 8 เมนู + กล่องสรุป', async ({ page }) => {
    const v2 = new MedExV2Page(page);
    await v2.goto('/order-management');
    await expect(page.getByText('รหัสลูกค้า: COM00003').filter({ visible: true }).first()).toBeVisible();
    for (const name of ['ภาพรวม', 'คำสั่งซื้อ & สถานะ', 'รายการตะกร้า', 'รายการโปรด', 'ที่อยู่จัดส่ง & วางบิล', 'ใบกำกับภาษี', 'เอกสาร ขย.', 'คูปอง & Rewards']) {
      await expect(page.getByRole('link', { name, exact: true }).first(), name).toBeVisible();
    }
    for (const h of ['สรุปยอดสั่งซื้อประจำเดือน', 'คำสั่งซื้อที่กำลังดำเนินการ', 'ที่อยู่จัดส่งเริ่มต้น', 'เมนูลัด']) {
      await expect(page.getByRole('heading', { level: 2, name: h }), h).toBeVisible();
    }
  });

  test('TC-MXV2-146 ช่วงเวลาคำสั่งซื้อ ค่าเริ่มต้น 3 เดือน', async ({ page }) => {
    const v2 = new MedExV2Page(page);
    await v2.goto('/order-management/order');
    await expect(page.getByRole('button', { name: '3 เดือน' })).toHaveAttribute('aria-pressed', 'true');
    for (const p of ['30 วัน', '6 เดือน', '12 เดือน', 'ทั้งหมด', 'กำหนดเอง', '3 เดือน']) {
      await page.getByRole('button', { name: p, exact: true }).click();
      await expect(page.getByRole('button', { name: p, exact: true }), p).toHaveAttribute('aria-pressed', 'true');
    }
    await expect(page.getByText(/ยอดรวมรายเดือน/).first()).toBeVisible();
  });

  test('TC-MXV2-147 แท็บสถานะ + ตัวกรองการชำระเงิน', async ({ page }) => {
    const v2 = new MedExV2Page(page);
    const errors: string[] = [];
    page.on('response', (r) => { if (r.status() >= 500) errors.push(`${r.status()} ${r.url()}`); });
    await v2.goto('/order-management/order');
    const tabs = page.getByRole('tablist', { name: 'กรองตามสถานะคำสั่งซื้อ' });
    for (const t of ['รอชำระเงิน', 'กำลังดำเนินการ', 'กำลังจัดส่ง', 'สำเร็จแล้ว', 'ยกเลิก', 'ทั้งหมด']) {
      await tabs.getByRole('tab', { name: new RegExp(`^${t}`) }).click();
      await expect(tabs.getByRole('tab', { name: new RegExp(`^${t}`) }), t).toHaveAttribute('aria-selected', 'true');
    }
    for (const p of ['รอชำระเงิน', 'ชำระเงินแล้ว', 'ยกเลิก', 'การชำระเงิน: ทั้งหมด']) {
      const b = page.getByRole('button', { name: p, exact: true }).last();
      await b.click();
      await expect(b, p).toHaveAttribute('aria-pressed', 'true');
    }
    expect(errors).toEqual([]);
  });

  test('TC-MXV2-148 ค้นหาคำสั่งซื้อด้วยเลข ref / อักขระพิเศษ', async ({ page }) => {
    const v2 = new MedExV2Page(page);
    await v2.goto('/order-management/order');
    await page.getByRole('button', { name: 'ทั้งหมด', exact: true }).first().click();
    const box = page.getByRole('searchbox', { name: 'ค้นหาคำสั่งซื้อ' });
    await box.fill(ORDER_REF);
    await box.press('Enter');
    await expect(page.getByText(ORDER_REF).first()).toBeVisible();
    await box.fill(`'"<>%;${'x'.repeat(200)}`);
    await box.press('Enter');
    await expect(page.getByRole('heading').first()).toBeVisible();
  });

  test('TC-MXV2-149 ส่งออก Excel คำสั่งซื้อ', async ({ page }) => {
    const v2 = new MedExV2Page(page);
    await v2.goto('/order-management/order');
    // รอรายการโหลดก่อน — กดเร็วเกินแล้วไม่มีไฟล์ (ข้อสังเกต: ปุ่มควร disabled ระหว่างโหลด)
    await expect(page.getByRole('main').getByText(/M?OR-\d{6}-\d+/).first()).toBeVisible();
    // API มี rate limit (429 เมื่อกดถี่ ๆ — พบ 24/12/2026 และหน้าเว็บไม่แจ้ง error) จึงรอ response ก่อน
    const download = page.waitForEvent('download', { timeout: 30_000 }).catch(() => null);
    const [res] = await Promise.all([
      page.waitForResponse((r) => r.url().includes('/api/medex/orders/export')),
      page.getByRole('button', { name: 'ส่งออก Excel' }).click(),
    ]);
    expect(res.status(), `export ${res.url()}`).toBe(200);
    const dl = await download;
    expect(dl?.suggestedFilename()).toMatch(/^medex-orders-\d{8}-\d{6}\.xlsx$/);
  });

  test('TC-MXV2-150 รายละเอียดออเดอร์ MOR-261217-0006', async ({ page }) => {
    const v2 = new MedExV2Page(page);
    await v2.goto(`/order-management/order/${ORDER_ID}`);
    await expect(page.getByRole('heading', { level: 1, name: `ออเดอร์ ${ORDER_REF}` })).toBeVisible();
    for (const c of ['สินค้า', 'จำนวน', 'ราคาต่อหน่วย', 'ยอดรวม']) {
      await expect(page.getByRole('columnheader', { name: c }), c).toBeVisible();
    }
    const main = page.getByRole('main');
    await expect(main).toContainText('2,031');
    await expect(main).toContainText('1,941');
    await expect(main).toContainText('126.98');
    await expect(main).toContainText(/PCO\d+/);
    await expect(main).toContainText(new RegExp(`LINE OA.*${ORDER_REF}|${ORDER_REF}.*LINE OA`, 's'));
    await expect(page.getByRole('button', { name: 'พิมพ์ใบสั่งซื้อ' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'สั่งซื้อซ้ำ' })).toBeVisible();
  });

  test('TC-MXV2-152 รายการตะกร้า: แท็บ + ค้นหา + ดูเพิ่มเติม', async ({ page }) => {
    const v2 = new MedExV2Page(page);
    await v2.goto('/order-management/cart');
    const tabs = page.getByRole('tablist', { name: 'กรองตามสถานะการชำระเงิน' });
    for (const t of ['รอชำระ', 'ชำระแล้ว', 'ยกเลิก', 'ทั้งหมด']) {
      await tabs.getByRole('tab', { name: new RegExp(`^${t}`) }).click();
      await expect(tabs.getByRole('tab', { name: new RegExp(`^${t}`) }), t).toHaveAttribute('aria-selected', 'true');
    }
    const carts = page.getByRole('main').getByRole('link', { name: /^M?LC-\d{6}-[A-Z]+$/ });
    const before = await carts.count();
    await page.getByRole('button', { name: 'ดูเพิ่มเติม' }).click();
    await expect.poll(() => carts.count()).toBeGreaterThan(before);
    const ref = (await carts.nth(1).innerText()).trim();
    const box = page.getByRole('searchbox', { name: 'ค้นหาประวัติตะกร้าสินค้า' });
    await box.fill(ref);
    await box.press('Enter');
    await expect(carts.first()).toHaveText(ref);
  });

  test('TC-MXV2-153 ออเดอร์ id ผิดรูปแบบ / ของบริษัทอื่น ไม่แสดงข้อมูล', async ({ page }) => {
    const v2 = new MedExV2Page(page);
    for (const id of ['abc', '1']) {
      const res = await page.goto(v2.url(`/order-management/order/${id}`));
      expect(res?.status(), id).toBeLessThan(500);
      await expect(page.getByRole('heading', { level: 1, name: /^ออเดอร์ M?OR-/ }), id).toHaveCount(0);
    }
  });

  test('TC-MXV2-154 รายการโปรด: หัวข้อ N/5 ตาราง ย่อ/ขยาย', async ({ page }) => {
    const v2 = new MedExV2Page(page);
    await v2.goto('/favorite-product-list');
    await expect(page.getByRole('heading', { level: 2, name: /^รายการโปรดของฉัน \(\d\/5\)$/ })).toBeVisible();
    for (const c of ['เลือก', 'ร้าน', 'รหัสสินค้า', 'ชื่อสินค้า', 'ราคา/หน่วย', 'สถานะ', 'สต็อกคงเหลือ', 'เพิ่มโดย', 'ซื้อล่าสุด']) {
      await expect(page.getByRole('columnheader', { name: c }).first(), c).toBeVisible();
    }
    await expect(page.getByRole('button', { name: /^เพิ่มลงตะกร้า \(0\)$/ }).first()).toBeDisabled();
    const toggle = page.getByRole('button', { name: /^(ย่อ|ขยาย)รายการ / }).first();
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  });

  test('TC-MXV2-166 เอกสาร ขย.: การ์ดใบอนุญาต อ่านอย่างเดียว', async ({ page }) => {
    const v2 = new MedExV2Page(page);
    await v2.goto('/documents');
    await expect(page.getByRole('heading', { name: 'ข้อมูลใบอนุญาตขายยาและเภสัชกรผู้มีหน้าที่ปฏิบัติการ' })).toBeVisible();
    for (const t of ['ประเภทใบอนุญาต', 'เลขที่ใบอนุญาตขายยา', 'ชื่อเภสัชกรผู้มีหน้าที่ปฏิบัติการ']) {
      await expect(page.getByRole('term').filter({ hasText: t }), t).toBeVisible();
    }
    await expect(page.getByRole('main').getByRole('textbox')).toHaveCount(0);
  });

  test('TC-MXV2-167 เอกสาร ขย.: เดือนภาษาไทย + ส่งออกไฟล์', async ({ page }) => {
    const v2 = new MedExV2Page(page);
    await v2.goto('/documents');
    const month = page.getByRole('combobox', { name: 'ประจำเดือน' });
    await expect(month).toContainText(/มกราคม|กุมภาพันธ์|มีนาคม|เมษายน|พฤษภาคม|มิถุนายน|กรกฎาคม|สิงหาคม|กันยายน|ตุลาคม|พฤศจิกายน|ธันวาคม/);
    for (const c of ['ออเดอร์', 'สินค้า', 'จำนวน', 'หน่วย', 'Lot', 'EXP']) {
      await expect(page.getByRole('columnheader', { name: c, exact: true }), c).toBeVisible();
    }
    await page.waitForLoadState('networkidle').catch(() => {});
    // ใช้โควตา rate limit ร่วมกับส่งออกคำสั่งซื้อ (BUG-13)
    const download = page.waitForEvent('download', { timeout: 30_000 }).catch(() => null);
    const [res] = await Promise.all([
      page.waitForResponse((r) => r.url().includes('/api/medex/documents/khy/export')),
      page.getByRole('button', { name: 'ส่งออกไฟล์' }).click(),
    ]);
    expect(res.status(), `export ${res.url()}`).toBe(200);
    const dl = await download;
    expect(dl?.suggestedFilename()).toMatch(/^medex-khy-\d{4}-\d{2}\.xlsx$/);
  });

  test('TC-MXV2-172 หน้า Rewards คะแนนตรงกับชิป header', async ({ page }) => {
    const v2 = new MedExV2Page(page);
    await v2.goto('/');
    const chip = (await v2.rewardsChip().innerText()).match(/([\d,.]+)\s*pt/)?.[1];
    await v2.rewardsChip().click();
    await expect(page).toHaveURL(/\/rewards/);
    await expect(page.getByRole('heading', { level: 1, name: 'MedEx Rewards' })).toBeVisible();
    await expect(page.getByRole('main')).toContainText(new RegExp(`${chip!.replace(/[.]/g, '\\.')}\\s*คะแนน`));
    for (const r of ['สรุปยอดสะสมของร้านคุณ', 'ประวัติคะแนนและระดับ', /^เกณฑ์ระดับสมาชิก/]) {
      await expect(page.getByRole('region', { name: r }), String(r)).toBeVisible();
    }
    await expect(page.getByRole('heading', { name: 'คูปองส่วนลด' })).toBeVisible();
    const hist = page.getByRole('region', { name: 'ประวัติคะแนนและระดับ' });
    for (const c of ['วันที่', 'รายการ', 'คะแนน']) await expect(hist.getByRole('columnheader', { name: c }), c).toBeVisible();
    await expect(hist.getByRole('button', { name: 'ก่อนหน้า' })).toBeDisabled();
    await hist.getByRole('button', { name: 'ถัดไป' }).click();
    await expect(hist.getByRole('button', { name: 'ก่อนหน้า' })).toBeEnabled();
  });

  test('TC-MXV2-173 แลกของผ่านเจ้าหน้าที่ ไม่หักคะแนนเอง', async ({ page }) => {
    const v2 = new MedExV2Page(page);
    await v2.goto('/rewards');
    const before = (await v2.rewardsChip().innerText()).trim();
    await page.getByRole('button', { name: 'แลกของผ่านเจ้าหน้าที่' }).click();
    const dlg = page.getByRole('dialog', { name: 'แลกของผ่านเจ้าหน้าที่' });
    await expect(dlg).toBeVisible();
    await expect(dlg).toContainText('แลกผ่านเจ้าหน้าที่เท่านั้น');
    await expect(dlg).toContainText('ขั้นตอนการแลกของผ่านเจ้าหน้าที่');
    await dlg.getByRole('button', { name: 'ปิดหน้าต่าง' }).first().click();
    await expect(dlg).toBeHidden();
    await page.reload();
    await expect(v2.rewardsChip()).toHaveText(before);
  });
});
