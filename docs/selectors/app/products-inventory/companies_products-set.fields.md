# https://app-stg.arincare.com/companies/products-set
เก็บเมื่อ 17/12/2569 14:23:37 · 10 element

| element | label/text | selector แนะนำ |
|---|---|---|
| input:text | ค้นหาโดย ชื่อชุดสินค้า | `#product_sets_search` |
| input:button | ค้นหา | `#button-product_sets_search` |
| select |  | `#products_set_search_results` |
| input:text | ชื่อชุดสินค้า * | `#input-name` |
| select | สาขา | `#branch_id` |
| input:text | บาร์โค้ด * | `#units-1-barcode` |
| button | สร้างบาร์โค้ด | `getByRole('button', { name: 'สร้างบาร์โค้ด' })` |
| select | ประเภทชุดสินค้า * | `#sets_type` |
| a | ยกเลิก | `#button_cancel` |
| button | บันทึก | `#button_save` |