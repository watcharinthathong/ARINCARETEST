# Selectors — admin · master-data

เก็บเมื่อ 17/12/2569 15:00:22 ด้วย `npx tsx scripts/discovery/snapshot.ts admin docs/selectors/admin/master-data --follow /units /list-smallest-units /formulas /ingredients /manufacturers /diseases /treatment-classes /medical-info-categories /document-type /price-levels /prices /sales-zones /supplier-offlines /address /ads-conditions /bank-settlement /maxme/max-card-point-report /arinshare /avision/post-customers /avision/post-orders /data-import /data-sourcing /data-merging /merging-dashboard /import-excel /import-excel-company /import-excel-product`
ภาพหน้าจอ (.png) อยู่ในโฟลเดอร์เดียวกันแต่ไม่เข้า git

| path | title | # element | ไฟล์ |
|---|---|---|---|
| `/units` | ARIN: ผู้ดูแลระบบ - รายการหน่วย | 13 | [fields](units.fields.md) · [aria](units.aria.yml) |
| `/units/create` | ARIN: ผู้ดูแลระบบ - สร้างหน่วย | 3 | [fields](units_create.fields.md) · [aria](units_create.aria.yml) |
| `/units/:id/edit` | ARIN: ผู้ดูแลระบบ - แก้ไขหน่วย | 3 | [fields](units_id_edit.fields.md) · [aria](units_id_edit.aria.yml) |
| `/list-smallest-units` | title.list-smallest-units | 15 | [fields](list-smallest-units.fields.md) · [aria](list-smallest-units.aria.yml) |
| `/formulas` | ARIN: ผู้ดูแลระบบ - รายการสูตรยา | 16 | [fields](formulas.fields.md) · [aria](formulas.aria.yml) |
| `/formulas/create` | ARIN: ผู้ดูแลระบบ - สร้างสูตรยา | 11 | [fields](formulas_create.fields.md) · [aria](formulas_create.aria.yml) |
| `/formulas/:id/edit` | ARIN: ผู้ดูแลระบบ - แก้ไขสูตรยา | 11 | [fields](formulas_id_edit.fields.md) · [aria](formulas_id_edit.aria.yml) |
| `/ingredients` | ARIN: ผู้ดูแลระบบ - รายการส่วนผสม | 14 | [fields](ingredients.fields.md) · [aria](ingredients.aria.yml) |
| `/manufacturers` | ARIN: ผู้ดูแลระบบ - รายการผู้ผลิต | 14 | [fields](manufacturers.fields.md) · [aria](manufacturers.aria.yml) |
| `/manufacturers/create` | ARIN: ผู้ดูแลระบบ - สร้างผู้ผลิต | 8 | [fields](manufacturers_create.fields.md) · [aria](manufacturers_create.aria.yml) |
| `/manufacturers/:id/edit` | ARIN: ผู้ดูแลระบบ - แก้ไขผู้ผลิต | 9 | [fields](manufacturers_id_edit.fields.md) · [aria](manufacturers_id_edit.aria.yml) |
| `/diseases` | ARIN: ผู้ดูแลระบบ - ข้อมูลโรคประจำตัว | 14 | [fields](diseases.fields.md) · [aria](diseases.aria.yml) |
| `/treatment-classes` | ARIN: ผู้ดูแลระบบ - รายการประเภทยา | 8 | [fields](treatment-classes.fields.md) · [aria](treatment-classes.aria.yml) |
| `/treatment-classes/create` | ARIN: ผู้ดูแลระบบ - สร้างประเภทยา | 3 | [fields](treatment-classes_create.fields.md) · [aria](treatment-classes_create.aria.yml) |
| `/treatment-classes/:id/edit` | ARIN: ผู้ดูแลระบบ - แก้ไขประเภทยา | 3 | [fields](treatment-classes_id_edit.fields.md) · [aria](treatment-classes_id_edit.aria.yml) |
| `/medical-info-categories` | ARIN: ผู้ดูแลระบบ - หัวข้อข้อมูลยา | 6 | [fields](medical-info-categories.fields.md) · [aria](medical-info-categories.aria.yml) |
| `/document-type` | ARIN: ผู้ดูแลระบบ - ประเภทเอกสาร | 3 | [fields](document-type.fields.md) · [aria](document-type.aria.yml) |
| `/document-type/create` | ARIN: ผู้ดูแลระบบ - เพิ่มประเภทเอกสาร | 4 | [fields](document-type_create.fields.md) · [aria](document-type_create.aria.yml) |
| `/document-type/:id/edit` | ARIN: ผู้ดูแลระบบ - แก้ไขประเภทเอกสาร | 4 | [fields](document-type_id_edit.fields.md) · [aria](document-type_id_edit.aria.yml) |
| `/price-levels` | ARIN: ผู้ดูแลระบบ - รายการระดับราคา | 6 | [fields](price-levels.fields.md) · [aria](price-levels.aria.yml) |
| `/price-levels/create` | ARIN: ผู้ดูแลระบบ - สร้างระดับราคา | 4 | [fields](price-levels_create.fields.md) · [aria](price-levels_create.aria.yml) |
| `/price-levels/:id/edit` | ARIN: ผู้ดูแลระบบ - แก้ไขระดับราคา | 4 | [fields](price-levels_id_edit.fields.md) · [aria](price-levels_id_edit.aria.yml) |
| `/prices` | ARIN: ผู้ดูแลระบบ - ราคากลาง | 9 | [fields](prices.fields.md) · [aria](prices.aria.yml) |
| `/sales-zones` | ARIN: ผู้ดูแลระบบ - Sales Zone | 1 | [fields](sales-zones.fields.md) · [aria](sales-zones.aria.yml) |
| `/supplier-offlines` | ARIN: ผู้ดูแลระบบ - Supplier Offline | 2 | [fields](supplier-offlines.fields.md) · [aria](supplier-offlines.aria.yml) |
| `/address` | ARIN: ผู้ดูแลระบบ - รายการจังหวัด อำเภอ ตำบล | 17 | [fields](address.fields.md) · [aria](address.aria.yml) |
| `/ads-conditions` | ARIN: ผู้ดูแลระบบ - ตั้งค่าการแสดงโฆษณา | 5 | [fields](ads-conditions.fields.md) · [aria](ads-conditions.aria.yml) |
| `/bank-settlement?tab=bulks` | ARIN: ผู้ดูแลระบบ - การโอนเงินเข้าบัญชี | 8 | [fields](bank-settlement_tab_bulks.fields.md) · [aria](bank-settlement_tab_bulks.aria.yml) |
| `/bank-settlement?tab=settlements` | ARIN: ผู้ดูแลระบบ - การโอนเงินเข้าบัญชี | 6 | [fields](bank-settlement_tab_settlements.fields.md) · [aria](bank-settlement_tab_settlements.aria.yml) |
| `/maxme/max-card-point-report` | ARIN: ผู้ดูแลระบบ - Max Card Point Report | 8 | [fields](maxme_max-card-point-report.fields.md) · [aria](maxme_max-card-point-report.aria.yml) |
| `/arinshare?tab=listings` | ARIN: ผู้ดูแลระบบ - Arinshare | 12 | [fields](arinshare_tab_listings.fields.md) · [aria](arinshare_tab_listings.aria.yml) |
| `/arinshare?tab=carts` | ARIN: ผู้ดูแลระบบ - Arinshare | 4 | [fields](arinshare_tab_carts.fields.md) · [aria](arinshare_tab_carts.aria.yml) |
| `/arinshare?tab=cart` | ARIN: ผู้ดูแลระบบ - Arinshare | 1 | [fields](arinshare_tab_cart.fields.md) · [aria](arinshare_tab_cart.aria.yml) |
| `/avision/post-customers` | ARIN: ผู้ดูแลระบบ - Avision Post Customer | 14 | [fields](avision_post-customers.fields.md) · [aria](avision_post-customers.aria.yml) |
| `/avision/post-orders` | ARIN: ผู้ดูแลระบบ - Avision Post Order | 16 | [fields](avision_post-orders.fields.md) · [aria](avision_post-orders.aria.yml) |
| `/data-import` | ARIN: ผู้ดูแลระบบ - นำเข้าข้อมูลสินค้า | 4 | [fields](data-import.fields.md) · [aria](data-import.aria.yml) |
| `/data-sourcing` | ARIN: ผู้ดูแลระบบ - เทียบราคาสินค้า | 5 | [fields](data-sourcing.fields.md) · [aria](data-sourcing.aria.yml) |
| `/data-merging` | ARIN: ผู้ดูแลระบบ - จับคู่สินค้า PCO | 3 | [fields](data-merging.fields.md) · [aria](data-merging.aria.yml) |
| `/merging-dashboard` | ARIN: ผู้ดูแลระบบ - เลือกสินค้า | 2 | [fields](merging-dashboard.fields.md) · [aria](merging-dashboard.aria.yml) |
| `/import-excel` | ARIN: ผู้ดูแลระบบ - Create/Update PCO | 5 | [fields](import-excel.fields.md) · [aria](import-excel.aria.yml) |
| `/import-excel-company` | ARIN: ผู้ดูแลระบบ - Import Excel to company | 2 | [fields](import-excel-company.fields.md) · [aria](import-excel-company.aria.yml) |
| `/import-excel-product` | ARIN: ผู้ดูแลระบบ - Import Product | 2 | [fields](import-excel-product.fields.md) · [aria](import-excel-product.aria.yml) |