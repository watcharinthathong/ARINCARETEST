# https://app-stg.arincare.com/companies/products/edit#PCO00001
เก็บเมื่อ 27/12/2569 11:23:02 · 45 element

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
| input:text |  | `tbody tr:nth-child(1) input[type="text"] (แถวตาราง — เปลี่ยนเลขแถว/ใช้ tr:has-text())` |
| button | -- เลือกส่วนผสม -- | `getByRole('button', { name: '-- เลือกส่วนผสม --' })` |
| select |  | `#product-edit-ingredient-id` |
| button | เพิ่ม | `getByRole('button', { name: 'เพิ่ม' })` |
| input:checkbox | รายงาน ข.ย.9 | `input[name="report1"]` |
| input:checkbox | รายงาน ข.ย.10 | `input[name="report2"]` |
| input:checkbox | รายงาน ข.ย.11 | `input[name="report3"]` |
| input:checkbox | รายงาน ข.ย.9 | `input[name="print_report1"]` |
| input:checkbox | รายงาน ข.ย.10 | `input[name="print_report2"]` |
| input:checkbox | รายงาน ข.ย.11 | `input[name="print_report3"]` |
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