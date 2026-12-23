# https://telepharmacy-cms.vercel.app/home
เก็บเมื่อ 23/12/2569 09:56:38 · 39 element

| element | label/text | selector แนะนำ |
|---|---|---|
| input:text | ค้นหา ชื่อ, LINE, เบอร์โทร | `[placeholder="ค้นหา ชื่อ, LINE, เบอร์โทร"]` |
| select |  | `select:has(option:text-is("ทั้งหมด"))` |
| input:text | พิมพ์ข้อความ… | `[placeholder="พิมพ์ข้อความ…"]` |
| button |  | `button[type="submit"] (ซ้ำ/ไม่มี attr เฉพาะ — ใช้ .nth() หรือดู .aria.yml)` |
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
| button | ส่งแจ้งอีกครั้ง | `getByRole('button', { name: 'ส่งแจ้งอีกครั้ง' })` |
| button | ยืนยันผู้ป่วยรับยาแล้ว | `getByRole('button', { name: 'ยืนยันผู้ป่วยรับยาแล้ว' })` |
| button | ยกเลิกคำสั่งซื้อ (คืน Stock อัตโนมัติ) | `getByRole('button', { name: 'ยกเลิกคำสั่งซื้อ (คืน Stock อัตโนมัติ)' })` |
| div | ชำระเงินแล้ว — ใบสั่งยาถูกล็อก แก้ไขไม่ได้ ORD-202 | `[data-testid="paid-prescription-readonly"]` |
| div | สถานะร้านยาเครือข่าย รีเฟรช ชำระเงินแล้ว · รอร้านย | `[data-testid="ep-network-status"]` |
| button | รีเฟรช | `[data-testid="ep-network-status-refresh"]` |
| span | ชำระเงินแล้ว · รอร้านยารับใบสั่งยา | `[data-testid="ep-network-status-label"]` |
| div | วิธีใช้ยา ยังไม่ได้ส่ง — ระบบจะส่งให้อัตโนมัติตอนส | `[data-testid="usage-instructions"]` |
| p | ยังไม่ได้ส่ง — ระบบจะส่งให้อัตโนมัติตอนส่งมอบยา | `[data-testid="usage-instructions-status"]` |
| button | ส่งวิธีใช้ยา | `[data-testid="usage-instructions-send"]` |
| input:number |  | `input[type="number"] (ซ้ำ/ไม่มี attr เฉพาะ — ใช้ .nth() หรือดู .aria.yml)` |
| button | เลือกขนส่ง | `getByRole('button', { name: 'เลือกขนส่ง' })` |
| input:number | 0 | `input[type="number"] (ซ้ำ/ไม่มี attr เฉพาะ — ใช้ .nth() หรือดู .aria.yml)` |
| button | ชำระเงินแล้ว | `getByRole('button', { name: 'ชำระเงินแล้ว' })` |