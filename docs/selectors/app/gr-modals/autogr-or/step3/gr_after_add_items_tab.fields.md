# https://app-stg.arincare.com/companies/goods-receipts/582043/edit
เก็บเมื่อ 27/12/2569 16:29:02 · 13 element

| element | label/text | selector แนะนำ |
|---|---|---|
| button | เตรียมรายการ | `getByRole('button', { name: 'เตรียมรายการ' })` |
| button | ยังไม่จ่าย | `getByRole('button', { name: 'ยังไม่จ่าย' })` |
| a | ข้อมูลทั่วไป | `getByRole('link', { name: 'ข้อมูลทั่วไป' })` |
| a | รายการสินค้า (2) | `getByRole('link', { name: 'รายการสินค้า (2)' })` |
| a | พิมพ์ใบรับสินค้า | `getByRole('link', { name: 'พิมพ์ใบรับสินค้า' })` |
| button | Auto GR | `getByRole('button', { name: 'Auto GR' })` |
| button | เพิ่มสินค้ารับเข้า | `getByRole('button', { name: 'เพิ่มสินค้ารับเข้า' }) (×2 — ใช้ .nth()/filter)` |
| button | บันทึก | `getByRole('button', { name: 'บันทึก' })` |
| button | [ไอคอน fa-pencil] | `button:has(i.fa-pencil) (×2 — ใช้ .nth()/filter)` |
| button | [ไอคอน fa-trash-o] | `button:has(i.fa-trash-o) (×2 — ใช้ .nth()/filter)` |
| button | กลับไปด้านบน | `getByRole('button', { name: 'กลับไปด้านบน' })` |
| button | × | `getByRole('button', { name: '×' })` |
| a |  | `a (ซ้ำ/ไม่มี attr เฉพาะ — ใช้ .nth() หรือดู .aria.yml)` |