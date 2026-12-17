# https://admin-stg.arincare.com/reports/sale-report
เก็บเมื่อ 17/12/2569 14:50:08 · 6 element

| element | label/text | selector แนะนำ |
|---|---|---|
| select |  | `select:has(option:text-is("ทั้งหมด"))` |
| input:text | ตั้งแต่วันที่ | `[placeholder="ตั้งแต่วันที่"]` |
| button | [ไอคอน icon-calendar] | `button:has(i.icon-calendar)` |
| input:text | ถึง | `[placeholder="ถึง"]` |
| button | [ไอคอน icon-calendar] | `button:has(i.icon-calendar)` |
| button | GO | `getByRole('button', { name: 'GO' })` |