# https://app-stg.arincare.com/companies/branches/LO6ri2vcZj/edit?tab=settings
เก็บเมื่อ 17/12/2569 13:56:10 · 42 element

| element | label/text | selector แนะนำ |
|---|---|---|
| a | ข้อมูลสาขา | `getByRole('link', { name: 'ข้อมูลสาขา' })` |
| a | e-Prescription | `getByRole('link', { name: 'e-Prescription' })` |
| input:text | * ชื่อสาขา: | `[placeholder="ชื่อสาขา"]` |
| input:tel | หมายเลขโทรศัพท์: | `[placeholder="หมายเลขโทรศัพท์"]` |
| input:text | * หมายเลขอ้างอิง: | `[placeholder="หมายเลขอ้างอิง"]` |
| input:text | เลขใบอนุญาต: | `[placeholder="เลขใบอนุญาต"]` |
| select | * สำนักงานใหญ่: | `.form-group:has(label:text-is("* สำนักงานใหญ่:")) select` |
| select | * ใบกำกับภาษีอย่างย่อ: | `.form-group:has(label:text-is("* ใบกำกับภาษีอย่างย่อ:")) select` |
| select | * การออกเลขที่ใบกำกับภาษีอย่างย่อในใบเสร็จ: | `.form-group:has(label:text-is("* การออกเลขที่ใบกำกับภาษีอย่างย่อในใบเสร็จ:")) select` |
| select | การรับชำระผ่าน Thai QR Payment: | `.form-group:has(label:text-is("การรับชำระผ่าน Thai QR Payment:")) select` |
| select | การรับชำระผ่าน Alipay & WeChat Pay (SCB Payment So | `.form-group:has(label:text-is("การรับชำระผ่าน Alipay & WeChat Pay (SCB Payment So")) select` |
| select | เปิดใช้งาน e-Prescription: | `.form-group:has(label:text-is("เปิดใช้งาน e-Prescription:")) select` |
| input:checkbox | จันทร์ | `getByLabel('จันทร์')` |
| input:checkbox | อังคาร | `getByLabel('อังคาร')` |
| input:checkbox | พุธ | `getByLabel('พุธ')` |
| input:checkbox | พฤหัสบดี | `getByLabel('พฤหัสบดี')` |
| input:checkbox | ศุกร์ | `getByLabel('ศุกร์')` |
| input:checkbox | เสาร์ | `getByLabel('เสาร์')` |
| input:checkbox | อาทิตย์ | `getByLabel('อาทิตย์')` |
| select | เวลาเปิด: | `.form-group:has(label:text-is("เวลาเปิด:")) select` |
| select | เวลาปิด: | `.form-group:has(label:text-is("เวลาปิด:")) select` |
| input:checkbox | แสดงชื่อบริษัท | `getByLabel('แสดงชื่อบริษัท')` |
| input:checkbox | แสดงชื่อสาขา | `getByLabel('แสดงชื่อสาขา')` |
| input:checkbox | แสดงที่อยู่ | `getByLabel('แสดงที่อยู่')` |
| input:checkbox | แสดงเบอร์โทรศัพท์ | `getByLabel('แสดงเบอร์โทรศัพท์')` |
| input:text | ชื่อผู้ใช้ | `[placeholder="ชื่อผู้ใช้"]` |
| input:password | รหัสผ่าน: | `[placeholder="กรอกเพื่อตั้งหรือเปลี่ยนรหัสผ่าน"]` |
| input:text | * ชื่อสถานที่: | `[placeholder="ชื่อสถานที่"]` |
| textarea | * ที่อยู่ 1: | `[placeholder="ที่อยู่ 1"]` |
| textarea | ที่อยู่ 2: | `[placeholder="ที่อยู่ 2"]` |
| select | * จังหวัด: | `.form-group:has(label:text-is("* จังหวัด:")) select` |
| select | * อำเภอ: | `.form-group:has(label:text-is("* อำเภอ:")) select` |
| select | * ตำบล: | `.form-group:has(label:text-is("* ตำบล:")) select` |
| input:text | * รหัสไปรษณีย์: | `.form-group:has(label:text-is("* รหัสไปรษณีย์:")) input` |
| input:checkbox | แสดงข้อมูลสาขานี้ใน Arincare Wiki | `getByLabel('แสดงข้อมูลสาขานี้ใน Arincare Wiki')` |
| input:number | ละติจูด | `[placeholder="ตัวอย่าง: 13.7161331"]` |
| input:number | ลองติจูด | `[placeholder="ตัวอย่าง: 100.5917665"]` |
| input:url | ลิงค์แผนที่ Google Maps | `[placeholder="คลิกที่ร้านของคุณในแผนที่ Google Maps แล้วคัดลอกลิงค์มาวางที่นี่"]` |
| textarea | คำอธิบายร้าน | `[placeholder="เวลาเปิดร้าน ชื่อเภสัชกร หรือคำอธิบายอื่นๆ"]` |
| button | เพิ่มรูปภาพ | `getByRole('button', { name: 'เพิ่มรูปภาพ' })` |
| button | ย้อนกลับ | `getByRole('button', { name: 'ย้อนกลับ' })` |
| button | บันทึก | `getByRole('button', { name: 'บันทึก' })` |