# https://app-stg.arincare.com/companies/Rms1aiDKlL/edit?tab=tax_invoice
เก็บเมื่อ 17/12/2569 13:55:57 · 15 element

| element | label/text | selector แนะนำ |
|---|---|---|
| a | ข้อมูลทั่วไป | `getByRole('link', { name: 'ข้อมูลทั่วไป' })` |
| a | การขาย | `getByRole('link', { name: 'การขาย' })` |
| a | ใบกำกับภาษี | `getByRole('link', { name: 'ใบกำกับภาษี' })` |
| a | เอกสารยืนยัน | `getByRole('link', { name: 'เอกสารยืนยัน' })` |
| a | Dashboard Widgets | `getByRole('link', { name: 'Dashboard Widgets' })` |
| a | ฉลากยา | `getByRole('link', { name: 'ฉลากยา' })` |
| input:text | ชื่อนิติบุคคล | `#input-tax_legal_name` |
| input:text | เลขประจำตัวผู้เสียภาษี 13 หลัก | `#input-tax_invoice_tax_id` |
| input:text | เลขสาขา สำนักงานใหญ่ | `[placeholder="00000"]` |
| input:text | ชื่อนิติบุคคลของสาขา สำนักงานใหญ่ | `[placeholder="ว่าง = ใช้ของบริษัท"]` |
| input:text | เลขผู้เสียภาษีของสาขา สำนักงานใหญ่ | `[placeholder="ว่าง = ใช้ของบริษัท"]` |
| button | บันทึก | `getByRole('button', { name: 'บันทึก' })` |
| button | ลบโลโก้ | `getByRole('button', { name: 'ลบโลโก้' })` |
| input:checkbox | ไม่พิมพ์วันหมดอายุบนฉลากยา | `getByLabel('ไม่พิมพ์วันหมดอายุบนฉลากยา')` |
| button | บันทึก | `getByRole('button', { name: 'บันทึก' })` |