# [MedEx] กู้ตะกร้าที่หมดอายุแล้ว คูปองถูกถอดออก แต่ coupon_prorated_discount_amount ไม่ถูกเคลียร์

**สภาพแวดล้อม:** staging (app-stg / api-stg, web-api commit 84f6bc6) · ร้าน Watcharin TestTest (1469) · 21/12/2026

## ขั้นตอน
1. ใส่ตะกร้า PONSTAN 500 MG ×600 + PEPPERMINT FIELD INHALER ×3 แล้วใช้คูปอง QA-RST-943973 (ลด 90 บาท ขั้นต่ำ 1)
2. ทำให้ตะกร้าหมดอายุ: UPDATE `link_carts.expired_at` = วันนี้ 02:00 (เฉพาะ id 4512) → `php artisan marketplace:clear-unpaid-expired-carts`
3. การซื้อของฉัน › รายการตะกร้า › กด "กู้คืนตะกร้าสินค้า" › "กู้ข้อมูลตะกร้า"

## ผลที่ได้ (cart 4512 LC-261221-DEYLI / order 4781 OR-261221-0037)
| จุดที่ดู | ก่อนหมดอายุ | หลังกู้ตะกร้า |
|---|---|---|
| UI ตะกร้า: คูปอง / ยอดสุทธิ | −90 / 2,046 | ไม่มีคูปอง / 2,136 |
| link_orders.coupon_discount_amount / net_amount | 90 / 2,046 | 0 / 2,136 ✅ |
| link_order_details.is_coupon_applicable | 1, 1 | 0, 0 ✅ |
| **link_order_details.coupon_prorated_discount_amount** | 25.28, 64.72 | **25.28, 64.72 ❌ ไม่ถูกเคลียร์** |
| link_carts.gross_amount (หน้ารายการตะกร้าแสดง "ราคารวม") | 2,046 | **2,046 ❌ ควรเป็น 2,136** |

## ที่ควรเป็น
คูปองถูกถอดออก → `coupon_prorated_discount_amount` ทุกบรรทัดต้องเป็น 0 และ `link_carts.gross_amount` ต้องตรงกับยอดออเดอร์ใหม่

## จุดที่น่าจะเป็นสาเหตุ (`app/Helpers/Arinlink/LinkCartRestoreHelper.php`)
- `removeOrderCoupon()` ลบเฉพาะ `CouponLog` ไม่ได้รีเซ็ต `coupon_prorated_discount_amount` ของ order_details และ `LinkOrderCalculator::calculateAndSave` ก็ไม่ได้แตะค่านี้
- `reconcileCart()` รวมยอดจาก `$link_cart->orders` ที่โหลดไว้ก่อนคำนวณใหม่ `gross_amount` เลยเป็นค่าเก่า

## ข้อสังเกตเพิ่ม
`getCanRestoreCart()` ถือว่ามีตะกร้า active ถ้าเจอตะกร้า status CREATED ที่ deleted_at เป็น NULL โดยไม่ดู `expired_at` ถ้ามีตะกร้าเก่าค้างอยู่ ปุ่มกู้จะไม่ขึ้นไปตลอด เช่นร้าน 1469 มี LC-241106-MXYBS (2024, CREATED + PAID ซึ่ง artisan ไม่แตะ) ส่วน Arincare Pharmacy มีค้าง 2 ใบ

หลักฐาน: `docs/cart-restore-prorate/*.png`, `state.json` · spec: `tests/medex/cart-restore-coupon-prorate.spec.ts`
