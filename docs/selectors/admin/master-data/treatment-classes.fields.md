# https://admin-stg.arincare.com/treatment-classes
เก็บเมื่อ 17/12/2569 14:58:52 · 8 element

| element | label/text | selector แนะนำ |
|---|---|---|
| a | เพิ่ม Class | `getByRole('link', { name: 'เพิ่ม Class' })` |
| input:search | ค้นหาประเภทยา | `input[name="q"]` |
| button | ค้นหา | `getByRole('button', { name: 'ค้นหา' })` |
| a | ลบคำค้นหา | `getByRole('link', { name: 'ลบคำค้นหา' })` |
| a | แก้ไข | `getByRole('link', { name: 'แก้ไข' })` |
| button | Toggle Dropdown | `getByRole('button', { name: 'Toggle Dropdown' })` |
| a | 2 | `getByRole('link', { name: '2' })` |
| a | » | `getByRole('link', { name: '»' })` |