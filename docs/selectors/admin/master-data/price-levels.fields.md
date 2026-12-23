# https://admin-stg.arincare.com/price-levels
เก็บเมื่อ 17/12/2569 14:59:11 · 6 element

| element | label/text | selector แนะนำ |
|---|---|---|
| a | เพิ่มระดับราคา | `getByRole('link', { name: 'เพิ่มระดับราคา' })` |
| input:search | ค้นหาหน่วย | `input[name="q"]` |
| button | ค้นหา | `getByRole('button', { name: 'ค้นหา' })` |
| a | ลบคำค้นหา | `getByRole('link', { name: 'ลบคำค้นหา' })` |
| a | แก้ไข | `getByRole('link', { name: 'แก้ไข' })` |
| button | Toggle Dropdown | `getByRole('button', { name: 'Toggle Dropdown' })` |