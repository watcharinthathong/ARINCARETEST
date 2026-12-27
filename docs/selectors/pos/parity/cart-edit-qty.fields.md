# https://pos-stg.arincare.com/
เก็บเมื่อ 27/12/2569 09:58:57 · 20 element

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
| button | Close | `getByRole('button', { name: '×' })` |
| button | แผง | `getByRole('button', { name: 'แผง' })` |
| button | BX | `getByRole('button', { name: 'BX' })` |
| input:number | 1 | `input[name="sales_quantity"]` |
| button | 100 | `getByRole('button', { name: '100' })` |
| button | 0 | `getByRole('button', { name: '0' }) (×4 — ใช้ .nth()/filter)` |
| input:text | 100 | `input[name="price_per_unit"]` |
| button | ลงตะกร้า | `getByRole('button', { name: 'ลงตะกร้า' })` |