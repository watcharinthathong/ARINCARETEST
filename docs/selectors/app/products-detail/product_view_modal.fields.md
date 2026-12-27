# https://app-stg.arincare.com/companies/products/list
เก็บเมื่อ 27/12/2569 11:22:51 · 28 element

| element | label/text | selector แนะนำ |
|---|---|---|
| input:text | แสดงสินค้าที่เปิดใช้งาน | `#product_keyword` |
| input:radio | แสดงสินค้าที่เปิดใช้งาน | `#is_active` |
| input:radio | แสดงสินค้าที่ยังไม่เปิดใช้งาน | `#is_not_active` |
| input:radio | แสดงสินค้าทั้งหมด | `#is_all` |
| input:submit | แสดงสินค้าที่เปิดใช้งาน | `.form-group:has(label:text-is("แสดงสินค้าที่เปิดใช้งาน")) input` |
| a | 💡MedEx Shopping Tips สังเกตป้ายโปรโมชั่นและราคาพิ | `getByRole('link', { name: '💡MedEx Shopping Tips สังเกตป้ายโปรโมชั่นและราคาพิ' })` |
| a | เพิ่มสินค้าใหม่ | `#createNewProductLink` |
| a | [ไอคอน fa-pencil] | `#edit_btn_1` |
| a | 2 | `getByRole('link', { name: '2' })` |
| a | 3 | `getByRole('link', { name: '3' })` |
| a | 4 | `getByRole('link', { name: '4' })` |
| a | 5 | `getByRole('link', { name: '5' })` |
| a | 6 | `getByRole('link', { name: '6' })` |
| a | 7 | `getByRole('link', { name: '7' })` |
| a | 8 | `getByRole('link', { name: '8' })` |
| a | 9 | `getByRole('link', { name: '9' })` |
| a | 10 | `getByRole('link', { name: '10' })` |
| a | 961 | `getByRole('link', { name: '961' })` |
| a | 962 | `getByRole('link', { name: '962' })` |
| a | Next | `getByRole('link', { name: 'Next' })` |
| a | อย่ารอให้เป็นหนัก ละลายเสมหะด้วย 'แนค ลอง' | `getByRole('link', { name: 'อย่ารอให้เป็นหนัก ละลายเสมหะด้วย \'แนค ลอง\'' })` |
| button | Close | `getByRole('button', { name: '×' })` |
| input:checkbox |  | `#is_medicine_1` |
| textarea | หมายเหตุ | `#note_1` |
| textarea | หมายเหตุการใช้ | `#usage_note_1` |
| textarea | ข้อความเตือนเมื่อขาย | `#sales_note_1` |
| textarea | หมายเหตุการสั่งซื้อ | `#purchase_note_1` |
| button | ปิดหน้าต่าง | `getByRole('button', { name: 'ปิดหน้าต่าง' })` |