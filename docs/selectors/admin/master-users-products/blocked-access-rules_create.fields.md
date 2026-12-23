# https://admin-stg.arincare.com/blocked-access-rules/create
เก็บเมื่อ 17/12/2569 14:51:46 · 7 element

| element | label/text | selector แนะนำ |
|---|---|---|
| select | ประเภท (Type) * | `#input-type` |
| select | รูปแบบ Match * | `#input-match-type` |
| input:text | Pattern / Value * | `#input-pattern` |
| input:text | คำอธิบาย (Description) | `#input-description` |
| input:checkbox | เปิดใช้งานทันที (Active) | `input[name="is_active"]` |
| button | บันทึก | `getByRole('button', { name: 'บันทึก' })` |
| a | ยกเลิก | `getByRole('link', { name: 'ยกเลิก' })` |