import { test, expect, type Page } from '@playwright/test';
import { useLoggedIn } from './auth.js';
import { main, openCart, B, B_, note } from './cart-helpers.js';

/**
 * MedEx V2 — โมดูล 25 คูปองที่ไม่ต้องแก้ข้อมูล (อ่าน dialog คูปองร้าน B ในตะกร้าเดิม)
 * 273: QA-MXV2-CP-UPU (19505) ใช้ไปแล้วที่ link_order 4892 (coupons_logs 1151 COMPLETE)
 * 282: คูปอง Type ARINCARE Owner HATO (LOTTERY20 / SMOOTHE10 / QA-HTC-1812-01) ต้องไม่โผล่/ใช้ไม่ได้ใน MedEx
 * รัน: HEADLESS=false npx playwright test tests/medex-v2/coupon-misc.spec.ts --project=chromium --workers=1
 */
const HATO = ['LOTTERY20', 'SMOOTHE10', 'QA-HTC-1812-01'];
const card = (page: Page) => main(page).locator('div').filter({ has: page.getByRole('heading', { level: 2, name: B, exact: true }) })
  .filter({ hasText: 'รวมร้านนี้' }).last();
const dlgOf = (page: Page) => page.getByRole('dialog', { name: 'โค้ดคูปองส่วนลด' });
async function openDlg(page: Page) {
  await openCart(page);
  await card(page).getByRole('button', { name: 'เลือกคูปอง' }).click();
  await expect(dlgOf(page)).toBeVisible();
  await page.waitForTimeout(2000);
  return dlgOf(page);
}
const slice = (all: string, code: string) => {
  const i = all.indexOf(`code : ${code}`);
  return i < 0 ? '' : all.slice(i, i + 450).split(/No Image/)[0];
};

test.describe('MedEx V2 · คูปอง (อ่านอย่างเดียว)', () => {
  useLoggedIn();

  test('TC-MXV2-273 คูปองใช้ 1 ครั้ง/ผู้ใช้ ที่ใช้ไปแล้ว', async ({ page }) => {
    const dlg = await openDlg(page);
    const all = (await dlg.innerText()).replace(/\s+/g, ' ');
    const t = slice(all, 'QA-MXV2-CP-UPU');
    const idx = (all.slice(0, all.indexOf('code : QA-MXV2-CP-UPU')).match(/code : /g) ?? []).length;
    const enabled = !!t && (await dlg.getByRole('button', { name: 'ใช้โค้ด' }).nth(idx).isEnabled());
    await page.screenshot({ path: 'results/medex-v2/cp-273.png', fullPage: true });
    note(`OTH (เฉพาะร้าน 1309) "${slice(all, 'QA-MXV2-CP-OTH')}" | UPU ${t ? (enabled ? 'กดได้' : 'กดไม่ได้') : 'ไม่แสดงใน dialog'} "${t}" | โค้ดใน dialog: ${(all.match(/code : \S+/g) ?? []).join(', ')}`);
    expect(!t || !enabled, 'ใช้สิทธิ์ครบแล้ว ต้องเลือกไม่ได้').toBe(true);
  });

  test('TC-MXV2-282 คูปอง HATO ใน MedEx', async ({ page }) => {
    const dlg = await openDlg(page);
    const all = (await dlg.innerText()).replace(/\s+/g, ' ');
    const listed = HATO.filter((c) => all.includes(`code : ${c}`));
    const box = dlg.getByRole('textbox');
    const res: string[] = [];
    if (await box.count()) {
      for (const c of HATO) {
        await box.first().fill(c);
        const apply = dlg.getByRole('button', { name: /ใช้โค้ด|ใช้|ค้นหา|ตกลง/ }).first();
        await box.first().press('Enter');
        await page.waitForTimeout(2500);
        const txt = (await page.locator('body').innerText()).replace(/\s+/g, ' ');
        const m = txt.match(/(ไม่พบ[^|]{0,80}|ไม่สามารถ[^|]{0,80}|คูปอง[^|]{0,60}(ไม่ถูกต้อง|หมด|ไม่))/);
        res.push(`${c}: ${m ? m[0] : '(ไม่มีข้อความ)'}${slice(txt, c) ? ' [การ์ดโผล่]' : ''}`);
        void apply;
      }
      await page.screenshot({ path: 'results/medex-v2/cp-282.png', fullPage: true });
    }
    if (await dlg.isVisible()) await dlg.getByRole('button', { name: 'ปิด' }).first().click().catch(() => page.keyboard.press('Escape'));
    await openCart(page);
    const after = await B_(page);
    note(`HATO ในรายการ: ${listed.join(',') || 'ไม่มี'} | ช่องกรอกโค้ด ${await box.count()} | ${res.join(' ; ')} | B หลังทดสอบ ${JSON.stringify(after)}`);
    expect(listed, 'คูปอง HATO ไม่ควรแสดงใน MedEx').toEqual([]);
    expect(after.coupon, 'ไม่มีคูปอง HATO ถูกใช้').toBe(0);
  });
});
