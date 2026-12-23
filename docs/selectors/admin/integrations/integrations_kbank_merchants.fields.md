# https://admin-stg.arincare.com/integrations/kbank/merchants
เก็บเมื่อ 17/12/2569 14:31:53 · 4 element

| element | label/text | selector แนะนำ |
|---|---|---|
| input:text | คำค้น | `#keyword` |
| select | QR Type | `#qr_type` |
| select | จำนวนต่อหน้า | `#limit` |
| button | ค้นหา | `getByRole('button', { name: 'ค้นหา' })` |