# TEST PLAN — Arincare POS-CRM (ระบบใหม่ฝั่ง POS: สมาชิก / สะสมพอยท์ / คูปอง / LINE LIFF)

> ไม่เกี่ยวกับฟีเจอร์ Loyalty เดิมของ MedEx (TestCases_Loyalty_v1.0 — tier/rebate ร้านค้า) — นี่คือระบบใหม่ที่ใช้กับฝั่ง POS

```
เลขที่ : TP-POSCRM-2026-01
Feature: ระบบสมาชิก + สะสมแต้ม + แลก/ใช้คูปอง ผูก LINE OA แบบ multi-tenant (ทดแทน HatoHub)
Platform: crm-admin (Tenant Control)  https://crm-admin-production-de149867.up.railway.app/login
          crm-liff  (หน้าสมาชิกใน LINE) https://crm-liff-production.up.railway.app/  → เปิดผ่าน https://liff.line.me/{liffId}?provider_code={รหัสร้าน}
          crm-cms   (ERP ฝั่งร้าน)     https://crm-cms-production.up.railway.app/companies/loyalty-settings#settings
          POS       (pos-v2 staging)  ขายจริง/สะสมแต้ม/สแกนคูปอง
          * ชื่อ host เป็น "production" แต่ DB ต่อกับ staging → ใช้ account staging เดิมได้
QA     : Watcharin
วันที่ : 2026-12-04 — ___
ที่มา  : Baseline ISO/IEC 29110 (docs/poscrm-baseline/)
           1. Project Plan/arin_pharma_poscrm_ppd_v01.docx  (PPD)
           2. Requirement/arin_pharma_poscrm_srs_v01.docx   (SRS: req-fc-001..028, 041..044, req-nfc-001..012)
           3. Design/arin_pharma_poscrm_sds_v01.docx        (SDS: Ds-fc-001..021, Ds-be-001..048)
         + ภาพหน้าจอจริง 04/12 (LIFF บัตรสมาชิก, crm-cms สมาชิก, crm-admin ตั้งค่าสะสมแต้ม)
Excel  : Arincare_POSCRM_TestCases.xlsx (373 TC v0.2, รูปแบบเดียวกับ OCR GR — เคสอยู่ใน docs/test-cases/src/poscrm.toml สร้างด้วย npm run cases -- docs/test-cases/src/poscrm.toml)
หลักการ: UI / label / selector ยึดตาม **ระบบจริง** เป็นหลัก (UI ใน SDS ยังไม่ตรง) — กติกาธุรกิจยึด SRS/SDS
         จุดที่ต่างกันบันทึกเป็น Open Issue; label ที่ยังไม่เห็นจริงจะปรับหลังสำรวจ selector บนระบบจริง
```

---

## 1. ขอบเขตและวัตถุประสงค์

ยืนยันว่า **แต้มถูกต้องทุกบาท** (คำนวณ, หมดอายุ, หัก FIFO, คืนแต้มตอน void) **คูปองใช้ได้ครั้งเดียวจริง**, ข้อมูล **ไม่รั่วข้ามร้าน**, และทุก action **ตรวจสอบย้อนหลังได้** (audit) ตาม SRS Phase 1

**Flow ที่ทดสอบ**

```
[crm-admin] Arincare Admin ── เปิดระบบสะสมแต้ม + ผูก LINE Login Channel ID + LIFF ID ──► ได้ "ลิงก์บัตรสมาชิก"
      │                                                                                  (ใส่ใน Rich menu ร้าน)
      ▼
[crm-cms] ร้านยา ── ตั้งกติกา: ทุก X บาท = Y แต้ม, อายุแต้ม N วัน, เปิด/ปิดโปรแกรม, คูปอง 3 ประเภท
      │
      ▼
[LINE → crm-liff] ลูกค้า ── สมัคร (ชื่อ/นามสกุล/เบอร์ + PDPA + OTP) หรือผูกสมาชิกเดิม ──► บัตรสมาชิก/แต้ม/แลกคูปอง/QR
      │
      ▼
[POS] พนักงาน ── ค้นหา/สมัครสมาชิกด้วยเบอร์ → checkout ──(async queue)──► EARN แต้ม ──► แจ้ง LINE
                 ── สแกนคูปอง (ใช้ครั้งเดียว) / ตัดแต้มสดลงบิล ── คืนสินค้า ──► VOID แต้ม (ติดลบได้)
```

**In scope**: req-fc-001–028, 041–044, req-nfc-001–012 (ตามตาราง §4)
**Out of scope (ตาม PPD §2.2)**: Push/SMS broadcast, Campaign, Loyalty Tiers, Segment, Rich Menu > 2 ปุ่ม, Promotions/FAQ ใน LIFF (Ds-fc-009, 011 "ยังไม่ต้องทำ") — **แต่ระบบจริงมีบางส่วนแล้ว ดู §2**

---

## 2. ระบบจริง vs Baseline (ต้องยืนยันกับ Dev/PO ก่อนเริ่ม)

| # | Baseline บอก | ระบบจริง 04/12 | ผลต่อการเทส |
|---|---|---|---|
| G1 | Loyalty Tiers = **Out of scope** | LIFF แสดง "สมาชิกระดับ Gold — อีก 1,965 พอยท์ เลื่อนเป็น Platinum", crm-cms คอลัมน์ "ระดับสมาชิก" | crm-cms ▸ ตั้งค่า ▸ ระดับสมาชิก (≤10 ระดับ ขึ้นตามแต้มสะสมรอบปี), คูปอง/แคมเปญเลือกระดับได้ → เขียนเคสโมดูล Tier แล้ว (TIR) แต่ policy ลด/รีเซ็ตรอ OI-14 |
| G2 | crm-cms เมนู "สมาชิกการค้า ▸ ตั้งค่า POS-CRM" 3 แท็บ (ตั้งค่า/คูปอง/ประวัติ) | "ตั้งค่าบริษัท ▸ ตั้งค่าสะสมแต้ม" มี สมาชิก, คูปอง, แลกพอยท์, ตั้งค่า, รายงาน, **Segments, บรอดแคสต์ครั้งเดียว, บรอดแคสต์อัตโนมัติ, รายงาน RFM** | Segment/Broadcast/RFM อยู่นอก Phase 1 → ถามว่าอยู่ในรอบนี้ไหม |
| G3 | Tenant ผูก **Messaging API** (Channel Secret, Access Token, Bot User ID) + Subscription ACTIVE/SUSPENDED/EXPIRED + Webhook URL + Test Connection (Ds-fc-014) | crm-admin มีแค่ เปิดใช้งาน, ชื่อแบรนด์, รหัสร้าน, **LINE Login** Channel ID, LIFF ID | OTP ทาง LINE OA (Ds-be-039), แจ้งเตือนแต้ม (req-fc-009), webhook HMAC (req-fc-022) ส่งผ่านอะไร? ผลสำรวจ: token อยู่ที่ **crm-cms ▸ ตั้งค่า ▸ LINE Official Account** (ร้านใส่เอง) → LIN-007–011; webhook / subscription ยัง Blocked |
| G4 | LIFF: Dashboard + แท็บ หน้าแรก/สิทธิพิเศษ/ประวัติแต้ม/โปรไฟล์ | แท็บล่าง **บัตรสมาชิก / แลกพอยท์ / คูปอง**, ปุ่ม ดูวันหมดอายุ, ดูสิทธิสมาชิก, ประวัติการใช้บริการ, QR/Barcode **เลขสมาชิก 16 หลัก** + ปุ่ม "โหลดใหม่", แสดงวันเกิด | เทสตาม UI จริง map กลับ req-fc; QR สมาชิก (ไม่ใช่คูปอง) สแกนที่ POS ได้ไหม? "โหลดใหม่" = เปลี่ยนรหัส (dynamic) หรือแค่ refresh? |
| G5 | สมัครผ่าน LIFF กรอก ชื่อ/นามสกุล/เบอร์ | มีวันเกิด (21 ก.พ. 2531) | วันเกิดมาจาก POS customers เดิม หรือกรอกใน LIFF? |
| G6 | Chrome แสดง **"Dangerous"** ที่ crm-admin railway URL | — | Safe Browsing flag หน้า login (domain *.up.railway.app) → ผู้ใช้จริงอาจเข้าไม่ได้ แจ้ง Dev/DevOps ก่อน go-live |

**ข้อขัดแย้งในเอกสารเอง (แจ้ง BA)**

- D1: Ds-be-001 ตัวอย่าง `net_total 350 บาท → points_earned 35` แต่กติกา default "ทุก 100 บาท = 1 แต้ม" ⇒ ควรได้ **3** (floor(350×1/100)) — ต้องยืนยันสูตร
- D2: req-nfc-012 "รหัสคูปองสุ่ม 16 หลัก" แต่ตัวอย่าง `CPN-101-9012-7781`, `CPN-1-1-4OFT4P` ไม่ใช่ 16 หลักสุ่ม (มี company_id/coupon_id → เดาได้)
- D3: API สร้างคูปอง (Ds-be-023) มี `min_spend_baht`, `use_per_user`, `expires_at` แต่ฟอร์ม UI (Ds-fc-017) ไม่มีช่องเหล่านี้; อายุคูปองหลังแลกกำหนดจากไหนไม่ระบุ
- D4: Ds-fc-008 อ้าง API `Ds-be-049` แต่จริงคือ Ds-be-048
- D5: ประวัติแต้ม UI โหลดทีละ 10 (Ds-fc-007) แต่ API default 20/max 100 (Ds-be-044)
- D6: SDS อ้าง req-fc-029 (Migrate HatoHub) ที่ไม่มีใน SRS

---

## 3. Test Strategy & Environment

### 3.1 การเตรียมระบบ (Day 0)

1. **LINE Developers** (account QA): สร้าง Provider → สร้าง **LINE Login channel** → เก็บ Channel ID
2. แท็บ LIFF → Add → Endpoint URL = `https://crm-liff-production.up.railway.app/` (ยืนยัน path กับ Dev), Size Full, scope `profile openid` (+`chat_message.write` ถ้าต้องส่ง OTP) → เก็บ LIFF ID
3. ผูก LINE Login channel กับ OA ทดสอบ (Linked OA / bot_prompt) — ถ้า Dev ยืนยันว่าต้องใช้
4. **crm-admin** → ผู้ใช้งาน ▸ บริษัท ▸ (ร้านทดสอบ QA) ▸ ตั้งค่าสะสมแต้ม → ติ๊กเปิดใช้งาน, ใส่ชื่อแบรนด์, Channel ID, LIFF ID → บันทึก → คัดลอก "ลิงก์บัตรสมาชิก"
5. **crm-cms** (login ร้านทดสอบ) → ตั้งค่าสะสมแต้ม: 100 บาท = 1 แต้ม, อายุ 365 วัน, สร้างคูปอง 3 ประเภท
6. Rich menu OA ทดสอบ → ปุ่มเปิดลิงก์บัตรสมาชิก

### 3.2 Test data

| ข้อมูล | ค่า |
|---|---|
| Tenant A | ร้านทดสอบ QA (กำหนดตอน Day 0) — ใช้ทำทุกเคส |
| Tenant B | ร้านที่ 2 ที่ QA ควบคุมได้ (สำหรับ tenant isolation เท่านั้น) — **ห้ามแก้ company 4 / Arincare Pharmacy** |
| ลูกค้า | M1 สมาชิกใหม่ (ยังไม่มีเบอร์ในระบบ), M2 สมัครที่ POS ยังไม่ผูก LINE, M3 ผูก LINE แล้ว, M4 แต้มไม่พอแลก, M5 แต้มติดลบ |
| LINE account | อย่างน้อย 2 บัญชี (L1, L2) สำหรับเคสผูกซ้ำ/สลับบัญชี |
| สินค้า | สินค้ามีสต๊อก + สินค้าสต๊อก 0 (คูปองของแถม) |
| ยอดซื้อ boundary | 99.99, 100.00, 199.99, 350.00 (rule 100:1) |

### 3.3 วิธีเทส

| ชั้น | เครื่องมือ | ใช้กับ |
|---|---|---|
| UI manual | มือถือจริง + LINE app (LIFF ต้องเปิดใน LINE) | REG, LIFF, OTP, QR |
| UI auto | Playwright (HEADLESS=true) — crm-admin, crm-cms, POS | ADM, SET, CPT, POS, RPT regression |
| API | Playwright request / Postman (JWT ของ web-api-v2) | ERN, RDM, USE, VOID, SEC (concurrency, idempotency, tenant) |
| DB verify | query staging (read-only) `pos_crm_point_ledger`, `pos_crm_point_allocations`, `pos_crm_issued_coupons`, `pos_crm_audit_logs`, `customers.current_points` | ทุกเคสที่เปลี่ยนแต้ม |
| เวลา | ขอ Dev backdate `earned_at` / `expires_at` บน staging (อายุแต้มขั้นต่ำ 30 วัน รอจริงไม่ได้) | EXP, coupon expiry |

> หมายเหตุ: ตั้งแต่ 02/12 staging `/login` บล็อก UA ที่มี HeadlessChrome (403) — automation ฝั่ง POS ต้องตั้ง userAgent เอง; Railway apps ยังไม่ทราบ

### 3.4 Entry / Exit criteria

- **Entry**: Day 0 ครบ, Dev ตอบ G1–G5, ได้สิทธิ์อ่าน DB staging + วิธี backdate
- **Exit**: P0 ผ่าน 100%, P1 ≥ 95%, ไม่มี bug Critical/High ค้าง (โดยเฉพาะแต้มผิด, คูปองใช้ซ้ำได้, ข้อมูลข้ามร้าน), ยอด `customers.current_points` = ผลรวม ledger ทุกสมาชิกที่เทส

---

## 4. Test Scenario Matrix (สรุป — รายละเอียด Steps/Test data/ผลรันอยู่ใน Excel 373 TC)

> ตาราง 4.1–4.14 เป็นสรุปจาก Baseline; ค่าที่ต่างจากระบบจริง (25:1, อายุเป็นเดือน, token ที่ crm-cms ฯลฯ) **ยึดตาม Excel และ §4.15**

P = Priority ตาม SRS (Excel: P0=High, P1=Medium, P2=Low) (P0 ต้องผ่านก่อน go-live) · Req = อ้างอิง SRS · `[B]` = Blocked จนกว่าจะได้คำตอบ §2

### 4.1 ADM — Tenant Control (crm-admin) · req-fc-020, 021, 025

| ID | เคส | ผลที่คาดหวัง | P |
|---|---|---|---|
| ADM-01 | เปิดใช้งานระบบสะสมแต้ม + ใส่ Channel ID, LIFF ID ถูกต้อง → บันทึก | บันทึกสำเร็จ, ลิงก์บัตรสมาชิก = `https://liff.line.me/{LIFF ID}?provider_code={รหัสร้าน}` | P0 |
| ADM-02 | ปุ่มคัดลอกลิงก์บัตรสมาชิก | clipboard ตรงกับ textbox | P1 |
| ADM-03 | รหัสร้านอ่านอย่างเดียว ไม่ซ้ำกับร้านอื่น | แก้ไม่ได้, unique ต่อบริษัท | P0 |
| ADM-04 | Channel ID ไม่ใช่ตัวเลข / ว่าง | validation error, ไม่บันทึก | P1 |
| ADM-05 | LIFF ID ผิดรูปแบบ (`1234567890-abcdefgh`) / ไม่ตรง Channel ID | validation error หรือเตือน | P1 |
| ADM-06 | ปิด checkbox เปิดใช้งาน → บันทึก | LIFF ร้านนี้แจ้งปิดบริการ, POS ไม่ให้แต้ม (ยืนยันพฤติกรรมกับ Dev) | P0 |
| ADM-07 | กดยกเลิกหลังแก้ค่า | ค่ากลับเป็นค่าเดิม ไม่บันทึก | P2 |
| ADM-08 | ร้านยา (ไม่ใช่ Arincare Admin) เข้า URL crm-admin / API แก้ credentials | 401/403 | P0 |
| ADM-09 | `[B]` Subscription ACTIVE→SUSPENDED→EXPIRED + วันหมดอายุ | สถานะมีผลกับ earn/LIFF ตามที่ตกลง, มี audit | P0 |
| ADM-10 | `[B]` Channel Secret/Access Token เก็บแบบเข้ารหัส, หน้าจอ mask | DB เป็น ciphertext, UI ไม่แสดงค่าเต็ม | P0 |
| ADM-11 | `[B]` ปุ่ม Test Connection token ถูก/ผิด | แจ้งผลถูกต้อง | P1 |
| ADM-12 | แก้ LIFF ID ของร้านที่มีสมาชิกอยู่แล้ว | สมาชิกเดิมไม่หาย ผูกกับ company เดิม | P1 |

### 4.2 REG — สมัคร / ผูกบัญชี (LIFF + POS) · req-fc-001–004, 043

| ID | เคส | ผลที่คาดหวัง | P |
|---|---|---|---|
| REG-01 | L1 (ยังไม่เป็นสมาชิก) กด Rich menu | auto route ไปหน้าสมัคร | P0 |
| REG-02 | สมัคร: ชื่อ, นามสกุล, เบอร์ใหม่ + ติ๊ก PDPA → รับ OTP → กรอกถูก | สมัครสำเร็จ แสดงชื่อ/เบอร์/member code → เข้าบัตรสมาชิก, แต้ม 0, `customers` + ledger ถูก company | P0 |
| REG-03 | ไม่ติ๊ก PDPA | ปุ่มรับ OTP disable / แจ้งเตือน | P0 |
| REG-04 | เปิด Modal เงื่อนไข: ข้อความ "ทุก 100 บาท = 1 แต้ม / 365 วัน" | **ต้องสะท้อนค่าที่ร้านตั้งจริง** ไม่ใช่ค่าคงที่ (ตั้ง 50:1/90 วัน แล้วดู) | P1 |
| REG-05 | เบอร์ < 10 หลัก, มีตัวอักษร, ไม่ขึ้นต้น 0 | validation error | P1 |
| REG-06 | ชื่อ/นามสกุลว่าง, ยาวเกิน, อักขระพิเศษ/emoji | validation ตามที่กำหนด, ไม่ 500 | P2 |
| REG-07 | OTP ผิด | แจ้ง OTP ไม่ถูกต้อง, ไม่ผูก | P0 |
| REG-08 | OTP เกิน 5 นาที | แจ้งหมดอายุ, ต้องขอใหม่ | P0 |
| REG-09 | ส่ง OTP ใหม่ภายใน 60 วิ | ปุ่มติด cooldown | P1 |
| REG-10 | ใช้ OTP ตัวเก่าหลังขอตัวใหม่ / ใช้ OTP เดิมซ้ำ | ปฏิเสธ (is_used / superseded) | P0 |
| REG-11 | กรอก OTP ผิดติดกันหลายครั้ง (brute force) | ถูกจำกัด/ล็อก (ระบุจำนวนกับ Dev) | P0 |
| REG-12 | กด "แก้ไขข้อมูล" จากหน้า OTP | กลับไปฟอร์ม ข้อมูลเดิมยังอยู่ | P2 |
| REG-13 | เบอร์ที่มีสมาชิกอยู่แล้ว (M2 สมัครที่ POS) สมัครผ่าน LIFF | **ไม่สร้างซ้ำ** ผูก LINE เข้ากับสมาชิกเดิม แต้มเดิมแสดงทันที | P0 |
| REG-14 | M3 (ผูก L1 แล้ว) เอา L2 มาผูกเบอร์เดียวกัน | ปฏิเสธ หรือย้ายตาม policy (1 คน 1 บัญชี) — ต้องไม่มี 2 LINE ถือแต้มก้อนเดียวกันโดยไม่ตั้งใจ | P0 |
| REG-15 | L1 ผูก M3 แล้ว พยายามผูกอีกเบอร์ | ปฏิเสธ | P1 |
| REG-16 | เบอร์เดียวกันสมัครที่ร้าน A และร้าน B | เป็นสมาชิกแยกกัน 2 ร้าน แต้มไม่ปนกัน | P0 |
| REG-17 | POS: ค้นหาเบอร์ที่ไม่มี → สมัคร (ชื่อ+เบอร์) → บันทึกและผูกเข้าตะกร้า | สร้างสมาชิก, wallet 0 แต้ม, ผูกในบิล | P0 |
| REG-18 | POS: สมัครเบอร์ที่มีอยู่แล้ว | แจ้งซ้ำ ไม่สร้างใหม่ | P0 |
| REG-19 | POS: ค้นหาด้วยเบอร์ 10 หลัก / ชื่อ | เจอสมาชิก แสดงแต้มคงเหลือ | P0 |
| REG-20 | Profile: แก้ชื่อ-นามสกุล → OTP → บันทึก | ชื่อใหม่ทั้ง LIFF/cms/POS, audit มี before/after | P1 |
| REG-21 | Profile: เบอร์แสดงแบบ mask `081-XXX-5678` | ไม่แสดงเบอร์เต็ม | P1 |
| REG-22 | Unfollow OA แล้ว follow ใหม่ | สมาชิก/แต้มยังอยู่ ไม่ต้องสมัครใหม่ | P1 |

### 4.3 LIFF — หน้าสมาชิก · req-fc-011, 016, nfc-004

| ID | เคส | ผลที่คาดหวัง | P |
|---|---|---|---|
| LIFF-01 | เปิดบัตรสมาชิก | ชื่อ, วันเกิด, เบอร์, แต้มรวม ตรง DB (`current_points`) และตรง crm-cms | P0 |
| LIFF-02 | เข้าถึงแต้ม/คูปองภายใน 1–2 แตะจาก Rich menu | ผ่านตาม nfc-004 | P1 |
| LIFF-03 | QR Code / Barcode เลขสมาชิก | ข้อความใน QR = barcode = เลขที่แสดง = เลขสมาชิกใน crm-cms | P0 |
| LIFF-04 | กด "โหลดใหม่" | ยืนยันพฤติกรรม (รหัสเปลี่ยน? รหัสเก่ายังใช้ได้?) | P1 |
| LIFF-05 | POS สแกน QR/Barcode สมาชิก | ดึงสมาชิกเข้าบิลถูกคน (ถ้า Dev ยืนยันว่ามีฟีเจอร์) | P1 |
| LIFF-06 | ดูวันหมดอายุ | ตาราง 6 เดือน, ยอดต่อเดือน = ผลรวม EARN ที่ `earned_at + N วัน` ตกเดือนนั้น, เดือนนี้มีป้ายเร่งด่วน | P0 |
| LIFF-07 | แต้มใกล้หมดอายุใน 30 วัน | แบนเนอร์เตือนแสดง; ไม่มี → ไม่แสดง | P1 |
| LIFF-08 | ประวัติการใช้บริการ: EARN(+เขียว)/REDEEM/EXPIRE/VOID(-แดง) พร้อมเลขบิล/คูปอง | ครบ เรียงเวลา, รายการ VOID ทำให้เข้าใจยอดติดลบ | P0 |
| LIFF-09 | ประวัติ > 10 รายการ → โหลดเพิ่ม | เพิ่มทีละ 10, "แสดง X จาก Y", ครบแล้วแสดงข้อความ | P2 |
| LIFF-10 | เปิด LIFF นอก LINE (browser ปกติ) | บังคับ LINE login หรือแจ้ง ไม่โชว์ข้อมูลคนอื่น | P0 |
| LIFF-11 | `provider_code` ผิด/ไม่มี/ของร้านที่ปิดระบบ | แจ้ง error ชัดเจน ไม่ crash | P1 |
| LIFF-12 | Help/Contact: ชื่อร้าน, เวลาทำการ, แผนที่, โทร, แชท | ข้อมูลตรงร้าน, ปุ่มทำงาน | P2 |
| LIFF-13 | UI มือถือ iOS/Android จอเล็ก (360px) / dark mode LINE | ไม่ล้น ไม่ทับ | P2 |

### 4.4 SET — ตั้งค่ากติกาแต้ม (crm-cms) · req-fc-005, 008, 012, 024

| ID | เคส | ผลที่คาดหวัง | P |
|---|---|---|---|
| SET-01 | ตั้ง ทุก 100 บาท = 1 แต้ม, 365 วัน → บันทึก | สำเร็จ, แสดง (≈ 1.0 ปี), ค่าคงอยู่หลัง refresh | P0 |
| SET-02 | อายุแต้ม 29 / 30 / 0 / ติดลบ / ทศนิยม | 29,0,ลบ ไม่ผ่าน; 30 ผ่าน | P0 |
| SET-03 | spend_amount 0 / ติดลบ / ว่าง, points 0 | ไม่ผ่าน (กันหาร 0) | P0 |
| SET-04 | เปลี่ยน rule เป็น 50:1 แล้วขายบิลใหม่ | บิลใหม่ใช้ 50:1, บิลเก่าไม่ถูกคำนวณใหม่, ledger เก็บ snapshot rule | P1 |
| SET-05 | เปลี่ยนอายุ 365 → 30 | แต้มเก่าคำนวณหมดอายุใหม่ (dynamic ตอน query) — ยืนยัน policy | P0 |
| SET-06 | ปิดโปรแกรม (INACTIVE) → ขาย | ไม่ได้แต้ม, แต้มเดิมยังอยู่; เปิดกลับ → ขายใหม่ได้แต้ม | P0 |
| SET-07 | ยกเลิก/คืนค่าเดิม | ค่ากลับเดิม | P2 |
| SET-08 | ทุกการแก้ settings มี audit (SETTINGS) พร้อม before/after | ครบ | P0 |
| SET-09 | สมาชิก: ค้นหาเลขสมาชิก/ชื่อ/เบอร์, ล้างค้นหา | ผลถูก, เฉพาะร้านตัวเอง | P1 |
| SET-10 | คลิกเลขสมาชิก → รายละเอียด | ข้อมูล/แต้ม/ประวัติ ตรง LIFF | P1 |

### 4.5 ERN — ให้แต้มจากการขาย (POS) · req-fc-005–007, 041, nfc-001

| ID | เคส | ผลที่คาดหวัง | P |
|---|---|---|---|
| ERN-01 | rule 100:1 ขายสุทธิ 350 บาท | +3 แต้ม (floor) — ดู D1 | P0 |
| ERN-02 | Boundary 99.99 / 100.00 / 199.99 | 0 / 1 / 1 | P0 |
| ERN-03 | ยอดสุทธิหลังส่วนลด/โปร/คูปอง (ราคา 500, ลด 150) | คิดจาก 350 ไม่ใช่ 500 | P0 |
| ERN-04 | ขายแบบไม่ผูกสมาชิก | ไม่เกิด ledger | P0 |
| ERN-05 | Cart widget ก่อนชำระ | แต้มที่จะได้ real-time ตรงสูตร | P1 |
| ERN-06 | Checkout success modal | แสดง +แต้ม และยอดใหม่ ถูกต้อง | P0 |
| ERN-07 | สลิป thermal | สรุปแต้มท้ายบิลถูก | P1 |
| ERN-08 | แต้มเกิดหลัง checkout complete เท่านั้น (พักบิล/ยกเลิกก่อนจ่าย) | ไม่ได้แต้ม | P0 |
| ERN-09 | POS ได้ response ทันที ไม่รอ queue (วัดเวลา checkout มี/ไม่มีสมาชิก) | ต่างกันไม่มีนัยสำคัญ | P0 |
| ERN-10 | Idempotency: ยิง earn ซ้ำ `sales_receipt_id` เดิม / retry job | ได้แต้มครั้งเดียว (UNIQUE ใน `pos_crm_transaction_points`) | P0 |
| ERN-11 | Queue worker หยุด → ขาย → เปิด worker | แต้มเข้าครบภายหลัง ไม่หาย | P0 |
| ERN-12 | Job ล้มเหลว 3 ครั้ง | ไป failed_jobs/DLQ มี log ให้ reprocess | P1 |
| ERN-13 | สมาชิกแต้มติดลบ -30 ซื้อได้ +50 | ยอดเป็น 20 (auto debt recovery) | P0 |
| ERN-14 | ขายต่างสาขาในบริษัทเดียวกัน | แต้มรวมก้อนเดียว (company-level) | P1 |
| ERN-15 | `sales_receipts` ไม่ถูกเพิ่มคอลัมน์ customer_id (ใช้ bridge) | schema ตรง req-fc-041 | P2 |

### 4.6 EXP — หมดอายุ & FIFO · req-fc-011, 013

| ID | เคส | ผลที่คาดหวัง | P |
|---|---|---|---|
| EXP-01 | EARN ที่ `earned_at` = วันนี้ − N วัน (ขอ backdate) | ไม่ถูกนับในยอดใช้ได้, ประวัติมี EXPIRE | P0 |
| EXP-02 | Boundary: N−1 วัน / N วัน / N วัน + 1 วินาที | กำหนดชัดว่าวันสุดท้ายนับหรือไม่ แล้วเทสตามนั้น | P0 |
| EXP-03 | FIFO: ก้อน A 20 (เก่า), B 30, C 50 → แลก 40 | allocations: A20, B20; เหลือ B10, C50 | P0 |
| EXP-04 | FIFO ข้ามก้อนที่หมดอายุแล้ว | ไม่หักจากก้อนหมดอายุ | P0 |
| EXP-05 | ยอดหน้า LIFF / POS / cms หลังมีแต้มหมดอายุ | ตรงกันทั้ง 3 ที่ | P0 |
| EXP-06 | Cron snapshot หมดอายุ (Ds-be-046) | ไม่หักซ้ำถ้ารันซ้ำ | P1 |
| EXP-07 | Timezone: แต้มได้ 23:59 / 00:01 (ไทย) | วันหมดอายุคิดตาม Asia/Bangkok | P1 |

### 4.7 CPT — ต้นแบบคูปอง (crm-cms) · req-fc-014, 018, 042

| ID | เคส | ผลที่คาดหวัง | P |
|---|---|---|---|
| CPT-01 | สร้างส่วนลดเงินสด 50 บาท / 100 แต้ม | สำเร็จ แสดงในตารางและแคตาล็อก LIFF | P0 |
| CPT-02 | สร้างส่วนลด % (10%) | สำเร็จ | P0 |
| CPT-03 | สร้างสินค้าแถม 2 รายการ (เลือกสินค้า+หน่วย+จำนวน) | บันทึกทั้ง 2 แถว หน่วยเฉพาะของสินค้านั้น | P0 |
| CPT-04 | % > 100 / ≤ 0, บาท ≤ 0, points_cost ≤ 0, ชื่อว่าง | validation error | P0 |
| CPT-05 | สินค้าแถมไม่เลือกสินค้า / จำนวน 0 | validation error | P1 |
| CPT-06 | Prefix ซ้ำกับคูปองอื่นในร้าน | ปฏิเสธหรือแยกได้ (ยืนยัน) | P1 |
| CPT-07 | แก้ต้นแบบ (แต้ม/มูลค่า) | คูปองที่แลกไปแล้วคงค่าเดิม, ที่แลกใหม่ใช้ค่าใหม่ | P0 |
| CPT-08 | ปิด/ลบต้นแบบ | หายจากแคตาล็อก, คูปองที่ออกแล้วยังใช้ได้/ไม่ได้ตาม policy (ยืนยัน) | P0 |
| CPT-09 | สร้าง/แก้/ลบ มี audit TEMPLATE | ครบ | P1 |
| CPT-10 | `[B]` min_spend, use_per_user, วันหมดอายุคูปอง (ดู D3) | ตาม spec ที่ได้ | P1 |
| CPT-11 | เก็บในตาราง coupons เดิม (owner) ไม่สร้างตารางซ้ำ | ตรง req-fc-042 | P2 |

### 4.8 RDM — แลกแต้มเป็นคูปอง (LIFF + POS แท็บ 2) · req-fc-013, 015, nfc-012

| ID | เคส | ผลที่คาดหวัง | P |
|---|---|---|---|
| RDM-01 | แต้ม 150 แลกคูปอง 100 | ยืนยันผ่าน bottom sheet (ไม่ใช่ browser confirm) แสดงเหลือ 50 → ได้คูปอง ACTIVE, ledger REDEEM −100 | P0 |
| RDM-02 | แต้ม 99 แลกคูปอง 100 | ปุ่ม disable / แจ้งแต้มไม่พอ, ไม่หัก | P0 |
| RDM-03 | แต้มพอดี 100 แลก 100 | สำเร็จ เหลือ 0 | P0 |
| RDM-04 | แต้มติดลบ แลก | ปฏิเสธ | P0 |
| RDM-05 | Double-tap / ยิง API redeem พร้อมกัน 2 ครั้ง ขณะแต้มพอแค่ 1 ใบ | สำเร็จ 1 ใบ, แต้มไม่ติดลบ | P0 |
| RDM-06 | รหัสคูปองที่ออก: unique, สุ่ม, เดาไม่ได้ (ดู D2) | สุ่ม 100 ใบ ไม่ซ้ำ ไม่เรียงลำดับ | P0 |
| RDM-07 | คูปองของฉัน: แท็บ ACTIVE/USED/EXPIRED, empty state ไปแคตาล็อก | ถูกสถานะ | P1 |
| RDM-08 | เปิด QR/Barcode (Code128) คูปอง | QR = barcode = รหัสที่แสดง, สแกนด้วยเครื่องหน้าร้านติด | P0 |
| RDM-09 | แคตาล็อก filter ประเภท + badge จำนวน | ถูก | P2 |
| RDM-10 | POS แท็บ "แลกส่วนลด": ตัดแต้มสดลงบิล (ลูกค้าไม่มี LINE) | หักแต้ม FIFO, คูปองเข้าบิลทันที | P0 |
| RDM-11 | POS ตัดแต้มสด คูปองของแถม สต๊อก 0 | ป้ายแดง สต๊อกไม่พอ ปุ่ม disable ไม่หักแต้ม | P0 |
| RDM-12 | POS ตัดแต้มแล้วยกเลิกบิล | แต้มคืน / คูปองยังอยู่ — ยืนยัน policy | P0 |
| RDM-13 | แลกบน LIFF ขณะ POS กำลังตัดแต้มลูกค้าคนเดียวกัน | ยอดรวมถูก ไม่ติดลบ | P1 |

### 4.9 USE — สแกนใช้คูปองที่ POS · req-fc-017, 018

| ID | เคส | ผลที่คาดหวัง | P |
|---|---|---|---|
| USE-01 | สแกนคูปองส่วนลด 50 บาท | ส่วนลดเข้าบิล, คูปองเป็น USED + `used_sales_receipt_id` | P0 |
| USE-02 | ส่วนลด 10% บิล 1,000 | ลด 100 | P0 |
| USE-03 | ส่วนลดบาท > ยอดบิล (ลด 50 บิล 30) | ยอดไม่ติดลบ (ยืนยัน rule) | P1 |
| USE-04 | คูปองของแถม | ใส่สินค้า+จำนวน+หน่วยตามต้นแบบ ราคา 0, ตัดสต๊อก | P0 |
| USE-05 | สแกนคูปองที่ USED แล้ว | ปฏิเสธ "ใช้แล้ว" | P0 |
| USE-06 | สแกนคูปองเดียวกันพร้อมกัน 2 เครื่อง (concurrency) | สำเร็จ 1 เครื่อง (Redis lock) | P0 |
| USE-07 | คูปองหมดอายุ | ปฏิเสธ | P0 |
| USE-08 | คูปองร้าน B สแกนที่ร้าน A | ปฏิเสธ (ไม่บอกข้อมูลร้าน B) | P0 |
| USE-09 | คูปองของสมาชิก M3 ใช้ในบิลที่ผูกสมาชิกอื่น/ไม่ผูก | ตาม policy (ยืนยัน) | P1 |
| USE-10 | พิมพ์รหัสเอง / รหัสมั่ว / ตัวเล็ก-ใหญ่ / มีช่องว่าง | ใช้ได้เฉพาะรหัสจริง, error ชัด | P1 |
| USE-11 | แท็บ 1 รายการคูปองของลูกค้าโหลดอัตโนมัติเมื่อเปิด modal | เฉพาะ ACTIVE ของคนนั้น | P1 |
| USE-12 | ใช้คูปองแล้ว void บิล | คูปองกลับ ACTIVE หรือไม่ — ยืนยัน policy | P0 |
| USE-13 | บิลที่ใช้คูปองยังได้แต้มจากยอดสุทธิหลังหักส่วนลด | ตรง ERN-03 | P0 |

### 4.10 VOID — คืนสินค้า / ยกเลิกบิล · req-fc-019, 028

| ID | เคส | ผลที่คาดหวัง | P |
|---|---|---|---|
| VOID-01 | void บิลที่ได้ +50 แต้ม (ยอด 120) | ledger VOID −50 แถวใหม่ (EARN เดิมไม่ถูกลบ/แก้), ยอด 70, allocation ชี้ EARN เดิม, audit VOID_POINTS | P0 |
| VOID-02 | ยอดปัจจุบัน 20 แต่ต้องหัก 50 | POS เตือน "ขาด 30" ให้ยืนยัน → ยอด −30 | P0 |
| VOID-03 | กดยกเลิกที่ alert ขาดแต้ม | ไม่ void แต้ม (และบิล?) — ยืนยัน | P1 |
| VOID-04 | void บิลที่แต้มหมดอายุไปแล้ว | ยังหักจากยอดปัจจุบัน (store protection) | P1 |
| VOID-05 | void บิลเดิมซ้ำ 2 ครั้ง | หักครั้งเดียว | P0 |
| VOID-06 | คืนสินค้าบางส่วน (partial return) | หักตามสัดส่วนหรือทั้งบิล — **SRS ไม่ระบุ** ต้องยืนยัน | P0 |
| VOID-07 | void บิลที่ไม่มีสมาชิก / ได้ 0 แต้ม | ไม่เกิด ledger | P2 |
| VOID-08 | LIFF แสดงรายการ VOID และยอดติดลบ | ชัดเจน | P1 |

### 4.11 LINE — แจ้งเตือน / Webhook / Rich menu · req-fc-009, 010, 022, 023, nfc-005

| ID | เคส | ผลที่คาดหวัง | P |
|---|---|---|---|
| LINE-01 | `[B]` ขายได้แต้ม → ลูกค้าที่ผูก LINE ได้ข้อความทันที | ข้อความถูกร้าน (OA ร้านตัวเอง), แต้ม/ยอดถูก | P0 |
| LINE-02 | `[B]` ลูกค้า block OA / token ผิด → ขาย | แต้มยังบันทึก ไม่ rollback, job retry 3 ครั้ง | P0 |
| LINE-03 | `[B]` ร้าน A, B คนละ provider ส่งข้อความ | ออกจาก OA ที่ถูกต้องเท่านั้น | P0 |
| LINE-04 | Rich menu ปุ่มเปิด LIFF | เปิดถูกร้าน ถูก provider_code | P0 |
| LINE-05 | `[B]` Webhook follow/unfollow | อัปเดตสถานะ follow ถูกลูกค้า/ร้าน | P1 |
| LINE-06 | `[B]` OTP ส่งทาง LINE ถึงคนที่ขอเท่านั้น | ถูกคน ถูกร้าน | P0 |

### 4.12 RPT — รายงาน & Audit (crm-cms) · req-fc-026–028, 044

| ID | เคส | ผลที่คาดหวัง | P |
|---|---|---|---|
| RPT-01 | รายงานแต้ม: แจก/ใช้/หมดอายุ ช่วงวันที่ | ตรงผลรวม ledger | P1 |
| RPT-02 | รายงานคูปอง: ISSUED/USED/EXPIRED ต่อต้นแบบ | ตรงตาราง issued_coupons | P1 |
| RPT-03 | Audit: ทุก action (REGISTER, EARN, REDEEM, USE, VOID, TEMPLATE, SETTINGS) มี log | ไม่มีตกหล่น — ทำทุกเคสข้างบนแล้วนับ | P0 |
| RPT-04 | Filter ประเภท / วันนี้ / 7 / 30 วัน / ค้นหา / ล้างตัวกรอง | ผลถูก ตัวนับถูก | P2 |
| RPT-05 | Audit detail modal + raw JSON | ข้อมูลตรง, **ไม่มีข้อมูลเกินจำเป็น** (เบอร์เต็ม/token) ตาม PDPA | P1 |
| RPT-06 | พยายามแก้/ลบ audit log (UI/API) | ทำไม่ได้ (immutable) | P0 |
| RPT-07 | ยอด `current_points` = Σ ledger ทุกสมาชิกที่เทส (reconcile query) | ตรง 100% | P0 |

### 4.13 SEC — ความปลอดภัย & Tenant isolation · req-nfc-002, 009–012, 043

| ID | เคส | ผลที่คาดหวัง | P |
|---|---|---|---|
| SEC-01 | Token ร้าน A เรียก API สมาชิก/คูปอง/รายงานของร้าน B (เปลี่ยน company_slug / id) | 403/404 ไม่มีข้อมูลรั่ว | P0 |
| SEC-02 | LIFF token ของ L1 เรียกข้อมูลสมาชิกคนอื่น (IDOR: member id, coupon id) | ปฏิเสธ | P0 |
| SEC-03 | `[B]` Webhook ไม่มี/ผิด X-Line-Signature | 401 ไม่ประมวลผล | P0 |
| SEC-04 | เรียก API POS/ERP ไม่มี JWT / JWT หมดอายุ | 401 | P0 |
| SEC-05 | Rate limit > 60 req/min ต่อสมาชิก/IP | 429 | P1 |
| SEC-06 | แก้ body redeem ใส่ `points_cost` เอง / template ของร้านอื่น | server คิดจาก template จริง, ปฏิเสธข้ามร้าน | P0 |
| SEC-07 | ยิง earn ปลอมจาก client (ใส่ net_total เอง) | ทำไม่ได้นอก flow checkout | P0 |
| SEC-08 | XSS/SQLi ในชื่อสมาชิก, ชื่อคูปอง, ค้นหา | ไม่ execute | P1 |
| SEC-09 | ข้อความ error ไม่เผย stack trace / ข้อมูลภายใน | ผ่าน | P2 |
| SEC-10 | Railway URL ถูก Chrome flag "Dangerous" (G6) | ส่ง DevOps ตรวจ/ขอ review | P1 |

### 4.14 NFR — ประสิทธิภาพ & ความเข้ากันได้ · req-nfc-001, 003, 008

| ID | เคส | ผลที่คาดหวัง | P |
|---|---|---|---|
| NFR-01 | Checkout POS มีสมาชิก p95 ไม่ช้ากว่าไม่มีสมาชิกเกิน X ms (กำหนดกับ Dev) | ผ่าน | P0 |
| NFR-02 | ขาย 200 บิล/นาที ใส่ queue | แต้มเข้าครบ ไม่ซ้ำ ภายใน SLA | P1 |
| NFR-03 | Regression POS เดิม (ขาย, คูปอง HATO/MaxMe, ลูกค้า, คืนสินค้า) | ไม่พัง | P0 |
| NFR-04 | Load staging ระวัง "Too many connections" — เป็นข้อจำกัด staging | แยกรายงาน | — |

### 4.15 เพิ่ม/ปรับตามระบบจริง F1–F8 (รายละเอียดใน Excel — ดู docs/poscrm-discovery/FINDINGS.md)

Requirement ที่ไม่อยู่ใน SRS ใช้รหัส `live-01`–`live-08` ใน Traceability (priority = TBD รอ PO)

| F | เรื่อง | TC ใน Excel |
|---|---|---|
| F1 | กติกาแต้มจริง: ซื้อครบ (บาท) / ได้รับ (แต้ม) / เศษแต้ม ปัดลง-ใกล้เคียง-ขึ้น / คิดจาก ยอดสุทธิ-ก่อนส่วนลด / ยอดขั้นต่ำต่อบิล — ค่าปัจจุบัน 25:1 | SET-001, 003, 009–011; ERN-001–003, 016–020; USE-013 |
| F2 | อายุแต้มเป็น **ไม่หมดอายุ / จำนวนเดือน** (ไม่ใช่วัน) | SET-002, 005, 012; EXP-002, 008–010 |
| F3 | ระดับสมาชิกเต็มระบบ — โมดูลใหม่ 17 Tier | TIR-001–016 |
| F4 | LINE OA token อยู่ที่ crm-cms ▸ ตั้งค่า ▸ LINE Official Account (แทน ADM-010/011 เดิม) | LIN-007–011; LIN-001–003 ไม่ Blocked แล้ว |
| F5 | ร้านปรับแต้มเอง (+/- แต้ม, เหตุผล) | MEM-005–012 |
| F6 | แคมเปญแลกพอยท์ (ประเภท, จำกัดสิทธิ์ต่อคน/แคมเปญ, ช่วงเวลา) — คูปองไม่มีช่องพอยท์แล้ว | RDM-014–023; CPT-001–006, 010, 012–015 ใช้ label ฟอร์มจริง |
| F7 | ลูกค้ายืนยันใช้คูปองเองใน LIFF | USE-014–018 |
| F8 | Segments / บรอดแคสต์ / RFM — โมดูล 18 exploratory | EXT-001–004 |
| B1 | Laravel Debugbar เปิดอยู่ (High) | SEC-011 (BUG-B1) |
| B2 | หน้าแคมเปญบอกยังไม่ตั้ง LIFF | RDM-022 (BUG-B2) |

Open Issue ใหม่: OI-13 (req-fc-021 ขัดกับ F4), OI-14 (policy Tier), OI-15 (ปัดเศษ .5 / ฐานยอดขั้นต่ำ), OI-16 (ปรับแต้มเอง), OI-17 (แคมเปญเงินสด)

### 4.16 v0.2 — ละเอียดทุกมุมมองการใช้งาน (11/12/2026)

- ร้าน A = **Watcharin TestTest (company 1469)**; ผู้ใช้ทดสอบ M1–M7 ครอบคลุม ลูกค้าใหม่ / ลูกค้าเดิมใน POS / ไม่มี LINE / สมาชิก 2 ร้าน
- Steps ทุกเคสเป็นข้อ ๆ พร้อมจุดตรวจ (LIFF, POS, crm-cms, DB, รายงาน); Expected แยก bullet
- โมดูลใหม่: **19 UX/อุปกรณ์/เครือข่าย**, **20 Journey ข้ามระบบตามบทบาท** (ลูกค้าใหม่, ลูกค้าเดิม, ไม่มี LINE, ร้านเริ่มใช้, วันทำงานพนักงาน, ปิดเดือนบัญชี, เลื่อนระดับ, 2 ร้าน, ร้านพักใช้, เปลี่ยนเครื่อง), **21 PDPA**
- เคสเพิ่มที่สำคัญ: ยึดบัญชีจากการรู้เบอร์ (REG-022), เบอร์ซ้ำในข้อมูล POS เดิม, เปลี่ยนลูกค้าในบิลหลังใส่คูปอง, POS ออฟไลน์, จ่ายหลายช่องทาง/ขายเชื่อ/VAT/ปัดสตางค์, แก้กติกาหรือแคมเปญระหว่างลูกค้ากำลังใช้, คูปองซ้อน/ร่วมกับ HATO-MaxMe, รายงานทุกชนิด + reconcile, crm-api ล่มแล้ว POS ยังขายได้
- ชีต **Perspective** ใน Excel: 15 มุมมอง → TC ที่ครอบคลุม
- Open Issue เพิ่ม: OI-18 (POS/ลำดับสมัครยังไม่สำรวจ), OI-19 (PDPA), OI-20 (คูปองซ้อน), OI-22 (matrix สิทธิ์), OI-23 (ผูก/ย้าย LINE), BUG-B5


---|---|---|
| EXT-01 | Tier Gold/Platinum: เงื่อนไขขึ้น/ลง, "อีก X พอยท์" คิดจากอะไร (แต้มสะสมรวม? ยอดซื้อ?) | ค่า + สูตรที่สังเกต |
| EXT-02 | ดูสิทธิสมาชิก (สิทธิต่อ tier) | เนื้อหา/ที่มา |
| EXT-03 | เมนูแลกพอยท์ (crm-cms) vs คูปอง | ต่างกันอย่างไร |
| EXT-04 | Segments, บรอดแคสต์ครั้งเดียว/อัตโนมัติ, รายงาน RFM | อยู่ในรอบนี้หรือไม่ |

---

## 5. ลำดับการทดสอบ

| ลำดับ | งาน | เคส |
|---|---|---|
| 1 | Day 0 setup + Smoke (ADM-01, REG-02, ERN-01, RDM-01, USE-01, VOID-01) | 6 |
| 2 | Core P0: REG, SET, MEM, ERN, EXP, CPT, RDM, USE, VOID | ~130 |
| 3 | LINE, RPT, SEC (หลัง Dev ตอบ G3) | ~25 |
| 4 | Tier (TIR), NFR + Regression POS + EXT exploratory | ~25 |
| 5 | Reconcile แต้มทุกสมาชิก (RPT-07) → สรุปผล/Bug report | — |

---

## 6. ความเสี่ยง

| ความเสี่ยง | ผล | ทางแก้ |
|---|---|---|
| Railway "production" ต่อ DB staging | ข้อมูลเทสปนข้อมูล staging ของคนอื่น | ใช้เฉพาะร้าน QA, ตั้งชื่อ prefix `QA-CRM-*`, cleanup หลังเทส |
| เทสหมดอายุต้องรอเวลา | EXP ทำไม่ได้ | ขอ Dev backdate / endpoint ทดสอบ |
| Spec กับของจริงต่างกันมาก (§2) | Expected result ไม่ชัด | ประชุม Dev/PO ปิด G1–G6, D1–D6 ก่อน step 2 |
| ไม่มี Messaging API ในหน้า admin | OTP/แจ้งเตือน/webhook เทสไม่ได้ | mark Blocked, ไม่นับใน exit criteria จนกว่าจะชัด |
| LIFF ทดสอบได้แค่ใน LINE จริง | automation ยาก | LIFF เทส manual + API; auto เฉพาะ cms/admin/POS |

## 7. Open Questions (ส่ง Dev/BA)

1. G1–G6 และ D1–D6 ใน §2
2. Partial return หักแต้มอย่างไร (VOID-06)
3. Void บิลที่ใช้คูปอง/ตัดแต้มสด → คูปองและแต้มคืนไหม (RDM-12, USE-12)
4. ปิดโปรแกรม/Subscription SUSPENDED → LIFF, POS, คูปองที่ออกแล้ว ทำงานอย่างไร
5. วันหมดอายุแต้ม: นับถึงสิ้นวันหรือ 24 ชม.ตรง, timezone
6. จำนวนครั้ง OTP ผิดก่อนล็อก, rate limit ต่ออะไร
7. LIFF Endpoint URL ที่ถูกต้อง และ scope ที่ต้องเปิดใน LINE Login channel
