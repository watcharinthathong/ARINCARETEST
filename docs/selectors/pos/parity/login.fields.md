# https://pos-stg.arincare.com/login
เก็บเมื่อ 27/12/2569 10:08:05 · 5 element

| element | label/text | selector แนะนำ |
|---|---|---|
| input:text | อีเมล | `input[name="email"]` |
| input:password | รหัสผ่าน | `input[name="password"]` |
| button | เข้าสู่ระบบ | `getByRole('button', { name: 'เข้าสู่ระบบ' })` |
| a | ลืมรหัสผ่าน | `getByRole('link', { name: 'ลืมรหัสผ่าน' })` |
| button | ลืมรหัสผ่าน | `getByRole('button', { name: 'ลืมรหัสผ่าน' })` |