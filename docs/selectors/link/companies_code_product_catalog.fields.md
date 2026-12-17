# https://link-stg.arincare.com/companies/VNgInLfgga/product/catalog
เก็บเมื่อ 17/12/2569 15:36:41 · 15 element

| element | label/text | selector แนะนำ |
|---|---|---|
| input:text | ค้นหา | `getByLabel('ค้นหา')` |
| input:text | ประเภทสินค้า | `getByLabel('ประเภทสินค้า')` |
| input:text | เปิดการใช้งาน | `getByLabel('เปิดการใช้งาน')` |
| input:text | สถานะคลังสินค้า | `getByLabel('สถานะคลังสินค้า')` |
| input:text | จำนวนสินค้าต่อหน้า | `getByLabel('จำนวนสินค้าต่อหน้า')` |
| button | search | `getByRole('button', { name: 'search' })` |
| button | แก้ไข | `getByRole('button', { name: 'แก้ไข' }) (×100 — ใช้ .nth()/filter)` |
| button | ปิดใช้งานสินค้า | `getByRole('button', { name: 'ปิดใช้งานสินค้า' }) (×75 — ใช้ .nth()/filter)` |
| button | ปรับ STOCK สินค้า | `getByRole('button', { name: 'ปรับ STOCK สินค้า' }) (×100 — ใช้ .nth()/filter)` |
| button | แจ้งเตือน HOT ITEM ทันที | `getByRole('button', { name: 'แจ้งเตือน HOT ITEM ทันที' }) (×9 — ใช้ .nth()/filter)` |
| button | เปิดใช้งานสินค้า | `getByRole('button', { name: 'เปิดใช้งานสินค้า' }) (×25 — ใช้ .nth()/filter)` |
| button | chevron_left | `getByRole('button', { name: 'chevron_left' })` |
| button | 1 | `getByRole('button', { name: '1' })` |
| button | 2 | `getByRole('button', { name: '2' })` |
| button | chevron_right | `getByRole('button', { name: 'chevron_right' })` |