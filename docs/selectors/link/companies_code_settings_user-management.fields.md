# https://link-stg.arincare.com/companies/VNgInLfgga/settings/user-management
เก็บเมื่อ 17/12/2569 15:37:51 · 7 element

| element | label/text | selector แนะนำ |
|---|---|---|
| input:text | ค้นหา | `getByLabel('ค้นหา')` |
| input:text | หน้าที่ | `[placeholder="หน้าที่"]` |
| button | search ค้นหา | `getByRole('button', { name: 'search ค้นหา' })` |
| input:checkbox |  | `tbody tr:nth-child(1) input[type="checkbox"] (แถวตาราง — เปลี่ยนเลขแถว/ใช้ tr:has-text())` |
| input:text |  | `tbody tr:nth-child(1) input[type="text"] (แถวตาราง — เปลี่ยนเลขแถว/ใช้ tr:has-text())` |
| button | Previous page | `getByRole('button', { name: 'arrow_left' })` |
| button | Next page | `getByRole('button', { name: 'arrow_right' })` |