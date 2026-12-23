# https://link-stg.arincare.com/companies/VNgInLfgga/reports/sales-summary-report
เก็บเมื่อ 17/12/2569 15:37:35 · 11 element

| element | label/text | selector แนะนำ |
|---|---|---|
| input:text | เลขที่ออเดอร์ ชื่อเจ้าหนี้ | `[placeholder="เลขที่ออเดอร์ ชื่อเจ้าหนี้"]` |
| input:text | ตั้งแต่วันที่ | `[placeholder="ตั้งแต่วันที่"]` |
| input:text | ถึงวันที่ | `[placeholder="ถึงวันที่"]` |
| input:text | สถานะออเดอร์ | `[placeholder="สถานะออเดอร์"] (×2 — ใช้ .nth()/filter)` |
| button | search ค้นหา | `getByRole('button', { name: 'search ค้นหา' })` |
| button | พิมพ์รายงาน | `getByRole('button', { name: 'พิมพ์รายงาน' })` |
| button | บันทึกเป็น EXCEL | `getByRole('button', { name: 'บันทึกเป็น EXCEL' })` |
| button | arrow_left | `getByRole('button', { name: 'arrow_left' })` |
| button | 1 | `getByRole('button', { name: '1' })` |
| button | 2 | `getByRole('button', { name: '2' })` |
| button | arrow_right | `getByRole('button', { name: 'arrow_right' })` |