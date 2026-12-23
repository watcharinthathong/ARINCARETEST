# https://app-stg.arincare.com/companies/Rms1aiDKlL/edit?tab=dashboard_widgets
เก็บเมื่อ 17/12/2569 13:56:00 · 16 element

| element | label/text | selector แนะนำ |
|---|---|---|
| a | ข้อมูลทั่วไป | `getByRole('link', { name: 'ข้อมูลทั่วไป' })` |
| a | การขาย | `getByRole('link', { name: 'การขาย' })` |
| a | ใบกำกับภาษี | `getByRole('link', { name: 'ใบกำกับภาษี' })` |
| a | เอกสารยืนยัน | `getByRole('link', { name: 'เอกสารยืนยัน' })` |
| a | Dashboard Widgets | `getByRole('link', { name: 'Dashboard Widgets' })` |
| a | ฉลากยา | `getByRole('link', { name: 'ฉลากยา' })` |
| input:checkbox | DAILY_SALES | `input[type="checkbox"] (ซ้ำ/ไม่มี attr เฉพาะ — ใช้ .nth() หรือดู .aria.yml)` |
| input:checkbox | DAILY_CUSTOMERS | `input[type="checkbox"] (ซ้ำ/ไม่มี attr เฉพาะ — ใช้ .nth() หรือดู .aria.yml)` |
| input:checkbox | STOCK_REMAINING | `input[type="checkbox"] (ซ้ำ/ไม่มี attr เฉพาะ — ใช้ .nth() หรือดู .aria.yml)` |
| input:checkbox | PRODUCTS_EXPIRY | `input[type="checkbox"] (ซ้ำ/ไม่มี attr เฉพาะ — ใช้ .nth() หรือดู .aria.yml)` |
| input:checkbox | SALES_HISTORY | `input[type="checkbox"] (ซ้ำ/ไม่มี attr เฉพาะ — ใช้ .nth() หรือดู .aria.yml)` |
| input:checkbox | PRODUCTS_BEST_SELLER | `input[type="checkbox"] (ซ้ำ/ไม่มี attr เฉพาะ — ใช้ .nth() หรือดู .aria.yml)` |
| button | บันทึก | `getByRole('button', { name: 'บันทึก' })` |
| button | ลบโลโก้ | `getByRole('button', { name: 'ลบโลโก้' })` |
| input:checkbox | ไม่พิมพ์วันหมดอายุบนฉลากยา | `getByLabel('ไม่พิมพ์วันหมดอายุบนฉลากยา')` |
| button | บันทึก | `getByRole('button', { name: 'บันทึก' })` |