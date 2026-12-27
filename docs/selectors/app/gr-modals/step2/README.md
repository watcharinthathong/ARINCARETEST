# Selectors — app · step2

เก็บเมื่อ 27/12/2569 13:09:13 ด้วย `npx tsx scripts/discovery/snapshot.ts app docs/selectors/app/gr-modals/step2 /companies/goods-receipts/582043/edit click:gr_tab_general=a:text-is("ข้อมูลทั่วไป") select:#input-branch=>สำนักงานใหญ่ fill:#input-supplier=>TR compan key:y wait:2000 key:Enter wait:1000 fill:#document_at=>2026-12-27 key:Escape click:gr_po_search_modal=button:has(i.fa-search) wait:2500 close click:gr_add_product_modal=button:has-text("เพิ่มสินค้ารับเข้า") wait:1500 fill:#input-product2=>SMOOTH  key:E wait:2500 @gr_product_typeahead key:Enter wait:1500 @gr_product_selected click:gr_discount_type_menu=button:has-text("PERCENT") wait:800`
ภาพหน้าจอ (.png) อยู่ในโฟลเดอร์เดียวกันแต่ไม่เข้า git

| path | title | # element | ไฟล์ |
|---|---|---|---|
| `/companies/goods-receipts/:id/edit` | ARINCARE: Watcharin TestTest - แก้ไขใบรับสินค้า | 35 | [fields](companies_goods-receipts_id_edit.fields.md) · [aria](companies_goods-receipts_id_edit.aria.yml) |
| `/companies/goods-receipts/:id/edit › แท็บ "รายการสินค้า (0)"` | ARINCARE: Watcharin TestTest - แก้ไขใบรับสินค้า | 8 | [fields](companies_goods-receipts_id_edit__tab1.fields.md) · [aria](companies_goods-receipts_id_edit__tab1.aria.yml) |
| `/companies/goods-receipts/:id/edit › แท็บ "พิมพ์ใบรับสินค้า"` | ARINCARE: Watcharin TestTest - แก้ไขใบรับสินค้า | 8 | [fields](companies_goods-receipts_id_edit__tab2.fields.md) · [aria](companies_goods-receipts_id_edit__tab2.aria.yml) |
| `/companies/goods-receipts/:id/edit › gr_tab_general` | ARINCARE: Watcharin TestTest - แก้ไขใบรับสินค้า | 35 | [fields](gr_tab_general.fields.md) · [aria](gr_tab_general.aria.yml) |
| `/companies/goods-receipts/:id/edit › gr_po_search_modal` | ARINCARE: Watcharin TestTest - แก้ไขใบรับสินค้า | 37 | [fields](gr_po_search_modal.fields.md) · [aria](gr_po_search_modal.aria.yml) |
| `/companies/goods-receipts/:id/edit › gr_add_product_modal` | ARINCARE: Watcharin TestTest - แก้ไขใบรับสินค้า | 53 | [fields](gr_add_product_modal.fields.md) · [aria](gr_add_product_modal.aria.yml) |
| `/companies/goods-receipts/:id/edit › gr_product_typeahead` | ARINCARE: Watcharin TestTest - แก้ไขใบรับสินค้า | 54 | [fields](gr_product_typeahead.fields.md) · [aria](gr_product_typeahead.aria.yml) |
| `/companies/goods-receipts/:id/edit › gr_product_selected` | ARINCARE: Watcharin TestTest - แก้ไขใบรับสินค้า | 57 | [fields](gr_product_selected.fields.md) · [aria](gr_product_selected.aria.yml) |
| `/companies/goods-receipts/:id/edit › gr_discount_type_menu` | ARINCARE: Watcharin TestTest - แก้ไขใบรับสินค้า | 59 | [fields](gr_discount_type_menu.fields.md) · [aria](gr_discount_type_menu.aria.yml) |