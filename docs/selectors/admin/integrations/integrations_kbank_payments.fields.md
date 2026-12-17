# https://admin-stg.arincare.com/integrations/kbank/payments
เก็บเมื่อ 17/12/2569 14:31:56 · 9 element

| element | label/text | selector แนะนำ |
|---|---|---|
| input:date | จาก | `#from_date` |
| input:date | ถึง | `#to_date` |
| select | จำนวนต่อหน้า | `#limit` |
| button | ค้นหา | `getByRole('button', { name: 'ค้นหา' })` |
| select | สถานะ | `#status` |
| input:text | QR id | `#payment_id` |
| select | Reference type | `#reference_type` |
| input:text | Reference1 | `#reference1` |
| button | ตรวจสอบสถานะอีกครั้ง | `getByRole('button', { name: 'ตรวจสอบสถานะอีกครั้ง' })` |