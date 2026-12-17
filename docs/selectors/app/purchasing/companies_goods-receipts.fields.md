# https://app-stg.arincare.com/companies/goods-receipts
เก็บเมื่อ 17/12/2569 13:25:12 · 70 element

| element | label/text | selector แนะนำ |
|---|---|---|
| input:search | เลขที่เอกสาร, ชื่อสินค้า, ชื่อบริษัทเจ้าหนี้, เลขใบกำกับภาษี | `input[name="keyword"]` |
| input:text | วันที่สร้างใบรับสินค้าจาก | `#from_date` |
| button | [ไอคอน icon-calendar] | `button:has(i.icon-calendar)` |
| input:text | ถึง | `#finished_at` |
| button | [ไอคอน icon-calendar] | `button:has(i.icon-calendar)` |
| input:text | วันที่รับสินค้าตามเอกสารจาก | `#document_at` |
| button | [ไอคอน icon-calendar] | `button:has(i.icon-calendar)` |
| input:text | ถึง | `#document_finished_at` |
| button | [ไอคอน icon-calendar] | `button:has(i.icon-calendar)` |
| input:text | วันที่รับเข้าจาก | `#receipt_at` |
| button | [ไอคอน icon-calendar] | `button:has(i.icon-calendar)` |
| input:text | ถึง | `#receipt_finished_at` |
| button | [ไอคอน icon-calendar] | `button:has(i.icon-calendar)` |
| input:checkbox | เตรียมรายการ | `getByLabel('เตรียมรายการ')` |
| input:checkbox | ดำเนินการ | `getByLabel('ดำเนินการ')` |
| input:checkbox | เสร็จสมบูรณ์ | `getByLabel('เสร็จสมบูรณ์')` |
| input:checkbox | ยกเลิก | `getByLabel('ยกเลิก')` |
| input:checkbox | ยังจ่ายไม่ครบ | `getByLabel('ยังจ่ายไม่ครบ')` |
| input:checkbox | จ่ายครบแล้ว | `getByLabel('จ่ายครบแล้ว')` |
| input:checkbox | แสดง GR สินค้าจำลอง | `getByLabel('แสดง GR สินค้าจำลอง')` |
| input:checkbox | แสดงใบรับสินค้าจริง | `getByLabel('แสดงใบรับสินค้าจริง')` |
| input:checkbox | แสดงใบรับสินค้าจากการโอนย้าย | `getByLabel('แสดงใบรับสินค้าจากการโอนย้าย')` |
| button | ค้นหา | `getByRole('button', { name: 'ค้นหา' })` |
| button | รีเซ็ต | `getByRole('button', { name: 'รีเซ็ต' })` |
| a | 🚚 ขายส่ง ถูก‼️ จัดส่งไว💯 | `getByRole('link', { name: '🚚 ขายส่ง ถูก‼️ จัดส่งไว💯' })` |
| button | เพิ่มใบรับสินค้า | `getByRole('button', { name: 'เพิ่มใบรับสินค้า' })` |
| button | เตรียมรายการ | `getByRole('button', { name: 'เตรียมรายการ' })` |
| button | ยังไม่จ่าย | `getByRole('button', { name: 'ยังไม่จ่าย' })` |
| a | [ไอคอน fa-file-text-o] | `a:has(i.fa-file-text-o)` |
| a | [ไอคอน fa-pencil] | `a:has(i.fa-pencil)` |
| button | [ไอคอน fa-trash-o] | `button:has(i.fa-trash-o)` |
| button | เตรียมรายการ | `getByRole('button', { name: 'เตรียมรายการ' })` |
| button | ยังไม่จ่าย | `getByRole('button', { name: 'ยังไม่จ่าย' })` |
| a | [ไอคอน fa-file-text-o] | `a:has(i.fa-file-text-o)` |
| a | [ไอคอน fa-pencil] | `a:has(i.fa-pencil)` |
| button | [ไอคอน fa-trash-o] | `button:has(i.fa-trash-o)` |
| button | เตรียมรายการ | `getByRole('button', { name: 'เตรียมรายการ' })` |
| button | ยังไม่จ่าย | `getByRole('button', { name: 'ยังไม่จ่าย' })` |
| a | [ไอคอน fa-file-text-o] | `a:has(i.fa-file-text-o)` |
| a | [ไอคอน fa-pencil] | `a:has(i.fa-pencil)` |
| button | [ไอคอน fa-trash-o] | `button:has(i.fa-trash-o)` |
| button | เสร็จสมบูรณ์ | `getByRole('button', { name: 'เสร็จสมบูรณ์' })` |
| button | ยังไม่จ่าย | `getByRole('button', { name: 'ยังไม่จ่าย' })` |
| a | [ไอคอน fa-file-text-o] | `a:has(i.fa-file-text-o)` |
| a | [ไอคอน fa-pencil] | `a:has(i.fa-pencil)` |
| button | เสร็จสมบูรณ์ | `getByRole('button', { name: 'เสร็จสมบูรณ์' })` |
| button | ยังไม่จ่าย | `getByRole('button', { name: 'ยังไม่จ่าย' })` |
| a | [ไอคอน fa-file-text-o] | `a:has(i.fa-file-text-o)` |
| a | [ไอคอน fa-pencil] | `a:has(i.fa-pencil)` |
| button | เสร็จสมบูรณ์ | `getByRole('button', { name: 'เสร็จสมบูรณ์' })` |
| button | ยังไม่จ่าย | `getByRole('button', { name: 'ยังไม่จ่าย' })` |
| a | [ไอคอน fa-file-text-o] | `a:has(i.fa-file-text-o)` |
| a | [ไอคอน fa-pencil] | `a:has(i.fa-pencil)` |
| button | เสร็จสมบูรณ์ | `getByRole('button', { name: 'เสร็จสมบูรณ์' })` |
| button | ยังไม่จ่าย | `getByRole('button', { name: 'ยังไม่จ่าย' })` |
| a | [ไอคอน fa-file-text-o] | `a:has(i.fa-file-text-o)` |
| a | [ไอคอน fa-pencil] | `a:has(i.fa-pencil)` |
| button | เสร็จสมบูรณ์ | `getByRole('button', { name: 'เสร็จสมบูรณ์' })` |
| button | ยังไม่จ่าย | `getByRole('button', { name: 'ยังไม่จ่าย' })` |
| a | [ไอคอน fa-file-text-o] | `a:has(i.fa-file-text-o)` |
| a | [ไอคอน fa-pencil] | `a:has(i.fa-pencil)` |
| button | เสร็จสมบูรณ์ | `getByRole('button', { name: 'เสร็จสมบูรณ์' })` |
| button | ยังไม่จ่าย | `getByRole('button', { name: 'ยังไม่จ่าย' })` |
| a | [ไอคอน fa-file-text-o] | `a:has(i.fa-file-text-o)` |
| a | [ไอคอน fa-pencil] | `a:has(i.fa-pencil)` |
| button | เสร็จสมบูรณ์ | `getByRole('button', { name: 'เสร็จสมบูรณ์' })` |
| button | ยังไม่จ่าย | `getByRole('button', { name: 'ยังไม่จ่าย' })` |
| a | [ไอคอน fa-file-text-o] | `a:has(i.fa-file-text-o)` |
| a | [ไอคอน fa-pencil] | `a:has(i.fa-pencil)` |
| a | 💡MedEx Shopping Tips สังเกตป้ายโปรโมชั่นและราคาพิ | `getByRole('link', { name: '💡MedEx Shopping Tips สังเกตป้ายโปรโมชั่นและราคาพิ' })` |