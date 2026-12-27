# https://app-stg.arincare.com/companies/purchase-orders/4857/edit
เก็บเมื่อ 27/12/2569 11:43:35 · 26 element

| element | label/text | selector แนะนำ |
|---|---|---|
| input:search | * ชื่อผู้จำหน่าย: | `#input-supplier_name` |
| a | เตรียมรายการ | `getByRole('link', { name: 'เตรียมรายการ' })` |
| input:text | * ชื่อผู้ติดต่อประสานงาน: | `#input-supplier_contact` |
| textarea | ที่อยู่ | `#input-supplier_address` |
| input:text | เบอร์ติดต่อ | `#input-supplier_phone_number` |
| input:email | อีเมล์ | `#input-supplier_email` |
| input:text | เลขประจำตัวผู้เสียภาษีผู้จำหน่าย | `#input-supplier_tax_id` |
| textarea | ที่อยู่สำหรับจัดส่ง | `#input-shipping_address` |
| input:text | เบอร์ติดต่อสถานที่จัดส่ง | `#input-shipping_phone_number` |
| input:email | อีเมล์ติดต่อสถานที่จัดส่ง | `#input-shipping_email` |
| input:number | เวลาการให้เครดิต | `#input-credit_term` |
| input:text | วันที่ครบกำหนดชำระค่าสินค้า | `#input-payment_date` |
| input:radio | no_vat | `#input-tax_types[value="no_vat"]` |
| input:radio | vat_included | `#input-tax_types[value="vat_included"]` |
| input:radio | vat_excluded | `#input-tax_types[value="vat_excluded"]` |
| input:checkbox | เฉพาะสินค้าที่มี | `#input-is_all` |
| input:number | ส่วนลด % | `#input-discount_percentage` |
| input:number | ส่วนลด ฿ | `[placeholder="ส่วนลด ฿"]` |
| textarea | หมายเหตุ | `#input-note` |
| a | ยกเลิก | `#button_cancel` |
| button | บันทึก | `#button_save` |
| button | พิมพ์ใบสั่งซื้อ | `#report-print-btn` |
| button | Close | `getByRole('button', { name: '×' })` |
| button | ปิดหน้าต่าง | `getByRole('button', { name: 'ปิดหน้าต่าง' })` |
| button | × | `getByRole('button', { name: '×' })` |
| a |  | `a (ซ้ำ/ไม่มี attr เฉพาะ — ใช้ .nth() หรือดู .aria.yml)` |