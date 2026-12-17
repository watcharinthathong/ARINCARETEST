# https://admin-stg.arincare.com/company-roles
เก็บเมื่อ 17/12/2569 14:50:41 · 6 element

| element | label/text | selector แนะนำ |
|---|---|---|
| a | เพิ่มบทบาท | `getByRole('link', { name: 'เพิ่มบทบาท' })` |
| input:search | ค้นหาบทบาท | `input[name="q"]` |
| select |  | `select[name="role_type"]` |
| button | ค้นหา | `getByRole('button', { name: 'ค้นหา' })` |
| a | ลบคำค้นหา | `getByRole('link', { name: 'ลบคำค้นหา' })` |
| a | แก้ไข | `getByRole('link', { name: 'แก้ไข' })` |