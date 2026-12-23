# https://app-stg.arincare.com/companies/suppliers/14138/edit
เก็บเมื่อ 17/12/2569 14:25:09 · 18 element

| element | label/text | selector แนะนำ |
|---|---|---|
| input:text | ชื่อเจ้าหนี้: | `#input-name` |
| input:text | ชื่อผู้ติดต่อ: | `#input-contact_name` |
| input:email | อีเมล์: | `#input-email` |
| input:text | เบอร์ติดต่อ: | `#input-phone_number` |
| input:text | เบอร์มือถือ: | `#input-mobile_number` |
| input:text | หมายเลข FAX: | `#input-fax_number` |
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