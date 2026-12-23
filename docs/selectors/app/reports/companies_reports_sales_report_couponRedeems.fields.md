# https://app-stg.arincare.com/companies/reports/sales?report=couponRedeems
เก็บเมื่อ 17/12/2569 13:40:30 · 7 element

| element | label/text | selector แนะนำ |
|---|---|---|
| select | รายงาน | `#report` |
| select | สาขา | `#branch` |
| input:text | จากวันที่ | `#dp1797489627246` |
| input:text | ถึงวันที่ | `#dp1797489627247` |
| button | ดูรายงาน | `getByRole('button', { name: 'ดูรายงาน' })` |
| select | เจ้าของ Coupon | `#owner` |
| button | Export Excel | `getByRole('button', { name: 'Export Excel' })` |