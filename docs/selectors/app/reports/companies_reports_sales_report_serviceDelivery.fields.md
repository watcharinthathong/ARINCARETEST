# https://app-stg.arincare.com/companies/reports/sales?report=serviceDelivery
เก็บเมื่อ 17/12/2569 13:40:32 · 9 element

| element | label/text | selector แนะนำ |
|---|---|---|
| select | รายงาน | `#report` |
| select | สาขา | `#branch` |
| input:text | จากวันที่สร้าง | `#dp1797489630460` |
| input:text | ถึงวันที่สร้าง | `#dp1797489630461` |
| button | ดูรายงาน | `getByRole('button', { name: 'ดูรายงาน' })` |
| select | ผู้ให้บริการ | `#owner` |
| select | สถานะออเดอร์ | `#status` |
| select | สถานะชำระเงิน | `#payment_status` |
| button | Export Excel | `getByRole('button', { name: 'Export Excel' })` |