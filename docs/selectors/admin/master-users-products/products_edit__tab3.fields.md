# https://admin-stg.arincare.com/products/edit#new
เก็บเมื่อ 17/12/2569 14:51:21 · 62 element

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
| button | -- เลือกส่วนผสม -- | `getByRole('button', { name: '-- เลือกส่วนผสม --' })` |
| select |  | `#product-edit-ingredient-id` |
| button | เพิ่ม | `button[name="button"]` |
| textarea | ชื่อการค้า | `.form-group:has(label:text-is("ชื่อการค้า")) textarea` |
| textarea | Trade Name | `.form-group:has(label:text-is("Trade Name")) textarea` |
| textarea | ชื่อสามัญ | `.form-group:has(label:text-is("ชื่อสามัญ")) textarea` |
| textarea | Generic Name | `.form-group:has(label:text-is("Generic Name")) textarea` |
| textarea | ขนาดยา | `.form-group:has(label:text-is("ขนาดยา")) textarea` |
| textarea | Strength | `.form-group:has(label:text-is("Strength")) textarea` |
| textarea | ขนาดบรรจุ | `.form-group:has(label:text-is("ขนาดบรรจุ")) textarea` |
| textarea | Package size | `.form-group:has(label:text-is("Package size")) textarea` |
| textarea | วิธีรับประทาน / การใช้ยา | `.form-group:has(label:text-is("วิธีรับประทาน / การใช้ยา")) textarea` |
| textarea | How to use | `.form-group:has(label:text-is("How to use")) textarea` |
| textarea | สรรพคุณ / ข้อบ่งใช้ | `.form-group:has(label:text-is("สรรพคุณ / ข้อบ่งใช้")) textarea` |
| textarea | Indication | `.form-group:has(label:text-is("Indication")) textarea` |
| textarea | คําเตือนและข้อควรระวัง | `.form-group:has(label:text-is("คําเตือนและข้อควรระวัง")) textarea` |
| textarea | Warning and Precautions | `.form-group:has(label:text-is("Warning and Precautions")) textarea` |
| textarea | อาการไม่พึงประสงค์ | `.form-group:has(label:text-is("อาการไม่พึงประสงค์")) textarea` |
| textarea | Undesirable Effects | `.form-group:has(label:text-is("Undesirable Effects")) textarea` |
| textarea | ข้อห้ามใช้ | `.form-group:has(label:text-is("ข้อห้ามใช้")) textarea` |
| textarea | Contraindication | `.form-group:has(label:text-is("Contraindication")) textarea` |
| textarea | อันตรกิริยากับยาอื่นๆ | `.form-group:has(label:text-is("อันตรกิริยากับยาอื่นๆ")) textarea` |
| textarea | Interactions with Other Medicaments | `.form-group:has(label:text-is("Interactions with Other Medicaments")) textarea` |
| textarea | หมวดยาตามการตั้งครรภ์ | `.form-group:has(label:text-is("หมวดยาตามการตั้งครรภ์")) textarea` |
| textarea | Pregnancy Category | `.form-group:has(label:text-is("Pregnancy Category")) textarea` |
| textarea | เอกสารอ้างอิง | `.form-group:has(label:text-is("เอกสารอ้างอิง")) textarea` |
| textarea | Reference | `.form-group:has(label:text-is("Reference")) textarea` |
| textarea | เลขทะเบียนตำรับ | `.form-group:has(label:text-is("เลขทะเบียนตำรับ")) textarea` |
| textarea | Marketing Authorisation Numbers | `.form-group:has(label:text-is("Marketing Authorisation Numbers")) textarea` |
| textarea | หมายเลขรหัสยามาตรฐานไทย (TMT) | `.form-group:has(label:text-is("หมายเลขรหัสยามาตรฐานไทย (TMT)")) textarea` |
| textarea | TMT ID (TPU) | `.form-group:has(label:text-is("TMT ID (TPU)")) textarea` |
| textarea | รูปแบบยา | `.form-group:has(label:text-is("รูปแบบยา")) textarea` |
| textarea | Product Description | `.form-group:has(label:text-is("Product Description")) textarea` |
| textarea | ขนาดยาที่แนะนํา | `.form-group:has(label:text-is("ขนาดยาที่แนะนํา")) textarea` |
| textarea | Recommended Dose | `.form-group:has(label:text-is("Recommended Dose")) textarea` |
| textarea | ทำอย่างไรหากลืมรับประทานยาหรือใช้ยา | `.form-group:has(label:text-is("ทำอย่างไรหากลืมรับประทานยาหรือใช้ยา")) textarea` |
| textarea | What to do if forgot medication | `.form-group:has(label:text-is("What to do if forgot medication")) textarea` |
| textarea | สภาวะการเก็บรักษา | `.form-group:has(label:text-is("สภาวะการเก็บรักษา")) textarea` |
| textarea | Storage Condition | `.form-group:has(label:text-is("Storage Condition")) textarea` |
| textarea | การได้รับยาเกินขนาดและวิธีการรักษา | `.form-group:has(label:text-is("การได้รับยาเกินขนาดและวิธีการรักษา")) textarea` |
| textarea | Overdose and Treatment | `.form-group:has(label:text-is("Overdose and Treatment")) textarea` |
| textarea | บทความเกี่ยวกับตัวยา | `.form-group:has(label:text-is("บทความเกี่ยวกับตัวยา")) textarea` |
| textarea | Articles | `.form-group:has(label:text-is("Articles")) textarea` |
| textarea | ATC Class | `.form-group:has(label:text-is("ATC Class")) textarea` |
| textarea | ATC Class | `.form-group:has(label:text-is("ATC Class")) textarea` |
| button | รีเซ็ต | `getByRole('button', { name: 'รีเซ็ต' })` |
| button | บันทึก | `getByRole('button', { name: 'บันทึก' })` |