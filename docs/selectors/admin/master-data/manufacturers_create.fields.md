# https://admin-stg.arincare.com/manufacturers/create
เก็บเมื่อ 17/12/2569 14:58:44 · 8 element

| element | label/text | selector แนะนำ |
|---|---|---|
| input:text | ขื่อผู้ผลิต | `#input-name` |
| textarea | ที่อยู่ | `#input-address` |
| input:text | เบอร์โทรติดต่อ | `#input-contact_number` |
| input:text | อีเมลล์ | `#input-contact_email` |
| input:text | ชื่อบุคคลติดต่อ | `#input-contact_name` |
| input:checkbox | แสดงบนหน้า MedEx | `#input-is_show_on_medex` |
| button | บันทึก | `getByRole('button', { name: 'บันทึก' })` |
| a | ยกเลิก | `getByRole('link', { name: 'ยกเลิก' })` |