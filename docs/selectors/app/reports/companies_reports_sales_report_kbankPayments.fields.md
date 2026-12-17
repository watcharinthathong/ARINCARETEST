# https://app-stg.arincare.com/companies/reports/sales?report=kbankPayments
เก็บเมื่อ 17/12/2569 13:40:21 · 7 element

| element | label/text | selector แนะนำ |
|---|---|---|
| select | รายงาน | `.form-group:has(label:text-is("รายงาน")) select` |
| select | Merchant ID | `.form-group:has(label:text-is("Merchant ID")) select` |
| select | สถานะ | `.form-group:has(label:text-is("สถานะ")) select` |
| input:text | จาก | `#dp1797489619052` |
| input:text | ถึง | `#dp1797489619053` |
| button | ดูรายงาน | `getByRole('button', { name: 'ดูรายงาน' })` |
| select | จำนวนข้อมูลต่อหน้า | `.form-group:has(label:text-is("จำนวนข้อมูลต่อหน้า")) select` |