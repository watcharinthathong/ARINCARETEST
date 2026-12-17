# https://admin-stg.arincare.com/reports/user-ratings
เก็บเมื่อ 17/12/2569 14:50:15 · 11 element

| element | label/text | selector แนะนำ |
|---|---|---|
| select | ปี | `#year` |
| select | เดือน | `#month` |
| input:checkbox | แสดงเฉพาะลูกค้า | `getByLabel('แสดงเฉพาะลูกค้า')` |
| input:checkbox | แสดงเฉพาะที่มีความคิดเห็น | `getByLabel('แสดงเฉพาะที่มีความคิดเห็น')` |
| input:checkbox | 1 ดาว | `getByLabel('1 ดาว')` |
| input:checkbox | 2 ดาว | `getByLabel('2 ดาว')` |
| input:checkbox | 3 ดาว | `getByLabel('3 ดาว')` |
| input:checkbox | 4 ดาว | `getByLabel('4 ดาว')` |
| input:checkbox | 5 ดาว | `getByLabel('5 ดาว')` |
| button | ค้นหา | `getByRole('button', { name: 'ค้นหา' })` |
| button | Export Excel | `getByRole('button', { name: 'Export Excel' })` |