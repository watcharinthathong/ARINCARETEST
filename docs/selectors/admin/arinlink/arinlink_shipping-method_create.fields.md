# https://admin-stg.arincare.com/arinlink/shipping-method/create
เก็บเมื่อ 17/12/2569 14:31:06 · 4 element

| element | label/text | selector แนะนำ |
|---|---|---|
| input:text | ช่องทางการขนส่งที่ให้บริการ | `#input-name` |
| input:text | SLUG | `#input-slug` |
| button | บันทึก | `getByRole('button', { name: 'บันทึก' })` |
| a | ยกเลิก | `getByRole('link', { name: 'ยกเลิก' })` |