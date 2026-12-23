# https://admin-stg.arincare.com/blocked-access-rules
เก็บเมื่อ 17/12/2569 14:51:41 · 8 element

| element | label/text | selector แนะนำ |
|---|---|---|
| a | ล้าง Redis Cache | `getByRole('link', { name: 'ล้าง Redis Cache' })` |
| a | เพิ่มกฎการบล็อก | `getByRole('link', { name: 'เพิ่มกฎการบล็อก' })` |
| select | ประเภท: | `#filter-type` |
| input:search | ค้นหา Pattern หรือคำอธิบาย... | `input[name="q"]` |
| button | ค้นหา | `getByRole('button', { name: 'ค้นหา' })` |
| button | ปิดใช้งาน | `getByRole('button', { name: 'ปิดใช้งาน' })` |
| a | แก้ไข | `getByRole('link', { name: 'แก้ไข' })` |
| button | ลบ | `getByRole('button', { name: 'ลบ' })` |