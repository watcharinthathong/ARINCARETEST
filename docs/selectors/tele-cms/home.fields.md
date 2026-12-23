# https://telepharmacy-cms.vercel.app/home
เก็บเมื่อ 17/12/2569 15:51:00 · 3 element

| element | label/text | selector แนะนำ |
|---|---|---|
| input:text | ค้นหา ชื่อ, LINE, เบอร์โทร | `[placeholder="ค้นหา ชื่อ, LINE, เบอร์โทร"]` |
| select |  | `select:has(option:text-is("ทั้งหมด"))` |
| button | ปิดเสียงแจ้งเตือน | `getByRole('button', { name: 'ปิดเสียงแจ้งเตือน' })` |