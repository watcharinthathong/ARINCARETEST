# https://admin-stg.arincare.com/integrations/service-delivery
เก็บเมื่อ 17/12/2569 14:32:18 · 11 element

| element | label/text | selector แนะนำ |
|---|---|---|
| input:search | รหัสอ้างอิง | `[placeholder="รหัสอ้างอิง"]` |
| input:text | จากวันที่สร้าง | `#from_date` |
| button | [ไอคอน icon-calendar] | `button:has(i.icon-calendar)` |
| input:text | ถึงวันที่สร้าง | `#to_date` |
| button | [ไอคอน icon-calendar] | `button:has(i.icon-calendar)` |
| select | ผุ้ให้บริการ | `#provider_id` |
| select | สถานะออเดอร์ | `#status` |
| select | สถานะชำระเงิน | `#payment_status` |
| select | จำนวนต่อหน้า | `#limit` |
| button | ค้นหา | `getByRole('button', { name: 'ค้นหา' })` |
| button | Export Excel | `getByRole('button', { name: 'Export Excel' })` |