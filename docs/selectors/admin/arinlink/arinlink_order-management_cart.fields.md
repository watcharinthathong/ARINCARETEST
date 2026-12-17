# https://admin-stg.arincare.com/arinlink/order-management/cart?page=1
เก็บเมื่อ 17/12/2569 14:30:33 · 16 element

| element | label/text | selector แนะนำ |
|---|---|---|
| input:text | ค้นหา Cart No./ Buyer | `[placeholder="ค้นหา Cart No./ Buyer"]` |
| button | ค้นหา | `getByRole('button', { name: 'ค้นหา' })` |
| button | ล้างการเลือกสินค้า | `getByRole('button', { name: '×' })` |
| select | สถานะการชำระเงิน | `.form-group:has(label:text-is("สถานะการชำระเงิน")) select` |
| input:date | ชำระเงินตั้งแต่วันที่ | `.form-group:has(label:text-is("ชำระเงินตั้งแต่วันที่")) input` |
| input:date | ชำระเงินถึงวันที่ | `.form-group:has(label:text-is("ชำระเงินถึงวันที่")) input` |
| select | ประเภทการชำระ | `.form-group:has(label:text-is("ประเภทการชำระ")) select` |
| select | ประเภทของตระกร้า | `.form-group:has(label:text-is("ประเภทของตระกร้า")) select` |
| select | Sale Zone | `.form-group:has(label:text-is("Sale Zone")) select` |
| a | รายการออเดอร์ | `getByRole('link', { name: 'รายการออเดอร์' })` |
| a | ดูรายการยอดขาย | `getByRole('link', { name: 'ดูรายการยอดขาย' })` |
| a | คำนวณยอดขาย | `getByRole('link', { name: 'คำนวณยอดขาย' })` |
| a | ทำใบเสนอราคา | `getByRole('link', { name: 'ทำใบเสนอราคา' })` |
| a | รายงานออเดอร์ | `getByRole('link', { name: 'รายงานออเดอร์' })` |
| button | × | `getByRole('button', { name: '×' })` |
| a |  | `a (ซ้ำ/ไม่มี attr เฉพาะ — ใช้ .nth() หรือดู .aria.yml)` |