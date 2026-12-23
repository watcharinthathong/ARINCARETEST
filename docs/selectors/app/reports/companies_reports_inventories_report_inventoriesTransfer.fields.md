# https://app-stg.arincare.com/companies/reports/inventories?report=inventoriesTransfer
เก็บเมื่อ 17/12/2569 13:41:14 · 9 element

| element | label/text | selector แนะนำ |
|---|---|---|
| select | รายงาน | `.form-group:has(label:text-is("รายงาน")) select` |
| select | จากสาขา | `.form-group:has(label:text-is("จากสาขา")) select` |
| select | ถึงสาขา | `.form-group:has(label:text-is("ถึงสาขา")) select` |
| input:text | จากวันที่ | `#dp1797489672307` |
| input:text | ถึงวันที่ | `#dp1797489672308` |
| button | ดูรายงาน | `getByRole('button', { name: 'ดูรายงาน' })` |
| button | บันทึกเป็น Excel | `getByRole('button', { name: 'บันทึกเป็น Excel' })` |
| button | พิมพ์รายงาน | `getByRole('button', { name: 'พิมพ์รายงาน' })` |
| select | จำนวนข้อมูลต่อหน้า | `.form-group:has(label:text-is("จำนวนข้อมูลต่อหน้า")) select` |