# https://admin-stg.arincare.com/arinlink/order-management/order?page=1
เก็บเมื่อ 17/12/2569 14:30:27 · 17 element

| element | label/text | selector แนะนำ |
|---|---|---|
| input:text | ค้นหา Order No./ Buyer | `[placeholder="ค้นหา Order No./ Buyer"]` |
| button | ค้นหา | `getByRole('button', { name: 'ค้นหา' })` |
| button | ล้างการเลือกสินค้า | `getByRole('button', { name: '×' })` |
| select | สถานะการชำระเงิน | `.form-group:has(label:text-is("สถานะการชำระเงิน")) select` |
| input:date | ออเดอร์ตั้งแต่วันที่ | `.form-group:has(label:text-is("ออเดอร์ตั้งแต่วันที่")) input` |
| input:date | ออเดอร์ถึงวันที่ | `.form-group:has(label:text-is("ออเดอร์ถึงวันที่")) input` |
| select | ประเภทของออเดอร์ | `.form-group:has(label:text-is("ประเภทของออเดอร์")) select` |
| select | Sale Zone | `.form-group:has(label:text-is("Sale Zone")) select` |
| select | Seller | `.form-group:has(label:text-is("Seller")) select` |
| a | รายการตะกร้า | `getByRole('link', { name: 'รายการตะกร้า' })` |
| a | ดูรายการยอดขาย | `getByRole('link', { name: 'ดูรายการยอดขาย' })` |
| a | คำนวณยอดขาย | `getByRole('link', { name: 'คำนวณยอดขาย' })` |
| a | ทำใบเสนอราคา | `getByRole('link', { name: 'ทำใบเสนอราคา' })` |
| a | รายงานออเดอร์ | `getByRole('link', { name: 'รายงานออเดอร์' })` |
| select |  | `select:has(option:text-is("#1 order-management (stacked) (14:30:25)"))` |
| button | × | `getByRole('button', { name: '×' })` |
| a |  | `a (ซ้ำ/ไม่มี attr เฉพาะ — ใช้ .nth() หรือดู .aria.yml)` |