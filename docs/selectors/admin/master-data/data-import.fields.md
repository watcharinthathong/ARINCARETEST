# https://admin-stg.arincare.com/data-import
เก็บเมื่อ 17/12/2569 15:00:06 · 4 element

| element | label/text | selector แนะนำ |
|---|---|---|
| a | Create New Batch | `getByRole('link', { name: 'Create New Batch' })` |
| input:search | ค้นหา Batch จากอีเมล์ผู้ใช้งาน | `input[name="q"]` |
| button | ค้นหา | `getByRole('button', { name: 'ค้นหา' })` |
| a | ลบคำค้นหา | `getByRole('link', { name: 'ลบคำค้นหา' })` |