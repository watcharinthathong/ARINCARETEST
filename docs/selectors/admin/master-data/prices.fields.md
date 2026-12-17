# https://admin-stg.arincare.com/prices
เก็บเมื่อ 17/12/2569 14:59:19 · 9 element

| element | label/text | selector แนะนำ |
|---|---|---|
| input:search | ชื่อสินค้า, รหัส PCO | `[placeholder="ชื่อสินค้า, รหัส PCO"]` |
| select |  | `select:has(option:text-is("12 รายการต่อหน้า"))` |
| button | ค้นหา | `getByRole('button', { name: 'ค้นหา' })` |
| input:search | เพิ่มรายการสินค้าราคากลาง | `#searchProducts` |
| select |  | `select:has(option:text-is("หน่วย"))` |
| button | เพิ่ม | `getByRole('button', { name: 'เพิ่ม' })` |
| input:number |  | `tbody tr:nth-child(1) input[type="number"] (แถวตาราง — เปลี่ยนเลขแถว/ใช้ tr:has-text())` |
| input:number |  | `tbody tr:nth-child(1) input[type="number"] (แถวตาราง — เปลี่ยนเลขแถว/ใช้ tr:has-text())` |
| button | บันทึก | `getByRole('button', { name: 'บันทึก' })` |