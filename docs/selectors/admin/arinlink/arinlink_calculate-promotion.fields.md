# https://admin-stg.arincare.com/arinlink/calculate-promotion
เก็บเมื่อ 17/12/2569 14:31:16 · 6 element

| element | label/text | selector แนะนำ |
|---|---|---|
| a | Report | `getByRole('link', { name: 'Report' })` |
| input:text | ยอดที่ต้องสั่งซื้อ | `[placeholder="0"]` |
| input:number | รับ Rebate Cashback (%) | `[placeholder="0 %"]` |
| input:number | รับ Coupon Code ส่วนลด (%) | `[placeholder="0 %"]` |
| button | Add เข้าระบบ | `getByRole('button', { name: 'Add เข้าระบบ' })` |
| a | Deleted | `getByRole('link', { name: 'Deleted' })` |