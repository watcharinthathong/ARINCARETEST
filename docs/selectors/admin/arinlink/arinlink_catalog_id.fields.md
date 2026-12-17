# https://admin-stg.arincare.com/arinlink/catalog/3850
เก็บเมื่อ 17/12/2569 14:30:41 · 18 element

| element | label/text | selector แนะนำ |
|---|---|---|
| input:text | ชื่อสินค้า | `.form-group:has(label:text-is("ชื่อสินค้า")) input` |
| input:text | รหัสสินค้า | `.form-group:has(label:text-is("รหัสสินค้า")) input` |
| input:text | รหัสสินค้าภายในบริษัท | `.form-group:has(label:text-is("รหัสสินค้าภายในบริษัท")) input` |
| input:checkbox | [object Object] | `tbody tr:nth-child(1) input[type="checkbox"] (แถวตาราง — เปลี่ยนเลขแถว/ใช้ tr:has-text())` |
| input:number | ราคา | `[placeholder="ราคา"]` |
| input:checkbox | สำเนาบัตรประชาชน | `getByLabel('สำเนาบัตรประชาชน')` |
| input:checkbox | สำเนาทะเบียนบ้าน | `getByLabel('สำเนาทะเบียนบ้าน')` |
| input:checkbox | ใบทะเบียนพาณิชย์ | `getByLabel('ใบทะเบียนพาณิชย์')` |
| input:checkbox | ใบทะเบียนภาษีมูลค่าเพิ่ม (ภพ 20) | `getByLabel('ใบทะเบียนภาษีมูลค่าเพิ่ม (ภพ 20)')` |
| input:checkbox | ใบอนุญาตขายยาแผนปัจจุบัน (ขย ๕) | `getByLabel('ใบอนุญาตขายยาแผนปัจจุบัน (ขย ๕)')` |
| input:checkbox | ใบอนุญาตผู้ประกอบวิชาชีพเภสัชกรรม | `getByLabel('ใบอนุญาตผู้ประกอบวิชาชีพเภสัชกรรม')` |
| input:checkbox | สมุดบัญชี | `getByLabel('สมุดบัญชี')` |
| button | เพิ่มรูปภาพ | `getByRole('button', { name: 'เพิ่มรูปภาพ' })` |
| input:number | ลำดับในการแสดงสินค้าบน Marketplace (1 - แสดงก่อน,  | `.form-group:has(label:text-is("ลำดับในการแสดงสินค้าบน Marketplace (1 - แสดงก่อน, ")) input` |
| input:checkbox | เปิดใช้งานแสดงสินค้าชิ้นนี้บนแคตตาล็อกทันที | `getByLabel('เปิดใช้งานแสดงสินค้าชิ้นนี้บนแคตตาล็อกทันที')` |
| input:text | หมายเหตุ | `.form-group:has(label:text-is("หมายเหตุ")) input` |
| a | ย้อนกลับ | `getByRole('link', { name: 'ย้อนกลับ' })` |
| button | บันทึก | `getByRole('button', { name: 'บันทึก' })` |