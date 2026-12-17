# https://app-stg.arincare.com/companies/reports/inventories?report=goodsReceipts
เก็บเมื่อ 17/12/2569 13:41:06 · 10 element

| element | label/text | selector แนะนำ |
|---|---|---|
| select | รายงาน | `.form-group:has(label:text-is("รายงาน")) select` |
| select | สาขา | `.form-group:has(label:text-is("สาขา")) select` |
| select | รวมล็อตสินค้าจำลอง | `.form-group:has(label:text-is("รวมล็อตสินค้าจำลอง")) select` |
| input:text | จาก | `#dp1797489663650` |
| input:text | ถึง | `#dp1797489663651` |
| button | ดูรายงาน | `getByRole('button', { name: 'ดูรายงาน' })` |
| button | บันทึกเป็น Excel | `getByRole('button', { name: 'บันทึกเป็น Excel' })` |
| button | พิมพ์รายงาน | `getByRole('button', { name: 'พิมพ์รายงาน' })` |
| input:checkbox | แสดงเฉพาะการรับสินค้าที่ระบุเจ้าหนี้ | `getByLabel('แสดงเฉพาะการรับสินค้าที่ระบุเจ้าหนี้')` |
| select | จำนวนข้อมูลต่อหน้า | `.form-group:has(label:text-is("จำนวนข้อมูลต่อหน้า")) select` |