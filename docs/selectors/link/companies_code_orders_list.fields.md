# https://link-stg.arincare.com/companies/VNgInLfgga/orders/list
เก็บเมื่อ 17/12/2569 15:37:18 · 13 element

| element | label/text | selector แนะนำ |
|---|---|---|
| input:text | เลขที่ออเดอร์ ชื่อลูกค้า และอื่นๆ | `getByLabel('เลขที่ออเดอร์ ชื่อลูกค้า และอื่นๆ')` |
| input:text | ตั้งแต่วันที่ | `[placeholder="ตั้งแต่วันที่"]` |
| input:text | ถึงวันที่ | `[placeholder="ถึงวันที่"]` |
| input:text | สถานะปัจจุบัน | `getByLabel('สถานะปัจจุบัน')` |
| input:text | สถานะการชำระเงิน | `getByLabel('สถานะการชำระเงิน')` |
| input:text | สถานะ Auto GR | `getByLabel('สถานะ Auto GR')` |
| button | search | `getByRole('button', { name: 'search' })` |
| button | ชำระเงินแล้ว | `getByRole('button', { name: 'ชำระเงินแล้ว' })` |
| button | ดูข้อมูลและแก้ไข | `getByRole('button', { name: 'ดูข้อมูลและแก้ไข' })` |
| button | print | `getByRole('button', { name: 'print' })` |
| button | arrow_left | `getByRole('button', { name: 'arrow_left' })` |
| button | 1 | `getByRole('button', { name: '1' })` |
| button | arrow_right | `getByRole('button', { name: 'arrow_right' })` |