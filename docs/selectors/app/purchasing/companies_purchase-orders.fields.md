# https://app-stg.arincare.com/companies/purchase-orders
เก็บเมื่อ 17/12/2569 14:24:35 · 11 element

| element | label/text | selector แนะนำ |
|---|---|---|
| input:text | ค้นหาจากรหัสเอกสาร | `#search_by_po` |
| input:text | ค้นหาจาก PCO | `#search_by_pco` |
| input:text | ค้นหาจากชื่อหรือรหัสเจ้าหนี้ | `#search_by_supplier` |
| input:checkbox | 1 | `input[name="search_status"][value="1"]` |
| input:checkbox | 2 | `input[name="search_status"][value="2"]` |
| input:checkbox | 3 | `input[name="search_status"][value="3"]` |
| input:checkbox | 4 | `input[name="search_status"][value="4"]` |
| input:text | 2026-11-17 | `#from_date` |
| input:text | 2026-12-17 | `#to_date` |
| input:button | ค้นหา | `#button-update_list` |
| a | สร้างใบสั่งซื้อสินค้า | `getByRole('link', { name: 'สร้างใบสั่งซื้อสินค้า' })` |