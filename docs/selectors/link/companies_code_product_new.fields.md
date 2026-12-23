# https://link-stg.arincare.com/companies/VNgInLfgga/product/new
เก็บเมื่อ 17/12/2569 15:37:06 · 4 element

| element | label/text | selector แนะนำ |
|---|---|---|
| input:text | ชื่อสินค้า, รหัส, บาร์โค้ด, ชื่อยาสามัญ | `[placeholder="ชื่อสินค้า, รหัส, บาร์โค้ด, ชื่อยาสามัญ"]` |
| button | search ค้นหา | `getByRole('button', { name: 'search ค้นหา' })` |
| input:text |  | `input[type="text"] (ซ้ำ/ไม่มี attr เฉพาะ — ใช้ .nth() หรือดู .aria.yml)` |
| a | เพิ่มสินค้า | `getByRole('link', { name: 'เพิ่มสินค้า' })` |