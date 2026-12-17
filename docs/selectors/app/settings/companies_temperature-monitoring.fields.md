# https://app-stg.arincare.com/companies/temperature-monitoring
เก็บเมื่อ 17/12/2569 13:56:46 · 6 element

| element | label/text | selector แนะนำ |
|---|---|---|
| select |  | `select:has(option:text-is("สำนักงานใหญ่"))` |
| button | Export | `getByRole('button', { name: 'Export' })` |
| button | ปฏิทินบันทึก | `getByRole('button', { name: 'ปฏิทินบันทึก' })` |
| button | กราฟ | `getByRole('button', { name: 'กราฟ' })` |
| button | XLSX | `getByRole('button', { name: 'XLSX' })` |
| button | PDF | `getByRole('button', { name: 'PDF' })` |