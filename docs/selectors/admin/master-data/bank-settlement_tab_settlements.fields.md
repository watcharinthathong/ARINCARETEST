# https://admin-stg.arincare.com/bank-settlement?tab=settlements
เก็บเมื่อ 17/12/2569 14:59:39 · 6 element

| element | label/text | selector แนะนำ |
|---|---|---|
| input:number | Settlement id | `.form-group:has(label:text-is("Settlement id")) input` |
| select | สถานะ | `.form-group:has(label:text-is("สถานะ")) select` |
| input:date | จาก | `.form-group:has(label:text-is("จาก")) input` |
| input:date | ถึง | `.form-group:has(label:text-is("ถึง")) input` |
| select | จำนวนต่อหน้า | `.form-group:has(label:text-is("จำนวนต่อหน้า")) select` |
| button | ค้นหา | `getByRole('button', { name: 'ค้นหา' })` |