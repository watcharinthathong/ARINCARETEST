# Selectors — app · purchasing-detail

เก็บเมื่อ 27/12/2569 11:42:46 ด้วย `npx tsx scripts/discovery/snapshot.ts app docs/selectors/app/purchasing-detail --follow /companies/purchase-orders /companies/purchase-orders/4857 /companies/purchase-orders/4857/edit`
ภาพหน้าจอ (.png) อยู่ในโฟลเดอร์เดียวกันแต่ไม่เข้า git

| path | title | # element | ไฟล์ |
|---|---|---|---|
| `/companies/purchase-orders` | ARINCARE: Watcharin TestTest - สั่งซื้อสินค้า | 14 | [fields](companies_purchase-orders.fields.md) · [aria](companies_purchase-orders.aria.yml) |
| `/companies/purchase-orders/create` | ARINCARE: Watcharin TestTest - สร้างใบสั่งซื้อสินค้า | 21 | [fields](companies_purchase-orders_create.fields.md) · [aria](companies_purchase-orders_create.aria.yml) |
| `/companies/purchase-orders/:id/edit` | ARINCARE: Watcharin TestTest - แก้ไขใบสั่งซื้อสินค้า | 24 | [fields](companies_purchase-orders_id_edit.fields.md) · [aria](companies_purchase-orders_id_edit.aria.yml) |
## ข้อมูลที่ใช้
PO ร่าง **PO261200001** (id 4857, ร้าน 1469, ผู้จำหน่าย TR company, PCO00001 ×1 ราคา 10, สถานะ 1 เตรียมรายการ) สร้างผ่าน UI เมื่อ 27/12/2026 เพื่อเก็บหน้านี้ (ผู้ใช้อนุมัติ) — PO ไม่ตัด/จองสต็อก

## หน้าและ modal อื่น
- `/companies/purchase-orders/:id` เด้งไป `/:id/edit` — ไม่มีหน้า detail แยก
- [modals/](modals/README.md): modal พิมพ์ใบสั่งซื้อ `#report-print-btn` (รายงานอยู่ใน iframe ปุ่มปิด "ปิดหน้าต่าง")
- [dropdowns/](dropdowns/README.md): เมนูเปลี่ยนสถานะหน้าแก้ไข `.dropdown-toggle:has(.sr-only:text("Toggle Dropdown"))` → `li` ดำเนินการ / เสร็จสมบูรณ์ / ยกเลิก (เป็น `li` ไม่ใช่ลิงก์ ใช้ `.dropdown-menu li:has-text("ยกเลิก")`) — ไม่ได้กดเลือก
- dropdown สถานะในตารางรายการ: ใช้ caret `#status_dropdown_<id> .dropdown-toggle` ดู [list-status-menu/](list-status-menu/README.md)
- ตารางสินค้าในฟอร์ม: แถวแรก `tbody tr` เป็น template ที่ซ่อนอยู่ → ใช้ `input.product_name:visible` / `#product_name_0`, `#product_reference_code_0`; ช่องค้นหาเป็น typeahead `ul.typeahead li[data-value]`

## สังเกต (ยังไม่ยืนยันเป็นบัค)
- รีเทสหน่วย BT/AMP (27/12/2569 ภายหลัง, กดบันทึกโดยบล็อก POST — ไม่ได้สร้าง PO เพิ่ม): **อาการ "select แสดง BT แต่บันทึก AMP" ทำซ้ำไม่ได้** — 6/6 รอบ หน่วยที่แสดงตรงกับ payload `POST /v2/purchase-orders/store` (`purchase_order_details[0][unit_id|unit_name]`) ทุกครั้ง
  - แต่ **หน่วยเริ่มต้นสุ่ม**: หลังเลือก PCO00001 ลำดับตัวเลือก `#units_0` สลับระหว่าง `AMP*,BT,BT` กับ `BT*,AMP,BT` (6 รอบ: AMP 3 / BT 3) ค่าเริ่มต้นเป็นตัวแรกเสมอ → ถ้าไม่ได้ดูหน่วยก่อนบันทึก PO จะได้หน่วยต่างกันแต่ละครั้ง และเทสที่ใช้ `selectOption({ index })` ได้ผลไม่แน่นอน (ให้เลือกด้วย value/label แทน)
  - หน่วยมาจาก `GET api-stg /v1/products/<id>?company_id=<id>` (`units[]`) = หน่วยกลางของสินค้า (`product_unit.company_id` NULL: AMP หน่วยเล็กสุด + BT) + หน่วยของร้าน (BT แถว 422222) → **BT ซ้ำ 2 ตัว** (value 3 ทั้งคู่) หน้าแก้ไขสินค้าก็แสดง BT ซ้ำแบบเดียวกัน
  - สันนิษฐาน (ยังไม่ยืนยัน): ลำดับ units จาก API ไม่คงที่ (ไม่มี ORDER BY) ทำให้ค่าเริ่มต้นสุ่ม
  - PO261200001 บันทึกเป็น AMP (unit_id 2) เพราะรอบที่สร้างได้ AMP เป็นค่าเริ่มต้น หน้าแก้ไข/พิมพ์แสดง AMP ตรงกับ DB
