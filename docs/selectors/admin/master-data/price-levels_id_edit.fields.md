# https://admin-stg.arincare.com/price-levels/1/edit
เก็บเมื่อ 17/12/2569 14:59:16 · 4 element

| element | label/text | selector แนะนำ |
|---|---|---|
| input:text | ขื่อระดับ | `#input-name` |
| select | ลำดับ | `select[name="priority"]` |
| button | บันทึก | `getByRole('button', { name: 'บันทึก' })` |
| a | ยกเลิก | `getByRole('link', { name: 'ยกเลิก' })` |