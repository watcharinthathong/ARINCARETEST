# https://app-stg.arincare.com/companies/reports/inventories?report=goodsReceiptDetails
เก็บเมื่อ 17/12/2569 13:41:08 · 10 element

| element | label/text | selector แนะนำ |
|---|---|---|
| select | รายงาน | `.form-group:has(label:text-is("รายงาน")) select` |
| select | สาขา | `.form-group:has(label:text-is("สาขา")) select` |
| input:text | จาก | `#dp1797489666451` |
| input:text | ถึง | `#dp1797489666452` |
| button | ดูรายงาน | `getByRole('button', { name: 'ดูรายงาน' })` |
| select | ขนาดตัวอักษร | `.form-group:has(label:text-is("ขนาดตัวอักษร")) select` |
| button | บันทึกเป็น Excel | `getByRole('button', { name: 'บันทึกเป็น Excel' })` |
| button | พิมพ์รายงาน | `getByRole('button', { name: 'พิมพ์รายงาน' })` |
| input:checkbox | แสดงเฉพาะการรับสินค้าที่ระบุเจ้าหนี้ | `getByLabel('แสดงเฉพาะการรับสินค้าที่ระบุเจ้าหนี้')` |
| select | จำนวนข้อมูลต่อหน้า | `.form-group:has(label:text-is("จำนวนข้อมูลต่อหน้า")) select` |