# https://app-stg.arincare.com/companies/integrations?tab=linenoti
เก็บเมื่อ 17/12/2569 13:56:32 · 8 element

| element | label/text | selector แนะนำ |
|---|---|---|
| input:checkbox |  | `input[type="checkbox"] (ซ้ำ/ไม่มี attr เฉพาะ — ใช้ .nth() หรือดู .aria.yml)` |
| a | วิธีคิดยอด | `getByRole('link', { name: 'วิธีคิดยอด' })` |
| select |  | `select:has(option:text-is("00:00 น."))` |
| input:checkbox |  | `input[type="checkbox"] (ซ้ำ/ไม่มี attr เฉพาะ — ใช้ .nth() หรือดู .aria.yml)` |
| input:checkbox |  | `input[type="checkbox"] (ซ้ำ/ไม่มี attr เฉพาะ — ใช้ .nth() หรือดู .aria.yml)` |
| button | สำนักงานใหญ่ | `getByRole('button', { name: 'สำนักงานใหญ่' })` |
| button | Vteg company | `getByRole('button', { name: 'Vteg company' })` |
| button | ยกเลิกการเชื่อมต่อบัญชี LINE | `getByRole('button', { name: 'ยกเลิกการเชื่อมต่อบัญชี LINE' })` |