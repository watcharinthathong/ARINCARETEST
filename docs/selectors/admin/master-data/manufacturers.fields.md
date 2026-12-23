# https://admin-stg.arincare.com/manufacturers
เก็บเมื่อ 17/12/2569 14:58:41 · 14 element

| element | label/text | selector แนะนำ |
|---|---|---|
| a | เพิ่มผู้ผลิต | `getByRole('link', { name: 'เพิ่มผู้ผลิต' })` |
| select |  | `#medex-filter` |
| input:search | ค้นหาผู้ผลิต | `input[name="q"]` |
| button | ค้นหา | `getByRole('button', { name: 'ค้นหา' })` |
| a | ลบคำค้นหา | `getByRole('link', { name: 'ลบคำค้นหา' })` |
| button | บันทึกการแสดงบน MedEx (หน้านี้) | `#medex-bulk-save` |
| input:checkbox |  | `tbody tr:nth-child(1) input[type="checkbox"] (แถวตาราง — เปลี่ยนเลขแถว/ใช้ tr:has-text())` |
| input:text | เว้นว่าง = ชื่อเดิม | `#medex-name-1` |
| a | แก้ไข | `getByRole('link', { name: 'แก้ไข' })` |
| button | ลบ | `getByRole('button', { name: 'ลบ' })` |
| a | 2 | `getByRole('link', { name: '2' })` |
| a | 3 | `getByRole('link', { name: '3' })` |
| a | 160 | `getByRole('link', { name: '160' })` |
| a | » | `getByRole('link', { name: '»' })` |