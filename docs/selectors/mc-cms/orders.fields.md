# https://mc-cms-demo.arincare.com/orders
เก็บเมื่อ 17/12/2569 15:35:11 · 16 element

| element | label/text | selector แนะนำ |
|---|---|---|
| a | Home | `getByRole('link', { name: 'Home' })` |
| a | Encounter New | `getByRole('link', { name: 'Encounter New' })` |
| a | Encounter Consulting | `getByRole('link', { name: 'Encounter Consulting' })` |
| a | Order List | `getByRole('link', { name: 'Order List' })` |
| a | Medication Management | `getByRole('link', { name: 'Medication Management' })` |
| input:date |  | `input[type="date"] (ซ้ำ/ไม่มี attr เฉพาะ — ใช้ .nth() หรือดู .aria.yml)` |
| input:date |  | `input[type="date"] (ซ้ำ/ไม่มี attr เฉพาะ — ใช้ .nth() หรือดู .aria.yml)` |
| select |  | `select:has(option:text-is("เภสัชกร"))` |
| select |  | `select:has(option:text-is("สถานะ"))` |
| select |  | `select:has(option:text-is("สถานะ"))` |
| select |  | `select:has(option:text-is("ประเภท"))` |
| input:text | ค้นหา: เลขที่สั่งซื้อ / เบอร์โทร | `[placeholder="ค้นหา: เลขที่สั่งซื้อ / เบอร์โทร"]` |
| button | Reset | `getByRole('button', { name: 'Reset' })` |
| button | ค้นหา | `getByRole('button', { name: 'ค้นหา' })` |
| button | รับเคสช่องทาง Chat | `getByRole('button', { name: 'รับเคสช่องทาง Chat' })` |
| button | - | `getByRole('button', { name: '-' })` |