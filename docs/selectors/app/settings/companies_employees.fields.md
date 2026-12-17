# https://app-stg.arincare.com/companies/employees
เก็บเมื่อ 17/12/2569 13:56:14 · 5 element

| element | label/text | selector แนะนำ |
|---|---|---|
| input:search | ค้นหาพนักงาน | `input[name="q"]` |
| button | [ไอคอน fa-search] | `button:has(i.fa-search)` |
| a | [ไอคอน fa-times] | `a:has(i.fa-times)` |
| a | เพิ่มพนักงาน | `getByRole('link', { name: 'เพิ่มพนักงาน' })` |
| a | [ไอคอน fa-pencil] | `a:has(i.fa-pencil)` |