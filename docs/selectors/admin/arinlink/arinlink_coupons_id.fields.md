# https://admin-stg.arincare.com/arinlink/coupons/1
เก็บเมื่อ 17/12/2569 14:30:49 · 9 element

| element | label/text | selector แนะนำ |
|---|---|---|
| input:text | Coupon Name * : | `.form-group:has(label:text-is("Coupon Name * :")) input` |
| input:text | Coupon Code * : | `.form-group:has(label:text-is("Coupon Code * :")) input` |
| input:date | Valid from : | `.form-group:has(label:text-is("Valid from :")) input` |
| input:date | Expire at : | `.form-group:has(label:text-is("Expire at :")) input` |
| select | Coupon Type: | `.form-group:has(label:text-is("Coupon Type:")) select` |
| input:text | Coupon Owner * : | `.form-group:has(label:text-is("Coupon Owner * :")) input` |
| input:checkbox | Arincare | `getByLabel('Arincare')` |
| button | NEXT >> | `getByRole('button', { name: 'NEXT >>' })` |
| button | COMPLETE | `getByRole('button', { name: 'COMPLETE' })` |