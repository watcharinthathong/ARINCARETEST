# https://admin-stg.arincare.com/companies
เก็บเมื่อ 17/12/2569 14:50:55 · 15 element

| element | label/text | selector แนะนำ |
|---|---|---|
| input:text | ค้นหา | `#keyword` |
| select | ประเภทบริษัท | `#status` |
| input:date | สร้างบริษัทตั้งแต่วันที่ | `.form-group:has(label:text-is("สร้างบริษัทตั้งแต่วันที่")) input` |
| input:date | สร้างบริษัทถึงวันที่ | `.form-group:has(label:text-is("สร้างบริษัทถึงวันที่")) input` |
| select | สถานะเอกสาร | `#document_status` |
| select | จำนวนต่อหน้า | `#limit` |
| button | ค้นหา | `getByRole('button', { name: 'ค้นหา' })` |
| a | บริษัทของฉัน | `getByRole('link', { name: 'บริษัทของฉัน' })` |
| a | Administrator Administrator | `getByRole('link', { name: 'Administrator Administrator' })` |
| button | ยืนยันตัวตนแล้ว | `getByRole('button', { name: 'ยืนยันตัวตนแล้ว' })` |
| button | มีเอกสารรอการยืนยัน | `getByRole('button', { name: 'มีเอกสารรอการยืนยัน' })` |
| a | แก้ไข | `getByRole('link', { name: 'แก้ไข' })` |
| button | แก้ไข | `getByRole('button', { name: 'แก้ไข' })` |
| button | ลบ | `getByRole('button', { name: 'ลบ' })` |
| button | บันทึก | `getByRole('button', { name: 'บันทึก' })` |