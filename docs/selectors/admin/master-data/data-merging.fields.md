# https://admin-stg.arincare.com/data-merging
เก็บเมื่อ 17/12/2569 15:00:11 · 3 element

| element | label/text | selector แนะนำ |
|---|---|---|
| input:search | ค้นหายาได้จากรหัส PCO, ชื่อสินค้า หรือ generic name | `#searchProducts` |
| select |  | `select:has(option:text-is("ทั้งหมด"))` |
| button | ค้นหา | `getByRole('button', { name: 'ค้นหา' })` |