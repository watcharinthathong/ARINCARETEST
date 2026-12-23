# https://admin-stg.arincare.com/reports/marketplace-dashboard
เก็บเมื่อ 17/12/2569 14:49:41 · 6 element

| element | label/text | selector แนะนำ |
|---|---|---|
| input:text | From Date: | `#from_date` |
| button | [ไอคอน icon-calendar] | `button:has(i.icon-calendar)` |
| input:text | To Date: | `#to_date` |
| button | [ไอคอน icon-calendar] | `button:has(i.icon-calendar)` |
| input:checkbox | Include PCU | `#include_pcu` |
| button | Update Data | `getByRole('button', { name: 'Update Data' })` |