# https://pos-stg.arincare.com/
เก็บเมื่อ 23/12/2569 10:14:03 · 33 element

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
| div | จำนวนเงินที่จ่ายมาน้อยกว่าราคาสินค้า | `[data-testid="timed-notification"]` |
| div | จำนวนเงินที่จ่ายมาน้อยกว่าราคาสินค้า | `[data-testid="notification"]` |
| input:text | ค้นหาลูกค้าสมาชิก (ctrl + M) | `[placeholder="ค้นหาลูกค้าสมาชิก (ctrl + M)"]` |
| button | สมัครสมาชิกใหม่ | `getByRole('button', { name: 'สมัครสมาชิกใหม่' })` |
| button | ดูรายละเอียด | `getByRole('button', { name: 'ดูรายละเอียด' })` |
| button | ยกเลิก | `getByRole('button', { name: 'ยกเลิก' })` |
| button | ชำระเงิน | `getByRole('button', { name: 'ชำระเงิน' }) (×2 — ใช้ .nth()/filter)` |
| button | Close | `getByRole('button', { name: '×' })` |
| input:text | 0 | `input[name="total_discount_amount"]` |
| button |  | `button[type="button"] (ซ้ำ/ไม่มี attr เฉพาะ — ใช้ .nth() หรือดู .aria.yml)` |
| input:text | 70 | `input[name="total_paid_amount"]` |
| button | เงินสด | `getByRole('button', { name: 'เงินสด' })` |
| button | โอนเงิน | `getByRole('button', { name: 'โอนเงิน' })` |
| button | บัตรเครดิต | `getByRole('button', { name: 'บัตรเครดิต' })` |
| button | MaxMe Wallet | `getByRole('button', { name: 'MaxMe Wallet' })` |
| button | MaxMe QR | `getByRole('button', { name: 'MaxMe QR' })` |
| input:text | 20 | `input[name="paid_amount"]` |
| button | 1000 ฿ | `getByRole('button', { name: '1000 ฿' })` |
| button | 500 ฿ | `getByRole('button', { name: '500 ฿' })` |
| button | 100 ฿ | `getByRole('button', { name: '100 ฿' })` |
| button | 50 ฿ | `getByRole('button', { name: '50 ฿' })` |
| button | 20 ฿ | `getByRole('button', { name: '20 ฿' })` |