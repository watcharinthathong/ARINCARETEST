# https://admin-stg.arincare.com/arinlink/order-management/report?page=1
เก็บเมื่อ 17/12/2569 14:30:35 · 12 element

| element | label/text | selector แนะนำ |
|---|---|---|
| input:text | ARC ID | `.form-group:has(label:text-is("ARC ID")) input` |
| input:text | Sale Zone | `.form-group:has(label:text-is("Sale Zone")) input` |
| select | ประเภทของตะกร้า | `.form-group:has(label:text-is("ประเภทของตะกร้า")) select` |
| input:text | seller | `.form-group:has(label:text-is("seller")) input` |
| input:date | ออเดอร์ตั้งแต่วันที่ | `.form-group:has(label:text-is("ออเดอร์ตั้งแต่วันที่")) input` |
| input:date | ออเดอร์ถึงวันที่ | `.form-group:has(label:text-is("ออเดอร์ถึงวันที่")) input` |
| button | ค้นหา | `getByRole('button', { name: 'ค้นหา' })` |
| a | รายการตะกร้า | `getByRole('link', { name: 'รายการตะกร้า' })` |
| a | รายการออเดอร์ | `getByRole('link', { name: 'รายการออเดอร์' })` |
| a | ดูรายการยอดขาย | `getByRole('link', { name: 'ดูรายการยอดขาย' })` |
| a | คำนวณยอดขาย | `getByRole('link', { name: 'คำนวณยอดขาย' })` |
| a | ทำใบเสนอราคา | `getByRole('link', { name: 'ทำใบเสนอราคา' })` |