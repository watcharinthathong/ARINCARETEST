# https://pos-stg.arincare.com/
เก็บเมื่อ 17/12/2569 15:22:46 · 24 element

| element | label/text | selector แนะนำ |
|---|---|---|
| input:text | ค้นหาสินค้า (ctrl + Q) | `[placeholder="ค้นหาสินค้า (ctrl + Q)"]` |
| button | [ไอคอน fa-search] | `button:has(i.fa-search)` |
| input:checkbox | ค้นหาจากสินค้าทั้งหมด | `getByLabel('ค้นหาจากสินค้าทั้งหมด')` |
| button | รายการบิล | `getByRole('button', { name: 'รายการบิล' })` |
| button | บริการอื่นๆ / | `getByRole('button', { name: 'บริการอื่นๆ |' })` |
| input:text | ค้นหาลูกค้าสมาชิก (ctrl + M) | `[placeholder="ค้นหาลูกค้าสมาชิก (ctrl + M)"]` |
| button | สมัครสมาชิกใหม่ | `getByRole('button', { name: 'สมัครสมาชิกใหม่' })` |
| button | ชำระเงิน | `getByRole('button', { name: 'ชำระเงิน' })` |
| button | Close | `getByRole('button', { name: '×' })` |
| input:text | * ชื่อบริษัท: | `input[name="company_name"]` |
| input:text | * เลขประจำตัวผู้เสียภาษี: | `input[name="tax_id"]` |
| input:text | * ผู้ติดต่อ: | `input[name="contact_name"]` |
| input:text | เบอร์ติดต่อ: | `input[name="phone_number"]` |
| input:text | * เบอร์โทรศัพท์มือถือ: | `input[name="mobile_number"]` |
| input:email | อีเมล: | `input[name="email"]` |
| input:text | ชื่อสถานที่: | `input[name="location_name"]` |
| select | * จังหวัด: | `select[name="province_id"]` |
| textarea | * ที่อยู่ 1: | `textarea[name="address1"]` |
| select | * อำเภอ/เขต: | `select[name="city_id"]` |
| textarea | ที่อยู่ 2: | `textarea[name="address2"]` |
| select | * ตำบล/แขวง: | `select[name="district_id"]` |
| input:text | * รหัสไปรษณีย์: | `input[name="zipcode"]` |
| button | ยกเลิก | `getByRole('button', { name: 'ยกเลิก' })` |
| button | บันทึก | `getByRole('button', { name: 'บันทึก' })` |