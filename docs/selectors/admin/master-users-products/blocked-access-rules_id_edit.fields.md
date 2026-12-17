# https://admin-stg.arincare.com/blocked-access-rules/16/edit
เก็บเมื่อ 17/12/2569 14:51:49 · 7 element

| element | label/text | selector แนะนำ |
|---|---|---|
| select | ประเภท (Type) * | `#input-type` |
| select | รูปแบบ Match * | `#input-match-type` |
| input:text | Pattern / Value * | `#input-pattern` |
| input:text | คำอธิบาย (Description) | `#input-description` |
| input:checkbox | เปิดใช้งาน (Active) | `input[name="is_active"]` |
| button | บันทึกการเปลี่ยนแปลง | `getByRole('button', { name: 'บันทึกการเปลี่ยนแปลง' })` |
| a | ยกเลิก | `getByRole('link', { name: 'ยกเลิก' })` |