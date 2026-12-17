# https://admin-stg.arincare.com/package?tab=telepharmacy-packages
เก็บเมื่อ 17/12/2569 14:52:26 · 6 element

| element | label/text | selector แนะนำ |
|---|---|---|
| input:text | ค้นหา | `[placeholder="ค้นหา"]` |
| input:checkbox | แสดงเฉพาะที่เปิดใช้งาน | `getByLabel('แสดงเฉพาะที่เปิดใช้งาน')` |
| button | ค้นหา | `getByRole('button', { name: 'ค้นหา' })` |
| button | เพิ่มแพ็คเกจ | `getByRole('button', { name: 'เพิ่มแพ็คเกจ' })` |
| button | ดูรายละเอียด/แก้ไข | `getByRole('button', { name: 'ดูรายละเอียด/แก้ไข' })` |
| button | ลบ | `getByRole('button', { name: 'ลบ' })` |