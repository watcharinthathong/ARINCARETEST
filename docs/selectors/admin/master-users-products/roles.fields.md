# https://admin-stg.arincare.com/roles
เก็บเมื่อ 17/12/2569 14:50:36 · 6 element

| element | label/text | selector แนะนำ |
|---|---|---|
| input:search | ค้นหาบทบาท | `input[name="q"]` |
| button | ค้นหา | `getByRole('button', { name: 'ค้นหา' })` |
| a | ลบคำค้นหา | `getByRole('link', { name: 'ลบคำค้นหา' })` |
| a | แก้ไข | `getByRole('link', { name: 'แก้ไข' })` |
| a | 2 | `getByRole('link', { name: '2' })` |
| a | » | `getByRole('link', { name: '»' })` |