# https://pos-stg.arincare.com/
เก็บเมื่อ 27/12/2569 09:59:04 · 33 element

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
| a | เปิดรูปขนาดใหญ่ | `getByRole('link', { name: 'เปิดรูปขนาดใหญ่' })` |
| button | ภาพรวม | `#mims-tab-overview` |
| button | ข้อบ่งใช้ | `#mims-tab-indications` |
| button | ขนาดและวิธีใช้ | `#mims-tab-dosage` |
| button | ข้อควรระวัง | `#mims-tab-precautions` |
| button | อาการไม่พึงประสงค์ | `#mims-tab-adverse_reactions` |
| button | ปฏิกิริยาระหว่างยา | `#mims-tab-interactions` |
| button | ดูทั้งหมด › | `getByRole('button', { name: 'ดูทั้งหมด ›' })` |
| button | เลื่อนไปทางซ้าย | `button:has(i.fa-chevron-left)` |
| button | สินค้าที่ต้องการสั่งซื้อใน MedEx: DECOLGEN PRIN 10 | `getByRole('button', { name: 'เพิ่มเป็นสินค้าที่ต้องการสั่งซื้อใน MedEx' })` |
| button | เพิ่ม DECOLGEN PRIN 10'S. ลงตะกร้า | `getByRole('button', { name: 'เพิ่มลงตะกร้า' })` |
| button | สินค้าที่ต้องการสั่งซื้อใน MedEx: DECOLGEN PRIN 2* | `getByRole('button', { name: 'เพิ่มเป็นสินค้าที่ต้องการสั่งซื้อใน MedEx' })` |
| button | เพิ่ม DECOLGEN PRIN 2*10'S ลงตะกร้า | `getByRole('button', { name: 'เพิ่มลงตะกร้า' })` |
| button | สินค้าที่ต้องการสั่งซื้อใน MedEx: DECOLGEN PRIN 4' | `getByRole('button', { name: 'เพิ่มเป็นสินค้าที่ต้องการสั่งซื้อใน MedEx' })` |
| button | เพิ่ม DECOLGEN PRIN 4'S. ลงตะกร้า | `getByRole('button', { name: 'เพิ่มลงตะกร้า' })` |
| button | สินค้าที่ต้องการสั่งซื้อใน MedEx: SARA รสทับทิม (1 | `getByRole('button', { name: 'เพิ่มเป็นสินค้าที่ต้องการสั่งซื้อใน MedEx' })` |
| button | เพิ่ม SARA รสทับทิม (120MG./5CC.) 60CC. ลงตะกร้า | `getByRole('button', { name: 'เพิ่มลงตะกร้า' })` |
| button | สินค้าที่ต้องการสั่งซื้อใน MedEx: TIFFY DEY TABLET | `getByRole('button', { name: 'เพิ่มเป็นสินค้าที่ต้องการสั่งซื้อใน MedEx' })` |
| button | เพิ่ม TIFFY DEY TABLETS 4'S ลงตะกร้า | `getByRole('button', { name: 'เพิ่มลงตะกร้าไม่ได้' })` |
| button | เลื่อนไปทางขวา | `button:has(i.fa-chevron-right)` |