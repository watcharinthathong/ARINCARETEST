# https://admin-stg.arincare.com/companies/1/edit?tab=selling
เก็บเมื่อ 17/12/2569 14:51:01 · 18 element

| element | label/text | selector แนะนำ |
|---|---|---|
| a | ข้อมูลทั่วไป | `getByRole('link', { name: 'ข้อมูลทั่วไป' })` |
| a | การขาย | `getByRole('link', { name: 'การขาย' })` |
| a | เอกสารยืนยัน | `getByRole('link', { name: 'เอกสารยืนยัน' })` |
| a | สาขา | `getByRole('link', { name: 'สาขา' })` |
| a | ข้อมูล Subscription | `getByRole('link', { name: 'ข้อมูล Subscription' })` |
| a | Line Account | `getByRole('link', { name: 'Line Account' })` |
| input:number | ภาษีมูลค่าเพิ่ม | `#input-TAX_PERCENTAGE` |
| select | พิมพ์ใบเสร็จรับเงิน | `#input-POS_PRINT_TYPE` |
| select | วิธีคิดภาษีใน POS | `#input-POS_TAX_TYPES` |
| select | แสดงภาษีในใบเสร็จรับเงินอย่างย่อ | `#input-SALES_RECEIPT_TAX_SHOW` |
| select | สามารถปรับเปลี่ยนภาษีขายส่ง | `#input-FLEXIBLE_TAX_ENABLED` |
| select | วิธีคิดภาษีในขายส่ง | `#input-WHOLESALE_TAX_TYPES` |
| select | วิธีคิดค่าธรรมเนียมบัตรเครคิต | `#input-CREDIT_FEE` |
| input:checkbox | สามารถทำ e-Referral ได้ | `getByLabel('สามารถทำ e-Referral ได้')` |
| input:checkbox | สามารถทำ e-Prescription ได้ | `getByLabel('สามารถทำ e-Prescription ได้')` |
| select | ราคาขายปลีกสำหรับสมาชิก | `#input-DEFAULT_CUSTOMER_RETAIL_PRICE_LEVEL` |
| select | ราคาขายส่งสำหรับสมาชิก | `#input-DEFAULT_CUSTOMER_WHOLESALE_PRICE_LEVEL` |
| button | บันทึก | `getByRole('button', { name: 'บันทึก' })` |