# https://admin-stg.arincare.com/users/1709/edit
เก็บเมื่อ 17/12/2569 14:50:31 · 21 element

| element | label/text | selector แนะนำ |
|---|---|---|
| input:text | อีเมล * | `#email` |
| input:text | ชื่อ * | `#first_name` |
| input:text | นามสกุล * | `#last_name` |
| input:checkbox | รับข่าวสารจาก arincare | `#newsletter` |
| button | บันทึก | `getByRole('button', { name: 'บันทึก' })` |
| a | ยกเลิก | `getByRole('link', { name: 'ยกเลิก' })` |
| input:password | รหัสผ่าน | `#password` |
| input:password | ยืนยันรหัสผ่าน | `#password_confirmation` |
| button | บันทึก | `getByRole('button', { name: 'บันทึก' })` |
| a | ยกเลิก | `getByRole('link', { name: 'ยกเลิก' })` |
| button | สร้างบริษัทใหม่ | `getByRole('button', { name: 'สร้างบริษัทใหม่' })` |
| button | เพิ่มเป็นพนักงานในบริษัทที่มีอยู่แล้ว | `getByRole('button', { name: 'เพิ่มเป็นพนักงานในบริษัทที่มีอยู่แล้ว' })` |
| a | 4 / Arincare Pharmacy | `getByRole('link', { name: '4 | Arincare Pharmacy' })` |
| button | ถอดถอน | `getByRole('button', { name: 'ถอดถอน' })` |
| input:text | วันเกิด | `#DATE_OF_BIRTH` |
| button | [ไอคอน icon-calendar] | `button:has(i.icon-calendar)` |
| input:text | เลขประจำตัวประชาชน | `#CITIZEN_ID` |
| input:text | หมายเลขโทรศัพท์ | `#PHONE_NO` |
| input:text | LINE ID | `#LINE_ID` |
| button | บันทึก | `getByRole('button', { name: 'บันทึก' })` |
| a | ยกเลิก | `getByRole('link', { name: 'ยกเลิก' })` |