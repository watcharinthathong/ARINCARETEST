# https://mc-cms-demo.arincare.com/encounter/new
เก็บเมื่อ 17/12/2569 15:35:06 · 38 element

| element | label/text | selector แนะนำ |
|---|---|---|
| input:text | ชื่อเรียกขณะปรึกษา | `[placeholder="ชื่อเรียกขณะปรึกษา"]` |
| button | ค้นหาคนไข้ | `getByRole('button', { name: 'ค้นหาคนไข้' })` |
| select |  | `select:has(option:text-is("ไม่ระบุ"))` |
| input:date | วันเกิด | `[placeholder="วันเกิด"]` |
| input:number | น้ำหนัก | `[placeholder="น้ำหนัก"]` |
| input:number | ส่วนสูง | `[placeholder="ส่วนสูง"]` |
| textarea | โรคประจำตัว | `[placeholder="โรคประจำตัว"]` |
| textarea | ยาที่แพ้ | `[placeholder="ยาที่แพ้"]` |
| input:text | เบอร์โทรศัพท์ | `[placeholder="เบอร์โทรศัพท์"]` |
| input:text | ชื่อผู้รับ | `[placeholder="ชื่อผู้รับ"]` |
| input:text | นามสกุลผู้รับ | `[placeholder="นามสกุลผู้รับ"]` |
| input:text | เบอร์โทรศัพท์ | `[placeholder="เบอร์โทรศัพท์"]` |
| textarea |  | `textarea[type="textarea"] (ซ้ำ/ไม่มี attr เฉพาะ — ใช้ .nth() หรือดู .aria.yml)` |
| textarea |  | `textarea[name="chief_complaint"]` |
| textarea |  | `textarea[name="current_medication"]` |
| textarea |  | `textarea[name="medication_history"]` |
| textarea |  | `textarea[name="diagnosis"]` |
| textarea |  | `textarea[name="others"]` |
| textarea |  | `textarea[name="order_remark"]` |
| button | ค้นหายาและร้านยา | `getByRole('button', { name: 'ค้นหายาและร้านยา' })` |
| button | สร้างชุดยา | `getByRole('button', { name: 'สร้างชุดยา' })` |
| button | รายละเอียดการใช้ยา | `getByRole('button', { name: 'รายละเอียดการใช้ยา' })` |
| select |  | `select[type="select-one"] (ซ้ำ/ไม่มี attr เฉพาะ — ใช้ .nth() หรือดู .aria.yml)` |
| input:number |  | `input[type="number"] (ซ้ำ/ไม่มี attr เฉพาะ — ใช้ .nth() หรือดู .aria.yml)` |
| input:number |  | `input[type="number"] (ซ้ำ/ไม่มี attr เฉพาะ — ใช้ .nth() หรือดู .aria.yml)` |
| button | - / - | `getByRole('button', { name: '- / -' })` |
| input:number |  | `input[type="number"] (ซ้ำ/ไม่มี attr เฉพาะ — ใช้ .nth() หรือดู .aria.yml)` |
| button | (เภสัช) ยืนยันการชำระเงิน | `getByRole('button', { name: '(เภสัช) ยืนยันการชำระเงิน' })` |
| input:tel | ค้นหาข้อมูลคนไข้* : | `#query` |
| button | ค้นหา | `getByRole('button', { name: 'ค้นหา' })` |
| button | ปิด | `getByRole('button', { name: 'ปิด' })` |
| button | เลือก | `getByRole('button', { name: 'เลือก' })` |
| button | ลบ | `getByRole('button', { name: 'ลบ' })` |
| button | กลับไปหน้า HOME | `getByRole('button', { name: 'กลับไปหน้า HOME' })` |
| button | Preview ข้อความ TH | `getByRole('button', { name: 'Preview ข้อความ TH' })` |
| button | บันทึกข้อมูล | `getByRole('button', { name: 'บันทึกข้อมูล' })` |
| button | รับเคสช่องทาง Chat | `getByRole('button', { name: 'รับเคสช่องทาง Chat' })` |
| button | - | `getByRole('button', { name: '-' })` |