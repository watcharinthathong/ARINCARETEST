# https://admin-stg.arincare.com/integrations/supplemental-income-with-banner
เก็บเมื่อ 17/12/2569 14:32:21 · 8 element

| element | label/text | selector แนะนำ |
|---|---|---|
| select | สถานะ | `.form-group:has(label:text-is("สถานะ")) select` |
| input:text | ตั้งแต่วันที่ | `[placeholder="ตั้งแต่วันที่"]` |
| button | [ไอคอน icon-calendar] | `button:has(i.icon-calendar)` |
| input:text | ถึง | `[placeholder="ถึง"]` |
| button | [ไอคอน icon-calendar] | `button:has(i.icon-calendar)` |
| button | ค้นหา | `getByRole('button', { name: 'ค้นหา' })` |
| button | Export Report | `getByRole('button', { name: 'Export Report' })` |
| button | แก้ไข | `getByRole('button', { name: 'แก้ไข' })` |