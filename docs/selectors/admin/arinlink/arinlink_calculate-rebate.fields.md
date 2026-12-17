# https://admin-stg.arincare.com/arinlink/calculate-rebate
เก็บเมื่อ 17/12/2569 14:31:22 · 13 element

| element | label/text | selector แนะนำ |
|---|---|---|
| input:text | ระบุชื่อร้านค้า... | `[placeholder="ระบุชื่อร้านค้า..."]` |
| select | ระดับสมาชิก (Tier) | `.form-group:has(label:text-is("ระดับสมาชิก (Tier)")) select` |
| button | ค้นหา | `getByRole('button', { name: 'ค้นหา' })` |
| button | ล้างค่า | `getByRole('button', { name: 'ล้างค่า' })` |
| button | Export Excel | `getByRole('button', { name: 'Export Excel' })` |
| button | Watcharin TestTest | `getByRole('button', { name: 'Watcharin TestTest' })` |
| button | ปรับคะแนน | `getByRole('button', { name: 'ปรับคะแนน' })` |
| button | ดูประวัติ | `getByRole('button', { name: 'ดูประวัติ' })` |
| button | ก่อนหน้า | `getByRole('button', { name: 'ก่อนหน้า' })` |
| button | 1 | `getByRole('button', { name: '1' })` |
| button | 2 | `getByRole('button', { name: '2' })` |
| button | 3 | `getByRole('button', { name: '3' })` |
| button | ถัดไป | `getByRole('button', { name: 'ถัดไป' })` |