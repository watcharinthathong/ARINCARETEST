# https://admin-stg.arincare.com/list-smallest-units
เก็บเมื่อ 17/12/2569 14:58:27 · 15 element

| element | label/text | selector แนะนำ |
|---|---|---|
| input:search | ค้นหาสินค้า | `input[name="q"]` |
| button | ค้นหา | `getByRole('button', { name: 'ค้นหา' })` |
| a | ลบคำค้นหา | `getByRole('link', { name: 'ลบคำค้นหา' })` |
| select |  | `select:has(option:text-is("N/A"))` |
| button | แก้ไขหน่วย | `getByRole('button', { name: 'แก้ไขหน่วย' })` |
| a | 2 | `getByRole('link', { name: '2' })` |
| a | 3 | `getByRole('link', { name: '3' })` |
| a | 4 | `getByRole('link', { name: '4' })` |
| a | 5 | `getByRole('link', { name: '5' })` |
| a | 6 | `getByRole('link', { name: '6' })` |
| a | 7 | `getByRole('link', { name: '7' })` |
| a | 8 | `getByRole('link', { name: '8' })` |
| a | 1215 | `getByRole('link', { name: '1215' })` |
| a | 1216 | `getByRole('link', { name: '1216' })` |
| a | » | `getByRole('link', { name: '»' })` |