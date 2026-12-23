# https://app-stg.arincare.com/companies/bank-accounts
เก็บเมื่อ 17/12/2569 13:56:23 · 6 element

| element | label/text | selector แนะนำ |
|---|---|---|
| input:search | ค้นหาสมุดบัญชีธนาคาร | `[placeholder="ค้นหาสมุดบัญชีธนาคาร"]` |
| button | [ไอคอน fa-search] | `button:has(i.fa-search)` |
| button | สร้างสมุดบัญชีธนาคาร | `getByRole('button', { name: 'สร้างสมุดบัญชีธนาคาร' })` |
| button | ตั้งเป็นบัญชีรับเงิน | `getByRole('button', { name: 'ตั้งเป็นบัญชีรับเงิน' })` |
| button | [ไอคอน fa-pencil] | `button:has(i.fa-pencil)` |
| button | [ไอคอน fa-trash-o] | `button:has(i.fa-trash-o)` |