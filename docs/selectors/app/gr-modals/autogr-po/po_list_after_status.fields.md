# https://app-stg.arincare.com/companies/purchase-orders
เก็บเมื่อ 27/12/2569 16:13:06 · 20 element

| element | label/text | selector แนะนำ |
|---|---|---|
| input:text | ค้นหาจากรหัสเอกสาร | `#search_by_po` |
| input:text | ค้นหาจาก PCO | `#search_by_pco` |
| input:text | ค้นหาจากชื่อหรือรหัสเจ้าหนี้ | `#search_by_supplier` |
| input:checkbox | 1 | `input[name="search_status"][value="1"]` |
| input:checkbox | 2 | `input[name="search_status"][value="2"]` |
| input:checkbox | 3 | `input[name="search_status"][value="3"]` |
| input:checkbox | 4 | `input[name="search_status"][value="4"]` |
| input:text | 2026-11-27 | `#from_date` |
| input:text | 2026-12-27 | `#to_date` |
| input:button | ค้นหา | `#button-update_list` |
| a | สร้างใบสั่งซื้อสินค้า | `getByRole('link', { name: 'สร้างใบสั่งซื้อสินค้า' })` |
| a | SUP00001 | `getByRole('link', { name: 'SUP00001' })` |
| a | เตรียมรายการ | `#href_status_4857` |
| a | Toggle Dropdown | `a:has-text("Toggle Dropdown")` |
| a | แก้ไขใบสั่งซื้อ | `getByRole('link', { name: 'แก้ไขใบสั่งซื้อ' })` |
| a | First | `#po_data_table_first` |
| a | Previous | `#po_data_table_previous` |
| a | 1 | `a:has-text("1")` |
| a | Next | `#po_data_table_next` |
| a | Last | `#po_data_table_last` |