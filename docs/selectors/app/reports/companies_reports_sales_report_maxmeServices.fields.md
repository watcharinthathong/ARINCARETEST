# https://app-stg.arincare.com/companies/reports/sales?report=maxmeServices
เก็บเมื่อ 17/12/2569 13:40:35 · 8 element

| element | label/text | selector แนะนำ |
|---|---|---|
| select | รายงาน | `.form-group:has(label:text-is("รายงาน")) select` |
| select | สาขา | `.form-group:has(label:text-is("สาขา")) select` |
| input:text | จาก | `#dp1797489633230` |
| input:text | ถึง | `#dp1797489633231` |
| button | ดูรายงาน | `getByRole('button', { name: 'ดูรายงาน' })` |
| select | ขนาดตัวอักษร | `.form-group:has(label:text-is("ขนาดตัวอักษร")) select` |
| button | บันทึกเป็น Excel | `getByRole('button', { name: 'บันทึกเป็น Excel' })` |
| select | จำนวนข้อมูลต่อหน้า | `.form-group:has(label:text-is("จำนวนข้อมูลต่อหน้า")) select` |