# https://app-stg.arincare.com/companies/reports/sales?report=salesSummary
เก็บเมื่อ 17/12/2569 13:39:38 · 11 element

| element | label/text | selector แนะนำ |
|---|---|---|
| select | รายงาน | `select[name="report"]` |
| select | สาขา | `#branch_id` |
| input:text | จาก | `#from_date` |
| input:text | ถึง | `#to_date` |
| input:button | ดูรายงาน | `#button-update_report` |
| select |  | `#sales_by_timeofday_day_select` |
| button | กดเพื่อดู | `#sales_by_timeofday_chart_button` |
| select | Show 3 entries | `select[name="sales_by_product_category_data_table_length"]` |
| button | กดเพื่อดู | `#sales_by_product_category_data_button` |
| select | Show 3 entries | `select[name="sales_by_product_group_data_table_length"]` |
| button | กดเพื่อดู | `#sales_by_product_group_data_button` |