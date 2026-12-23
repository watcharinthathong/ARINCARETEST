# https://admin-stg.arincare.com/products/request-product/78
เก็บเมื่อ 17/12/2569 14:51:34 · 16 element

| element | label/text | selector แนะนำ |
|---|---|---|
| input:text | ชื่อการค้า (ENG) | `.form-group:has(label:text-is("ชื่อการค้า (ENG)")) input` |
| input:text | ชื่อการค้า (ไทย) | `.form-group:has(label:text-is("ชื่อการค้า (ไทย)")) input` |
| input:text | เลขทะเบียนยา | `.form-group:has(label:text-is("เลขทะเบียนยา")) input` |
| input:radio | ใช่ | `#is_medicine` |
| input:radio | ไม่ใช่ | `#not_medicine` |
| input:search | ส่วนประกอบตัวยา | `#searchIngredients` |
| button | เพิ่ม | `getByRole('button', { name: 'เพิ่ม' })` |
| input:text | ส่วนประกอบตัวยา | `.form-group:has(label:text-is("ส่วนประกอบตัวยา")) input` |
| button | ลบ | `getByRole('button', { name: 'ลบ' })` |
| input:text | วิธีการรับประทาน / การใช้ยา | `.form-group:has(label:text-is("วิธีการรับประทาน / การใช้ยา")) input` |
| input:text | สรรพคุณ / ข้อบ่งใช้ | `.form-group:has(label:text-is("สรรพคุณ / ข้อบ่งใช้")) input` |
| input:text | คำอธิบายเพิ่มเติม | `.form-group:has(label:text-is("คำอธิบายเพิ่มเติม")) input` |
| a | ย้อนกลับ | `getByRole('link', { name: 'ย้อนกลับ' })` |
| button | Reject | `getByRole('button', { name: 'Reject' })` |
| button | Accept | `getByRole('button', { name: 'Accept' })` |
| button | Save | `getByRole('button', { name: 'Save' })` |