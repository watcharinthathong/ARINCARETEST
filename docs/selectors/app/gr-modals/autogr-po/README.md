# Selectors — app · autogr-po

เก็บเมื่อ 27/12/2569 16:13:28 ด้วย `npx tsx scripts/discovery/snapshot.ts app docs/selectors/app/gr-modals/autogr-po /companies/purchase-orders @po_list_after_status /companies/goods-receipts/582043/edit click:gr_tab_general=a:text-is("ข้อมูลทั่วไป") select:#input-branch=>สำนักงานใหญ่ fill:#input-supplier=>TR compan key:y wait:2000 key:Enter wait:1000 fill:#document_at=>2026-12-27 key:Escape click:gr_autogr_modal=button:has-text("Auto GR") wait:1500 fill:#input-search-barcode=>PO261200001 key:Enter wait:3000 @gr_autogr_po_inprogress_search`
ภาพหน้าจอ (.png) อยู่ในโฟลเดอร์เดียวกันแต่ไม่เข้า git

| path | title | # element | ไฟล์ |
|---|---|---|---|
| `/companies/purchase-orders › po_list_after_status` | ARINCARE: Watcharin TestTest - สั่งซื้อสินค้า | 20 | [fields](po_list_after_status.fields.md) · [aria](po_list_after_status.aria.yml) |
| `/companies/goods-receipts/:id/edit` | ARINCARE: Watcharin TestTest - แก้ไขใบรับสินค้า | 35 | [fields](companies_goods-receipts_id_edit.fields.md) · [aria](companies_goods-receipts_id_edit.aria.yml) |
| `/companies/goods-receipts/:id/edit › แท็บ "รายการสินค้า (0)"` | ARINCARE: Watcharin TestTest - แก้ไขใบรับสินค้า | 8 | [fields](companies_goods-receipts_id_edit__tab1.fields.md) · [aria](companies_goods-receipts_id_edit__tab1.aria.yml) |
| `/companies/goods-receipts/:id/edit › แท็บ "พิมพ์ใบรับสินค้า"` | ARINCARE: Watcharin TestTest - แก้ไขใบรับสินค้า | 8 | [fields](companies_goods-receipts_id_edit__tab2.fields.md) · [aria](companies_goods-receipts_id_edit__tab2.aria.yml) |
| `/companies/goods-receipts/:id/edit › gr_tab_general` | ARINCARE: Watcharin TestTest - แก้ไขใบรับสินค้า | 35 | [fields](gr_tab_general.fields.md) · [aria](gr_tab_general.aria.yml) |
| `/companies/goods-receipts/:id/edit › gr_autogr_modal` | ARINCARE: Watcharin TestTest - แก้ไขใบรับสินค้า | 37 | [fields](gr_autogr_modal.fields.md) · [aria](gr_autogr_modal.aria.yml) |
| `/companies/goods-receipts/:id/edit › gr_autogr_po_inprogress_search` | ARINCARE: Watcharin TestTest - แก้ไขใบรับสินค้า | 37 | [fields](gr_autogr_po_inprogress_search.fields.md) · [aria](gr_autogr_po_inprogress_search.aria.yml) |

## Auto GR กับ PO สถานะดำเนินการ (27/12/2569)
ผู้ใช้อนุมัติให้เปลี่ยน **PO261200001** (id 4857, ร้าน 1469) เป็นดำเนินการ เปลี่ยนผ่านเมนูในตารางรายการ PO (`#status_dropdown_4857 .dropdown-toggle` → `a.purchase_order_status[shape="2"]`)
- ระบบเรียก `PUT api-stg /v2/purchase-orders/4857/status/2` ไม่มี dialog ยืนยัน DB ได้ `current_status_id=2` (updated_at 2026-12-27 16:12)
- **ผล: Auto GR ยังขึ้น "ไม่มีข้อมูล"** ([gr_autogr_po_inprogress_search.aria.yml](gr_autogr_po_inprogress_search.aria.yml)) ไม่ได้เลือก PO ไม่ได้บันทึก GR — DB goods_receipts/details ร้าน 1469 ยัง 274 / 1,569
- modal ค้น 2 แหล่งพร้อมกัน: `GET /v2/companies/1469/purchase-orders?q=<คำค้น>&sort=-id&limit=5&include[purchase_orders]=items` และ `GET /v3/companies/:code/arinlink/orders?q=<คำค้น>&get_type=3` — กด Enter กับกดแว่นขยายในหน้าต่างให้ผลเหมือนกัน
- ลองเรียก API v2 เอง (GET อย่างเดียว) ทั้งแบบไม่ใส่ตัวกรอง, `q=PO2612`, `q=TR`, `current_status_id=2` → **ได้ 0 รายการทุกแบบ** แต่ DB มี PO ร้าน 1469 อยู่ 1 ใบ
- ข้อมูล PO ใน DB มีหน้าตาเหมือน PO เก่าที่เคยทำ GR จาก PO สำเร็จ (4774/4829/4830: `branch_id` NULL, `user_id` 0, มี `purchase_order_items`, `purchase_order_details` ว่าง) ล่าสุดที่ผูก GR กับ PO สำเร็จคือปี 2023
- **อาการเพิ่ม:** หน้ารายการ PO (`#href_status_4857`) ยังขึ้น "เตรียมรายการ" หลัง reload แต่หน้าแก้ไข PO ขึ้น "ดำเนินการ" ([po_list_after_status.aria.yml](po_list_after_status.aria.yml))
- ภายหลังผู้ใช้ยืนยันว่า Auto GR ต้องค้นด้วยเลข OR ของ MedEx ([autogr-or](../autogr-or/README.md)) — การค้นด้วยเลข PO ได้ไม่มีข้อมูลจึงอาจเป็นพฤติกรรมปกติ ส่วนหน้ารายการ PO แสดงสถานะเก่ายังเป็นข้อสังเกตที่ต้องให้ Dev ดู
- หมายเหตุ: ตอนเปิดหน้าแก้ไข GR หน้าเว็บยิง `POST /v2/upload/582043/edit` เองทุกครั้ง (รอบ probe บล็อกไว้ รอบ snapshot ปกติปล่อยผ่าน) — GR 582043 updated_at ยัง 2026-12-21 ไม่เปลี่ยน

