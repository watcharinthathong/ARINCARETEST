# https://app-stg.arincare.com/companies/purchase-orders/create
เก็บเมื่อ 17/12/2569 13:25:07 · 29 element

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
| input:text | กรุณาเลือกสินค้า | `#product_reference_code_0` |
| input:text | รหัสสินค้าตามเจ้าหนี้ | `#supplier_product_reference_code_0` |
| input:text | ชื่อสินค้า | `#product_name_0` |
| button | ดูประวัติการซื้อของสินค้า | `#button_view_product_purchase_history_0` |
| input:number | จำนวนซื้อ | `#purchase_quantity_0` |
| input:number | จำนวนแถม | `#free_quantity_0` |
| select |  | `#units_0` |
| input:number | ราคาต่อหน่วย | `#price_per_unit_0` |
| input:number | ส่วนลด % | `#input-discount_percentage` |
| input:number | ส่วนลด ฿ | `[placeholder="ส่วนลด ฿"]` |
| textarea | หมายเหตุ | `#input-note` |
| a | ยกเลิก | `#button_cancel` |
| button | บันทึก | `#button_save` |