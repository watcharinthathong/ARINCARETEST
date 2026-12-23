# https://pos-stg.arincare.com/
เก็บเมื่อ 23/12/2569 10:03:30 · 20 element

| element | label/text | selector แนะนำ |
|---|---|---|
| input:text | ค้นหาสินค้า (ctrl + Q) | `[placeholder="ค้นหาสินค้า (ctrl + Q)"]` |
| button | [ไอคอน fa-search] | `button:has(i.fa-search)` |
| input:checkbox | ค้นหาจากสินค้าทั้งหมด | `getByLabel('ค้นหาจากสินค้าทั้งหมด')` |
| button | รายการบิล | `getByRole('button', { name: 'รายการบิล' })` |
| button | บริการอื่นๆ / | `getByRole('button', { name: 'บริการอื่นๆ |' })` |
| div | เรียบร้อย รับใบสั่งยาแล้ว | `[data-testid="timed-notification"]` |
| div | เรียบร้อย รับใบสั่งยาแล้ว | `[data-testid="notification"]` |
| input:text | ค้นหาลูกค้าสมาชิก (ctrl + M) | `[placeholder="ค้นหาลูกค้าสมาชิก (ctrl + M)"]` |
| button | สมัครสมาชิกใหม่ | `getByRole('button', { name: 'สมัครสมาชิกใหม่' })` |
| button | ชำระเงิน | `getByRole('button', { name: 'ชำระเงิน' })` |
| button | Close | `getByRole('button', { name: '×' })` |
| select |  | `select:has(option:text-is("รายการทั้งหมด"))` |
| button | รอทำรายการ MPS261223-00001 | `getByRole('button', { name: 'รอทำรายการ MPS261223-00001' })` |
| a | Go to first page | `getByRole('link', { name: '«' })` |
| a | Go to previous page | `getByRole('link', { name: '⟨' })` |
| a | Go to page number 1 | `getByRole('link', { name: '1' })` |
| a | Go to next page | `getByRole('link', { name: '⟩' })` |
| a | Go to last page | `getByRole('link', { name: '»' })` |
| button | หยิบรายการลงหน้าขาย | `getByRole('button', { name: 'หยิบรายการลงหน้าขาย' })` |
| button | ไม่รับใบสั่งยา | `getByRole('button', { name: 'ไม่รับใบสั่งยา' })` |