# https://app-stg.arincare.com/companies/tax-invoices/1756
เก็บเมื่อ 17/12/2569 14:25:40 · 29 element

| element | label/text | selector แนะนำ |
|---|---|---|
| a | สร้างใบกำกับภาษี | `getByRole('link', { name: 'สร้างใบกำกับภาษี' })` |
| select | สาขาที่ขาย: | `.form-group:has(label:text-is("สาขาที่ขาย:")) select` |
| select | สาขาผู้ออกใบกำกับภาษี: | `.form-group:has(label:text-is("สาขาผู้ออกใบกำกับภาษี:")) select` |
| input:text | ลูกค้า / ผู้ซื้อ: | `[placeholder="ลูกค้า / ผู้ซื้อ"]` |
| textarea | ที่อยู่ลูกค้า: | `[placeholder="ที่อยู่ลูกค้า"]` |
| input:text | เลขประจำตัวผู้เสียภาษี: | `[placeholder="เลขประจำตัวผู้เสียภาษี"]` |
| input:text | สำนักงาน / สาขา: | `[placeholder="สำนักงาน / สาขา"]` |
| input:text | ผู้ติดต่อ: | `[placeholder="ผู้ติดต่อ"]` |
| input:text | เบอร์โทรติดต่อ: | `[placeholder="เบอร์โทรติดต่อ"]` |
| input:email | อีเมล: | `[placeholder="อีเมล"]` |
| input:text | ชื่อโปรเจ็ค: | `[placeholder="ชื่อโปรเจ็ค"]` |
| input:text | หมายเลขใบเสร็จรับเงิน: | `[placeholder="หมายเลขใบเสร็จรับเงิน"]` |
| input:text | วันที่: | `#dp1797492338081` |
| input:text | ครบกำหนด: | `#dp1797492338083` |
| input:text | ผู้ทำรายการ: | `[placeholder="ผู้ทำรายการ"]` |
| select | ภาษี: | `.form-group:has(label:text-is("ภาษี:")) select` |
| input:text | ราคารวม: | `[placeholder="ราคารวม"]` |
| input:text |  | `tbody tr:nth-child(1) input[type="text"] (แถวตาราง — เปลี่ยนเลขแถว/ใช้ tr:has-text())` |
| input:text |  | `tbody tr:nth-child(1) input[type="text"] (แถวตาราง — เปลี่ยนเลขแถว/ใช้ tr:has-text())` |
| input:number |  | `tbody tr:nth-child(1) input[type="number"] (แถวตาราง — เปลี่ยนเลขแถว/ใช้ tr:has-text())` |
| select |  | `select:has(option:text-is("BT"))` |
| input:number |  | `tbody tr:nth-child(1) input[type="number"] (แถวตาราง — เปลี่ยนเลขแถว/ใช้ tr:has-text())` |
| input:number |  | `input[type="number"] (ซ้ำ/ไม่มี attr เฉพาะ — ใช้ .nth() หรือดู .aria.yml)` |
| input:checkbox | หัก ณ ที่จ่าย | `getByLabel('หัก ณ ที่จ่าย')` |
| select |  | `select:has(option:text-is("1%"))` |
| textarea | หมายเหตุใบกำกับภาษี | `.form-group:has(label:text-is("หมายเหตุใบกำกับภาษี")) textarea` |
| textarea | ข้อจดบันทึก (สำหรับใช้ภายในบริษัท) | `.form-group:has(label:text-is("ข้อจดบันทึก (สำหรับใช้ภายในบริษัท)")) textarea` |
| a | ย้อนกลับ | `getByRole('link', { name: 'ย้อนกลับ' })` |
| button | พิมพ์ | `getByRole('button', { name: 'พิมพ์' })` |