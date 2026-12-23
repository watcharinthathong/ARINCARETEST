# https://app-stg.arincare.com/companies/supplier-returns
เก็บเมื่อ 17/12/2569 14:25:12 · 7 element

| element | label/text | selector แนะนำ |
|---|---|---|
| button | เพิ่มรายการ | `getByRole('button', { name: 'เพิ่มรายการ' })` |
| select | สาขา | `.form-group:has(label:text-is("สาขา")) select` |
| select |  | `#current_document_status` |
| select |  | `#current_return_status` |
| input:text | จาก | `#dp1797492310281` |
| input:text | ถึง | `#dp1797492310282` |
| button | เลือก | `getByRole('button', { name: 'เลือก' })` |