# https://app-stg.arincare.com/companies/list-bills
เก็บเมื่อ 17/12/2569 13:35:13 · 10 element

| element | label/text | selector แนะนำ |
|---|---|---|
| select |  | `select[name="branch_id"]` |
| select |  | `select[name="status_id"]` |
| input:text | 2026-11-17 | `#from_date` |
| input:text | 2026-12-17 | `#to_date` |
| input:search | ค้นหาเลขที่บิล | `input[name="q"]` |
| button | ค้นหา | `#search-button` |
| button | ยกเลิกบิล | `getByRole('button', { name: 'ยกเลิกบิล' })` |
| a | 2 | `getByRole('link', { name: '2' })` |
| a | 3 | `getByRole('link', { name: '3' })` |
| a | Next | `getByRole('link', { name: 'Next' })` |