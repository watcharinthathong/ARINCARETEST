# https://app-stg.arincare.com/companies/sms-bulks
เก็บเมื่อ 17/12/2569 13:35:34 · 14 element

| element | label/text | selector แนะนำ |
|---|---|---|
| input:text | ตั้งแต่วันที่ | `#from_date` |
| button | [ไอคอน icon-calendar] | `button:has(i.icon-calendar)` |
| input:text | ถึงวันที่ | `#to_date` |
| button | [ไอคอน icon-calendar] | `button:has(i.icon-calendar)` |
| input:checkbox | ข้อความที่ส่งแล้ว | `getByLabel('ข้อความที่ส่งแล้ว')` |
| input:checkbox | ข้อความที่ตั้งเวลาส่ง | `getByLabel('ข้อความที่ตั้งเวลาส่ง')` |
| input:checkbox | ข้อความแบบร่าง | `getByLabel('ข้อความแบบร่าง')` |
| input:checkbox | ยกเลิก | `getByLabel('ยกเลิก')` |
| input:checkbox | ข้อความที่ส่งไม่สำเร็จ | `getByLabel('ข้อความที่ส่งไม่สำเร็จ')` |
| button | ค้นหา | `getByRole('button', { name: 'ค้นหา' })` |
| a | ซื้อเพิ่ม | `getByRole('link', { name: 'ซื้อเพิ่ม' })` |
| button | ซื้อเพิ่ม | `getByRole('button', { name: 'ซื้อเพิ่ม' })` |
| a | สร้างข้อความใหม่ | `getByRole('link', { name: 'สร้างข้อความใหม่' })` |
| button | สร้างข้อความใหม่ | `getByRole('button', { name: 'สร้างข้อความใหม่' })` |