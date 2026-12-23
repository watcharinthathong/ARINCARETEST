# https://app-stg.arincare.com/companies/reports/sales?report=customers
เก็บเมื่อ 17/12/2569 13:39:56 · 6 element

| element | label/text | selector แนะนำ |
|---|---|---|
| select | รายงาน | `.form-group:has(label:text-is("รายงาน")) select` |
| button | ดูรายงาน | `getByRole('button', { name: 'ดูรายงาน' })` |
| button | บันทึกเป็น Excel | `getByRole('button', { name: 'บันทึกเป็น Excel' })` |
| button | พิมพ์รายงาน | `getByRole('button', { name: 'พิมพ์รายงาน' })` |
| a | C00001 | `getByRole('link', { name: 'C00001' })` |
| select | จำนวนข้อมูลต่อหน้า | `.form-group:has(label:text-is("จำนวนข้อมูลต่อหน้า")) select` |