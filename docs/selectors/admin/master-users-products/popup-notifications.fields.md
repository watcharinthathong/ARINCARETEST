# https://admin-stg.arincare.com/popup-notifications
เก็บเมื่อ 17/12/2569 14:51:52 · 11 element

| element | label/text | selector แนะนำ |
|---|---|---|
| input:text | ค้นหาชื่อหรือรหัส... | `[placeholder="ค้นหาชื่อหรือรหัส..."]` |
| button | [ไอคอน fa-search] | `button:has(i.fa-search)` |
| select | สถานะ | `.form-group:has(label:text-is("สถานะ")) select` |
| select | แพลตฟอร์ม | `.form-group:has(label:text-is("แพลตฟอร์ม")) select` |
| button | ค้นหา | `getByRole('button', { name: 'ค้นหา' })` |
| button | ล้างตัวกรอง | `getByRole('button', { name: 'ล้างตัวกรอง' })` |
| a | สร้างป็อปอัพใหม่ | `getByRole('link', { name: 'สร้างป็อปอัพใหม่' })` |
| a | 💊 Arincare x MIMS ยกระดับมาตรฐานข้อมูลยา เพื่อเภส | `getByRole('link', { name: '💊 Arincare x MIMS ยกระดับมาตรฐานข้อมูลยา เพื่อเภส' })` |
| a | ดูรายละเอียด | `getByRole('link', { name: 'ดูรายละเอียด' })` |
| a | แก้ไข | `getByRole('link', { name: 'แก้ไข' })` |
| button | ลบ | `getByRole('button', { name: 'ลบ' })` |