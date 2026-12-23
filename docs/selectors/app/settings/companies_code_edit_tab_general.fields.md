# https://app-stg.arincare.com/companies/Rms1aiDKlL/edit?tab=general
เก็บเมื่อ 17/12/2569 13:55:54 · 23 element

| element | label/text | selector แนะนำ |
|---|---|---|
| a | ข้อมูลทั่วไป | `getByRole('link', { name: 'ข้อมูลทั่วไป' })` |
| a | การขาย | `getByRole('link', { name: 'การขาย' })` |
| a | ใบกำกับภาษี | `getByRole('link', { name: 'ใบกำกับภาษี' })` |
| a | เอกสารยืนยัน | `getByRole('link', { name: 'เอกสารยืนยัน' })` |
| a | Dashboard Widgets | `getByRole('link', { name: 'Dashboard Widgets' })` |
| a | ฉลากยา | `getByRole('link', { name: 'ฉลากยา' })` |
| button | เปลี่ยนรูปภาพ | `getByRole('button', { name: 'เปลี่ยนรูปภาพ' })` |
| input:text | ชื่อบริษัท * | `#input-name` |
| input:text | เลขประจำตัวผู้เสียภาษี | `#input-tax_id` |
| input:text | หมายเลขโทรศัพท์ | `#input-phone_number` |
| input:text | หมายเลขอ้างอิง * | `#input-reference_code` |
| input:text | เลขที่ใบอนุญาตขายยาหรือประกอบโรคศิลป์ | `#input-license_number` |
| input:text | ชื่อสถานที่: | `#address-name` |
| textarea | ที่อยู่ 1: | `#address-address1` |
| textarea | ที่อยู่ 2: | `#address-address2` |
| select | จังหวัด: | `#xaddress-province_id` |
| select | อำเภอ: | `#xaddress-city_id` |
| select | ตำบล: | `#xaddress-district_id` |
| input:text | รหัสไปรษณีย์: | `#xaddress-zipcode` |
| button | บันทึก | `getByRole('button', { name: 'บันทึก' })` |
| button | ลบโลโก้ | `getByRole('button', { name: 'ลบโลโก้' })` |
| input:checkbox | ไม่พิมพ์วันหมดอายุบนฉลากยา | `getByLabel('ไม่พิมพ์วันหมดอายุบนฉลากยา')` |
| button | บันทึก | `getByRole('button', { name: 'บันทึก' })` |