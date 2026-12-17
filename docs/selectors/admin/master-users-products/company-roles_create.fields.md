# https://admin-stg.arincare.com/company-roles/create
เก็บเมื่อ 17/12/2569 14:50:44 · 9 element

| element | label/text | selector แนะนำ |
|---|---|---|
| select | ประเภท | `#role_type` |
| input:text | ประเภท | `#input-name` |
| input:text | คำอธิบาย | `#input-description` |
| input:text | คำอธิบาย | `#input-slug` |
| input:number | PRIORITY | `#input-priority` |
| button | บันทึก | `getByRole('button', { name: 'บันทึก' })` |
| input:checkbox |  | `input[name="permissions"]` |
| input:checkbox | 1 | `input[name="permission_id[1]"]` |
| button | บันทึก | `getByRole('button', { name: 'บันทึก' })` |