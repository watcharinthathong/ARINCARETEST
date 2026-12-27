# Selectors — app · gr-modals

เก็บเมื่อ 27/12/2569 13:08:17 ด้วย `npx tsx scripts/discovery/snapshot.ts app docs/selectors/app/gr-modals /companies/goods-receipts/582043/edit click:gr_tab_general=a:text-is("ข้อมูลทั่วไป") select:#input-branch=>สำนักงานใหญ่ fill:#input-supplier=>TR compan key:y wait:2000 key:Enter wait:1000 fill:#document_at=>2026-12-27 key:Escape @gr_header_filled click:gr_add_product_modal=button:has-text("เพิ่มสินค้ารับเข้า") wait:2000`
ภาพหน้าจอ (.png) อยู่ในโฟลเดอร์เดียวกันแต่ไม่เข้า git

| path | title | # element | ไฟล์ |
|---|---|---|---|
| `/companies/goods-receipts/:id/edit` | ARINCARE: Watcharin TestTest - แก้ไขใบรับสินค้า | 35 | [fields](companies_goods-receipts_id_edit.fields.md) · [aria](companies_goods-receipts_id_edit.aria.yml) |
| `/companies/goods-receipts/:id/edit › แท็บ "รายการสินค้า (0)"` | ARINCARE: Watcharin TestTest - แก้ไขใบรับสินค้า | 8 | [fields](companies_goods-receipts_id_edit__tab1.fields.md) · [aria](companies_goods-receipts_id_edit__tab1.aria.yml) |
| `/companies/goods-receipts/:id/edit › แท็บ "พิมพ์ใบรับสินค้า"` | ARINCARE: Watcharin TestTest - แก้ไขใบรับสินค้า | 8 | [fields](companies_goods-receipts_id_edit__tab2.fields.md) · [aria](companies_goods-receipts_id_edit__tab2.aria.yml) |
| `/companies/goods-receipts/:id/edit › gr_tab_general` | ARINCARE: Watcharin TestTest - แก้ไขใบรับสินค้า | 35 | [fields](gr_tab_general.fields.md) · [aria](gr_tab_general.aria.yml) |
| `/companies/goods-receipts/:id/edit › gr_header_filled` | ARINCARE: Watcharin TestTest - แก้ไขใบรับสินค้า | 35 | [fields](gr_header_filled.fields.md) · [aria](gr_header_filled.aria.yml) |
| `/companies/goods-receipts/:id/edit › gr_add_product_modal` | ARINCARE: Watcharin TestTest - แก้ไขใบรับสินค้า | 53 | [fields](gr_add_product_modal.fields.md) · [aria](gr_add_product_modal.aria.yml) |
## ภาพรวม modal ในใบรับสินค้า (GR)
ใช้ GR ร่าง **GR2600168** (id 582043, ร้าน 1469, สถานะเตรียมรายการ) กรอกหัวเอกสารแต่ **ไม่กดบันทึก** — ตรวจ DB goods_receipts/goods_receipt_details ร้าน 1469 (274 / 1,569 แถว) ก่อน/หลังไม่เปลี่ยน

ขั้นที่ต้องทำก่อนปุ่มเพิ่มสินค้าจะเปิด modal (ไม่งั้นขึ้น "กรุณากรอกข้อมูลสำคัญก่อนทำรายการ"):
1. แท็บ "ข้อมูลทั่วไป" `a:text-is("ข้อมูลทั่วไป")`
2. สาขา `#input-branch` → "สำนักงานใหญ่"
3. ผู้จัดจำหน่าย `#input-supplier` (typeahead พิมพ์แล้วกด Enter เลือกตัวแรก) → ชื่อผู้ติดต่อ/ที่อยู่/เบอร์เติมเอง
4. วันที่รับสินค้าตามเอกสาร `#document_at` (YYYY-MM-DD แล้วกด Escape ปิด datepicker)

| modal | ปุ่มเปิด | ไฟล์ |
|---|---|---|
| เพิ่มสินค้ารับเข้า (รายละเอียดสินค้ารับเข้า) | `button:has-text("เพิ่มสินค้ารับเข้า")` | [gr_add_product_modal](gr_add_product_modal.fields.md) |
| ↳ ค้นหาสินค้า (typeahead) | `#input-product2` พิมพ์ → Enter | [step2/gr_product_typeahead](step2/gr_product_typeahead.fields.md) |
| ↳ หลังเลือกสินค้า (หน่วย `#input-unit2`, แผงข้อมูลสินค้า/สต็อก/ต้นทุนล่าสุด/ปุ่มตั้งราคา) | — | [step2/gr_product_selected](step2/gr_product_selected.fields.md) |
| ↳ เมนูประเภทส่วนลด | `button:has-text("PERCENT")` | [step2/gr_discount_type_menu](step2/gr_discount_type_menu.fields.md) |
| Auto GR (ค้นหาด้วยบาร์โค้ด/เลข PO) | `button:has-text("Auto GR")` หรือแว่นขยายข้างหมายเลขใบสั่งซื้อ `button:has(i.fa-search)` → ช่อง `#input-search-barcode` | [step2/gr_po_search_modal](step2/gr_po_search_modal.fields.md) · [step3/gr_autogr_po_result](step3/gr_autogr_po_result.fields.md) |
| เพิ่มผู้จัดจำหน่าย | `#add-supplier-bt` | [gr_add_supplier](gr_add_supplier.fields.md) |

ฟอร์มใน modal: เลขที่ผลิต `#production_code`, MFG `#manufacture_date`, EXP `#expire_date`, จำนวนซื้อ `#stock_in_quantity`, แถม `#free_quantity`, ราคาซื้อ `#price_per_unit`, ส่วนลด `#discount1..3`, ต้นทุนอื่น `#cost_other`, ต้นทุน `#cost_per_unit`

สังเกต: Auto GR ค้น PO261200001 แล้ว "ไม่มีข้อมูล" ทั้งตอนสถานะเตรียมรายการและหลังเปลี่ยนเป็นดำเนินการ (27/12) — API list PO v2 ตอบ 0 รายการสำหรับร้าน 1469 ดู [autogr-po/README](autogr-po/README.md)
