# https://app-stg.arincare.com/companies/reports/inventories?report=productsExpiry
เก็บเมื่อ 17/12/2569 13:40:43 · 13 element

| element | label/text | selector แนะนำ |
|---|---|---|
| select | รายงาน | `.form-group:has(label:text-is("รายงาน")) select` |
| select | สาขา | `.form-group:has(label:text-is("สาขา")) select` |
| select | เหลืออีก | `.form-group:has(label:text-is("เหลืออีก")) select` |
| input:checkbox | รวมรายการสินค้าที่หมดอายุแล้วในรายงาน | `getByLabel('รวมรายการสินค้าที่หมดอายุแล้วในรายงาน')` |
| select | ประเภทสินค้า | `.form-group:has(label:text-is("ประเภทสินค้า")) select` |
| select | กลุ่มสินค้า 1 | `.form-group:has(label:text-is("กลุ่มสินค้า 1")) select` |
| select | กลุ่มสินค้า 2 | `.form-group:has(label:text-is("กลุ่มสินค้า 2")) select` |
| select | กลุ่มสินค้า 3 | `.form-group:has(label:text-is("กลุ่มสินค้า 3")) select` |
| select | กลุ่มสินค้า 4 | `.form-group:has(label:text-is("กลุ่มสินค้า 4")) select` |
| button | ดูรายงาน | `getByRole('button', { name: 'ดูรายงาน' })` |
| button | บันทึกเป็น Excel | `getByRole('button', { name: 'บันทึกเป็น Excel' })` |
| button | พิมพ์รายงาน | `getByRole('button', { name: 'พิมพ์รายงาน' })` |
| select | จำนวนข้อมูลต่อหน้า | `.form-group:has(label:text-is("จำนวนข้อมูลต่อหน้า")) select` |