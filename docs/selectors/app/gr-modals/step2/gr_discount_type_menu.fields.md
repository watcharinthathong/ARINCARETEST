# https://app-stg.arincare.com/companies/goods-receipts/582043/edit
เก็บเมื่อ 27/12/2569 13:09:12 · 59 element

| element | label/text | selector แนะนำ |
|---|---|---|
| button | เตรียมรายการ | `getByRole('button', { name: 'เตรียมรายการ' })` |
| button | ยังไม่จ่าย | `getByRole('button', { name: 'ยังไม่จ่าย' })` |
| a | ข้อมูลทั่วไป | `getByRole('link', { name: 'ข้อมูลทั่วไป' })` |
| a | รายการสินค้า (0) | `getByRole('link', { name: 'รายการสินค้า (0)' })` |
| a | พิมพ์ใบรับสินค้า | `getByRole('link', { name: 'พิมพ์ใบรับสินค้า' })` |
| button | Auto GR | `getByRole('button', { name: 'Auto GR' })` |
| button | เพิ่มสินค้ารับเข้า | `getByRole('button', { name: 'เพิ่มสินค้ารับเข้า' })` |
| button | บันทึก | `getByRole('button', { name: 'บันทึก' }) (×3 — ใช้ .nth()/filter)` |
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
| button | [ไอคอน icon-calendar] | `button:has(i.icon-calendar) (×4 — ใช้ .nth()/filter)` |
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
| input:checkbox | ค้นหาสินค้าทั้งหมด | `getByLabel('ค้นหาสินค้าทั้งหมด')` |
| input:text | ชื่อสินค้า ค้นหาสินค้าทั้งหมด | `#input-product2` |
| select | หน่วย | `#input-unit2` |
| input:text | เลขที่ผลิต | `#production_code` |
| input:text | MFG | `#manufacture_date` |
| input:text | EXP | `#expire_date` |
| input:number | จำนวนซื้อ | `#stock_in_quantity` |
| input:number | จำนวนแถม | `#free_quantity` |
| input:number | ราคาซื้อ / AMP | `#price_per_unit` |
| button | PERCENT | `getByRole('button', { name: 'PERCENT' })` |
| a | PERCENT | `getByRole('link', { name: 'PERCENT' })` |
| a | CASH | `getByRole('link', { name: 'CASH' })` |
| input:number | ส่วนลดขั้นที่ 1 | `#discount1` |
| input:number | ส่วนลดขั้นที่ 2 | `#discount2` |
| input:number | ส่วนลดขั้นที่ 3 | `#discount3` |
| input:number | ต้นทุนอื่นๆ / หน่วย (เช่น ค่าขนส่ง ค่าสต๊อค เฉลี่ย | `#cost_other` |
| input:number | ลดท้ายบิลเฉลี่ย / AMP | `#avgCostPerUnit` |
| input:text | ต้นทุนแนะนำ / AMP | `#cost_per_unit_after_discount` |
| input:number | ต้นทุน / AMP | `#cost_per_unit` |
| input:checkbox | ข.ย.9 | `getByLabel('ข.ย.9')` |
| input:checkbox | ข.ย.10 | `getByLabel('ข.ย.10')` |
| input:checkbox | ข.ย.11 | `getByLabel('ข.ย.11')` |
| button | ตั้งราคา | `getByRole('button', { name: 'ตั้งราคา' })` |
| button | ยกเลิก | `getByRole('button', { name: 'ยกเลิก' })` |