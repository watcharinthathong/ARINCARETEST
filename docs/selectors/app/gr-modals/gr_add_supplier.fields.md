# https://app-stg.arincare.com/companies/goods-receipts/582043/edit
เก็บเมื่อ 27/12/2569 13:04:25 · 50 element

| element | label/text | selector แนะนำ |
|---|---|---|
| button | เตรียมรายการ | `getByRole('button', { name: 'เตรียมรายการ' })` |
| button | ยังไม่จ่าย | `getByRole('button', { name: 'ยังไม่จ่าย' })` |
| a | ข้อมูลทั่วไป | `getByRole('link', { name: 'ข้อมูลทั่วไป' })` |
| a | รายการสินค้า (0) | `getByRole('link', { name: 'รายการสินค้า (0)' })` |
| a | พิมพ์ใบรับสินค้า | `getByRole('link', { name: 'พิมพ์ใบรับสินค้า' })` |
| button | Auto GR | `getByRole('button', { name: 'Auto GR' })` |
| button | เพิ่มสินค้ารับเข้า | `getByRole('button', { name: 'เพิ่มสินค้ารับเข้า' })` |
| button | บันทึก | `getByRole('button', { name: 'บันทึก' }) (×2 — ใช้ .nth()/filter)` |
| select | สาขาที่รับสินค้า * | `#input-branch` |
| button | [ไอคอน fa-plus-circle] | `#add-supplier-bt` |
| input:text | ผู้จัดจำหน่าย * | `#input-supplier` |
| input:text | ชื่อผู้ติดต่อ | `#input-supplier_contact` |
| textarea | ที่อยู่ผู้จัดจำหน่าย | `#input-supplier_address` |
| input:radio | ใช่ | `#one` |
| input:radio | ไม่ | `#two` |
| input:text | หมายเลขใบสั่งซื้อ | `#input-purchase_order` |
| button | [ไอคอน fa-search] | `button:has(i.fa-search)` |
| input:text | หมายเลขใบกำกับภาษี | `#tax-id` |
| input:text | วันที่ใบกำกับภาษี | `#tax_date` |
| button | [ไอคอน icon-calendar] | `button:has(i.icon-calendar) (×2 — ใช้ .nth()/filter)` |
| input:text | เบอร์โทรติดต่อ | `#supplier-phone-number` |
| input:email | E-mail | `#supplier-email` |
| input:text | วันที่สร้างใบรับสินค้า | `#created_at` |
| input:text | วันที่รับสินค้าตามเอกสาร | `#document_at` |
| input:number | เครดิต | `#credit` |
| input:text | ครบกำหนด | `#end` |
| input:number | จำนวนเงินที่จ่ายแล้ว | `#paid_amount` |
| input:number | จำนวนเงินค้างชำระ | `#overdue_amount` |
| select | วิธีคิดคำนวนภาษี | `#tax_types` |
| input:number | ภาษีมูลค่าเพิ่ม | `#tax_percentage` |
| select | ภาษีและต้นทุน | `#is_cost_with_tax` |
| input:number | ส่วนลด | `#discount_amount` |
| input:checkbox | ใช้ส่วนลดในการคำนวนต้นทุน | `getByLabel('ใช้ส่วนลดในการคำนวนต้นทุน')` |
| input:checkbox | คิดส่วนลดหลังรวมภาษี | `getByLabel('คิดส่วนลดหลังรวมภาษี')` |
| textarea | หมายเหตุ | `#input-note` |
| input:text | ชื่อเจ้าหนี้: | `#input-name` |
| input:text | ชื่อผู้ติดต่อ: | `#input-contact_name` |
| input:text | เบอร์ติดต่อ: | `#input-phone_number` |
| input:text | เบอร์มือถือ: | `#input-mobile_number` |
| input:text | หมายเลข FAX: | `#input-fax_number` |
| input:email | อีเมล์: | `#input-email` |
| input:text | ชื่อสถานที่: | `#address-name` |
| textarea | ที่อยู่ 1: | `#address-address1` |
| textarea | ที่อยู่ 2: | `#address-address2` |
| select | จังหวัด: | `#xaddress-province_id` |
| select | อำเภอ: | `#xaddress-city_id` |
| select | ตำบล: | `#xaddress-district_id` |
| input:text | รหัสไปรษณีย์: | `#xaddress-zipcode` |
| button | ยกเลิก | `getByRole('button', { name: 'ยกเลิก' })` |
| button | เพิ่ม | `getByRole('button', { name: 'เพิ่ม' })` |