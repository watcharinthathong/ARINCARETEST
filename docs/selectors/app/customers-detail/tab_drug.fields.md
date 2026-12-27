# https://app-stg.arincare.com/companies/customers
เก็บเมื่อ 27/12/2569 11:54:07 · 34 element

| element | label/text | selector แนะนำ |
|---|---|---|
| input:text | ค้นหาโดย รหัสลูกค้า, ชื่อ, เบอร์ติดต่อ | `#customer_search` |
| input:button | ค้นหา | `#button-customer_search` |
| select |  | `#customer_search_results` |
| select | คำนำหน้า: | `#title` |
| input:text | ชื่อจริง: | `#first_name` |
| input:text | นามสกุล: | `#last_name` |
| input:text | ชื่อบริษัท: | `#company_name` |
| input:text | ชื่อผู้ติดต่อสำหรับบริษัท: | `#contact_name` |
| input:text | เลขประจำตัวผู้เสียภาษี | `#tax_id` |
| input:text | อาชีพ: | `#occupation` |
| input:text | มือถือ / เบอร์หลัก: | `#mobile_number` |
| input:text | เบอร์โทรศัพท์: | `#phone_number` |
| input:text | หมายเลข FAX: | `#fax_number` |
| input:email | อีเมล์ | `#email` |
| input:text | Website | `#website` |
| input:text | เลขที่บัตรประจำตัวประชาชน | `#citizen_id` |
| select | สัญชาติ: | `#nationality` |
| input:text | *วันเกิด: | `#birth_date` |
| input:text | อายุ: | `#age` |
| select | * เพศ: | `#sex` |
| select | หมู่เลือด: | `#blood_type` |
| a | ที่อยู่ | `getByRole('link', { name: 'ที่อยู่' })` |
| a | ราคาขาย | `getByRole('link', { name: 'ราคาขาย' })` |
| a | ข้อมูลทางยา | `getByRole('link', { name: 'ข้อมูลทางยา' })` |
| a | ประวัติการซื้อ | `getByRole('link', { name: 'ประวัติการซื้อ' })` |
| a | หมายเหตุ | `getByRole('link', { name: 'หมายเหตุ' })` |
| input:text | อาการแพ้ยาโดยชื่อสินค้า: | `#input_allergic_to_products` |
| select |  | `#allergic_to_products` |
| input:text | อาการแพ้จากชื่อสามัญทางยา Generic Names: | `#input_allergic_to_ingredients` |
| select |  | `#allergic_to_ingredients` |
| input:text | โรคประจำตัว: | `#input_diseases` |
| select |  | `#diseases` |
| button | × | `getByRole('button', { name: '×' })` |
| a |  | `a (ซ้ำ/ไม่มี attr เฉพาะ — ใช้ .nth() หรือดู .aria.yml)` |