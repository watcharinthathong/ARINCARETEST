# https://pos-stg.arincare.com/
เก็บเมื่อ 27/12/2569 10:03:18 · 18 element

| element | label/text | selector แนะนำ |
|---|---|---|
| input:text | ค้นหาสินค้า (ctrl + Q) | `[placeholder="ค้นหาสินค้า (ctrl + Q)"]` |
| button | [ไอคอน fa-search] | `button:has(i.fa-search) (×2 — ใช้ .nth()/filter)` |
| input:checkbox | ค้นหาจากสินค้าทั้งหมด | `getByLabel('ค้นหาจากสินค้าทั้งหมด')` |
| button | รายการบิล | `getByRole('button', { name: 'รายการบิล' })` |
| button | บริการอื่นๆ / | `getByRole('button', { name: 'บริการอื่นๆ |' })` |
| input:text | ค้นหาลูกค้าสมาชิก (ctrl + M) | `[placeholder="ค้นหาลูกค้าสมาชิก (ctrl + M)"]` |
| button | สมัครสมาชิกใหม่ | `getByRole('button', { name: 'สมัครสมาชิกใหม่' })` |
| button | ชำระเงิน | `getByRole('button', { name: 'ชำระเงิน' })` |
| button | Close | `getByRole('button', { name: '×' })` |
| input:text | ค้นหา | `[placeholder="ค้นหา"]` |
| input:checkbox |  | `input[name="checked"]` |
| input:number | 350 | `input[name="price_per_unit"]` |
| input:number | 0 | `input[name="quantity"]` |
| textarea | หมายเหตุ | `textarea[name="note"]` |
| button | ยกเลิก | `getByRole('button', { name: 'ยกเลิก' })` |
| button | คืนสินค้า | `getByRole('button', { name: 'คืนสินค้า' })` |
| button | พิมพ์ | `getByRole('button', { name: 'พิมพ์' })` |
| button | ยกเลิกบิล | `getByRole('button', { name: 'ยกเลิกบิล' })` |