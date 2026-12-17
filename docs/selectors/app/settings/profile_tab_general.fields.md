# https://app-stg.arincare.com/profile?tab=general
เก็บเมื่อ 17/12/2569 13:57:02 · 9 element

| element | label/text | selector แนะนำ |
|---|---|---|
| a | ข้อมูลทั่วไป | `getByRole('link', { name: 'ข้อมูลทั่วไป' })` |
| a | เมนูที่ใช้บ่อย | `getByRole('link', { name: 'เมนูที่ใช้บ่อย' })` |
| button | เปลี่ยนรูปภาพ | `getByRole('button', { name: 'เปลี่ยนรูปภาพ' })` |
| input:text | ชื่อ * | `[placeholder="ชื่อ"]` |
| input:text | นามสกุล * | `[placeholder="นามสกุล"]` |
| input:password | รหัสผ่าน * | `[placeholder="รหัสผ่าน"]` |
| input:password | รหัสผ่านใหม่ * | `[placeholder="รหัสผ่านใหม่"]` |
| input:password | ยืนยันรหัสผ่านใหม่ * | `[placeholder="ยืนยันรหัสผ่านใหม่"]` |
| button | บันทึก | `getByRole('button', { name: 'บันทึก' })` |