# https://admin-stg.arincare.com/data-sourcing
เก็บเมื่อ 17/12/2569 15:00:08 · 5 element

| element | label/text | selector แนะนำ |
|---|---|---|
| input:search | Search by รหัส PCO/ชื่อสินค้า | `#searchProducts` |
| select |  | `select:has(option:text-is("ทั้งหมด"))` |
| input:date |  | `input[type="date"] (ซ้ำ/ไม่มี attr เฉพาะ — ใช้ .nth() หรือดู .aria.yml)` |
| input:date |  | `input[type="date"] (ซ้ำ/ไม่มี attr เฉพาะ — ใช้ .nth() หรือดู .aria.yml)` |
| button | ค้นหา | `getByRole('button', { name: 'ค้นหา' })` |