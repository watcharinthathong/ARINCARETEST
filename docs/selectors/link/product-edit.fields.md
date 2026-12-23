# https://link-stg.arincare.com/companies/VNgInLfgga/product/3853
เก็บเมื่อ 17/12/2569 15:36:43 · 33 element

| element | label/text | selector แนะนำ |
|---|---|---|
| input:text | ชื่อสินค้า | `getByLabel('ชื่อสินค้า')` |
| input:text | รหัสสินค้า | `getByLabel('รหัสสินค้า')` |
| input:text | รหัสสินค้าภายในบริษัท | `getByLabel('รหัสสินค้าภายในบริษัท')` |
| input:text | ประเภทสินค้า | `getByLabel('ประเภทสินค้า')` |
| input:checkbox |  | `input[type="checkbox"] (ซ้ำ/ไม่มี attr เฉพาะ — ใช้ .nth() หรือดู .aria.yml)` |
| input:checkbox |  | `tbody tr:nth-child(1) input[type="checkbox"] (แถวตาราง — เปลี่ยนเลขแถว/ใช้ tr:has-text())` |
| input:number |  | `tbody tr:nth-child(1) input[type="number"] (แถวตาราง — เปลี่ยนเลขแถว/ใช้ tr:has-text())` |
| button | monetization_on เพิ่มส่วนลด | `getByRole('button', { name: 'monetization_on เพิ่มส่วนลด' })` |
| input:radio |  | `tbody tr:nth-child(1) input[type="radio"] (แถวตาราง — เปลี่ยนเลขแถว/ใช้ tr:has-text())` |
| input:text |  | `tbody tr:nth-child(1) input[type="text"] (แถวตาราง — เปลี่ยนเลขแถว/ใช้ tr:has-text())` |
| input:text | Rows per page: | `getByLabel('Rows per page:')` |
| button | Previous page | `getByRole('button', { name: 'chevron_left' })` |
| button | Next page | `getByRole('button', { name: 'chevron_right' })` |
| input:checkbox | เปิดใช้งาน | `getByLabel('เปิดใช้งาน')` |
| input:text | วันที่เริ่มต้น | `getByLabel('วันที่เริ่มต้น')` |
| input:text | ถึงวันที่ | `getByLabel('ถึงวันที่')` |
| button | แจ้งเตือนทันที | `getByRole('button', { name: 'แจ้งเตือนทันที' })` |
| input:checkbox | สำเนาบัตรประชาชน | `getByLabel('สำเนาบัตรประชาชน')` |
| input:checkbox | สำเนาทะเบียนบ้าน | `getByLabel('สำเนาทะเบียนบ้าน')` |
| input:checkbox | ใบทะเบียนพาณิชย์ | `getByLabel('ใบทะเบียนพาณิชย์')` |
| input:checkbox | ใบทะเบียนภาษีมูลค่าเพิ่ม (ภพ 20) | `getByLabel('ใบทะเบียนภาษีมูลค่าเพิ่ม (ภพ 20)')` |
| input:checkbox | ใบอนุญาตขายยาแผนปัจจุบัน (ขย ๕) | `getByLabel('ใบอนุญาตขายยาแผนปัจจุบัน (ขย ๕)')` |
| input:checkbox | ใบอนุญาตผู้ประกอบวิชาชีพเภสัชกรรม | `getByLabel('ใบอนุญาตผู้ประกอบวิชาชีพเภสัชกรรม')` |
| input:checkbox | สมุดบัญชี | `getByLabel('สมุดบัญชี')` |
| input:number | ลำดับในการแสดงสินค้าบน Catalog (1 - แสดงก่อน, 999  | `[placeholder="ลำดับในการแสดงสินค้าบนแคตตาล็อก"]` |
| input:number | จำนวนคงเหลือ | `[placeholder="จำนวนคงเหลือ"]` |
| input:checkbox | เปิดใช้งานแสดงสินค้าชิ้นนี้บนแคตตาล็อกทันที | `getByLabel('เปิดใช้งานแสดงสินค้าชิ้นนี้บนแคตตาล็อกทันที')` |
| input:checkbox | ไม่แสดงใน product recommend ใน หน้า แคตตาล๊อกสินค้ | `getByLabel('ไม่แสดงใน product recommend ใน หน้า แคตตาล๊อกสินค้')` |
| input:text | คำอธิบายเพิ่มเติม | `getByLabel('คำอธิบายเพิ่มเติม')` |
| input:text | ข้อความแจ้งเตือน | `getByLabel('ข้อความแจ้งเตือน')` |
| input:text | สินค้าที่มักสับสนกัน | `[placeholder="พิมพ์ชื่อหรือรหัสสินค้าเพื่อค้นหา"]` |
| button | ย้อนกลับ | `getByRole('button', { name: 'ย้อนกลับ' })` |
| button | บันทึก | `getByRole('button', { name: 'บันทึก' })` |