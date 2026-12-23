# https://app-stg.arincare.com/companies/arinlink/order?intent=view_pending_payment_order
เก็บเมื่อ 17/12/2569 13:56:59 · 23 element

| element | label/text | selector แนะนำ |
|---|---|---|
| input:text | ค้นหาจาก: ชื่อสินค้า / ชื่อสามัญทางยา / ชื่อบริษัท / หรือรหัสสินค้า | `#product-search` |
| button | ค้นหา | `getByRole('button', { name: 'ค้นหา' })` |
| button | ตะกร้าสินค้าของฉัน | `#nav-cart-button` |
| a | รายการสินค้า | `getByRole('link', { name: 'รายการสินค้า' })` |
| a | การซื้อของฉัน | `getByRole('link', { name: 'การซื้อของฉัน' })` |
| a | คูปองส่วนลด | `getByRole('link', { name: 'คูปองส่วนลด' })` |
| a | ที่อยู่จัดส่งสินค้า | `getByRole('link', { name: 'ที่อยู่จัดส่งสินค้า' })` |
| a | รายการโปรด | `getByRole('link', { name: 'รายการโปรด' })` |
| a | MedEx Rewards | `getByRole('link', { name: 'MedEx Rewards' })` |
| a | วิธีการใช้งาน MKP v.2 | `getByRole('link', { name: 'วิธีการใช้งาน MKP v.2' })` |
| input:search | เลขที่ออเดอร์ ชื่อบริษัทผู้ขาย และอื่นๆ | `[placeholder="เลขที่ออเดอร์ ชื่อบริษัทผู้ขาย และอื่นๆ"]` |
| button | ค้นหา | `getByRole('button', { name: 'ค้นหา' })` |
| input:checkbox | ใหม่ | `input[name="status"][value="1"]` |
| input:checkbox | ส่งใบสั่งซื้อแล้ว | `input[name="status"][value="2"]` |
| input:checkbox | รับออเดอร์แล้ว | `input[name="status"][value="3"]` |
| input:checkbox | ส่งสินค้าแล้ว | `input[name="status"][value="4"]` |
| input:checkbox | เรียบร้อยแล้ว | `input[name="status"][value="5"]` |
| input:checkbox | ถูกยกเลิก | `input[name="status"][value="6"]` |
| input:checkbox | ถูกปฏิเสธ | `input[name="status"][value="7"]` |
| input:checkbox | หมดอายุ | `input[name="status"][value="8"]` |
| input:checkbox | ใหม่ | `input[name="status"][value="10"]` |
| input:checkbox | รับออเดอร์แล้ว | `input[name="status"][value="11"]` |
| input:checkbox | ใหม่ | `input[name="status"][value="12"]` |