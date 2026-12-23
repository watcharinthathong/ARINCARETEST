# https://admin-stg.arincare.com/arinshare?tab=carts
เก็บเมื่อ 17/12/2569 14:59:52 · 4 element

| element | label/text | selector แนะนำ |
|---|---|---|
| input:search | ASCxx, ชื่อหรืออีเมลของลูกค้า | `[placeholder="ASCxx, ชื่อหรืออีเมลของลูกค้า"]` |
| button | ค้นหา | `getByRole('button', { name: 'ค้นหา' })` |
| input:date | วันที่ซื้อ | `.form-group:has(label:text-is("วันที่ซื้อ")) input` |
| input:date | ถึงวันที่ | `.form-group:has(label:text-is("ถึงวันที่")) input` |