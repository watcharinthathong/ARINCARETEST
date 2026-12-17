# https://app-stg.arincare.com/companies/customers
เก็บเมื่อ 17/12/2569 13:35:10 · 36 element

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
| input:text | ชื่อสถานที่: | `#address-name` |
| textarea | ที่อยู่ 1: | `#address-address1` |
| textarea | ที่อยู่ 2: | `#address-address2` |
| button | กรุงเทพมหานคร | `getByRole('button', { name: 'กรุงเทพมหานคร' })` |
| select | จังหวัด: | `#address-province_id` |
| button | เขตพระนคร | `getByRole('button', { name: 'เขตพระนคร' })` |
| select | อำเภอ: | `#address-city_id` |
| button | พระบรมมหาราชวัง | `getByRole('button', { name: 'พระบรมมหาราชวัง' })` |
| select | ตำบล: | `#address-district_id` |
| input:text | รหัสไปรษณี: | `#address-zipcode` |