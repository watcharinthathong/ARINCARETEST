# https://link-stg.arincare.com/companies/VNgInLfgga/settings/order
เก็บเมื่อ 17/12/2569 15:37:45 · 23 element

| element | label/text | selector แนะนำ |
|---|---|---|
| input:number | ยอดสั่งซื้อขั้นต่ำต่อหนึ่งออเดอร์ | `[placeholder="ยอดสั่งซื้อขั้นต่ำต่อหนึ่งออเดอร์"]` |
| textarea | หมายเหตุกำกับการสั่งซื้อ | `[placeholder="หมายเหตุที่แสดงให้ร้านขายยาเห็นก่อนยืนยันการสั่งซื้อ"]` |
| input:checkbox | Thai Post | `getByLabel('Thai Post')` |
| input:checkbox | DHL | `getByLabel('DHL')` |
| input:checkbox | KERRY | `getByLabel('KERRY')` |
| input:checkbox | SCG express | `getByLabel('SCG express')` |
| input:checkbox | อื่นๆ | `getByLabel('อื่นๆ')` |
| input:checkbox | EFFCL | `getByLabel('EFFCL')` |
| input:checkbox | INTER EXPR | `getByLabel('INTER EXPR')` |
| input:checkbox | Inter Express | `getByLabel('Inter Express')` |
| input:checkbox | Inter Exp | `getByLabel('Inter Exp')` |
| input:checkbox | Supplier | `getByLabel('Supplier') (×2 — ใช้ .nth()/filter)` |
| input:checkbox | Arincare | `getByLabel('Arincare') (×2 — ใช้ .nth()/filter)` |
| input:checkbox | sairungrawee | `getByLabel('sairungrawee')` |
| input:checkbox | สายรุ้งรวี | `getByLabel('สายรุ้งรวี')` |
| input:checkbox | สายรุ้ง แอดมิน | `getByLabel('สายรุ้ง แอดมิน')` |
| input:checkbox | ประภาพร | `getByLabel('ประภาพร') (×2 — ใช้ .nth()/filter)` |
| input:checkbox | Kantapong | `getByLabel('Kantapong')` |
| input:checkbox | ARINCARE | `getByLabel('ARINCARE')` |
| input:checkbox | Watcharin | `getByLabel('Watcharin')` |
| input:checkbox | Banyawat | `getByLabel('Banyawat')` |
| button | รีเซ็ต | `getByRole('button', { name: 'รีเซ็ต' })` |
| button | บันทึก | `getByRole('button', { name: 'บันทึก' })` |