# https://app-stg.arincare.com/companies/temperature-equipments
เก็บเมื่อ 17/12/2569 13:56:43 · 7 element

| element | label/text | selector แนะนำ |
|---|---|---|
| button | เพิ่มตู้เก็บยาใหม่ | `getByRole('button', { name: 'เพิ่มตู้เก็บยาใหม่' })` |
| input:text | ค้นหา | `[placeholder="ค้นหาตามชื่อตู้, รหัส..."]` |
| select | สาขา | `.form-group:has(label:text-is("สาขา")) select` |
| select | ประเภท ZONE | `.form-group:has(label:text-is("ประเภท ZONE")) select` |
| select | สถานะ | `.form-group:has(label:text-is("สถานะ")) select` |
| input:checkbox |  | `tbody tr:nth-child(1) input[type="checkbox"] (แถวตาราง — เปลี่ยนเลขแถว/ใช้ tr:has-text())` |
| button | แก้ไข | `getByRole('button', { name: 'แก้ไข' })` |