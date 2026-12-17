# Selectors — admin · master-users-products

เก็บเมื่อ 17/12/2569 14:52:49 ด้วย `npx tsx scripts/discovery/snapshot.ts admin docs/selectors/admin/master-users-products --follow /users /roles /company-roles /branch-roles /companies /customers /products /products/edit /products/request-product /products/turnkey /products2/edit /blocked-access-rules /popup-notifications /package /ocr-gr`
ภาพหน้าจอ (.png) อยู่ในโฟลเดอร์เดียวกันแต่ไม่เข้า git

| path | title | # element | ไฟล์ |
|---|---|---|---|
| `/users` | ARIN: ผู้ดูแลระบบ - รายการผู้ใช้งาน | 18 | [fields](users.fields.md) · [aria](users.aria.yml) |
| `/users/:id/edit` | ARIN: ผู้ดูแลระบบ - แก้ไขผู้ใช้งาน | 21 | [fields](users_id_edit.fields.md) · [aria](users_id_edit.aria.yml) |
| `/users/:id` | ARIN: ผู้ดูแลระบบ - รายละเอียดผู้ใช้งาน | 0 | [fields](users_id.fields.md) · [aria](users_id.aria.yml) |
| `/roles` | ARIN: ผู้ดูแลระบบ - รายการบทบาท | 6 | [fields](roles.fields.md) · [aria](roles.aria.yml) |
| `/roles/:id/edit` | ARIN: ผู้ดูแลระบบ - แก้ไขบทบาท | 6 | [fields](roles_id_edit.fields.md) · [aria](roles_id_edit.aria.yml) |
| `/company-roles` | ARIN: ผู้ดูแลระบบ - รายการบทบาทบริษัท | 6 | [fields](company-roles.fields.md) · [aria](company-roles.aria.yml) |
| `/company-roles/create` | ARIN: ผู้ดูแลระบบ - สร้างบทบาทบริษัท | 9 | [fields](company-roles_create.fields.md) · [aria](company-roles_create.aria.yml) |
| `/company-roles/:id/edit` | ARIN: ผู้ดูแลระบบ - แก้ไขบทบาทบริษัท | 6 | [fields](company-roles_id_edit.fields.md) · [aria](company-roles_id_edit.aria.yml) |
| `/branch-roles` | ARIN: ผู้ดูแลระบบ - รายการบทบาทสาขา | 4 | [fields](branch-roles.fields.md) · [aria](branch-roles.aria.yml) |
| `/branch-roles/:id/edit` | ARIN: ผู้ดูแลระบบ - แก้ไขบทบาทสาขา | 6 | [fields](branch-roles_id_edit.fields.md) · [aria](branch-roles_id_edit.aria.yml) |
| `/companies` | ARIN: ผู้ดูแลระบบ - รายการบริษัท | 15 | [fields](companies.fields.md) · [aria](companies.aria.yml) |
| `/companies/:id/edit?tab=general` | ARIN: ผู้ดูแลระบบ - แก้ไขบริษัท | 23 | [fields](companies_id_edit_tab_general.fields.md) · [aria](companies_id_edit_tab_general.aria.yml) |
| `/companies/:id/edit?tab=selling` | ARIN: ผู้ดูแลระบบ - แก้ไขบริษัท | 18 | [fields](companies_id_edit_tab_selling.fields.md) · [aria](companies_id_edit_tab_selling.aria.yml) |
| `/companies/:id/edit?tab=branches` | ARIN: ผู้ดูแลระบบ - แก้ไขบริษัท | 8 | [fields](companies_id_edit_tab_branches.fields.md) · [aria](companies_id_edit_tab_branches.aria.yml) |
| `/companies/:id/edit?tab=subscription` | ARIN: ผู้ดูแลระบบ - แก้ไขบริษัท | 7 | [fields](companies_id_edit_tab_subscription.fields.md) · [aria](companies_id_edit_tab_subscription.aria.yml) |
| `/companies/:id/edit?tab=line-account` | ARIN: ผู้ดูแลระบบ - แก้ไขบริษัท | 10 | [fields](companies_id_edit_tab_line-account.fields.md) · [aria](companies_id_edit_tab_line-account.aria.yml) |
| `/companies/null/edit?tab=documents` | ARIN: ผู้ดูแลระบบ - แก้ไขบริษัท | 2 | [fields](companies_null_edit_tab_documents.fields.md) · [aria](companies_null_edit_tab_documents.aria.yml) |
| `/customers` | ARIN: ผู้ดูแลระบบ - จัดการข้อมูลลูกค้า | 1 | [fields](customers.fields.md) · [aria](customers.aria.yml) |
| `/products` | ARIN: ผู้ดูแลระบบ - รายการสินค้า | 8 | [fields](products.fields.md) · [aria](products.aria.yml) |
| `/products/edit` | ARIN: ผู้ดูแลระบบ - แก้ไขสินค้า | 54 | [fields](products_edit.fields.md) · [aria](products_edit.aria.yml) |
| `/products/edit › แท็บ "หน่วย"` | ARIN: ผู้ดูแลระบบ - แก้ไขสินค้า | 19 | [fields](products_edit__tab1.fields.md) · [aria](products_edit__tab1.aria.yml) |
| `/products/edit › แท็บ "บาร์โค้ด"` | ARIN: ผู้ดูแลระบบ - แก้ไขสินค้า | 18 | [fields](products_edit__tab2.fields.md) · [aria](products_edit__tab2.aria.yml) |
| `/products/edit › แท็บ "ข้อมูลทางยา"` | ARIN: ผู้ดูแลระบบ - แก้ไขสินค้า | 62 | [fields](products_edit__tab3.fields.md) · [aria](products_edit__tab3.aria.yml) |
| `/products/edit › แท็บ "รูปภาพ"` | ARIN: ผู้ดูแลระบบ - แก้ไขสินค้า | 18 | [fields](products_edit__tab4.fields.md) · [aria](products_edit__tab4.aria.yml) |
| `/products/turnkey` | ARIN: ผู้ดูแลระบบ - แก้ไขสินค้า (TurnKey) | 2 | [fields](products_turnkey.fields.md) · [aria](products_turnkey.aria.yml) |
| `/products/request-product` | title.products2.request-product.list | 5 | [fields](products_request-product.fields.md) · [aria](products_request-product.aria.yml) |
| `/products/request-product/:id` | title.products2.request-product.edit | 16 | [fields](products_request-product_id.fields.md) · [aria](products_request-product_id.aria.yml) |
| `/blocked-access-rules` | ARIN: ผู้ดูแลระบบ - บล็อกการเข้าถึง (Security / Blocklist) | 8 | [fields](blocked-access-rules.fields.md) · [aria](blocked-access-rules.aria.yml) |
| `/blocked-access-rules/create` | ARIN: ผู้ดูแลระบบ - เพิ่มกฎการบล็อก | 7 | [fields](blocked-access-rules_create.fields.md) · [aria](blocked-access-rules_create.aria.yml) |
| `/blocked-access-rules/:id/edit` | ARIN: ผู้ดูแลระบบ - แก้ไขกฎการบล็อก | 7 | [fields](blocked-access-rules_id_edit.fields.md) · [aria](blocked-access-rules_id_edit.aria.yml) |
| `/popup-notifications` | ARIN: ผู้ดูแลระบบ - การแจ้งเตือนป็อปอัพ (Popup Notifications) | 11 | [fields](popup-notifications.fields.md) · [aria](popup-notifications.aria.yml) |
| `/popup-notifications/create` | ARIN: ผู้ดูแลระบบ - สร้างป็อปอัพแจ้งเตือนใหม่ | 59 | [fields](popup-notifications_create.fields.md) · [aria](popup-notifications_create.aria.yml) |
| `/popup-notifications/:id` | ARIN: ผู้ดูแลระบบ - รายละเอียดป็อปอัพแจ้งเตือน | 7 | [fields](popup-notifications_id.fields.md) · [aria](popup-notifications_id.aria.yml) |
| `/popup-notifications/:id/edit` | ARIN: ผู้ดูแลระบบ - แก้ไขป็อปอัพแจ้งเตือน | 59 | [fields](popup-notifications_id_edit.fields.md) · [aria](popup-notifications_id_edit.aria.yml) |
| `/package?tab=company` | ARIN: ผู้ดูแลระบบ - Packages | 3 | [fields](package_tab_company.fields.md) · [aria](package_tab_company.aria.yml) |
| `/package?tab=packages` | ARIN: ผู้ดูแลระบบ - Packages | 3 | [fields](package_tab_packages.fields.md) · [aria](package_tab_packages.aria.yml) |
| `/package?tab=permissions` | ARIN: ผู้ดูแลระบบ - Packages | 5 | [fields](package_tab_permissions.fields.md) · [aria](package_tab_permissions.aria.yml) |
| `/package?tab=sms-orders` | ARIN: ผู้ดูแลระบบ - Packages | 10 | [fields](package_tab_sms-orders.fields.md) · [aria](package_tab_sms-orders.aria.yml) |
| `/package?tab=sms-packages` | ARIN: ผู้ดูแลระบบ - Packages | 6 | [fields](package_tab_sms-packages.fields.md) · [aria](package_tab_sms-packages.aria.yml) |
| `/package?tab=telepharmacy-packages` | ARIN: ผู้ดูแลระบบ - Packages | 6 | [fields](package_tab_telepharmacy-packages.fields.md) · [aria](package_tab_telepharmacy-packages.aria.yml) |
| `/ocr-gr?tab=ocr-gr-dashboard` | ARIN: ผู้ดูแลระบบ - OCR GR | 43 | [fields](ocr-gr_tab_ocr-gr-dashboard.fields.md) · [aria](ocr-gr_tab_ocr-gr-dashboard.aria.yml) |
| `/ocr-gr?tab=ocr-gr-orders` | ARIN: ผู้ดูแลระบบ - OCR GR | 18 | [fields](ocr-gr_tab_ocr-gr-orders.fields.md) · [aria](ocr-gr_tab_ocr-gr-orders.aria.yml) |
| `/ocr-gr?tab=ocr-gr-credits` | ARIN: ผู้ดูแลระบบ - OCR GR | 22 | [fields](ocr-gr_tab_ocr-gr-credits.fields.md) · [aria](ocr-gr_tab_ocr-gr-credits.aria.yml) |
| `/ocr-gr?tab=ocr-gr-packages` | ARIN: ผู้ดูแลระบบ - OCR GR | 12 | [fields](ocr-gr_tab_ocr-gr-packages.fields.md) · [aria](ocr-gr_tab_ocr-gr-packages.aria.yml) |
| `/ocr-gr?tab=ocr-gr-documents` | ARIN: ผู้ดูแลระบบ - OCR GR | 18 | [fields](ocr-gr_tab_ocr-gr-documents.fields.md) · [aria](ocr-gr_tab_ocr-gr-documents.aria.yml) |
| `/ocr-gr?tab=ocr-gr-ai-runs` | ARIN: ผู้ดูแลระบบ - OCR GR | 18 | [fields](ocr-gr_tab_ocr-gr-ai-runs.fields.md) · [aria](ocr-gr_tab_ocr-gr-ai-runs.aria.yml) |