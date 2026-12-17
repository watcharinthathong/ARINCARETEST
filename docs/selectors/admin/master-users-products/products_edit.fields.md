# https://admin-stg.arincare.com/products/edit#new
เก็บเมื่อ 17/12/2569 14:51:17 · 54 element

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
| input:checkbox | ยาสามัญประจำบ้าน | `input[name="category1"]` |
| input:checkbox | ยาบรรจุเสร็จ | `input[name="category2"]` |
| input:checkbox | ยาอันตราย | `input[name="category3"]` |
| input:checkbox | ยาควบคุมพิเศษ | `input[name="category4"]` |
| input:checkbox | วิตามิน / อาหารเสริม / อาหารทางการแพทย์ | `input[name="category5"]` |
| input:checkbox | เวชภัณฑ์ / เครื่องมือแพทย์ | `input[name="category7"]` |
| input:checkbox | เครื่องสำอาง / ผลิตภัณฑ์บำรุงผิว | `input[name="category8"]` |
| input:checkbox | เบ็ดเตล็ด อื่นๆ | `input[name="category9"]` |
| input:checkbox | ยาแผนโบราณ | `input[name="category14"]` |
| textarea |  | `textarea[name="keyword"]` |
| textarea |  | `textarea[name="note"]` |
| textarea |  | `textarea[name="usage_note"]` |
| button | -- เลือกบริษัทผู้ผลิต -- | `getByRole('button', { name: '-- เลือกบริษัทผู้ผลิต --' })` |
| select |  | `#product-edit-manufacturer-list` |
| button | -- เลือกบริษัทผู้นำเข้า -- | `getByRole('button', { name: '-- เลือกบริษัทผู้นำเข้า --' })` |
| select |  | `#product-edit-importer-list` |
| input:checkbox | รายงาน ข.ย.9 | `input[name="report1"]` |
| input:checkbox | รายงาน ข.ย.10 | `input[name="report2"]` |
| input:checkbox | รายงาน ข.ย.11 | `input[name="report3"]` |
| button | -- เลือกบริษัทผู้จัดจำหน่าย -- | `getByRole('button', { name: '-- เลือกบริษัทผู้จัดจำหน่าย --' })` |
| select |  | `#product-edit-distributor-list` |
| input:checkbox | ระบบทางเดินอาหาร (Gastro-Intestinal System) | `input[name="treatment1"]` |
| input:checkbox | ระบบหัวใจและหลอดเลือด (Cardiovascular System) | `input[name="treatment2"]` |
| input:checkbox | ระบบทางเดินหายใจ (Respiratory System) | `input[name="treatment3"]` |
| input:checkbox | ระบบประสาท (Central Nervous System) | `input[name="treatment4"]` |
| input:checkbox | ยาปฏิชีวนะ/ยาฆ่าเชื้อ (Infections) | `input[name="treatment5"]` |
| input:checkbox | ระบบต่อมไร้ท่อ (Endocrine System) | `input[name="treatment6"]` |
| input:checkbox | ระบบสูตินรีเวช (Obstetrics, gynaecology and urinar | `input[name="treatment7"]` |
| input:checkbox | มะเร็งและยากดภูมิคุ้มกัน (Malignant disease and im | `input[name="treatment8"]` |
| input:checkbox | สารอาหารและผลิตภัณฑ์เกี่ยวกับเลือด (Nutrition and  | `input[name="treatment9"]` |
| input:checkbox | กระดูก กล้ามเนื้อ และข้อ (Musculoskeletal and join | `input[name="treatment10"]` |
| input:checkbox | ตา (Eye) | `input[name="treatment11"]` |
| input:checkbox | หู คอ จมูก และช่องปาก (Ear, nose, oropharynx and o | `input[name="treatment12"]` |
| input:checkbox | ผิวหนัง (Skin) | `input[name="treatment13"]` |
| input:checkbox | วัคซีนและภูมิคุ้มกัน (Immunological products and v | `input[name="treatment14"]` |
| input:checkbox | ยาดมสลบ (Anesthesia) | `input[name="treatment15"]` |
| input:checkbox | อื่นๆ ที่เป็นยา (Unclassified medicines) | `input[name="treatment16"]` |
| button | รีเซ็ต | `getByRole('button', { name: 'รีเซ็ต' })` |
| button | บันทึก | `getByRole('button', { name: 'บันทึก' })` |