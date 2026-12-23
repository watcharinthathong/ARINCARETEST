# https://admin-stg.arincare.com/popup-notifications/159/edit
เก็บเมื่อ 17/12/2569 14:52:01 · 59 element

| element | label/text | selector แนะนำ |
|---|---|---|
| a | กลับหน้ารายการ | `getByRole('link', { name: 'กลับหน้ารายการ' })` |
| button | ดูตัวอย่าง (Preview) | `getByRole('button', { name: 'ดูตัวอย่าง (Preview)' })` |
| button | บันทึกการแก้ไข | `getByRole('button', { name: 'บันทึกการแก้ไข' })` |
| input:text | ชื่อหัวข้อป็อปอัพ * | `[placeholder="เช่น แจ้งปรับปรุงระบบประจำเดือน, ข่าวสารประชาสัมพันธ์"]` |
| input:text | รหัสอ้างอิง (Code) | `[placeholder="เช่น POPUP_NOTICE_2026"]` |
| select | สถานะ * | `.form-group:has(label:text-is("สถานะ *")) select` |
| input:datetime-local | วันเวลาเริ่มต้น * | `.form-group:has(label:text-is("วันเวลาเริ่มต้น *")) input` |
| input:datetime-local | วันเวลาสิ้นสุด * | `.form-group:has(label:text-is("วันเวลาสิ้นสุด *")) input` |
| input:checkbox | Web-App (ERP หลังร้าน) | `getByLabel('Web-App (ERP หลังร้าน)')` |
| input:checkbox | POS-v2 (หน้าร้านขายยา) | `getByLabel('POS-v2 (หน้าร้านขายยา)')` |
| input:checkbox | Med-Ex (ระบบสั่งซื้อยา) | `getByLabel('Med-Ex (ระบบสั่งซื้อยา)')` |
| select | ความถี่ในการแสดงผล (Display Frequency) | `.form-group:has(label:text-is("ความถี่ในการแสดงผล (Display Frequency)")) select` |
| input:radio | ทุกร้านค้าและสาขา (Global) | `getByLabel('ทุกร้านค้าและสาขา (Global)')` |
| input:radio | กำหนดเฉพาะร้านค้า / สาขา | `getByLabel('กำหนดเฉพาะร้านค้า / สาขา')` |
| button | SM | `getByRole('button', { name: 'SM' })` |
| button | MD | `getByRole('button', { name: 'MD' })` |
| button | LG | `getByRole('button', { name: 'LG' })` |
| button | XL | `getByRole('button', { name: 'XL' })` |
| button | 2XL | `getByRole('button', { name: '2XL' })` |
| button | จำลอง Modal จริง | `getByRole('button', { name: 'จำลอง Modal จริง' })` |
| button | โปรโมชั่นสินค้า + แบนเนอร์ | `getByRole('button', { name: 'โปรโมชั่นสินค้า + แบนเนอร์' })` |
| button | ประกาศแจ้งปิดปรับปรุงระบบ | `getByRole('button', { name: 'ประกาศแจ้งปิดปรับปรุงระบบ' })` |
| button | แนะนำฟีเจอร์ใหม่ | `getByRole('button', { name: 'แนะนำฟีเจอร์ใหม่' })` |
| button | ข่าวประชาสัมพันธ์ทั่วไป | `getByRole('button', { name: 'ข่าวประชาสัมพันธ์ทั่วไป' })` |
| button | สลับไปโหมดเขียนโค้ด Raw HTML | `getByRole('button', { name: 'สลับไปโหมดเขียนโค้ด Raw HTML' })` |
| select |  | `select:has(option:text-is("ปกติ (Paragraph)"))` |
| select |  | `select:has(option:text-is("Kanit (คณิต) - ค่าเริ่มต้น"))` |
| select |  | `select:has(option:text-is("ขนาดฟอนต์"))` |
| button | ตัวหนา (Ctrl+B) | `getByRole('button', { name: 'ตัวหนา (Ctrl+B)' })` |
| button | ตัวเอียง (Ctrl+I) | `getByRole('button', { name: 'ตัวเอียง (Ctrl+I)' })` |
| button | ขีดเส้นใต้ (Ctrl+U) | `getByRole('button', { name: 'ขีดเส้นใต้ (Ctrl+U)' })` |
| button | ขีดฆ่า | `getByRole('button', { name: 'ขีดฆ่า' })` |
| input:color | #0f172a | `input[type="color"] (ซ้ำ/ไม่มี attr เฉพาะ — ใช้ .nth() หรือดู .aria.yml)` |
| input:color | #fef08a | `input[type="color"] (ซ้ำ/ไม่มี attr เฉพาะ — ใช้ .nth() หรือดู .aria.yml)` |
| button | ล้างการจัดรูปแบบ | `getByRole('button', { name: 'ล้างการจัดรูปแบบ' })` |
| button | จัดชิดซ้าย | `getByRole('button', { name: 'จัดชิดซ้าย' })` |
| button | จัดกึ่งกลาง | `getByRole('button', { name: 'จัดกึ่งกลาง' })` |
| button | จัดชิดขวา | `getByRole('button', { name: 'จัดชิดขวา' })` |
| button | จัดเต็มบรรทัด | `getByRole('button', { name: 'จัดเต็มบรรทัด' })` |
| button | รายการแบบจุด (Bullet List) | `getByRole('button', { name: 'รายการแบบจุด (Bullet List)' })` |
| button | รายการแบบตัวเลข (Numbered List) | `getByRole('button', { name: 'รายการแบบตัวเลข (Numbered List)' })` |
| button | ลดการเยื้อง | `getByRole('button', { name: 'ลดการเยื้อง' })` |
| button | เพิ่มการเยื้อง | `getByRole('button', { name: 'เพิ่มการเยื้อง' })` |
| button | แทรกรูปภาพ | `getByRole('button', { name: 'แทรกรูปภาพ' })` |
| button | ลิงก์ | `getByRole('button', { name: 'ลิงก์' })` |
| button | ตาราง | `getByRole('button', { name: 'ตาราง' })` |
| button | เส้นคั่น | `getByRole('button', { name: 'เส้นคั่น' })` |
| button | กล่องไฮไลท์ | `getByRole('button', { name: 'กล่องไฮไลท์' })` |
| button | เลิกทำ (Undo) | `getByRole('button', { name: 'เลิกทำ (Undo)' })` |
| button | ทำซ้ำ (Redo) | `getByRole('button', { name: 'ทำซ้ำ (Redo)' })` |
| button | เพิ่มปุ่ม Action | `getByRole('button', { name: 'เพิ่มปุ่ม Action' })` |
| button | × | `getByRole('button', { name: '×' })` |
| input:text | เช่น สั่งซื้อเลย, ดูรายละเอียด | `[placeholder="เช่น สั่งซื้อเลย, ดูรายละเอียด"]` |
| select |  | `select:has(option:text-is("Primary (สีน้ำเงิน)"))` |
| select |  | `select:has(option:text-is("เปิดลิงก์ (Redirect URL)"))` |
| button | จำลองเปิด Modal จริง | `getByRole('button', { name: 'จำลองเปิด Modal จริง' })` |
| button | × | `getByRole('button', { name: '×' })` |
| button | รับทราบ | `getByRole('button', { name: 'รับทราบ' })` |
| button | คลิกที่นี่เพื่อเปิดหน้าต่าง Popup Modal จำลองขนาดจ | `getByRole('button', { name: 'คลิกที่นี่เพื่อเปิดหน้าต่าง Popup Modal จำลองขนาดจ' })` |