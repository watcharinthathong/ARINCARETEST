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

## ส่งใบสั่งยาไปร้านยาเครือข่าย (เก็บ 23/12/2026, เคส #214 → MPS261223-00001)
ทำ**ในรันเดียว** เพราะตะกร้าใบสั่งยาหายเมื่อรีโหลด — snapshot.ts ใช้ step `do:` (กดปุ่มที่เปลี่ยนข้อมูล) และ `fill:<selector>=><ข้อความ>`

| หน้าจอ | คืออะไร | ไฟล์ |
|---|---|---|
| `rx-notes-filled` | บันทึกเภสัช 3 ช่องบังคับ (autosave) | [fields](rx-notes-filled.fields.md) · [aria](rx-notes-filled.aria.yml) |
| `rx-ask-pickup-sent` | หลัง "ขอให้ผู้ป่วยเลือกวิธีรับยา" (การ์ดในแชท) | [fields](rx-ask-pickup-sent.fields.md) · [aria](rx-ask-pickup-sent.aria.yml) |
| `rx-drug-search-result` | ค้นหายา PCO ในหน้าค้นหารายการ | [fields](rx-drug-search-result.fields.md) · [aria](rx-drug-search-result.aria.yml) |
| `rx-drug-in-cart` | เลือกยาแล้ว ตะกร้า + "ถัดไป: เลือกร้านยา (n)" | [fields](rx-drug-in-cart.fields.md) · [aria](rx-drug-in-cart.aria.yml) |
| `rx-select-pharmacy` | step 2 เลือกร้าน (ระยะทาง/สถานะ/มียาครบ) | [fields](rx-select-pharmacy.fields.md) · [aria](rx-select-pharmacy.aria.yml) |
| `rx-incomplete-dialog` | dialog "ข้อมูลไม่ครบถ้วน" | [fields](rx-incomplete-dialog.fields.md) · [aria](rx-incomplete-dialog.aria.yml) |
| `rx-payment-confirm-dialog` | dialog "ยืนยันรายการชำระเงิน" | [fields](rx-payment-confirm-dialog.fields.md) · [aria](rx-payment-confirm-dialog.aria.yml) |
| `rx-paid-sent` | หลังชำระ: ใบสั่งยาล็อก + สถานะการรับยา + สถานะร้านเครือข่าย | [fields](rx-paid-sent.fields.md) · [aria](rx-paid-sent.aria.yml) |
| `rx-dispensed` | หลังร้านจ่ายยา ("ร้านยาจ่ายยาเรียบร้อยแล้ว") | [fields](rx-dispensed.fields.md) · [aria](rx-dispensed.aria.yml) |
| `close-encounter-dialog` | dialog "ยืนยันการจบ Session" | [fields](close-encounter-dialog.fields.md) · [aria](close-encounter-dialog.aria.yml) |

selector ที่ใช้จริง: ค้นหา `input[placeholder*="ค้นหาสินค้ากลาง"]` + Enter · เลือกยา `table tbody tr:has-text("PCO00013") button:has-text("เลือก")` · เลือกร้าน `h4:text-is("watcharin pharmary")` (การ์ดไม่มี element โต้ตอบ — คลิกชื่อ) · `button:has-text("ยืนยันรายการ")` · `button:has-text("ยืนยันการชำระเงิน")` → `[role=dialog] button:has-text("ยืนยันการชำระเงิน")` · ปิดเคส `button:text-is("Close Encounter")` → `[role=dialog] button:text-is("ยืนยันจบ Session")`
