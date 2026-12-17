# https://admin-stg.arincare.com/arinlink/tier-setup
เก็บเมื่อ 17/12/2569 14:31:11 · 8 element

| element | label/text | selector แนะนำ |
|---|---|---|
| select |  | `select:has(option:text-is("1 เดือน"))` |
| button | บันทึก | `getByRole('button', { name: 'บันทึก' })` |
| select |  | `select:has(option:text-is("รายครึ่งปี (6 เดือน)"))` |
| button | บันทึก | `getByRole('button', { name: 'บันทึก' })` |
| button | เพิ่ม Tier | `getByRole('button', { name: 'เพิ่ม Tier' })` |
| button | 578 | `getByRole('button', { name: '578' })` |
| button | แก้ไข | `getByRole('button', { name: 'แก้ไข' })` |
| button | ลบ | `getByRole('button', { name: 'ลบ' })` |