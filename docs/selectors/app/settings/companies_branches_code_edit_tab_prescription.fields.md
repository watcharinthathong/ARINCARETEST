# https://app-stg.arincare.com/companies/branches/LO6ri2vcZj/edit?tab=prescription
เก็บเมื่อ 17/12/2569 13:56:11 · 3 element

| element | label/text | selector แนะนำ |
|---|---|---|
| a | ข้อมูลสาขา | `getByRole('link', { name: 'ข้อมูลสาขา' })` |
| a | e-Prescription | `getByRole('link', { name: 'e-Prescription' })` |
| select |  | `select:has(option:text-is("ทั้งหมด"))` |