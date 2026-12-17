# https://link-stg.arincare.com/companies/VNgInLfgga/catalog-group/list
เก็บเมื่อ 17/12/2569 15:37:09 · 11 element

| element | label/text | selector แนะนำ |
|---|---|---|
| input:text | ค้นหาหมวดหมู่ | `getByLabel('ค้นหาหมวดหมู่')` |
| button | เพิ่มหมวดสินค้า | `getByRole('button', { name: 'เพิ่มหมวดสินค้า' })` |
| input:text | กรุณาเลือก | `getByLabel('กรุณาเลือก') (×5 — ใช้ .nth()/filter)` |
| button | เพิ่มสินค้า | `getByRole('button', { name: 'เพิ่มสินค้า' }) (×5 — ใช้ .nth()/filter)` |
| button | keyboard_arrow_down | `getByRole('button', { name: 'keyboard_arrow_down' }) (×5 — ใช้ .nth()/filter)` |
| button | chevron_left | `getByRole('button', { name: 'chevron_left' })` |
| button | 1 | `getByRole('button', { name: '1' })` |
| button | 2 | `getByRole('button', { name: '2' })` |
| button | 3 | `getByRole('button', { name: '3' })` |
| button | 4 | `getByRole('button', { name: '4' })` |
| button | chevron_right | `getByRole('button', { name: 'chevron_right' })` |