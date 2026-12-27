# https://app-stg.arincare.com/companies/integrations?tab=linenoti
เก็บเมื่อ 27/12/2569 15:46:54 · 6 element

| element | label/text | selector แนะนำ |
|---|---|---|
| input:checkbox |  | `input[type="checkbox"] (ซ้ำ/ไม่มี attr เฉพาะ — ใช้ .nth() หรือดู .aria.yml) (×3 — ใช้ .nth()/filter)` |
| a | วิธีคิดยอด | `getByRole('link', { name: 'วิธีคิดยอด' })` |
| select |  | `select:has(option:text-is("00:00 น."))` |
| button | สำนักงานใหญ่ | `getByRole('button', { name: 'สำนักงานใหญ่' })` |
| button | Vteg company | `getByRole('button', { name: 'Vteg company' })` |
| button | ยกเลิกการเชื่อมต่อบัญชี LINE | `getByRole('button', { name: 'ยกเลิกการเชื่อมต่อบัญชี LINE' })` |