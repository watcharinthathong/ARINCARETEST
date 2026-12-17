# https://admin-stg.arincare.com/package?tab=sms-orders
เก็บเมื่อ 17/12/2569 14:52:20 · 10 element

| element | label/text | selector แนะนำ |
|---|---|---|
| input:text | ค้นหา | `[placeholder="ค้นหา"]` |
| input:text | จากวันที่ | `#from_date` |
| button | [ไอคอน icon-calendar] | `button:has(i.icon-calendar)` |
| input:text | ถึงวันที่ | `#to_date` |
| button | [ไอคอน icon-calendar] | `button:has(i.icon-calendar)` |
| select | สถานะ | `getByLabel('สถานะ')` |
| select | จำนวนต่อหน้า | `#limit` |
| button | ค้นหา | `getByRole('button', { name: 'ค้นหา' })` |
| button | เติมเครดิตให้ลูกค้า | `getByRole('button', { name: 'เติมเครดิตให้ลูกค้า' })` |
| button | ดูรายละเอียด | `getByRole('button', { name: 'ดูรายละเอียด' })` |