# https://admin-stg.arincare.com/branch-roles
เก็บเมื่อ 17/12/2569 14:50:49 · 4 element

| element | label/text | selector แนะนำ |
|---|---|---|
| input:search | ค้นหาบทบาท | `input[name="q"]` |
| button | ค้นหา | `getByRole('button', { name: 'ค้นหา' })` |
| a | ลบคำค้นหา | `getByRole('link', { name: 'ลบคำค้นหา' })` |
| a | แก้ไข | `getByRole('link', { name: 'แก้ไข' })` |