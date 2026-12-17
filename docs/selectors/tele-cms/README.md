# Selectors — tele-cms (telepharmacy-cms.vercel.app)

เก็บเมื่อ 17/12/2026 ด้วย `scripts/discovery/snapshot.ts tele-cms` (ร้าน Watcharin TestTest PHARM-1469 สาขาสำนักงานใหญ่ BTCH00001)
ภาพหน้าจอ (.png) อยู่ในโฟลเดอร์เดียวกันแต่ไม่เข้า git

| หน้าจอ | คืออะไร | # element | ไฟล์ |
|---|---|---|---|
| `select-store` | เลือกร้าน (หลัง OTP) | 5 | [fields](select-store.fields.md) · [aria](select-store.aria.yml) |
| `select-branch` | เลือกสาขา | 4 | [fields](select-branch.fields.md) · [aria](select-branch.aria.yml) |
| `home` | คิวผู้ป่วย (ยังไม่เลือกเคส) | 3 | [fields](home.fields.md) · [aria](home.aria.yml) |
| `case` | เปิดเคส CLOSED — แชท + ข้อมูลผู้ป่วย + ใบสั่งยา/จัดส่ง | 27 | [fields](case.fields.md) · [aria](case.aria.yml) |
| `case-notes-expanded` | กางบันทึกเภสัชกรครบ 6 หัวข้อ | 33 | [fields](case-notes-expanded.fields.md) · [aria](case-notes-expanded.aria.yml) |
| `service-history` | modal ประวัติการรับบริการ (Encounter History) | 38 | [fields](service-history.fields.md) · [aria](service-history.aria.yml) |
| `drug-search` | modal ค้นหายาและร้านยา (step 1 เลือกยา) | 41 | [fields](drug-search.fields.md) · [aria](drug-search.aria.yml) |

## วิธีเก็บซ้ำ
- login: user/pass จาก .env `TELE_CMS_EMAIL`/`TELE_CMS_PASSWORD` → ต้องกรอก OTP เองในหน้าต่าง (รอ 3 นาที)
- สคริปต์เก็บ session ไว้ที่ `.auth/tele-cms-snapshot.json` (gitignored) รอบถัดไปไม่ต้อง OTP — ระบบออก token ใหม่ตอนเลือกร้าน/สาขาและ revoke ตัวเก่า สคริปต์จึงบันทึก session ซ้ำตอนจบทุกรอบ ถ้าโดนเด้ง `/login?reason=session-ended` จะลบไฟล์ให้ขอ OTP ใหม่
- ถ้า session ยังอยู่ จะเข้า `/home` ตรง (ร้าน/สาขาเดิม) ไม่ผ่านหน้าเลือกร้าน
- ตัวอย่าง: `HEADLESS=false npx tsx scripts/discovery/snapshot.ts tele-cms docs/selectors/tele-cms / 'click:case=*:has-text("2026-10-02") >> nth=-1' wait:3000 @case-loaded`

## หมายเหตุ
- ทั้งระบบเป็นหน้าเดียว `/home` แบ่ง 3 แผง: คิว (ซ้าย) · Patient Info & Pharmacy Note (กลาง) · Prescription & Delivery (ขวา) แผงกลาง/ขวาโผล่หลังเลือกผู้ป่วย
- **เลือกเฉพาะเคส CLOSED** (ENC-186, 2026-10-02) — ฟิลด์เป็น disabled ทั้งหมด จึงไม่มี selector ของฟอร์มตอนเคส ACTIVE ที่แก้ไขได้; ไม่แตะเคส ACTIVE "รอเภสัชกร" เพราะการเปิดอาจเป็นการรับเคส
- **ตั้งใจไม่กด**: Follow up, Pause, ถอนตัวออก, ส่งแจ้งอีกครั้ง, เลือก (ยาในตาราง), Logout, สลับร้าน/สาขา, ปิดเสียงแจ้งเตือน
- "ดูรายการสั่งซื้อก่อนหน้าของคนไข้นี้" กดแล้วหน้าจอไม่เปลี่ยน (คนไข้นี้น่าจะไม่มีออเดอร์ก่อนหน้า)
- รายการคิวไม่มี selector เฉพาะ — ใช้ `*:has-text("<วันที่>") >> nth=-1` หรือกรองด้วยชื่อผู้ป่วย
- ไม่ได้ตรวจ DB (tele-cms ใช้ backend แยก ไม่มีสิทธิ์ DB) แต่ทุกขั้นเป็นการเปิดดู/กาง accordion/เปิด modal เท่านั้น
