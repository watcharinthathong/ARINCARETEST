# https://app-stg.arincare.com/companies/change-sku
เก็บเมื่อ 17/12/2569 13:24:40 · 3 element

| element | label/text | selector แนะนำ |
|---|---|---|
| input:search | ค้นหาจากสินค้าที่มี Inventory | `#searchInventory` |
| input:search | ค้นหาจากสินค้าทั้งหมด (PCO และ PCU) | `#searchProducts` |
| button | ยืนยันการย้ายสินค้า | `getByRole('button', { name: 'ยืนยันการย้ายสินค้า' })` |