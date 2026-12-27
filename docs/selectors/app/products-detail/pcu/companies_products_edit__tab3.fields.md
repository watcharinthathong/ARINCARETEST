# https://app-stg.arincare.com/companies/products/edit#PCU00044
เก็บเมื่อ 27/12/2569 11:23:45 · 46 element

| element | label/text | selector แนะนำ |
|---|---|---|
| input:search | พิมพ์ชื่อสินค้าเพื่อค้นหา | `#select_product_typeahead` |
| input:checkbox | แสดงสินค้าทั้งหมด | `input[name="is_all"]` |
| input:text | รหัสสินค้า * | `#reference_code` |
| input:checkbox | เป็นสินค้าประเภทยา | `input[name="is_medicine"]` |
| input:text | ชื่อสินค้า * | `#name` |
| input:checkbox | เปิดใช้งานสินค้า | `#activate_checkbox` |
| input:text | ชื่อยาสามัญ | `input[name="generic_name"]` |
| input:checkbox | เปิดใช้งานสินค้าแถม | `input[name="is_free"]` |
| input:text | ชื่อย่อ | `input[name="short_name"]` |
| input:text | ชื่อเรียกเฉพาะ | `input[name="nickname"]` |
| a | หน่วย | `getByRole('link', { name: 'หน่วย' })` |
| a | บาร์โค้ด | `getByRole('link', { name: 'บาร์โค้ด' })` |
| a | ราคา | `getByRole('link', { name: 'ราคา' })` |
| a | ข้อมูลคลังสินค้า | `getByRole('link', { name: 'ข้อมูลคลังสินค้า' })` |
| a | ข้อมูลทางยา | `getByRole('link', { name: 'ข้อมูลทางยา' })` |
| a | ผู้แทนจำหน่าย | `getByRole('link', { name: 'ผู้แทนจำหน่าย' })` |
| a | สำหรับพิมพ์ | `getByRole('link', { name: 'สำหรับพิมพ์' })` |
| input:checkbox | ยาสามัญประจำบ้าน | `input[name="category1"]` |
| input:checkbox | ยาบรรจุเสร็จ | `input[name="category2"]` |
| input:checkbox | ยาอันตราย | `input[name="category3"]` |
| input:checkbox | ยาควบคุมพิเศษ | `input[name="category4"]` |
| input:checkbox | วิตามิน / อาหารเสริม / อาหารทางการแพทย์ | `input[name="category5"]` |
| input:checkbox | เวชภัณฑ์ / เครื่องมือแพทย์ | `input[name="category7"]` |
| input:checkbox | เครื่องสำอาง / ผลิตภัณฑ์บำรุงผิว | `input[name="category8"]` |
| input:checkbox | เบ็ดเตล็ด อื่นๆ | `input[name="category9"]` |
| input:checkbox | ยาแผนโบราณ | `input[name="category14"]` |
| input:number | 0 | `tbody tr:nth-child(1) input[type="number"] (แถวตาราง — เปลี่ยนเลขแถว/ใช้ tr:has-text()) (×2 — ใช้ .nth()/filter)` |
| select |  | `select:has(option:text-is("AMP"))` |
| select | ชั้นวางสินค้า | `#product-edit-location-cabinet` |
| button | -- เลือกกลุ่มสินค้า -- | `getByRole('button', { name: '-- เลือกกลุ่มสินค้า --' }) (×4 — ใช้ .nth()/filter)` |
| select | กลุ่มที่ 1 | `select[name="groups1"]` |
| select | กลุ่มที่ 2 | `select[name="groups2"]` |
| select | กลุ่มที่ 3 | `select[name="groups3"]` |
| select | กลุ่มที่ 4 | `select[name="groups4"]` |
| textarea |  | `textarea[name="note"][type="textarea"] (ซ้ำ/ไม่มี attr เฉพาะ — ใช้ .nth() หรือดู .aria.yml)` |
| textarea |  | `textarea[name="usage_note"]` |
| textarea |  | `textarea[name="sales_note"]` |
| textarea |  | `textarea[name="purchase_note"]` |
| button | -- เลือกบริษัทผู้ผลิต -- | `getByRole('button', { name: '-- เลือกบริษัทผู้ผลิต --' })` |
| select |  | `#product-edit-manufacturer-list` |
| button | -- เลือกบริษัทผู้นำเข้า -- | `getByRole('button', { name: '-- เลือกบริษัทผู้นำเข้า --' })` |
| select |  | `#product-edit-importer-list` |
| button | -- เลือกบริษัทผู้จัดจำหน่าย -- | `getByRole('button', { name: '-- เลือกบริษัทผู้จัดจำหน่าย --' })` |
| select |  | `#product-edit-distributor-list` |
| button | รีเซ็ต | `getByRole('button', { name: 'รีเซ็ต' })` |
| button | บันทึก | `getByRole('button', { name: 'บันทึก' })` |