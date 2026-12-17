# https://admin-stg.arincare.com/reports/medex-daily-report
เก็บเมื่อ 17/12/2569 14:49:44 · 3 element

| element | label/text | selector แนะนำ |
|---|---|---|
| input:text | จากวันที่ | `#from_date` |
| button | [ไอคอน icon-calendar] | `button:has(i.icon-calendar)` |
| button | Export | `getByRole('button', { name: 'Export' })` |