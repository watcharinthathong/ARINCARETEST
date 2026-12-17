# https://app-stg.arincare.com/companies/tax-invoices
เก็บเมื่อ 17/12/2569 14:25:34 · 12 element

| element | label/text | selector แนะนำ |
|---|---|---|
| input:text | ค้นหาโดยเลขที่ใบกำกับภาษี | `input[name="q"]` |
| select | สาขา: | `select[name="branch_id"]` |
| input:text | วันที่สร้างเอกสาร: | `#dp1797492332260` |
| input:text | ถึงวันที่: | `#dp1797492332261` |
| input:checkbox | 1 | `input[name="search_status[]"][value="1"]` |
| input:checkbox | 2 | `input[name="search_status[]"][value="2"]` |
| input:checkbox | 3 | `input[name="search_status[]"][value="3"]` |
| input:checkbox | 4 | `input[name="search_status[]"][value="4"]` |
| input:checkbox | 5 | `input[name="search_status[]"][value="5"]` |
| input:checkbox | 6 | `input[name="search_status[]"][value="6"]` |
| button | ค้นหา | `getByRole('button', { name: 'ค้นหา' })` |
| a | เพิ่มรายการ | `getByRole('link', { name: 'เพิ่มรายการ' })` |