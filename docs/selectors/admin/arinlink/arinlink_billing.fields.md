# https://admin-stg.arincare.com/arinlink/billing
เก็บเมื่อ 17/12/2569 14:30:51 · 5 element

| element | label/text | selector แนะนำ |
|---|---|---|
| input:search | เลขที่บิล, ชื่อบริษัท | `[placeholder="เลขที่บิล, ชื่อบริษัท"]` |
| button | ค้นหา | `getByRole('button', { name: 'ค้นหา' })` |
| select | สถานะ | `.form-group:has(label:text-is("สถานะ")) select` |
| select | ช่วงเวลา | `.form-group:has(label:text-is("ช่วงเวลา")) select` |
| select | ช่วงเวลา | `.form-group:has(label:text-is("ช่วงเวลา")) select` |