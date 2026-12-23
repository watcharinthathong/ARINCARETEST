# https://app-stg.arincare.com/companies/reports/sales?report=abbSalesSummary
เก็บเมื่อ 17/12/2569 13:40:12 · 9 element

| element | label/text | selector แนะนำ |
|---|---|---|
| select | รายงาน | `.form-group:has(label:text-is("รายงาน")) select` |
| select | สาขา | `.form-group:has(label:text-is("สาขา")) select` |
| input:text | จาก | `#dp1797489610220` |
| input:text | ถึง | `#dp1797489610221` |
| select | สถานะ | `.form-group:has(label:text-is("สถานะ")) select` |
| button | ดูรายงาน | `#search-btn` |
| button | บันทึกเป็น Excel | `getByRole('button', { name: 'บันทึกเป็น Excel' })` |
| button | พิมพ์รายงาน | `getByRole('button', { name: 'พิมพ์รายงาน' })` |
| select | จำนวนข้อมูลต่อหน้า | `.form-group:has(label:text-is("จำนวนข้อมูลต่อหน้า")) select` |