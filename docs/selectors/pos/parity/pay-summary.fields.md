# https://pos-stg.arincare.com/
เก็บเมื่อ 27/12/2569 09:59:19 · 29 element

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
| button | ชำระเงิน | `getByRole('button', { name: 'ชำระเงิน' }) (×2 — ใช้ .nth()/filter)` |
| textarea |  | `textarea[type="textarea"] (ซ้ำ/ไม่มี attr เฉพาะ — ใช้ .nth() หรือดู .aria.yml)` |
| button | Close | `getByRole('button', { name: '×' }) (×2 — ใช้ .nth()/filter)` |
| input:text | 0 | `input[name="total_discount_amount"]` |
| button |  | `button[type="button"] (ซ้ำ/ไม่มี attr เฉพาะ — ใช้ .nth() หรือดู .aria.yml)` |
| input:text | 100 | `input[name="total_paid_amount"]` |
| button | เงินสด | `getByRole('button', { name: 'เงินสด' })` |
| button | โอนเงิน | `getByRole('button', { name: 'โอนเงิน' })` |
| button | บัตรเครดิต | `getByRole('button', { name: 'บัตรเครดิต' })` |
| button | MaxMe Wallet | `getByRole('button', { name: 'MaxMe Wallet' })` |
| button | MaxMe QR | `getByRole('button', { name: 'MaxMe QR' })` |
| input:text | 0 | `input[name="paid_amount"]` |
| button | 1000 ฿ | `getByRole('button', { name: '1000 ฿' })` |
| button | 500 ฿ | `getByRole('button', { name: '500 ฿' })` |
| button | 100 ฿ | `getByRole('button', { name: '100 ฿' })` |
| button | 50 ฿ | `getByRole('button', { name: '50 ฿' })` |
| button | 20 ฿ | `getByRole('button', { name: '20 ฿' })` |
| button | เลือก | `getByRole('button', { name: 'เลือก' })` |