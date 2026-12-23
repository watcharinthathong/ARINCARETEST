# https://admin-stg.arincare.com/branch-roles/1/edit
เก็บเมื่อ 17/12/2569 14:50:52 · 6 element

| element | label/text | selector แนะนำ |
|---|---|---|
| input:text | ชื่อบทบาท | `#input-name` |
| input:text | slug | `#input-slug` |
| button | บันทึก | `getByRole('button', { name: 'บันทึก' })` |
| input:checkbox |  | `input[name="permissions"]` |
| input:checkbox | 1 | `input[name="permission_id[1]"]` |
| button | บันทึก | `getByRole('button', { name: 'บันทึก' })` |