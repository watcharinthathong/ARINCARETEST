# https://app-stg.arincare.com/companies/list-bills
เก็บเมื่อ 27/12/2569 11:56:24 · 22 element

| element | label/text | selector แนะนำ |
|---|---|---|
| select |  | `select[name="branch_id"]` |
| select |  | `select[name="status_id"]` |
| input:text | 2026-11-27 | `#from_date` |
| input:text | 2026-12-27 | `#to_date` |
| input:search | ค้นหาเลขที่บิล | `input[name="q"]` |
| button | ค้นหา | `#search-button` |
| button | ยกเลิกบิล | `getByRole('button', { name: 'ยกเลิกบิล' })` |
| a | 2 | `getByRole('link', { name: '2' })` |
| a | 3 | `getByRole('link', { name: '3' })` |
| a | 4 | `getByRole('link', { name: '4' })` |
| a | 5 | `getByRole('link', { name: '5' })` |
| a | 6 | `getByRole('link', { name: '6' })` |
| a | 7 | `getByRole('link', { name: '7' })` |
| a | 8 | `getByRole('link', { name: '8' })` |
| a | 9 | `getByRole('link', { name: '9' })` |
| a | Next | `getByRole('link', { name: 'Next' })` |
| button | Close | `getByRole('button', { name: '×' })` |
| a | รายการสินค้า | `getByRole('link', { name: 'รายการสินค้า' })` |
| a | รายการตัดสต็อค | `getByRole('link', { name: 'รายการตัดสต็อค' })` |
| a | รายการรับชำระเงินด้วย Thai QR Payment | `getByRole('link', { name: 'รายการรับชำระเงินด้วย Thai QR Payment' })` |
| a | รายการการใช้คูปองส่วนลด | `getByRole('link', { name: 'รายการการใช้คูปองส่วนลด' })` |
| button | ปิดหน้าต่าง | `getByRole('button', { name: 'ปิดหน้าต่าง' })` |