# https://telepharmacy-cms.vercel.app/home
เก็บเมื่อ 23/12/2569 09:47:13 · 47 element

| element | label/text | selector แนะนำ |
|---|---|---|
| input:text | ค้นหา ชื่อ, LINE, เบอร์โทร | `[placeholder="ค้นหา ชื่อ, LINE, เบอร์โทร"]` |
| select |  | `select:has(option:text-is("ทั้งหมด"))` |
| input:text | พิมพ์ข้อความ… | `[placeholder="พิมพ์ข้อความ…"]` |
| button |  | `button[type="submit"] (ซ้ำ/ไม่มี attr เฉพาะ — ใช้ .nth() หรือดู .aria.yml) (×3 — ใช้ .nth()/filter)` |
| button | Follow up | `getByRole('button', { name: 'Follow up' })` |
| button | Pause | `getByRole('button', { name: 'Pause' })` |
| button | Close Encounter | `getByRole('button', { name: 'Close Encounter' })` |
| button | ถอนตัวออก | `getByRole('button', { name: 'ถอนตัวออก' })` |
| button | แก้ไข | `getByRole('button', { name: 'แก้ไข' })` |
| input:number | 120 | `input[type="number"] (ซ้ำ/ไม่มี attr เฉพาะ — ใช้ .nth() หรือดู .aria.yml)` |
| input:number | 178 | `input[type="number"] (ซ้ำ/ไม่มี attr เฉพาะ — ใช้ .nth() หรือดู .aria.yml)` |
| textarea |  | `textarea[type="textarea"] (ซ้ำ/ไม่มี attr เฉพาะ — ใช้ .nth() หรือดู .aria.yml) (×3 — ใช้ .nth()/filter)` |
| button | ดูรายการสั่งซื้อก่อนหน้าของคนไข้นี้ | `getByRole('button', { name: 'ดูรายการสั่งซื้อก่อนหน้าของคนไข้นี้' })` |
| button | อาการเบื้องต้นที่พบ (Chief Complaint)* | `getByRole('button', { name: 'อาการเบื้องต้นที่พบ (Chief Complaint)*' })` |
| button | ยาที่ใช้รักษาอาการก่อนพบเภสัช | `getByRole('button', { name: 'ยาที่ใช้รักษาอาการก่อนพบเภสัช' })` |
| button | ยา/อาหารเสริม/สมุนไพรที่ใช้ประจำ | `getByRole('button', { name: 'ยา/อาหารเสริม/สมุนไพรที่ใช้ประจำ' })` |
| button | ผลการวินิจฉัย (Diagnosis)* | `getByRole('button', { name: 'ผลการวินิจฉัย (Diagnosis)*' })` |
| button | คำแนะนำและแผนติดตามผล (Advice & Follow-up)* | `getByRole('button', { name: 'คำแนะนำและแผนติดตามผล (Advice & Follow-up)*' })` |
| button | ข้อมูลการส่งต่อสถานพยาบาล (Referral) | `getByRole('button', { name: 'ข้อมูลการส่งต่อสถานพยาบาล (Referral)' })` |
| button | ประวัติการรับบริการ ดูเคสย้อนหลังของผู้ป่วยรายนี้  | `getByRole('button', { name: 'ประวัติการรับบริการ ดูเคสย้อนหลังของผู้ป่วยรายนี้ ' })` |
| textarea | บ้านเลขที่ ถนน ซอย… | `[placeholder="บ้านเลขที่ ถนน ซอย…"]` |
| input:text |  | `input[type="text"] (ซ้ำ/ไม่มี attr เฉพาะ — ใช้ .nth() หรือดู .aria.yml) (×4 — ใช้ .nth()/filter)` |
| input:text | เช่น 13.7563 (เว้นว่าง = หาให้อัตโนมัติ) | `[placeholder="เช่น 13.7563 (เว้นว่าง = หาให้อัตโนมัติ)"]` |
| input:text | เช่น 100.5018 | `[placeholder="เช่น 100.5018"]` |
| textarea | รายละเอียดเพิ่มเติมสำหรับการจัดส่ง… | `[placeholder="รายละเอียดเพิ่มเติมสำหรับการจัดส่ง…"]` |
| button | บันทึกที่อยู่จัดส่ง (แทนผู้ป่วย) | `getByRole('button', { name: 'บันทึกที่อยู่จัดส่ง (แทนผู้ป่วย)' })` |
| button | ขอให้ผู้ป่วยเลือกวิธีรับยา | `getByRole('button', { name: 'ขอให้ผู้ป่วยเลือกวิธีรับยา' })` |
| button | ค้นหายาและร้านยา | `getByRole('button', { name: 'ค้นหายาและร้านยา' })` |
| input:number |  | `input[type="number"] (ซ้ำ/ไม่มี attr เฉพาะ — ใช้ .nth() หรือดู .aria.yml)` |
| button | เลือกขนส่ง | `getByRole('button', { name: 'เลือกขนส่ง' })` |
| input:number | 0 | `input[type="number"] (ซ้ำ/ไม่มี attr เฉพาะ — ใช้ .nth() หรือดู .aria.yml)` |
| button | 🎟️ ใช้คูปอง Hato | `getByRole('button', { name: '🎟️ ใช้คูปอง Hato' })` |
| button | ยืนยันการชำระเงิน | `getByRole('button', { name: 'ยืนยันการชำระเงิน' })` |
| button | ค้นหายา | `getByRole('button', { name: 'ค้นหายา' })` |
| button | ค้นหาชุดยา | `getByRole('button', { name: 'ค้นหาชุดยา' })` |
| input:text | ค้นหาสินค้ากลาง Medcare จากชื่อ/รหัส/ตัวยา | `[placeholder="ค้นหาสินค้ากลาง Medcare จากชื่อ/รหัส/ตัวยา"]` |
| button | ค้นหา | `getByRole('button', { name: 'ค้นหา' })` |
| button | เลือกแล้ว | `getByRole('button', { name: 'เลือกแล้ว' })` |
| button | ‹ ก่อนหน้า | `getByRole('button', { name: '‹ ก่อนหน้า' })` |
| button | 1 | `getByRole('button', { name: '1' })` |
| button | 2 | `getByRole('button', { name: '2' })` |
| button | 3 | `getByRole('button', { name: '3' })` |
| button | 8 | `getByRole('button', { name: '8' })` |
| button | ถัดไป › | `getByRole('button', { name: 'ถัดไป ›' })` |
| input:number | 1 | `input[type="number"] (ซ้ำ/ไม่มี attr เฉพาะ — ใช้ .nth() หรือดู .aria.yml)` |
| button | ยกเลิก | `getByRole('button', { name: 'ยกเลิก' })` |
| button | ถัดไป: เลือกร้านยา (1) | `getByRole('button', { name: 'ถัดไป: เลือกร้านยา (1)' })` |