# https://admin-stg.arincare.com/products/edit#new
เก็บเมื่อ 17/12/2569 14:51:23 · 18 element

| element | label/text | selector แนะนำ |
|---|---|---|
| input:search | ค้นหาสินค้า | `input[name="keyword"]` |
| button | ค้นหา | `getByRole('button', { name: 'ค้นหา' })` |
| button | เพิ่มสินค้า | `getByRole('button', { name: 'เพิ่มสินค้า' })` |
| button | รีเฟรชข้อมูล | `getByRole('button', { name: 'รีเฟรชข้อมูล' })` |
| input:text | รหัสสินค้า * | `#reference_code` |
| input:checkbox | เป็นสินค้าประเภทยา | `input[name="is_medicine"]` |
| input:text | ชื่อสินค้า * | `#name` |
| input:checkbox | สินค้า Active | `input[name="status"]` |
| input:text | ชื่อย่อ * | `#short_name` |
| input:text | สินค้าทดแทน: | `input[name="replacement_name"]` |
| a | ข้อมูลคลังสินค้า | `getByRole('link', { name: 'ข้อมูลคลังสินค้า' })` |
| a | หน่วย | `getByRole('link', { name: 'หน่วย' })` |
| a | บาร์โค้ด | `getByRole('link', { name: 'บาร์โค้ด' })` |
| a | ข้อมูลทางยา | `getByRole('link', { name: 'ข้อมูลทางยา' })` |
| a | รูปภาพ | `getByRole('link', { name: 'รูปภาพ' })` |
| button | เพิ่มรูปภาพ | `getByRole('button', { name: 'เพิ่มรูปภาพ' })` |
| button | รีเซ็ต | `getByRole('button', { name: 'รีเซ็ต' })` |
| button | บันทึกการเรียงลำดับ | `getByRole('button', { name: 'บันทึกการเรียงลำดับ' })` |