# Selectors — app · step3

เก็บเมื่อ 27/12/2569 16:29:03 ด้วย `npx tsx scripts/discovery/snapshot.ts app docs/selectors/app/gr-modals/autogr-or/step3 /companies/goods-receipts/582043/edit click:gr_tab_general=a:text-is("ข้อมูลทั่วไป") select:#input-branch=>สำนักงานใหญ่ fill:#input-supplier=>TR compan key:y wait:2000 key:Enter wait:1000 fill:#document_at=>2026-12-27 key:Escape click:gr_autogr_modal=button:has-text("Auto GR") wait:1500 fill:#input-search-barcode=>OR-261225-0142 key:Enter wait:3000 click:gr_autogr_or_select_all=.modal:visible button:has-text("เลือกทั้งหมด") wait:800 do:gr_after_add_from_or=.modal:visible button:has-text("เพิ่มในใบรับสินค้า") wait:4000 click:gr_after_add_items_tab=a:has-text("รายการสินค้า (") wait:1500`
ภาพหน้าจอ (.png) อยู่ในโฟลเดอร์เดียวกันแต่ไม่เข้า git

| path | title | # element | ไฟล์ |
|---|---|---|---|
| `/companies/goods-receipts/:id/edit › gr_after_add_from_or` | ARINCARE: Watcharin TestTest - แก้ไขใบรับสินค้า | 10 | [fields](gr_after_add_from_or.fields.md) · [aria](gr_after_add_from_or.aria.yml) |
| `/companies/goods-receipts/:id/edit › gr_after_add_items_tab` | ARINCARE: Watcharin TestTest - แก้ไขใบรับสินค้า | 13 | [fields](gr_after_add_items_tab.fields.md) · [aria](gr_after_add_items_tab.aria.yml) |
