# Selectors — mc-cms · mc-cms

เก็บเมื่อ 17/12/2569 15:35:18 ด้วย `npx tsx scripts/discovery/snapshot.ts mc-cms docs/selectors/mc-cms --follow / /encounter/new /encounter /orders /medication-management`
ภาพหน้าจอ (.png) อยู่ในโฟลเดอร์เดียวกันแต่ไม่เข้า git

| path | title | # element | ไฟล์ |
|---|---|---|---|
| `/` | Medcare CMS | 8 | [fields](home.fields.md) · [aria](home.aria.yml) |
| `/encounter/new` | Medcare CMS | 38 | [fields](encounter_new.fields.md) · [aria](encounter_new.aria.yml) |
| `/encounter` | Medcare CMS | 8 | [fields](encounter.fields.md) · [aria](encounter.aria.yml) |
| `/orders` | Medcare CMS | 16 | [fields](orders.fields.md) · [aria](orders.aria.yml) |
| `/medication-management` | Medcare CMS | 21 | [fields](medication-management.fields.md) · [aria](medication-management.aria.yml) |

## หมายเหตุ
- mc-cms-demo (MedCare CMS) user `MC_CMS_USER` ใน .env
- **ตั้งใจไม่กด**: "รับเคสช่องทาง Chat" (ตอนเก็บเป็น disabled)
- `encounter/new` เปิดดูฟอร์มอย่างเดียว ไม่ได้สร้าง encounter
- แถวในรายการ encounter/orders ไม่ใช่ลิงก์ — ยังไม่ได้เก็บหน้า detail
