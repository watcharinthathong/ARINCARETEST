import { expect, type Page } from '@playwright/test';
import { MedExV2Page } from '../../pages/MedExV2Page.js';
import { main, openCart, B } from './cart-helpers.js';

/** ที่อยู่จัดส่ง (สมุดที่อยู่ + dialog เลือกที่อยู่ในตะกร้า) และ dialog คูปองร้าน B */
export const card = (page: Page) => main(page).locator('div').filter({ has: page.getByRole('heading', { level: 2, name: B, exact: true }) })
  .filter({ hasText: 'รวมร้านนี้' }).last();
export const dlgOf = (page: Page) => page.getByRole('dialog', { name: 'โค้ดคูปองส่วนลด' });
export const addrItem = (page: Page, text: string) => page.getByRole('main').getByRole('listitem').filter({ hasText: text });

export async function typePhone(dlg: import('@playwright/test').Locator, phone: string) {
  const box = dlg.getByRole('textbox', { name: 'เบอร์โทรศัพท์' });
  await box.click();
  await box.press('ControlOrMeta+A');
  await box.press('Backspace');
  await box.pressSequentially(phone, { delay: 30 });
}
/** เพิ่มที่อยู่ QA ในสมุดที่อยู่ (ถ้ายังไม่มี) */
export async function ensureAddress(page: Page, line1: string, province: string) {
  await new MedExV2Page(page).goto('/address');
  await page.waitForTimeout(1500);
  if (await addrItem(page, line1).count()) return;
  await page.getByRole('button', { name: 'เพิ่มที่อยู่' }).click();
  const dlg = page.getByRole('dialog', { name: 'เพิ่มที่อยู่' });
  await dlg.getByRole('combobox', { name: 'จังหวัด' }).selectOption({ label: province });
  const amphoe = dlg.getByRole('combobox', { name: 'เขต/อำเภอ' });
  await expect(amphoe).toBeEnabled();
  await amphoe.selectOption({ index: 1 });
  const tambon = dlg.getByRole('combobox', { name: 'แขวง/ตำบล' });
  await expect(tambon).toBeEnabled();
  await tambon.selectOption({ index: 1 });
  await typePhone(dlg, '0900000000');
  await dlg.getByRole('textbox', { name: /^ที่อยู่ 1/ }).fill(line1);
  await dlg.getByRole('button', { name: 'บันทึก' }).click();
  await expect(dlg).toBeHidden();
}
/** เลือกที่อยู่จัดส่งจาก dialog "เลือกที่อยู่จัดส่ง" ในตะกร้า — คืนข้อความ modal ที่เด้งหลังเลือก (ถ้ามี) */
export async function pickAddress(page: Page, text: string) {
  await main(page).getByRole('button', { name: 'เปลี่ยนที่อยู่', exact: true }).click();
  const dlg = page.getByRole('dialog', { name: 'เลือกที่อยู่จัดส่ง' });
  await expect(dlg).toBeVisible();
  await dlg.getByRole('button', { name: new RegExp(text) }).first().click();
  await page.waitForTimeout(3000);
  const modals = (await page.getByRole('dialog').or(page.getByRole('alertdialog')).allInnerTexts()).map((t) => t.replace(/\s+/g, ' ')).filter((t) => t && !/เลือกที่อยู่จัดส่ง/.test(t));
  const msg = modals.join(' | ').slice(0, 300);
  for (const b of ['ตกลง', 'รับทราบ', 'ปิด', 'ยืนยัน']) {
    const btn = page.getByRole('dialog').or(page.getByRole('alertdialog')).getByRole('button', { name: b, exact: true });
    if (await btn.count()) await btn.first().click().catch(() => {});
  }
  await openCart(page);
  return msg;
}
export const shipText = async (page: Page) => (await main(page).locator('div').filter({ hasText: 'ที่อยู่สำหรับจัดส่งและวางบิล' }).filter({ hasText: 'เบอร์ติดต่อ' }).last().innerText()).replace(/\s+/g, ' ').slice(0, 200);

/** เปิด dialog คูปองร้าน B แล้วอ่านการ์ดของโค้ด; useIt = กด "ใช้โค้ด" ถ้ากดได้ */
export async function couponCard(page: Page, code: string, useIt: boolean) {
  await card(page).getByRole('button', { name: 'เลือกคูปอง' }).click();
  const dlg = dlgOf(page);
  await expect(dlg).toBeVisible();
  await page.waitForTimeout(2000);
  const all = (await dlg.innerText()).replace(/\s+/g, ' ');
  const i = all.indexOf(`code : ${code}`);
  const text = i < 0 ? 'ไม่พบโค้ดใน dialog' : all.slice(Math.max(0, i - 60), i + 420).split(/No Image/)[0];
  // ปุ่มของการ์ดนี้ = ปุ่ม "ใช้โค้ด" ลำดับเดียวกับลำดับการ์ด
  const idx = (all.slice(0, i).match(/code : /g) ?? []).length;
  const btn = dlg.getByRole('button', { name: 'ใช้โค้ด' }).nth(idx);
  const enabled = i >= 0 && (await btn.isEnabled().catch(() => false));
  if (useIt && enabled) { await btn.click(); await page.waitForTimeout(2500); }
  if (await dlg.isVisible()) await dlg.getByRole('button', { name: 'ปิด' }).first().click().catch(() => page.keyboard.press('Escape'));
  await openCart(page);
  return { text, enabled };
}
export async function removeCoupon(page: Page) {
  const rm = card(page).getByRole('button', { name: 'ลบคูปอง' });
  for (let i = 0; i < 8 && (await rm.count()); i++) {
    if (await rm.first().isEnabled()) await rm.first().click();
    await page.waitForTimeout(1500);
  }
}
