# https://app-stg.arincare.com/companies/reports/sales?report=taxInvoiceSummary
เก็บเมื่อ 17/12/2569 13:40:09 · 10 element

| element | label/text | selector แนะนำ |
|---|---|---|
| select | รายงาน | `.form-group:has(label:text-is("รายงาน")) select` |
| select | สาขา | `.form-group:has(label:text-is("สาขา")) select` |
| input:checkbox | รวมทุกสาขาที่ใช้เลขผู้เสียภาษีเดียวกัน | `getByLabel('รวมทุกสาขาที่ใช้เลขผู้เสียภาษีเดียวกัน')` |
| input:text | จาก | `#dp1797489607317` |
| input:text | ถึง | `#dp1797489607318` |
| select | สถานะ | `.form-group:has(label:text-is("สถานะ")) select` |
| button | ดูรายงาน | `#search-btn` |
| button | บันทึกเป็น Excel | `getByRole('button', { name: 'บันทึกเป็น Excel' })` |
| button | พิมพ์รายงาน | `getByRole('button', { name: 'พิมพ์รายงาน' })` |
| select | จำนวนข้อมูลต่อหน้า | `.form-group:has(label:text-is("จำนวนข้อมูลต่อหน้า")) select` |