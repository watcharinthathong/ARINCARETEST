# https://app-stg.arincare.com/companies/employees/create
เก็บเมื่อ 17/12/2569 13:56:17 · 33 element

| element | label/text | selector แนะนำ |
|---|---|---|
| select | คำนำหน้า: | `#input-title` |
| input:text | * ชื่อ: | `#input-first_name` |
| input:radio | เป็นเภสัช | `input[name="is_pharmacist"][value="1"]` |
| input:radio | ผู้ช่วยเภสัช | `input[name="is_pharmacist"][value="0"]` |
| input:text | เลขที่ใบประกอบวิชาชีพ: | `#input-license_number` |
| select | * ตำแหน่ง: | `select[name="company_role_id"]` |
| input:text | * นามสกุล: | `#input-last_name` |
| input:text | เลขที่บัตรประชาชน / พาสปอร์ต: | `#input-identification_number` |
| input:text | เบอร์โทรศัพท์บ้าน: | `#input-phone_number` |
| input:text | เบอร์โทรศัพท์มือถือ: | `#input-mobile_number` |
| input:email | อีเมล์: | `#input-email` |
| input:text | * รหัสพนักงาน(สำหรับ POS): | `#input-reference_code` |
| input:password | * รหัสผ่านเพื่อเข้าใช้ POS: | `#input-password` |
| input:password | * ยินยันรหัสผ่าน: | `#input-password_confirmation` |
| select |  | `#branch_employees_1769` |
| select |  | `#branch_employees_1770` |
| select | สามารถดูสรุปยอดขายรายวันจากหน้า POS ได้ | `#can_view_daily_pos_sales` |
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
| a | ยกเลิก | `getByRole('link', { name: 'ยกเลิก' })` |
| button | บันทึก | `getByRole('button', { name: 'บันทึก' })` |
| input:text | อีเมล์ | `[placeholder="อีเมล์"]` |
| input:submit | เชิญเข้าร่วม | `getByRole('button', { name: 'เชิญเข้าร่วม' })` |
| input:email | อีเมล์ | `[placeholder="อีเมล์"]` |
| input:submit | เชิญเข้าร่วม | `getByRole('button', { name: 'เชิญเข้าร่วม' })` |