# https://admin-stg.arincare.com/companies/1/edit?tab=general
เก็บเมื่อ 17/12/2569 14:50:59 · 23 element

| element | label/text | selector แนะนำ |
|---|---|---|
| a | ข้อมูลทั่วไป | `getByRole('link', { name: 'ข้อมูลทั่วไป' })` |
| a | การขาย | `getByRole('link', { name: 'การขาย' })` |
| a | เอกสารยืนยัน | `getByRole('link', { name: 'เอกสารยืนยัน' })` |
| a | สาขา | `getByRole('link', { name: 'สาขา' })` |
| a | ข้อมูล Subscription | `getByRole('link', { name: 'ข้อมูล Subscription' })` |
| a | Line Account | `getByRole('link', { name: 'Line Account' })` |
| button | เปลี่ยนรูปภาพ | `getByRole('button', { name: 'เปลี่ยนรูปภาพ' })` |
| input:text | ชื่อบริษัท * | `#input-name` |
| input:text | เลขประจำตัวผู้เสียภาษี | `#input-tax_id` |
| input:text | ชื่อผู้เสียภาษี (ถ้ามี) | `#input-billing_name` |
| input:text | หมายเลขโทรศัพท์ | `#input-phone_number` |
| input:text | ARC ID (ถ้ามี) * | `#input-arc_reference_code` |
| input:text | เลขที่ใบอนุญาตขายยาหรือประกอบโรคศิลป์ | `#input-license_number` |
| select | สามารถเข้าร่วมโครงการ IQVIA research | `#input-iqvia-tab` |
| button | เพิ่ม | `getByRole('button', { name: 'เพิ่ม' })` |
| input:text | ชื่อสถานที่: | `#address-name` |
| textarea | ที่อยู่ 1: | `#address-address1` |
| textarea | ที่อยู่ 2: | `#address-address2` |
| select | จังหวัด: | `#xaddress-province_id` |
| select | อำเภอ: | `#xaddress-city_id` |
| select | ตำบล: | `#xaddress-district_id` |
| input:text | รหัสไปรษณีย์: | `#xaddress-zipcode` |
| button | บันทึก | `getByRole('button', { name: 'บันทึก' })` |