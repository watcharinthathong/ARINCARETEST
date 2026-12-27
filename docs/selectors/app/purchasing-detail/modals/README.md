# Selectors — app · modals

เก็บเมื่อ 27/12/2569 11:43:36 ด้วย `npx tsx scripts/discovery/snapshot.ts app docs/selectors/app/purchasing-detail/modals /companies/purchase-orders click:list_status_dropdown=tbody tr:has-text("PO261200001") .dropdown-toggle key:Escape /companies/purchase-orders/4857/edit click:edit_status_dropdown=.dropdown-toggle:has(.sr-only:text("Toggle Dropdown")) key:Escape click:print_modal=#report-print-btn wait:2000 @print_modal_loaded close`
ภาพหน้าจอ (.png) อยู่ในโฟลเดอร์เดียวกันแต่ไม่เข้า git

| path | title | # element | ไฟล์ |
|---|---|---|---|
| `/companies/purchase-orders` | ARINCARE: Watcharin TestTest - สั่งซื้อสินค้า | 14 | [fields](companies_purchase-orders.fields.md) · [aria](companies_purchase-orders.aria.yml) |
| `/companies/purchase-orders › list_status_dropdown` | ARINCARE: Watcharin TestTest - สั่งซื้อสินค้า | 14 | [fields](list_status_dropdown.fields.md) · [aria](list_status_dropdown.aria.yml) |
| `/companies/purchase-orders/:id/edit` | ARINCARE: Watcharin TestTest - แก้ไขใบสั่งซื้อสินค้า | 24 | [fields](companies_purchase-orders_id_edit.fields.md) · [aria](companies_purchase-orders_id_edit.aria.yml) |
| `/companies/purchase-orders/:id/edit › print_modal` | ARINCARE: Watcharin TestTest - แก้ไขใบสั่งซื้อสินค้า | 26 | [fields](print_modal.fields.md) · [aria](print_modal.aria.yml) |
| `/companies/purchase-orders/:id/edit › print_modal_loaded` | ARINCARE: Watcharin TestTest - แก้ไขใบสั่งซื้อสินค้า | 26 | [fields](print_modal_loaded.fields.md) · [aria](print_modal_loaded.aria.yml) |