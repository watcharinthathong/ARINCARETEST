# https://pos-stg.arincare.com/
เก็บเมื่อ 27/12/2569 09:59:00 · 24 element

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
| select |  | `select:has(option:text-is("ไทย"))` |
| button | Close | `getByRole('button', { name: '×' })` |
| textarea | ข้อมูลยาเพิ่มเติม : | `textarea[name="drug_label_information"]` |
| input:checkbox | พิมพ์ฉลากยาแบบเดิม | `input[name="use_legacy_label"]` |
| input:checkbox | ไม่แสดงที่อยู่บนฉลากยา | `input[name="hide_address"]` |
| input:checkbox | บันทึกข้อมูลฉลากยา (ข้อมูลที่จะไม่ถูกบันทึก : ชื่อ | `#checkbox2` |
| input:checkbox | พิมพ์ “ข้อมูลยาเพิ่มเติม” ร่วมกับฉลากยา | `#checkbox3` |
| input:checkbox | ส่งวิธีใช้ยา | `input[name="send_drug_instruction"]` |
| button | รีเซ็ต | `getByRole('button', { name: 'รีเซ็ต' })` |
| button | ปิด | `getByRole('button', { name: 'ปิด' })` |
| button | พิมพ์ | `getByRole('button', { name: 'พิมพ์' })` |
| textarea |  | `textarea[type="textarea"] (ซ้ำ/ไม่มี attr เฉพาะ — ใช้ .nth() หรือดู .aria.yml)` |