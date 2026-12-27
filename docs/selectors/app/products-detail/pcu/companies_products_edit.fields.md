# https://app-stg.arincare.com/companies/products/edit#PCU00044
เก็บเมื่อ 27/12/2569 11:23:41 · 25 element

| element | label/text | selector แนะนำ |
|---|---|---|
| input:search | พิมพ์ชื่อสินค้าเพื่อค้นหา | `#select_product_typeahead` |
| input:checkbox | แสดงสินค้าทั้งหมด | `input[name="is_all"]` |
| input:text | รหัสสินค้า * | `#reference_code` |
| input:checkbox | เป็นสินค้าประเภทยา | `input[name="is_medicine"]` |
| input:text | ชื่อสินค้า * | `#name` |
| input:checkbox | เปิดใช้งานสินค้า | `#activate_checkbox` |
| input:text | ชื่อยาสามัญ | `input[name="generic_name"]` |
| input:checkbox | เปิดใช้งานสินค้าแถม | `input[name="is_free"]` |
| input:text | ชื่อย่อ | `input[name="short_name"]` |
| input:text | ชื่อเรียกเฉพาะ | `input[name="nickname"]` |
| a | หน่วย | `getByRole('link', { name: 'หน่วย' })` |
| a | บาร์โค้ด | `getByRole('link', { name: 'บาร์โค้ด' })` |
| a | ราคา | `getByRole('link', { name: 'ราคา' })` |
| a | ข้อมูลคลังสินค้า | `getByRole('link', { name: 'ข้อมูลคลังสินค้า' })` |
| a | ข้อมูลทางยา | `getByRole('link', { name: 'ข้อมูลทางยา' })` |
| a | ผู้แทนจำหน่าย | `getByRole('link', { name: 'ผู้แทนจำหน่าย' })` |
| a | สำหรับพิมพ์ | `getByRole('link', { name: 'สำหรับพิมพ์' })` |
| select | หน่วยเล็กสุด: | `#product-edit-unit-smallest` |
| input:number | 1 | `input[name="quantity_of_smallest_unit"]` |
| input:text |  | `input[name="volume"]` |
| input:checkbox |  | `input[name="is_retail"]` |
| button | ลบ | `getByRole('button', { name: 'ลบ' })` |
| button | เพิ่ม | `getByRole('button', { name: 'เพิ่ม' })` |
| button | รีเซ็ต | `getByRole('button', { name: 'รีเซ็ต' })` |
| button | บันทึก | `getByRole('button', { name: 'บันทึก' })` |