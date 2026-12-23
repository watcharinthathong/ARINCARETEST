# https://admin-stg.arincare.com/companies/1/edit?tab=line-account
เก็บเมื่อ 17/12/2569 14:51:05 · 10 element

| element | label/text | selector แนะนำ |
|---|---|---|
| a | ข้อมูลทั่วไป | `getByRole('link', { name: 'ข้อมูลทั่วไป' })` |
| a | การขาย | `getByRole('link', { name: 'การขาย' })` |
| a | เอกสารยืนยัน | `getByRole('link', { name: 'เอกสารยืนยัน' })` |
| a | สาขา | `getByRole('link', { name: 'สาขา' })` |
| a | ข้อมูล Subscription | `getByRole('link', { name: 'ข้อมูล Subscription' })` |
| a | Line Account | `getByRole('link', { name: 'Line Account' })` |
| input:checkbox |  | `input[type="checkbox"] (ซ้ำ/ไม่มี attr เฉพาะ — ใช้ .nth() หรือดู .aria.yml)` |
| select |  | `select:has(option:text-is("00:00 น."))` |
| input:checkbox |  | `input[type="checkbox"] (ซ้ำ/ไม่มี attr เฉพาะ — ใช้ .nth() หรือดู .aria.yml)` |
| input:checkbox |  | `input[type="checkbox"] (ซ้ำ/ไม่มี attr เฉพาะ — ใช้ .nth() หรือดู .aria.yml)` |