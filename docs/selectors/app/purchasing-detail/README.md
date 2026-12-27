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
- ตอนสร้าง หน่วยใน select แสดง "BT" แต่บันทึก/พิมพ์เป็น AMP (สินค้า PCO00001 มีหน่วย BT ซ้ำ 2 แถว) — ควรเทสซ้ำก่อนรายงาน
