# https://admin-stg.arincare.com/integrations/iqvia-company-manual
เก็บเมื่อ 17/12/2569 14:32:09 · 3 element

| element | label/text | selector แนะนำ |
|---|---|---|
| select |  | `select:has(option:text-is("เลือกพื้นที่ (Location Code)"))` |
| button | ค้นหา | `getByRole('button', { name: 'ค้นหา' })` |
| input:checkbox | 1 | `tbody tr:nth-child(1) input[type="checkbox"] (แถวตาราง — เปลี่ยนเลขแถว/ใช้ tr:has-text())` |