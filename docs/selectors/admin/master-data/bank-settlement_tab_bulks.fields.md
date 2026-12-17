# https://admin-stg.arincare.com/bank-settlement?tab=bulks
เก็บเมื่อ 17/12/2569 14:59:33 · 8 element

| element | label/text | selector แนะนำ |
|---|---|---|
| input:number | Bulk settlement id | `#bulk_settlement_id` |
| select | สถานะ | `getByLabel('สถานะ')` |
| input:date | จาก | `getByLabel('จาก')` |
| input:date | ถึง | `getByLabel('ถึง')` |
| select | จำนวนต่อหน้า | `getByLabel('จำนวนต่อหน้า')` |
| button | ค้นหา | `getByRole('button', { name: 'ค้นหา' })` |
| button | Preview Make Bulk Settlements | `getByRole('button', { name: 'Preview Make Bulk Settlements' })` |
| button | Make Bulk Settlements | `getByRole('button', { name: 'Make Bulk Settlements' })` |