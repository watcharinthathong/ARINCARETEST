import { execFileSync } from 'node:child_process';
import { test, expect } from '@playwright/test';
import { MedExV2Page } from '../../pages/MedExV2Page.js';
import { useLoggedIn } from './auth.js';
import { note } from './cart-helpers.js';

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

  test('TC-MXV2-151 ออเดอร์สำเร็จ: พิมพ์ใบสั่งซื้อ / พิมพ์ ขย.9 / มีปุ่มสั่งซื้อซ้ำ', async ({ page }) => {
    // OR-261225-0141 (link_orders 4890) สถานะรับสินค้าแล้ว — ไม่กดสั่งซื้อซ้ำ (หยิบลงตะกร้า ทดสอบแล้วใน TC-142/244)
    const v2 = new MedExV2Page(page);
    await v2.goto('/order-management/order/4890');
    await expect(page.getByRole('heading', { level: 1, name: /OR-261225-0141/ })).toBeVisible();
    const popup = page.waitForEvent('popup', { timeout: 15_000 }).catch(() => null);
    const dl = page.waitForEvent('download', { timeout: 15_000 }).catch(() => null);
    let printed = false;
    await page.exposeFunction('__qaPrinted', () => { printed = true; }).catch(() => {});
    await page.evaluate(() => { window.print = () => (window as any).__qaPrinted(); });
    await page.getByRole('button', { name: 'พิมพ์ใบสั่งซื้อ' }).click();
    const [pp, d] = await Promise.all([popup, dl]);
    await page.waitForTimeout(1500);
    let poInfo = pp ? `popup ${pp.url()} "${(await pp.locator('body').innerText().catch(() => '')).replace(/\s+/g, ' ').slice(0, 160)}"` : d ? `download ${d.suggestedFilename()}` : `print() ${printed}`;
    if (pp) await pp.screenshot({ path: 'results/medex-v2/po-print.png', fullPage: true }).catch(() => {});
    else await page.screenshot({ path: 'results/medex-v2/po-print.png', fullPage: true });
    await pp?.close();
    const pdf = await page.request.get(new URL('/api/medex/orders/4890/pdf', page.url()).href);
    poInfo += ` [${pdf.status()} ${pdf.headers()['content-type']} ${(await pdf.body()).length}B]`;
    const reqs: string[] = [];
    page.on('request', (r) => { if (/ky9|khy/.test(r.url())) reqs.push(r.url().replace(/^https?:\/\/[^/]+/, '')); });
    const dl9 = page.waitForEvent('download', { timeout: 20_000 }).catch(() => null);
    await page.getByRole('button', { name: 'พิมพ์ ขย.9' }).click();
    const d9 = await dl9;
    const k = await page.request.get(new URL('/api/medex/orders/4890/ky9', page.url()).href);
    poInfo += ` | คลิก ขย.9: request ${JSON.stringify(reqs)} download ${d9 ? d9.suggestedFilename() + ' ' + (await d9.failure()) : 'ไม่มี'}`;
    note(`ใบสั่งซื้อ: ${poInfo} | ขย.9: ${k?.status()} | สั่งซื้อซ้ำ: ${await page.getByRole('button', { name: 'สั่งซื้อซ้ำ' }).isVisible()}`);
    expect(pp || d || printed, 'ได้เอกสารใบสั่งซื้อ').toBeTruthy();
    expect(poInfo).toMatch(/\[200 application\/pdf/);
    expect.soft(k?.status(), 'ขย.9 ดาวน์โหลดได้').toBe(200);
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
  test('TC-MXV2-160 พิมพ์ ขย.9 ของออเดอร์สำเร็จ', async ({ page }) => {
    // ระบบจริง: ปุ่มดาวน์โหลด /api/medex/orders/{id}/ky9 เป็น xlsx (ไม่ใช่ PDF ตามคู่มือ)
    // 24/12: บางออเดอร์ API ตอบ 500 → ดาวน์โหลดถูกยกเลิกเงียบ ๆ ไม่มีข้อความ (BUG-2)
    const v2 = new MedExV2Page(page);
    await v2.goto('/order-management/order');
    const btns = page.getByRole('button', { name: 'พิมพ์ ขย.9' });
    await expect(btns.first()).toBeVisible();
    const bad: string[] = [];
    for (let k = 0; k < Math.min(await btns.count(), 3); k++) {
      const btn = btns.nth(k);
      const ref = (await btn.locator('xpath=ancestor::*[contains(., "OR-")][1]').innerText()).match(/M?OR-\d{6}-\d+/)![0];
      const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 30_000 }), btn.click()]);
      const fail = await dl.failure();
      if (fail) { bad.push(`${ref}: ดาวน์โหลด ${dl.url().replace(/^.*\/api/, '/api')} ${fail} หน้าเว็บไม่แจ้ง`); continue; }
      const text = readXlsx(await saveXlsx(dl)).flat().join(' ');
      if (!/[ก-๛]/.test(text) || /�|□/.test(text)) bad.push(`${ref}: ภาษาไทยเพี้ยน`);
    }
    expect(bad, 'ขย.9 ทุกออเดอร์สำเร็จต้องได้ไฟล์').toEqual([]);
  });

  test('TC-MXV2-168 เอกสาร ขย. เดือนที่ไม่มีออเดอร์: empty state + ส่งออกไม่พัง', async ({ page }) => {
    const v2 = new MedExV2Page(page);
    await v2.goto('/documents');
    const month = page.getByRole('combobox', { name: 'ประจำเดือน' });
    const rows = page.getByRole('main').getByRole('row').filter({ hasText: /M?OR-\d{6}-\d+/ });
    // หาเดือนที่ไม่มีออเดอร์ (ไล่จากเก่าสุด)
    const labels = (await month.locator('option').allInnerTexts()).reverse();
    let empty = '';
    for (const l of labels) {
      await month.selectOption({ label: l });
      await page.waitForLoadState('networkidle').catch(() => {});
      await page.waitForTimeout(800);
      if ((await rows.count()) === 0) { empty = l; break; }
    }
    expect(empty, 'มีเดือนที่ไม่มีออเดอร์').not.toBe('');
    await expect(page.getByRole('main'), 'มีข้อความ empty state').toContainText(/ไม่มี|ไม่พบ/);
    const exportBtn = page.getByRole('button', { name: 'ส่งออกไฟล์' });
    if (await exportBtn.isEnabled()) {
      const download = page.waitForEvent('download', { timeout: 30_000 });
      const [res] = await Promise.all([
        page.waitForResponse((r) => r.url().includes('/api/medex/documents/khy/export')),
        exportBtn.click(),
      ]);
      expect(res.status(), 'ส่งออกเดือนว่าง').toBe(200);
      const header = readXlsx(await saveXlsx(await download))[0];
      expect(header, 'ไฟล์ว่างต้องมีหัวคอลัมน์').toEqual(expect.arrayContaining(['Lot']));
    }
  });

  test('TC-MXV2-169 ไฟล์ ขย. รายเดือน: คอลัมน์ Lot / EXP มีค่า', async ({ page }) => {
    const v2 = new MedExV2Page(page);
    await v2.goto('/documents');
    await page.waitForLoadState('networkidle').catch(() => {});
    const download = page.waitForEvent('download', { timeout: 30_000 });
    const [res] = await Promise.all([
      page.waitForResponse((r) => r.url().includes('/api/medex/documents/khy/export')),
      page.getByRole('button', { name: 'ส่งออกไฟล์' }).click(),
    ]);
    expect(res.status()).toBe(200);
    const rows = readXlsx(await saveXlsx(await download));
    const hi = rows.findIndex((r) => r.some((c) => /lot/i.test(c)));
    expect(hi, 'หาแถวหัวตาราง (Lot)').toBeGreaterThanOrEqual(0);
    const lot = rows[hi].findIndex((c) => /lot/i.test(c));
    const data = rows.slice(hi + 1).filter((r) => r.some((c) => /OR-\d{6}/.test(c)));
    expect(data.length, 'มีรายการในเดือนนี้').toBeGreaterThan(0);
    const filled = data.filter((r) => r[lot] && !/^[-—]$/.test(r[lot].trim()));
    expect(filled.length, `Lot มีค่า (${data.length} แถว ทุกแถวเป็น "-")`).toBeGreaterThan(0);
  });
});

/** อ่าน xlsx ชีตแรกเป็นแถวข้อความ (ใช้ openpyxl ของเครื่อง — โปรเจกต์ไม่มี lib xlsx ฝั่ง node) */
async function saveXlsx(dl: import('@playwright/test').Download) {
  const file = test.info().outputPath(dl.suggestedFilename()); // openpyxl ต้องการนามสกุล .xlsx
  await dl.saveAs(file);
  return file;
}

function readXlsx(file: string): string[][] {
  const py = 'import json,sys,openpyxl;ws=openpyxl.load_workbook(sys.argv[1],read_only=True).worksheets[0];' +
    'print(json.dumps([["" if c is None else str(c) for c in r] for r in ws.iter_rows(values_only=True)],ensure_ascii=False))';
  return JSON.parse(execFileSync('python3', ['-c', py, file], { encoding: 'utf8' }));
}
