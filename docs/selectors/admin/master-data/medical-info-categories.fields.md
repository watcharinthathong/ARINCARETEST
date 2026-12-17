# https://admin-stg.arincare.com/medical-info-categories
เก็บเมื่อ 17/12/2569 14:59:00 · 6 element

| element | label/text | selector แนะนำ |
|---|---|---|
| button | เพิ่มหัวข้อ | `getByRole('button', { name: 'เพิ่มหัวข้อ' })` |
| button | บันทึกการเรียงลำดับ | `getByRole('button', { name: 'บันทึกการเรียงลำดับ' })` |
| button |  | `tbody tr:nth-child(1) button[type="button"] (แถวตาราง — เปลี่ยนเลขแถว/ใช้ tr:has-text())` |
| button | ⇩ | `getByRole('button', { name: '⇩' })` |
| button | Edit | `getByRole('button', { name: 'Edit' })` |
| button | Delete | `getByRole('button', { name: 'Delete' })` |