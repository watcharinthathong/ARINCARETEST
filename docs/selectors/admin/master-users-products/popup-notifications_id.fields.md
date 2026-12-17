# https://admin-stg.arincare.com/popup-notifications/159
เก็บเมื่อ 17/12/2569 14:51:58 · 7 element

| element | label/text | selector แนะนำ |
|---|---|---|
| a | กลับหน้ารายการ | `getByRole('link', { name: 'กลับหน้ารายการ' })` |
| a | แก้ไขข้อมูลป็อปอัพ | `getByRole('link', { name: 'แก้ไขข้อมูลป็อปอัพ' })` |
| button | จำลองเปิด Modal จริง | `getByRole('button', { name: 'จำลองเปิด Modal จริง' })` |
| button | รับทราบ | `getByRole('button', { name: 'รับทราบ' })` |
| select |  | `select:has(option:text-is("ทั้งหมด (All Actions)"))` |
| select |  | `select:has(option:text-is("ทั้งหมด (All Platforms)"))` |
| button | ล้างตัวกรอง | `getByRole('button', { name: 'ล้างตัวกรอง' })` |