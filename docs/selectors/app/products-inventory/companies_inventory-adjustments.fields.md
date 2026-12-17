# https://app-stg.arincare.com/companies/inventory-adjustments
เก็บเมื่อ 17/12/2569 14:24:22 · 6 element

| element | label/text | selector แนะนำ |
|---|---|---|
| select |  | `#stock_adjustment_statuses` |
| input:text | 2026-11-17 | `#from_date` |
| input:text | 2026-12-17 | `#to_date` |
| input:button | ค้นหา | `#button-update_list` |
| a | เพิ่มรายการปรับสต็อค | `getByRole('link', { name: 'เพิ่มรายการปรับสต็อค' })` |
| select | Show 10 25 50 All entries | `select[name="data_table_length"]` |