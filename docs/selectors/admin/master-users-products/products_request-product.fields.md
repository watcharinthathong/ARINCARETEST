# https://admin-stg.arincare.com/products/request-product
เก็บเมื่อ 17/12/2569 14:51:29 · 5 element

| element | label/text | selector แนะนำ |
|---|---|---|
| input:search | ชื่อสินค้า, บริษัท | `[placeholder="ชื่อสินค้า, บริษัท"]` |
| button | ค้นหา | `getByRole('button', { name: 'ค้นหา' })` |
| button | Accept | `getByRole('button', { name: 'Accept' })` |
| button | Reject | `getByRole('button', { name: 'Reject' })` |
| a | ดูรายละเอียด | `getByRole('link', { name: 'ดูรายละเอียด' })` |