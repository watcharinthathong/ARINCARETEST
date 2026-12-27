# https://pos-stg.arincare.com/
เก็บเมื่อ 27/12/2569 09:59:18 · 16 element

| element | label/text | selector แนะนำ |
|---|---|---|
| input:text | ค้นหาสินค้า (ctrl + Q) | `[placeholder="ค้นหาสินค้า (ctrl + Q)"]` |
| button | [ไอคอน fa-search] | `button:has(i.fa-search)` |
| input:checkbox | ค้นหาจากสินค้าทั้งหมด | `getByLabel('ค้นหาจากสินค้าทั้งหมด')` |
| input:checkbox |  | `input[type="checkbox"] (ซ้ำ/ไม่มี attr เฉพาะ — ใช้ .nth() หรือดู .aria.yml)` |
| a | PCO05174 - TYLENOL 500MG.10'S. | `getByRole('link', { name: 'PCO05174 - TYLENOL 500MG.10\'S.' })` |
| button | ดูข้อมูลยา MIMS ของ TYLENOL 500MG.10'S. | `getByRole('button', { name: 'MIMS' })` |
| button | รายการบิล | `getByRole('button', { name: 'รายการบิล' })` |
| button | พักบิล | `getByRole('button', { name: 'พักบิล' })` |
| button | บริการอื่นๆ / | `getByRole('button', { name: 'บริการอื่นๆ |' })` |
| input:text | ค้นหาลูกค้าสมาชิก (ctrl + M) | `[placeholder="ค้นหาลูกค้าสมาชิก (ctrl + M)"]` |
| button | สมัครสมาชิกใหม่ | `getByRole('button', { name: 'สมัครสมาชิกใหม่' })` |
| button | ชำระเงิน | `getByRole('button', { name: 'ชำระเงิน' })` |
| textarea |  | `textarea[type="textarea"] (ซ้ำ/ไม่มี attr เฉพาะ — ใช้ .nth() หรือดู .aria.yml)` |
| input:text | กรุณาใส่เบอร์มือถือ 10 หลัก | `[placeholder="กรุณาใส่เบอร์มือถือ 10 หลัก"]` |
| button | ข้าม | `getByRole('button', { name: 'ข้าม' })` |
| button | ตรวจสอบ | `getByRole('button', { name: 'ตรวจสอบ' })` |