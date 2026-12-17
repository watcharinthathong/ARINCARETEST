# Selectors — app · purchasing

เก็บเมื่อ 17/12/2569 13:25:40 ด้วย `npx tsx scripts/discovery/snapshot.ts app docs/selectors/app/purchasing --follow /companies/purchase-orders /companies/goods-receipts /companies/goods-receipts/list /companies/goods-receipts/ocr /companies/suppliers /companies/supplier-returns`
ภาพหน้าจอ (.png) อยู่ในโฟลเดอร์เดียวกันแต่ไม่เข้า git

| path | title | # element | ไฟล์ |
|---|---|---|---|
| `/companies/purchase-orders` | ARINCARE: Watcharin TestTest - สั่งซื้อสินค้า | 11 | [fields](companies_purchase-orders.fields.md) · [aria](companies_purchase-orders.aria.yml) |
| `/companies/purchase-orders/create` | ARINCARE: Watcharin TestTest - สร้างใบสั่งซื้อสินค้า | 29 | [fields](companies_purchase-orders_create.fields.md) · [aria](companies_purchase-orders_create.aria.yml) |
| `/companies/goods-receipts` | ARINCARE: Watcharin TestTest - รายการใบรับสินค้า | 70 | [fields](companies_goods-receipts.fields.md) · [aria](companies_goods-receipts.aria.yml) |
| `/companies/goods-receipts/list` | ARINCARE: Watcharin TestTest - การซื้อ/การรับ | 6 | [fields](companies_goods-receipts_list.fields.md) · [aria](companies_goods-receipts_list.aria.yml) |
| `/companies/goods-receipts/ocr` | ARINCARE: Watcharin TestTest - อัปโหลดเอกสารใบรับสินค้า (OCR) | 171 | [fields](companies_goods-receipts_ocr.fields.md) · [aria](companies_goods-receipts_ocr.aria.yml) |
| `/companies/goods-receipts/:id` | ARINCARE: Watcharin TestTest - ใบรับสินค้า | 33 | [fields](companies_goods-receipts_id.fields.md) · [aria](companies_goods-receipts_id.aria.yml) |
| `/companies/goods-receipts/:id/edit` | ARINCARE: Watcharin TestTest - แก้ไขใบรับสินค้า | 37 | [fields](companies_goods-receipts_id_edit.fields.md) · [aria](companies_goods-receipts_id_edit.aria.yml) |
| `/companies/suppliers` | ARINCARE: Watcharin TestTest - รายการเจ้าหนี้ | 24 | [fields](companies_suppliers.fields.md) · [aria](companies_suppliers.aria.yml) |
| `/companies/suppliers/create` | ARINCARE: Watcharin TestTest - สร้างเจ้าหนี้ | 18 | [fields](companies_suppliers_create.fields.md) · [aria](companies_suppliers_create.aria.yml) |
| `/companies/suppliers/:id/edit` | ARINCARE: Watcharin TestTest - แก้ไขเจ้าหนี้ | 18 | [fields](companies_suppliers_id_edit.fields.md) · [aria](companies_suppliers_id_edit.aria.yml) |
| `/companies/supplier-returns` | ARINCARE: Watcharin TestTest - รายการใบส่งคืนสินค้า | 7 | [fields](companies_supplier-returns.fields.md) · [aria](companies_supplier-returns.aria.yml) |