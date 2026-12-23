# https://admin-stg.arincare.com/integrations/iqvia
เก็บเมื่อ 17/12/2569 14:32:01 · 10 element

| element | label/text | selector แนะนำ |
|---|---|---|
| input:search | เลขที่ ID ชื่อบริษัท | `[placeholder="เลขที่ ID ชื่อบริษัท"]` |
| button | ค้นหา | `getByRole('button', { name: 'ค้นหา' })` |
| input:checkbox | ส่งรายงานแล้ว | `getByLabel('ส่งรายงานแล้ว')` |
| input:checkbox | สร้างรายงานแล้ว | `getByLabel('สร้างรายงานแล้ว')` |
| select | ช่วงเวลา | `.form-group:has(label:text-is("ช่วงเวลา")) select` |
| select | ช่วงเวลา | `.form-group:has(label:text-is("ช่วงเวลา")) select` |
| button | สร้างรายงาน | `getByRole('button', { name: 'สร้างรายงาน' })` |
| button | ส่งรายงานทั้งหมด (ที่ยังไม่ส่ง) | `getByRole('button', { name: 'ส่งรายงานทั้งหมด (ที่ยังไม่ส่ง)' })` |
| button | สร้างรายงาน | `getByRole('button', { name: 'สร้างรายงาน' })` |
| button | ส่งอีเมล | `getByRole('button', { name: 'ส่งอีเมล' })` |