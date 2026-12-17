# https://admin-stg.arincare.com/arinlink/calculate-promotion/promotion-report
เก็บเมื่อ 17/12/2569 14:31:19 · 9 element

| element | label/text | selector แนะนำ |
|---|---|---|
| select | ปีที่ต้องการค้นหา | `#year` |
| select | เดือนที่ต้องการค้นหา | `getByLabel('เดือนที่ต้องการค้นหา')` |
| select | ประเภทโปรโมชั่น | `.form-group:has(label:text-is("ประเภทโปรโมชั่น")) select` |
| button | ค้นหา | `getByRole('button', { name: 'ค้นหา' })` |
| a | Promotion Setup | `getByRole('link', { name: 'Promotion Setup' })` |
| input:text | ค้นหาด้วยชื่อร้าน | `[placeholder="ค้นหาด้วยชื่อร้าน"]` |
| select |  | `select:has(option:text-is("กรุณาเลือก"))` |
| button | Clear Filter | `getByRole('button', { name: 'Clear Filter' })` |
| button | ค้นหา | `getByRole('button', { name: 'ค้นหา' })` |