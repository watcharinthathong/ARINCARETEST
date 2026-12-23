# https://admin-stg.arincare.com/products
เก็บเมื่อ 17/12/2569 14:51:14 · 8 element

| element | label/text | selector แนะนำ |
|---|---|---|
| input:search | ค้นหาสินค้า | `input[name="keyword"]` |
| button | ค้นหา | `getByRole('button', { name: 'ค้นหา' })` |
| input:radio | ทั้งหมด | `input[name="status"][value="all"]` |
| input:radio | สินค้าเปิดใช้งาน (Active) | `input[name="status"][value="active"]` |
| input:radio | สินค้าปิดใช้งาน (Inactive) | `input[name="status"][value="inactive"]` |
| a | เพิ่มสินค้า | `getByRole('link', { name: 'เพิ่มสินค้า' })` |
| a | Edit | `getByRole('link', { name: 'Edit' })` |
| button | Add Link Catalog | `getByRole('button', { name: 'Add Link Catalog' })` |