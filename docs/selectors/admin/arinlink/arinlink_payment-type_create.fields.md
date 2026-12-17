# https://admin-stg.arincare.com/arinlink/payment-type/create
เก็บเมื่อ 17/12/2569 14:30:59 · 4 element

| element | label/text | selector แนะนำ |
|---|---|---|
| input:text | ช่องทางการรับชำระค่าสินค้า | `#input-name` |
| input:text | SLUG | `#input-slug` |
| button | บันทึก | `getByRole('button', { name: 'บันทึก' })` |
| a | ยกเลิก | `getByRole('link', { name: 'ยกเลิก' })` |