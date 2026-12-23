# https://pos-stg.arincare.com/
เก็บเมื่อ 23/12/2569 10:08:31 · 19 element

| element | label/text | selector แนะนำ |
|---|---|---|
| input:text | ค้นหาสินค้า (ctrl + Q) | `[placeholder="ค้นหาสินค้า (ctrl + Q)"]` |
| button | [ไอคอน fa-search] | `button:has(i.fa-search) (×2 — ใช้ .nth()/filter)` |
| input:checkbox | ค้นหาจากสินค้าทั้งหมด | `getByLabel('ค้นหาจากสินค้าทั้งหมด')` |
| a | ยาแก้ไอ L.P. น้ำดำตราเสือดาว 120 มล. | `getByRole('link', { name: 'ยาแก้ไอ L.P. น้ำดำตราเสือดาว 120 มล.' })` |
| button | [ไอคอน fa-info] | `#tooltipOpen0` |
| input:checkbox |  | `input[type="checkbox"] (ซ้ำ/ไม่มี attr เฉพาะ — ใช้ .nth() หรือดู .aria.yml)` |
| a | PCO00013 - ยาแก้ไอ L.P. น้ำดำตราเสือดาว 120 มล. | `getByRole('link', { name: 'PCO00013 - ยาแก้ไอ L.P. น้ำดำตราเสือดาว 120 มล.' })` |
| button | ดูข้อมูลยา MIMS ของ ยาแก้ไอ L.P. น้ำดำตราเสือดาว 1 | `getByRole('button', { name: 'MIMS' })` |
| button | รายการบิล | `getByRole('button', { name: 'รายการบิล' })` |
| button | พักบิล | `getByRole('button', { name: 'พักบิล' })` |
| button | บริการอื่นๆ / | `getByRole('button', { name: 'บริการอื่นๆ |' })` |
| input:text | ค้นหาลูกค้าสมาชิก (ctrl + M) | `[placeholder="ค้นหาลูกค้าสมาชิก (ctrl + M)"]` |
| button | สมัครสมาชิกใหม่ | `getByRole('button', { name: 'สมัครสมาชิกใหม่' })` |
| button | ดูรายละเอียด | `getByRole('button', { name: 'ดูรายละเอียด' })` |
| button | ยกเลิก | `getByRole('button', { name: 'ยกเลิก' })` |
| button | ชำระเงิน | `getByRole('button', { name: 'ชำระเงิน' })` |
| input:text | กรุณาใส่เบอร์มือถือ 10 หลัก | `[placeholder="กรุณาใส่เบอร์มือถือ 10 หลัก"]` |
| button | ข้าม | `getByRole('button', { name: 'ข้าม' })` |
| button | ตรวจสอบ | `getByRole('button', { name: 'ตรวจสอบ' })` |