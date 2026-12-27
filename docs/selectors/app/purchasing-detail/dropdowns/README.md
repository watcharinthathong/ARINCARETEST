# Selectors — app · dropdowns

เก็บเมื่อ 27/12/2569 11:44:13 ด้วย `npx tsx scripts/discovery/snapshot.ts app docs/selectors/app/purchasing-detail/dropdowns /companies/purchase-orders do:list_status_menu=tbody tr:has-text("PO261200001") .dropdown-toggle wait:800 key:Escape /companies/purchase-orders/4857/edit do:edit_status_menu=.dropdown-toggle:has(.sr-only:text("Toggle Dropdown")) wait:800 key:Escape`
ภาพหน้าจอ (.png) อยู่ในโฟลเดอร์เดียวกันแต่ไม่เข้า git

| path | title | # element | ไฟล์ |
|---|---|---|---|
| `/companies/purchase-orders` | ARINCARE: Watcharin TestTest - สั่งซื้อสินค้า | 14 | [fields](companies_purchase-orders.fields.md) · [aria](companies_purchase-orders.aria.yml) |
| `/companies/purchase-orders › list_status_menu` | ARINCARE: Watcharin TestTest - สั่งซื้อสินค้า | 14 | [fields](list_status_menu.fields.md) · [aria](list_status_menu.aria.yml) |
| `/companies/purchase-orders/:id/edit` | ARINCARE: Watcharin TestTest - แก้ไขใบสั่งซื้อสินค้า | 24 | [fields](companies_purchase-orders_id_edit.fields.md) · [aria](companies_purchase-orders_id_edit.aria.yml) |
| `/companies/purchase-orders/:id/edit › edit_status_menu` | ARINCARE: Watcharin TestTest - แก้ไขใบสั่งซื้อสินค้า | 24 | [fields](edit_status_menu.fields.md) · [aria](edit_status_menu.aria.yml) |