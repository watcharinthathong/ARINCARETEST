# Selectors — link · link

เก็บเมื่อ 17/12/2569 15:37:51 ด้วย `npx tsx scripts/discovery/snapshot.ts link docs/selectors/link --follow /companies/VNgInLfgga/ /companies/VNgInLfgga/product/catalog click:product-edit=button:visible:has-text("แก้ไข") wait:1500 click:product-adjust-stock=button:visible:has-text("ปรับ STOCK สินค้า") close /companies/VNgInLfgga/product/new /companies/VNgInLfgga/catalog-group/list /companies/VNgInLfgga/product/promotion/list /companies/VNgInLfgga/product/promotion/create /companies/VNgInLfgga/orders/list /companies/VNgInLfgga/customers/list /companies/VNgInLfgga/reports/account-receivable /companies/VNgInLfgga/reports/customer /companies/VNgInLfgga/reports/order /companies/VNgInLfgga/reports/product-movement /companies/VNgInLfgga/reports/sales-summary-report /companies/VNgInLfgga/reports/summary-sales /companies/VNgInLfgga/settings/billing /companies/VNgInLfgga/settings/order /companies/VNgInLfgga/settings/profile /companies/VNgInLfgga/settings/user-management`
ภาพหน้าจอ (.png) อยู่ในโฟลเดอร์เดียวกันแต่ไม่เข้า git

| path | title | # element | ไฟล์ |
|---|---|---|---|
| `/companies/:code/` | ArinLink | 1 | [fields](companies_code.fields.md) · [aria](companies_code.aria.yml) |
| `/companies/:code/product/catalog` | ArinLink | 15 | [fields](companies_code_product_catalog.fields.md) · [aria](companies_code_product_catalog.aria.yml) |
| `/companies/:code/product/:id › product-edit` | ArinLink | 33 | [fields](product-edit.fields.md) · [aria](product-edit.aria.yml) |
| `/companies/:code/product/new` | ArinLink | 4 | [fields](companies_code_product_new.fields.md) · [aria](companies_code_product_new.aria.yml) |
| `/companies/:code/catalog-group/list` | ArinLink | 11 | [fields](companies_code_catalog-group_list.fields.md) · [aria](companies_code_catalog-group_list.aria.yml) |
| `/companies/:code/product/promotion/list` | ArinLink | 29 | [fields](companies_code_product_promotion_list.fields.md) · [aria](companies_code_product_promotion_list.aria.yml) |
| `/companies/:code/product/promotion/create` | ArinLink | 4 | [fields](companies_code_product_promotion_create.fields.md) · [aria](companies_code_product_promotion_create.aria.yml) |
| `/companies/:code/orders/list` | ArinLink | 13 | [fields](companies_code_orders_list.fields.md) · [aria](companies_code_orders_list.aria.yml) |
| `/companies/:code/customers/list` | ArinLink | 6 | [fields](companies_code_customers_list.fields.md) · [aria](companies_code_customers_list.aria.yml) |
| `/companies/:code/reports/account-receivable` | ArinLink | 4 | [fields](companies_code_reports_account-receivable.fields.md) · [aria](companies_code_reports_account-receivable.aria.yml) |
| `/companies/:code/reports/customer` | ArinLink | 7 | [fields](companies_code_reports_customer.fields.md) · [aria](companies_code_reports_customer.aria.yml) |
| `/companies/:code/reports/order` | ArinLink | 12 | [fields](companies_code_reports_order.fields.md) · [aria](companies_code_reports_order.aria.yml) |
| `/companies/:code/reports/product-movement` | ArinLink | 6 | [fields](companies_code_reports_product-movement.fields.md) · [aria](companies_code_reports_product-movement.aria.yml) |
| `/companies/:code/reports/sales-summary-report` | ArinLink | 11 | [fields](companies_code_reports_sales-summary-report.fields.md) · [aria](companies_code_reports_sales-summary-report.aria.yml) |
| `/companies/:code/reports/summary-sales` | ArinLink | 7 | [fields](companies_code_reports_summary-sales.fields.md) · [aria](companies_code_reports_summary-sales.aria.yml) |
| `/companies/:code/settings/billing` | ArinLink | 11 | [fields](companies_code_settings_billing.fields.md) · [aria](companies_code_settings_billing.aria.yml) |
| `/companies/:code/settings/order` | ArinLink | 23 | [fields](companies_code_settings_order.fields.md) · [aria](companies_code_settings_order.aria.yml) |
| `/companies/:code/settings/profile` | ArinLink | 18 | [fields](companies_code_settings_profile.fields.md) · [aria](companies_code_settings_profile.aria.yml) |
| `/companies/:code/settings/user-management` | ArinLink | 7 | [fields](companies_code_settings_user-management.fields.md) · [aria](companies_code_settings_user-management.aria.yml) |

## หมายเหตุ
- ใช้บริษัท **ARINCARE SHOP (For Test)** (`/companies/VNgInLfgga`) หลัง login ต้องเลือกบริษัทจากหน้า `/companies` ก่อน
- เมนูซ้ายเป็น `div[role=listitem]` ไม่ใช่ `<li>`/`<aside>` จะกางกลุ่มต้องใช้ `[role=listitem]:has-text("สินค้า")`
- แคตตาล็อกสินค้าเป็นการ์ด ไม่ใช่ table ปุ่มในแต่ละแถวจะรวมเป็นบรรทัดเดียวพร้อมจำนวน (×N) ใช้ `.nth()` หรือ filter ตามชื่อสินค้า
- `product-edit` = กด "แก้ไข" ที่สินค้าแรก เปิดหน้า `/product/:id` (ดูอย่างเดียว ไม่บันทึก)
- **ตั้งใจไม่กด**: ปรับ STOCK, เปิด/ปิดใช้งานสินค้า, แจ้งเตือน HOT ITEM ทันที
- `product/new` และ `promotion/create` เป็น wizard เก็บได้แค่ step 1 (เลือกสินค้า) step ถัดไปต้องเลือกสินค้าก่อน
- แดชบอร์ด (`/companies/:code/`) มีแค่ตัวเลือกปี ที่เหลือเป็นกราฟ
- แถวออเดอร์/ลูกค้าเปิดด้วย JS ไม่ใช่ลิงก์ — ยังไม่ได้เก็บหน้า detail
