# Selectors — app · step3

เก็บเมื่อ 27/12/2569 13:10:03 ด้วย `npx tsx scripts/discovery/snapshot.ts app docs/selectors/app/gr-modals/step3 /companies/goods-receipts/582043/edit click:gr_tab_general=a:text-is("ข้อมูลทั่วไป") select:#input-branch=>สำนักงานใหญ่ fill:#input-supplier=>TR compan key:y wait:2000 key:Enter wait:1000 fill:#document_at=>2026-12-27 key:Escape click:gr_autogr_modal=button:has-text("Auto GR") wait:1500 fill:#input-search-barcode=>PO261200001 key:Enter wait:3000 @gr_autogr_po_result`
ภาพหน้าจอ (.png) อยู่ในโฟลเดอร์เดียวกันแต่ไม่เข้า git

| path | title | # element | ไฟล์ |
|---|---|---|---|
| `/companies/goods-receipts/:id/edit` | ARINCARE: Watcharin TestTest - แก้ไขใบรับสินค้า | 35 | [fields](companies_goods-receipts_id_edit.fields.md) · [aria](companies_goods-receipts_id_edit.aria.yml) |
| `/companies/goods-receipts/:id/edit › แท็บ "รายการสินค้า (0)"` | ARINCARE: Watcharin TestTest - แก้ไขใบรับสินค้า | 8 | [fields](companies_goods-receipts_id_edit__tab1.fields.md) · [aria](companies_goods-receipts_id_edit__tab1.aria.yml) |
| `/companies/goods-receipts/:id/edit › แท็บ "พิมพ์ใบรับสินค้า"` | ARINCARE: Watcharin TestTest - แก้ไขใบรับสินค้า | 8 | [fields](companies_goods-receipts_id_edit__tab2.fields.md) · [aria](companies_goods-receipts_id_edit__tab2.aria.yml) |
| `/companies/goods-receipts/:id/edit › gr_tab_general` | ARINCARE: Watcharin TestTest - แก้ไขใบรับสินค้า | 35 | [fields](gr_tab_general.fields.md) · [aria](gr_tab_general.aria.yml) |
| `/companies/goods-receipts/:id/edit › gr_autogr_modal` | ARINCARE: Watcharin TestTest - แก้ไขใบรับสินค้า | 37 | [fields](gr_autogr_modal.fields.md) · [aria](gr_autogr_modal.aria.yml) |
| `/companies/goods-receipts/:id/edit › gr_autogr_po_result` | ARINCARE: Watcharin TestTest - แก้ไขใบรับสินค้า | 37 | [fields](gr_autogr_po_result.fields.md) · [aria](gr_autogr_po_result.aria.yml) |