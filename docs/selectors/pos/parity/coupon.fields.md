# https://pos-stg.arincare.com/
เก็บเมื่อ 27/12/2569 10:06:02 · 16 element

| element | label/text | selector แนะนำ |
|---|---|---|
| input:text | ค้นหาสินค้า (ctrl + Q) | `[placeholder="ค้นหาสินค้า (ctrl + Q)"]` |
| button | [ไอคอน fa-search] | `button:has(i.fa-search)` |
| input:checkbox | ค้นหาจากสินค้าทั้งหมด | `getByLabel('ค้นหาจากสินค้าทั้งหมด')` |
| button | รายการบิล | `getByRole('button', { name: 'รายการบิล' })` |
| button | บริการอื่นๆ / | `getByRole('button', { name: 'บริการอื่นๆ |' })` |
| input:text | ค้นหาลูกค้าสมาชิก (ctrl + M) | `[placeholder="ค้นหาลูกค้าสมาชิก (ctrl + M)"]` |
| button | สมัครสมาชิกใหม่ | `getByRole('button', { name: 'สมัครสมาชิกใหม่' })` |
| button | ดูรายละเอียด | `getByRole('button', { name: 'ดูรายละเอียด' })` |
| button | ยกเลิก | `getByRole('button', { name: 'ยกเลิก' })` |
| button | ชำระเงิน | `getByRole('button', { name: 'ชำระเงิน' })` |
| button | HatoHub | `getByRole('button', { name: 'HatoHub' })` |
| button | แคมเปญหมดอายุ | `getByRole('button', { name: 'แคมเปญหมดอายุ' })` |
| input:text |  | `input[type="text"] (ซ้ำ/ไม่มี attr เฉพาะ — ใช้ .nth() หรือดู .aria.yml)` |
| button | Check | `getByRole('button', { name: 'Check' })` |
| button | ปิด | `getByRole('button', { name: 'ปิด' })` |
| button | ใช้ Coupon | `getByRole('button', { name: 'ใช้ Coupon' })` |