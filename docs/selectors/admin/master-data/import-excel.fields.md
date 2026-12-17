# https://admin-stg.arincare.com/import-excel
เก็บเมื่อ 17/12/2569 15:00:16 · 5 element

| element | label/text | selector แนะนำ |
|---|---|---|
| input:radio | สร้าง PCO ใหม่ | `#crate_pco` |
| input:radio | อับเดท PCO | `#update_pco` |
| input:file | Excel file: | `#file` |
| button | อัพโหลด | `getByRole('button', { name: 'อัพโหลด' })` |
| button | Submit | `getByRole('button', { name: 'Submit' })` |