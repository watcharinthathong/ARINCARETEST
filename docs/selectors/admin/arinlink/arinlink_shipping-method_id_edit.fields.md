# https://admin-stg.arincare.com/arinlink/shipping-method/1/edit
เก็บเมื่อ 17/12/2569 14:31:08 · 4 element

| element | label/text | selector แนะนำ |
|---|---|---|
| input:text | ประเภทเอกสาร | `#input-name` |
| input:text | SLUG | `#input-slug` |
| button | บันทึก | `getByRole('button', { name: 'บันทึก' })` |
| a | ยกเลิก | `getByRole('link', { name: 'ยกเลิก' })` |