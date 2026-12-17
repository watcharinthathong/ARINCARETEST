# https://app-stg.arincare.com/companies/reports/inventories?report=noMovement
เก็บเมื่อ 17/12/2569 13:40:52 · 7 element

| element | label/text | selector แนะนำ |
|---|---|---|
| select | รายงาน | `.form-group:has(label:text-is("รายงาน")) select` |
| select | สาขา | `.form-group:has(label:text-is("สาขา")) select` |
| select | ระยะเวลา | `.form-group:has(label:text-is("ระยะเวลา")) select` |
| button | ดูรายงาน | `getByRole('button', { name: 'ดูรายงาน' })` |
| button | บันทึกเป็น Excel | `getByRole('button', { name: 'บันทึกเป็น Excel' })` |
| button | พิมพ์รายงาน | `getByRole('button', { name: 'พิมพ์รายงาน' })` |
| select | จำนวนข้อมูลต่อหน้า | `.form-group:has(label:text-is("จำนวนข้อมูลต่อหน้า")) select` |