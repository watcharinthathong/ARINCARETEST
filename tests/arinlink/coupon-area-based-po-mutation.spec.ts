import { test, expect } from '@playwright/test';
import { AdminQuotationPage } from '../../pages/AdminQuotationPage.js';

/**
 * PO (web-admin): Address Mutation & Warning Modal (กลุ่ม 3, TC-MUT-02) — admin-stg.arincare.com
 * อ้างอิง: docs/test-cases/Arincare_Coupon_AreaBasedMinAmount_TestPlan.md หัวข้อ 7.3
 *
 * ⚠️ คูปอง id=19429 (QA-AREA-TAMBON-SRIPHUM-1789634325675) ที่ใช้ตลอดกลุ่ม 2/3 ฝั่ง MedEx **ไม่ปรากฏใน
 * ลิสต์คูปองของหน้า PO เลยแม้จะค้นหาด้วยโค้ดตรงๆ** (หมดโควต้าจากถูกใช้ซ้ำหลายรอบตลอดเซสชันทดสอบ) — ใช้คูปอง
 * ใหม่ที่สร้างเฉพาะสำหรับเทสนี้แทน: id=19467, Default=500 ทั่วประเทศ, เรทเฉพาะ ต.ศรีภูมิ อ.เมืองเชียงใหม่=1,500
 * (ค่าเดียวกันทุกประการกับ id=19429 เดิม) — script สร้าง: `docs/coupon-discovery/create-coupon-for-tc-mut-02.ts`
 * ⚠️ modal คูปองของหน้า PO **ไม่แสดงลิสต์คูปองเริ่มต้นเลย** (ว่างเปล่า มีแค่ "ค้นหา"/"ปิด") ต้องพิมพ์ค้นหาโค้ด
 * ก่อนเสมอถึงจะเจอการ์ด — ใช้ `searchAndApplyCoupon()` ไม่ใช่ `applyCoupon()` เดิม (เก็บ `applyCoupon()` เดิมไว้
 * ไม่แตะต้องเพราะ suite อื่น `po-quotation.spec.ts` ใช้อยู่กับคูปองอื่นที่อาจพฤติกรรมต่างกัน)
 * ⚠️ Summary "ราคารวม" ไม่ recalculate ทันทีหลังเพิ่มสินค้า ต้องกด "บันทึกใบเสนอราคา" ก่อนค่าจะอัปเดตจริง
 */
const COUPON_CODE = 'QA-AREA-TAMBON-SRIPHUM-MUT02-1790056948339';

test.describe('PO Admin: Address Mutation & Warning Modal (กลุ่ม 3, TC-MUT-02)', () => {
  test('TC-MUT-02 — apply สำเร็จตอน Fallback แล้วแก้ที่อยู่จัดส่งจนยอดไม่ถึงเกณฑ์ใหม่ → คูปองหลุดอัตโนมัติ + Warning Modal', async ({ page }) => {
    const po = new AdminQuotationPage(page);
    await po.login(process.env.ADMIN_BASE_URL ?? 'https://admin-stg.arincare.com', process.env.ADMIN_EMAIL ?? '', process.env.ADMIN_PASSWORD ?? '');
    await po.gotoCreatePO(process.env.ADMIN_BASE_URL ?? 'https://admin-stg.arincare.com');

    await po.selectSaleZone(1);
    await po.searchCustomer('Arincare Pharmacy');
    await page.waitForTimeout(1000);

    await po.storeTypeMkpButton.click();
    await page.waitForTimeout(800);
    await po.searchSupplier('บริษัททดสอบการซื้อสินค้า B');
    await page.waitForTimeout(1000);

    // ตั้งที่อยู่จัดส่งเป็น Fallback (ไม่ตรงเรทเฉพาะใดๆ) ก่อนใส่สินค้า
    await po.editShippingAddress('191 ถนน สีลม แขวงสีลม เขตบางรัก กรุงเทพมหานคร 10500');

    // ราคา PONSTAN ของซัพ B เปลี่ยนได้ (100 → 230 บาท/หน่วย ณ 15/12/2026) — สิ่งที่เทสต้องการคือยอดอยู่ช่วง
    // ≥500 (Fallback) และ <1,500 (ต.ศรีภูมิ) ไม่ใช่ตัวเลขตายตัว: 230 x 4 = 920
    await po.addProduct('PONSTAN', 'PONSTAN', 4, 1);
    await page.keyboard.press('Tab');
    await page.waitForTimeout(1500);
    await po.save();
    await page.waitForTimeout(1500);
    const total = await po.summaryValue('ราคารวม');
    expect(total).toBeGreaterThanOrEqual(500);
    expect(total).toBeLessThan(1500);

    await po.searchAndApplyCoupon(COUPON_CODE);
    const discountAfterApply = await po.summaryValue('โค้ดคูปองส่วนลด');
    expect(discountAfterApply).toBeGreaterThan(0);

    await po.editShippingAddress('5 ถนน ชัยภูมิ ตำบลศรีภูมิ อำเภอเมืองเชียงใหม่ จังหวัดเชียงใหม่ 50200');
    await po.save();
    await page.waitForTimeout(2000);

    const warningModal = page.locator('.modal:visible').filter({ hasText: 'คูปองส่วนลดถูกยกเลิก' });
    await expect(warningModal).toBeVisible({ timeout: 5000 });
    const modalText = await warningModal.innerText();
    expect(modalText).toContain(COUPON_CODE);
    expect(modalText).toContain('คูปองไม่ตรงตามเงื่อนไขการใช้งาน');
    await page.getByRole('button', { name: 'รับทราบ' }).click();
    await expect(warningModal).toBeHidden({ timeout: 5000 });

    expect(await po.summaryValue('โค้ดคูปองส่วนลด')).toBe(0);
  });
});
