# https://app-stg.arincare.com/companies/reports/inventories?report=bestseller
เก็บเมื่อ 17/12/2569 13:41:21 · 14 element

| element | label/text | selector แนะนำ |
|---|---|---|
| select | รายงาน | `.form-group:has(label:text-is("รายงาน")) select` |
| select | สาขา | `.form-group:has(label:text-is("สาขา")) select` |
| input:text | จาก | `#dp1797489678851` |
| input:text | ถึง | `#dp1797489678852` |
| select | ประเภทสินค้า | `.form-group:has(label:text-is("ประเภทสินค้า")) select` |
| select | กลุ่มสินค้า 1 | `.form-group:has(label:text-is("กลุ่มสินค้า 1")) select` |
| select | กลุ่มสินค้า 2 | `.form-group:has(label:text-is("กลุ่มสินค้า 2")) select` |
| select | กลุ่มสินค้า 3 | `.form-group:has(label:text-is("กลุ่มสินค้า 3")) select` |
| select | กลุ่มสินค้า 4 | `.form-group:has(label:text-is("กลุ่มสินค้า 4")) select` |
| button | ดูรายงาน | `getByRole('button', { name: 'ดูรายงาน' })` |
| button | บันทึกเป็น Excel | `getByRole('button', { name: 'บันทึกเป็น Excel' })` |
| button | พิมพ์รายงาน | `getByRole('button', { name: 'พิมพ์รายงาน' })` |
| select | จำนวนข้อมูลต่อหน้า | `.form-group:has(label:text-is("จำนวนข้อมูลต่อหน้า")) select` |
| select |  | `select:has(option:text-is("#1 inventories (stacked) (13:41:18)"))` |