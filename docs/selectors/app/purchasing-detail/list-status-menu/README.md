# Selectors — app · list-status-menu

เก็บเมื่อ 27/12/2569 13:31:09 ด้วย `npx tsx scripts/discovery/snapshot.ts app docs/selectors/app/purchasing-detail/list-status-menu /companies/purchase-orders do:list_status_menu=#status_dropdown_4857 .dropdown-toggle wait:800`
ภาพหน้าจอ (.png) อยู่ในโฟลเดอร์เดียวกันแต่ไม่เข้า git

| path | title | # element | ไฟล์ |
|---|---|---|---|
| `/companies/purchase-orders › list_status_menu` | ARINCARE: Watcharin TestTest - สั่งซื้อสินค้า | 14 | [fields](list_status_menu.fields.md) · [aria](list_status_menu.aria.yml) |
## เมนูเปลี่ยนสถานะในตารางรายการ PO
ช่องสถานะมี `.dropdown-toggle` **2 ตัว**:
- `#href_status_<id>` (ข้อความสถานะสีส้ม เช่น "เตรียมรายการ") — มี data-toggle แต่ไม่มีเมนูผูก คลิกแล้วไม่เกิดอะไร (รอบก่อนคลิกตัวนี้เลยดูเหมือนเมนูไม่เปิด)
- `#status_dropdown_<id> .dropdown-toggle` (caret) — ตัวที่เปิดเมนูจริง

รายการในเมนู: `#status_dropdown_<id> a.purchase_order_status[shape="2|3|4"]` = ดำเนินการ / เสร็จสมบูรณ์ / ยกเลิก (`onclick="changeStatus(this)"`, `rel`=company_id, `rev`=PO id) — **กดแล้วเปลี่ยนสถานะทันที** ในรอบนี้เปิดเมนูอย่างเดียว ไม่ได้กด
แท็ก `<a>` พวกนี้ไม่มี href จึงไม่อยู่ใน .fields.md ดูใน [list_status_menu.aria.yml](list_status_menu.aria.yml)
ตรวจ DB: PO261200001 ยังสถานะ 1, updated_at เดิม (2026-12-27 11:42)

27/12/2569 (ภายหลัง) ผู้ใช้อนุมัติให้กดเปลี่ยน PO261200001 เป็นดำเนินการ: ระบบเรียก `PUT /v2/purchase-orders/<id>/status/<shape>` ไม่มี dialog ยืนยัน DB เปลี่ยนแล้ว แต่ช่อง `#href_status_<id>` ในหน้ารายการยังขึ้นสถานะเดิมหลัง reload (หน้าแก้ไขขึ้นสถานะใหม่) ดู [gr-modals/autogr-po](../../gr-modals/autogr-po/README.md)
