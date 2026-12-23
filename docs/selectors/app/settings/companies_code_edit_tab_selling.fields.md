# https://app-stg.arincare.com/companies/Rms1aiDKlL/edit?tab=selling
เก็บเมื่อ 17/12/2569 13:55:56 · 16 element

| element | label/text | selector แนะนำ |
|---|---|---|
| a | ข้อมูลทั่วไป | `getByRole('link', { name: 'ข้อมูลทั่วไป' })` |
| a | การขาย | `getByRole('link', { name: 'การขาย' })` |
| a | ใบกำกับภาษี | `getByRole('link', { name: 'ใบกำกับภาษี' })` |
| a | เอกสารยืนยัน | `getByRole('link', { name: 'เอกสารยืนยัน' })` |
| a | Dashboard Widgets | `getByRole('link', { name: 'Dashboard Widgets' })` |
| a | ฉลากยา | `getByRole('link', { name: 'ฉลากยา' })` |
| input:number | ภาษีมูลค่าเพิ่ม | `#input-TAX_PERCENTAGE` |
| select | พิมพ์ใบเสร็จรับเงิน | `#input-POS_PRINT_TYPE` |
| select | วิธีคิดภาษีใน POS | `#input-POS_TAX_TYPES` |
| select | แสดงภาษีในใบเสร็จรับเงินอย่างย่อ | `#input-SALES_RECEIPT_TAX_SHOW` |
| select | วิธีคิดค่าธรรมเนียมบัตรเครคิต | `#input-CREDIT_FEE` |
| select | ราคาขายปลีกสำหรับสมาชิก | `#input-DEFAULT_CUSTOMER_RETAIL_PRICE_LEVEL` |
| button | บันทึก | `getByRole('button', { name: 'บันทึก' })` |
| button | ลบโลโก้ | `getByRole('button', { name: 'ลบโลโก้' })` |
| input:checkbox | ไม่พิมพ์วันหมดอายุบนฉลากยา | `getByLabel('ไม่พิมพ์วันหมดอายุบนฉลากยา')` |
| button | บันทึก | `getByRole('button', { name: 'บันทึก' })` |