# TEST PLAN — MIMS Drug Information (MIMS API → DB → MedEx / POS)

```
เลขที่ : TP-MIMS-DRUGINFO-2026-01
Feature: Backend ดึงข้อมูลยาจาก MIMS API → เก็บลง DB → แสดง modal "ข้อมูลยา" ที่ MedEx และปุ่ม MIMS ที่ POS
Platform: MedEx (app-stg.arincare.com), POS (pos-stg.arincare.com), API (api-stg.arincare.com)
QA     : Watcharin
วันที่ : 2026-11-26 — ___ (ปรับปรุง 2026-12-02: ให้ตรงกับหน้าจอจริงบน staging — modal ดีไซน์ใหม่ทั้ง MedEx และ POS)
ที่มา  : ไม่มี SRS — ภาพหน้าจอเริ่มต้น (MedEx app-local, POS BETA 2.4.19) + พฤติกรรมจริงบน staging 01–02/12 (docs/mims-discovery/FINDINGS.md)
Excel  : Arincare_MIMS_DrugInfo_TestPlan_TestCases.xlsx (สร้างจาก scripts/excel/create-mims-druginfo-excel.py)
```

---

## 1. ขอบเขตและวัตถุประสงค์

ยืนยันว่าข้อมูลยาจาก MIMS ถูกดึง เก็บ และแสดง **ถูกต้อง ครบ ตรงกันทุกจุด** (MIMS = DB = MedEx = POS) ระบบทนต่อ MIMS ล่ม/ช้า และไม่เปิดช่องให้ข้อมูลหรือ credential ของ MIMS หลุดออกไป

**Flow ที่ทดสอบ (สันนิษฐาน รอ Dev ยืนยัน)**

```
MIMS API ──(sync job: auth, fetch, map)──► DB (ข้อมูลยา + mapping สินค้า) ──► Arincare API ──► MedEx modal "ข้อมูลยา"
                                                                                       └──► POS ปุ่ม MIMS ในบิล

Arincare API ที่หน้าจอเรียกจริง (staging):
  GET /v3/companies/{slug}/arinlink/products/{code}/mims        ข้อมูลยา + tabs (MedEx โหลดตอนเปิดหน้า, POS โหลดตอนกดปุ่ม)
  GET .../mims/alternatives?store_company_id={ร้านผู้ขาย}        MedEx: ตัวยาเดียวกัน "ในร้านนี้"
  GET .../mims/medex-products                                    POS: ตัวยาเดียวกัน "ใน MedEx" ทุกร้าน
```

**องค์ประกอบที่อยู่ในขอบเขต (ตามหน้าจอจริงบน staging 02/12)**

| ส่วน | องค์ประกอบที่ทดสอบ |
| --- | --- |
| Integration | Auth/token, ดึง monograph, 401/404/429/5xx/timeout, bulk sync, ยาสูตรผสม, อักขระพิเศษ |
| DB | การ map สินค้า ↔ MIMS, upsert, อัปเดต/ลบเมื่อต้นทางเปลี่ยน, partial failure, รอบ sync |
| MedEx modal | ปุ่ม MIMS เฉพาะหน้ารายละเอียดสินค้า (การ์ดผลค้นหาไม่มี); หัว "MIMS │ ข้อมูลยาและสินค้าที่มีตัวยาเดียวกัน", ชื่อสินค้า (หัวข้อใหญ่), บรรทัดรอง "ตัวยา · กลุ่มยา", ป้าย "กลุ่ม …"; 7 tabs: ภาพรวม / ข้อบ่งใช้ / ขนาดและวิธีใช้ / ข้อควรระวัง (รวมข้อห้ามใช้) / อาการไม่พึงประสงค์ / ปฏิกิริยาระหว่างยา / คำแนะนำ — **tab ที่ไม่มีข้อมูลถูกซ่อน**; กล่องข้อมูลยา (ใน tab ภาพรวม): ชื่อสามัญทางยา, กลุ่มยา, รหัส ATC, หมวดยาสำหรับหญิงตั้งครรภ์ — **แถวที่ไม่มีค่าถูกซ่อน** (ไม่มีแถวชื่อใน MIMS); สินค้าที่มีตัวยาเดียวกัน "ในร้านนี้" (carousel ติดล่าง modal + จำนวนรายการ + ดูทั้งหมด + คำเตือน); หมายเหตุไทย + disclaimer อังกฤษ; ปิดด้วย × / ESC / คลิกพื้นหลัง |
| POS | ปุ่ม MIMS ทุกแถวในบิล (สินค้าที่ไม่มีข้อมูล → "ไม่พบข้อมูล MIMS สำหรับสินค้านี้"); modal ดีไซน์เดียวกับ MedEx; ส่วน "สินค้าที่มีตัวยาเดียวกันใน MedEx" ทุกร้าน (ป้าย "สินค้าเดียวกับในตะกร้า", ปุ่มเปิด MedEx แท็บใหม่); หน้าต่างผลค้นหาไม่มีปุ่ม MIMS; ผลต่อบิล/ยอดรวม, คีย์ลัด Ctrl+Q/Ctrl+M, barcode, พักบิล |

**นอกขอบเขต:** ความถูกต้องทางวิชาการของเนื้อหา MIMS (ตรวจแค่ว่าตรงต้นทาง), การคำนวณราคา/ภาษี POS, Telepharmacy/LIFF

## 2. Test Strategy & Environment

| ประเภท | วิธีการ | เครื่องมือ |
| --- | --- | --- |
| API integration | เรียก MIMS ตรงเก็บ baseline, mock error response, trigger sync | Postman, mock server (ต้องขอ Dev), log ของ sync job |
| Data integrity | เทียบ MIMS response ↔ DB ↔ UI แบบ field-by-field (20 สินค้าตัวอย่าง) | SQL, Postman |
| Functional & UI | Manual + Playwright regression (MedEx, POS) | Playwright |
| Security | ตรวจ client-side secret, auth, IDOR, stored XSS | DevTools, Postman |
| Performance | เวลาเปิด modal, API p95 ที่ 50 VUs, ผลกระทบตอน full sync | DevTools, k6 |

**สภาพแวดล้อมที่ใช้จริง:** MedEx ใช้บริษัท Arincare Pharmacy (สินค้าที่มี MIMS และมีร้านขาย 5 ตัว: AMPI, ANAFRANIL, CO-APROVEL, COZAAR, SMECTA), POS ใช้ Watcharin TestTest สาขาสำนักงานใหญ่ (เปิดใช้งาน 12 สินค้าที่ map + stock 100 ผ่าน GR2600163). ตั้งแต่ 2026-12-02 staging ตอบ 403 ให้ browser แบบ headless → รัน Playwright แบบ `--headed`. Automation: `tests/medex/mims-medex.spec.ts`, `tests/pos/mims-pos.spec.ts`, สคริปต์ใน `docs/mims-discovery/`

**Test data ที่ต้องเตรียม:** สินค้าที่ map แล้ว (AMPICILLIN inj, ALSOFF 70% ETHYL ALCOHOL), สินค้าที่ไม่ map (ไม่ใช่ยา), ยาสูตรผสม (เช่น AMOXICILLIN + CLAVULANIC ACID), ตัวยาเดียวกันต่างความแรง/รูปแบบในร้านเดียวกัน, ยาที่บาง section ว่าง, ยาที่เนื้อหายาวและมีอักขระพิเศษ

**Entry criteria**

- [ ] Dev ตอบ Open Questions ข้อ 1–4 (หัวข้อ 6)
- [ ] มี MIMS sandbox credential สำหรับ staging หรือ mock server ที่จำลอง 401/404/429/5xx/timeout ได้
- [ ] QA อ่าน DB ตารางข้อมูล MIMS + mapping และดู log ของ sync job ได้
- [ ] Test data ครบตามรายการข้างบน

**Exit criteria**

- [ ] Critical pass 100%, รวมทุกเคส pass ≥ 95%, Critical/Major เปิดค้าง = 0
- [ ] สินค้าตัวอย่าง 20 รายการ: MedEx = POS = DB = MIMS ครบทุก field
- [ ] ไม่พบ MIMS credential ฝั่ง client และไม่มี stored XSS
- [ ] QA Lead และ PM ลงนาม

## 3. Test Case Matrix (71 เคส)

| Group | ช่วง | หัวข้อ | จำนวน | Critical | High |
| --- | --- | --- | --- | --- | --- |
| A | API-01 – 11 | MIMS API Integration | 11 | 2 | 7 |
| B | DB-01 – 18 | Data Storage & Sync | 18 | 6 | 5 |
| C | MX-01 – 22 | MedEx Display | 22 | 3 | 12 |
| D | POS-01 – 11 | POS Display | 11 | 4 | 3 |
| E | NF-01 – 09 | Security / Performance / Consistency | 9 | 3 | 1 |

ขั้นตอน, test data และ precondition ของแต่ละเคสอยู่ใน Excel sheet "Test Cases"

| TC | ชื่อเคส | ผลที่คาดหวัง | Priority |
| --- | --- | --- | --- |
| API-01 | Auth สำเร็จและ reuse token | ได้ token, รอบถัดไปใช้ token เดิม | High |
| API-02 | Credential ผิด/หมดอายุ | 401 + log/แจ้งเตือน, ข้อมูลเดิมใน DB ไม่ถูกลบ | High |
| API-03 | Token หมดอายุระหว่าง sync | ขอ token ใหม่เองแล้วทำต่อ | Medium |
| API-04 | ดึง monograph ครบทุก field | ได้ครบ name, generic_drug, mims_class, pregnancy_category, atc_code, common_indications, disclaimer + tabs 7 key | Critical |
| API-05 | MIMS ID ไม่พบ (404) | ไม่ crash, บันทึกเป็นไม่มีข้อมูล, สินค้าอื่น sync ต่อ | High |
| API-06 | MIMS 5xx / timeout | Retry แบบ backoff แล้วหยุด, ข้อมูลเดิมยังอยู่ | Critical |
| API-07 | Rate limit 429 | เคารพ Retry-After ไม่ยิงรัว | High |
| API-08 | Bulk sync / pagination | จำนวนใน DB ครบ ไม่ข้าม/ไม่ซ้ำ page | High |
| API-09 | อักขระพิเศษ / HTML | UTF-8 ไม่เพี้ยน, formatting คงอยู่ | High |
| API-10 | ยาสูตรผสม | แสดงทุกตัวยา | High |
| API-11 | Field optional หาย | แสดง '-'/ไม่มีข้อมูล ไม่ใช่ undefined/null | Medium |
| DB-01 | DB ตรงกับ MIMS | ตรง 100% ทุก field (20 สินค้า) | Critical |
| DB-02 | Sync ซ้ำไม่สร้างแถวซ้ำ | Upsert, ไม่มี duplicate | Critical |
| DB-03 | MIMS อัปเดตเนื้อหา | DB + UI อัปเดตหลัง TTL | High |
| DB-04 | MIMS ยกเลิกตัวยา (PCO10475 Xylocaine [Discontinued]) | เป็นไปตามกติกา Open Q5 | Medium |
| DB-05 | ล้มกลาง batch | Record ดีไม่ถูกลบ, record ที่ล้ม log ไว้ retry | Critical |
| DB-06 | Map ถูกความแรง/รูปแบบ | 500mg inj กับ 250mg cap ได้ MIMS entry ของตัวเอง | Critical |
| DB-07 | สินค้าที่ไม่ได้ map | ไม่มีข้อมูลค้าง, ไม่มีปุ่ม | High |
| DB-08 | เปลี่ยน mapping | แสดงข้อมูลใหม่ ไม่มีของเก่าค้าง | High |
| DB-09 | รอบ sync และ timestamp | ทำงานตามรอบ, last_synced ถูกบันทึก | Medium |
| DB-10 | ข้อมูลเดียวกันข้ามร้าน | ข้อมูล master ตรงกัน | Medium |
| DB-11 | ชื่อสามัญเป็น NULL (6 สินค้า) | ถ้า MIMS มีตัวยา DB ต้องไม่ NULL, modal ไม่มีหัวข้อว่าง | High |
| DB-12 | ชื่อสามัญตรงตัวยาจริง (Anafranil, Co Aprovel) | ไม่มี AMPICILLIN เกิน | Critical |
| DB-13 | Product code ที่มี suffix (PCO00158-A) | join ถูกตัว ไม่ชน PCO00158 | Medium |
| DB-14 | MIMS type ทั้ง 3 ระดับ (GGPI / Product / GenericItem) | แสดงครบ, ชื่อตัวพิมพ์ปนแสดงตรงตัว | Medium |
| DB-15 | Section → tab ไม่พังเพราะ "Drug Interacions" | tab ปฏิกิริยาระหว่างยาไม่ว่างทั้ง Ampicillin และ Cozaar | Critical |
| DB-16 | เลือกชุดเนื้อหา generic/brief/full/pils | ตามกติกา Open Q12, MedEx = POS | High |
| DB-17 | ลำดับ section | เรียงตาม sort_order | Medium |
| DB-18 | ATC หลายรหัส (metroNIDAZOLE, Budesonide) | แยกรหัสด้วยตัวคั่น ไม่ต่อกัน | Medium |
| MX-01 | เปิด modal ข้อมูลยา | Modal เปิด, tab ภาพรวม active | Critical |
| MX-02 | สินค้าที่ไม่ได้ map | ไม่มีปุ่ม / ไม่เปิด modal ว่าง | High |
| MX-03 | Header ของ modal | หัว = ชื่อสินค้า, รอง = "ตัวยา · กลุ่มยา", ป้ายกลุ่มยา ตรง DB | High |
| MX-04 | กล่องข้อมูลยา | ชื่อสามัญ / กลุ่มยา / รหัส ATC / หมวดหญิงตั้งครรภ์ ตรง DB | Critical |
| MX-05 | 7 tabs ถูกหมวด (ภาพรวม … ปฏิกิริยาระหว่างยา, คำแนะนำ) | เนื้อหาแต่ละ tab ตรง DB ไม่สลับหมวด | Critical |
| MX-06 | Tab ไม่มีข้อมูล | tab ถูกซ่อน, ทุก tab ที่แสดงมีเนื้อหา | High |
| MX-07 | เนื้อหายาวและ scroll | Scroll ลื่น, disclaimer มองเห็นที่ 1366×768 | Medium |
| MX-08 | Formatting เนื้อหา (ตาราง CrCl, &lt;, <sub>, markup เสีย, \' s) | ตัวหนา/bullet/ตาราง ถูก, entity แสดงเป็นอักขระ, ไม่มี HTML ดิบ | High |
| MX-09 | ตัวยาเดียวกัน — มีรายการ | ไม่รวมตัวเอง, กดแล้วไปหน้าสินค้า | High |
| MX-10 | ตัวยาเดียวกันต่างความแรง | มีรายการ + คำเตือนแสดงทุกครั้ง | High |
| MX-11 | ไม่มีตัวยาเดียวกัน | คำเตือน + "ไม่พบสินค้าที่มีตัวยาเดียวกันในร้านนี้" ไม่มีการ์ด | Medium |
| MX-12 | Scope "ในร้านนี้" | ไม่แสดงร้านอื่น, สต็อก 0 ตามกติกา | Medium |
| MX-13 | Disclaimer MIMS | ไทย + อังกฤษ ครบทุกครั้ง | High |
| MX-14 | ปิด/เปิด modal ใหม่ | ปิดได้ 3 แบบ, reset tab/scroll, ตะกร้าไม่เปลี่ยน | Medium |
| MX-15 | จุดเข้า modal อื่น | ปุ่มมีเฉพาะหน้ารายละเอียดสินค้า (การ์ดผลค้นหาไม่มี) | Medium |
| MX-16 | Responsive | 1366/768/375 px ไม่ล้น | Medium |
| MX-17 | API ข้อมูลยาช้า/ล้ม | /mims ล้ม → ไม่มีปุ่ม หน้าใช้ได้; /alternatives ล้ม → "โหลดสินค้าที่มีตัวยาเดียวกันไม่สำเร็จ" ไม่หมุนค้าง | High |
| MX-18 | กติกาจับคู่สินค้าที่มีตัวยาเดียวกัน | ไม่จับคู่ด้วย substring, ยาสูตรผสมไม่ถูกแนะนำแทนยาเดี่ยวโดยไม่เตือน | High |
| MX-19 | ทุก section ใน DB ไปอยู่ tab ที่ถูก หรือตั้งใจซ่อน | ไม่มี section หาย/ซ้ำ | High |
| MX-20 | Tab ข้อบ่งใช้ vs ขนาดและวิธีใช้ | Ampicillin (มีแค่ Indications and Dosage) ไม่ว่าง/ไม่ซ้ำโดยไม่ตั้งใจ | Medium |
| MX-21 | ยาที่ไม่มีชุด generic / ไม่มี Pregnancy Category (Femoston, Smecta, Xylocaine) | แถวที่ไม่มีค่าถูกซ่อน (ไม่ว่าง), ใช้ชุด brief/full แทนเมื่อไม่มี generic, ค่ายาวไม่ล้น | High |
| MX-22 | ไม่แสดงเนื้อหาภาษามาเลย์ (pils/bm) | ไม่พบคำมาเลย์บน MedEx/POS | High |
| POS-01 | ปุ่ม MIMS ในบิล | เปิดข้อมูลของสินค้านั้น | Critical |
| POS-02 | สินค้าที่ไม่ได้ map | ไม่มีปุ่ม เหมือน MedEx (ปัจจุบันแสดงปุ่ม = BUG-MIMS-06), ปุ่มอื่นเรียงตรงแนว | High |
| POS-03 | POS = MedEx = DB | ตรงกันทั้ง 3 ที่ | Critical |
| POS-04 | หลายรายการในบิล | แต่ละแถวเปิดข้อมูลของตัวเอง | Critical |
| POS-05 | Modal ไม่กระทบบิล | จำนวน/ราคา/VAT/ยอดรวมไม่เปลี่ยน | Critical |
| POS-06 | คีย์ลัด/สแกนขณะเปิด modal | ไม่ทำงานซ้อน, ESC ปิด | High |
| POS-07 | พักบิลแล้วเรียกคืน | ปุ่ม MIMS ยังใช้ได้ | Medium |
| POS-08 | เปิดข้อมูลยาจากผลค้นหา | ผลค้นหาไม่มีปุ่ม MIMS, ค้นหาไม่เพิ่มลงบิลเอง | Medium |
| POS-09 | สิทธิ์ตาม role | ตาม Open Q4 | Medium |
| POS-10 | เน็ตช้า/ขาด | มีข้อความ error, ไม่ block การขาย | High |
| POS-11 | ตัวยาเดียวกันใน POS | ทุกร้านใน MedEx + คำเตือน, ไม่มียาคนละตัวยา, ลิงก์ https | Medium |
| NF-01 | Credential ไม่หลุดฝั่ง client | ไม่มี secret, browser ไม่เรียก MIMS ตรง | Critical |
| NF-02 | API ข้อมูลยาต้อง login | 401, ดูดเนื้อหาทั้งฐานไม่ได้ | Critical |
| NF-03 | Stored XSS | Script ไม่ทำงานทั้ง MedEx และ POS | Critical |
| NF-04 | IDOR ข้ามบริษัท | ไม่เห็นสินค้า/สต็อกบริษัทอื่น | High |
| NF-05 | เวลาเปิด modal | ≤ 1.5 s, API p95 ≤ 1 s ที่ 50 VUs | Medium |
| NF-06 | Cache | เร็วขึ้นครั้งถัดไป, ข้อมูลใหม่ภายใน TTL | Medium |
| NF-07 | Sync ไม่กระทบระบบหลัก | Response time เพิ่ม ≤ 20%, ไม่มี Too many connections | Medium |
| NF-08 | Log และแจ้งเตือน | มี id/สาเหตุ, ไม่มี credential ใน log | Medium |
| NF-09 | Attribution / license | มี attribution, ไม่มีช่องทาง export ทั้งฐาน | Low |

## 4. ข้อสังเกตจากภาพหน้าจอ (ต้องยืนยัน)

| # | จุดที่เห็น | สิ่งที่เห็น | ทำไมต้องยืนยัน | Severity เสนอ |
| --- | --- | --- | --- | --- |
| 1 | MedEx modal — ทุก tab | หัว tab ภาษาไทย แต่เนื้อหาอังกฤษทั้งหมด (disclaimer แจ้งไว้) | ยืนยันว่าเป็น requirement ไม่ใช่ข้อมูลไทยหาย | Info |
| 2 | Panel ข้อมูลยา | หมวดหญิงตั้งครรภ์ = "IM/IV/Parenteral/PO: B" | ระบบตัวอักษร FDA เลิกใช้แล้ว (PLLR 2015) — ยืนยันว่าแสดงตาม MIMS ตรงตัว | Info |
| 3 | Tab ภาพรวม | สินค้าเป็นยาฉีด แต่ Pharmacokinetics พูดถึงการดูดซึมทาง GI | เนื้อหาเป็นระดับตัวยา ไม่ใช่ระดับผลิตภัณฑ์ — ยืนยันระดับการ map | Info |
| 4 | Layout modal | Modal สูงเกิน viewport, disclaimer ถูกตัด, scroll ซ้อน 2 ชั้น | จอ 1366×768 อาจไม่เห็น disclaimer (เงื่อนไข license) | Minor |
| 5 | Subtitle | "Penicillins · AMPI INJ.500MG.(GDH)." มีจุดท้ายเกิน | ตรวจว่ามาจากชื่อใน DB หรือเกิดตอนต่อ string | Trivial |
| 6 | สินค้าที่มีตัวยาเดียวกัน | เทียบเฉพาะชื่อตัวยา ไม่เทียบความแรง/รูปแบบ | เสี่ยงจ่ายยาแทนผิดความแรง — คำเตือนต้องแสดงทุกครั้ง (MX-10) | Major ถ้าไม่มีคำเตือน |
| 7 | POS แถวในบิล | แถวที่มีปุ่ม MIMS เป็นพื้นสีชมพู | ยืนยันความหมาย (แถวที่เลือก / เตือน / มีข้อมูล MIMS) | Info |

### 4.1 จากข้อมูล DB ที่ได้รับ (ตาราง mapping 17 แถว + ตาราง section ถึงแถว 66, สร้าง 2026-11-09)

| # | จุด | สิ่งที่เห็น | ทำไมต้องยืนยัน | Severity เสนอ |
| --- | --- | --- | --- | --- |
| 8 | mapping id 12, 14 | Anafranil = "CLOMIPRAMINE, AMPICILLIN", Co Aprovel = "HYDROCHLOROTHIAZIDE, IRBESARTAN, AMPICILLIN" | ทั้งคู่ไม่มี ampicillin จริง และ AMPICILLIN ต่อท้ายหลังรายการที่เรียงตัวอักษรแล้ว — ถ้าเป็นข้อมูลจริง modal ของ AMPICILLIN จะแนะนำ 2 ตัวนี้เป็นยาตัวเดียวกัน | Critical (ถ้าไม่ใช่ test data) |
| 9 | mapping id 3, 4, 8, 11, 15, 16 | ชื่อสามัญ NULL 6/17: Cyclogest, Inderal, Orfarin (warfarin), Xylocaine, Femoston, Nebilet | ยาเหล่านี้รู้ตัวยาชัดเจน — ส่วนสินค้าที่มีตัวยาเดียวกันใช้ไม่ได้ และหัว modal อาจว่าง | Major |
| 10 | mapping id 11 | map กับ "Xylocaine 10% Pump Spray [Discontinued]" | ตัวที่เลิกผลิตแล้ว — ดู DB-04 | Minor |
| 11 | mims_type | มี GGPI / Product / GenericItem ปนกัน, ชื่อใช้ตัวพิมพ์ปน (metroNIDAZOLE, CeleBREX) | ความละเอียดของเนื้อหาต่างกันตามระดับ — ต้องทดสอบครบ 3 ระดับ | Info |
| 12 | คอลัมน์ชื่อสามัญ | หลายตัวยาเก็บเป็น string คั่นด้วย ", " | ถ้าจับคู่ด้วย LIKE จะผิด (AMPICILLIN vs AMPICILLIN SODIUM) | Major (ถ้าใช้ substring) |
| 13 | product code | "PCO00158-A" มี suffix, created_at = updated_at ทุกแถว | ตรวจ join; ยังไม่เคย re-sync จริง | Info |
| 14 | section id 9, 60 | ประเภท generic สะกด "Drug Interacions" แต่ brief/full สะกด "Drug Interactions" | ถ้าเลือก tab ด้วยชื่อหัวข้อแบบตรงตัว tab ปฏิกิริยาระหว่างยาของ Ampicillin จะว่าง — ข้อมูล interaction หายเสี่ยงต่อผู้ป่วย | Critical (ถ้า tab ว่าง) |
| 15 | section_type | ยาตัวเดียวมีหลายชุด (Ampicillin: generic + pils, Cozaar: generic + brief + full) เนื้อหาต่างกัน เช่น Contraindications ของ brief มี "Pregnancy" แต่ full ไม่มี | MedEx/POS ต้องเลือกชุดเดียวกันตามกติกาที่ชัด | Major |
| 16 | content | HTML ดิบรวม markup เสีย: `<div style="'padding-left:">`, `<font color='"'>`, `<i></i>` ว่าง, `<br>` นำหน้า | ต้อง sanitize (เก็บ b/i/em/sub/ul/table ตัด style/script) — ยืนยันว่ามีช่องทาง stored XSS จริง | Major |
| 17 | section id 38, 40, 49 | `'` กลายเป็น `\' ` มีช่องว่าง: "30 ' s", "losartan ' s" | อาจเป็น bug ตอน escape ของเรา — เทียบกับ raw response | Minor |
| 18 | section id 6/7, 56–58 | Monitoring Parameters มี Overdosage อยู่ข้างใน และมี section Overdosage แยก; Patient Counselling ซ้ำ | ถ้าแสดงทุก section จะเห็นข้อความซ้ำ | Minor |
| 19 | section ไม่ตรง 7 tabs | Administration, Monitoring, Food Interaction, Lab Interference, Storage, Packing, Poison Schedule, ATC, PILS; Ampicillin ไม่มี "Indications" แยก | ต้องรู้ว่าไป tab ไหนหรือตั้งใจซ่อน | Major |
| 20 | section id 46 | "Please refer to MIMS website for the mentioned table/diagram" | MIMS ไม่ส่งตารางมา และไม่มีลิงก์ให้กด | Info |

### 4.2 จาก section01.csv ครบ 746 แถว (mapping 1–17) — เก็บที่ data/mims/section01.csv

| # | จุด | สิ่งที่เห็น | ทำไมต้องยืนยัน | Severity เสนอ |
| --- | --- | --- | --- | --- |
| 21 | ทุก mapping | "Drug Interacions" อยู่ในชุด generic ครบ 16/16; Ampicillin, metroNIDAZOLE, ondansetron, allopurinol มีแค่ชุด generic | ยืนยัน OBS-14 ว่าเป็นปัญหาทั้งระบบ — ถ้าจับคู่ด้วยชื่อตรงตัว tab ปฏิกิริยาระหว่างยาของ 4 ยานี้จะว่าง | Critical (ถ้า tab ว่าง) |
| 22 | Contents | Anafranil = Clomipramine, Co Aprovel = Irbesartan + Hydrochlorothiazide; 6 สินค้าที่ชื่อสามัญ NULL มี Contents ครบ | ยืนยัน OBS-8 (AMPICILLIN ไม่ได้มาจาก MIMS) และ OBS-9 (MIMS มีตัวยา แต่ sync ไม่เติมชื่อสามัญ) | Critical / Major |
| 23 | mapping 15, 9, 11 | Femoston ไม่มีชุด generic → ไม่มี MIMS Class/Pregnancy; Smecta ไม่มี Pregnancy; Xylocaine ค่า Pregnancy ยาว 130+ ตัวอักษร | panel ต้องมี fallback และ layout ไม่พัง | Major |
| 24 | id 278, 723 | ATC หลายรหัสต่อกันไม่มีตัวคั่น ("metronidazolemetronidazole… - (A01AB17J01XD01…)") | bug ตอน parse หรือข้อมูลต้นทาง | Minor |
| 25 | lang bm | เนื้อหาภาษามาเลย์ (pils/bm) 141 แถว; แถว 615 ของ bm เป็นภาษาอังกฤษ | ต้องไม่แสดงบน MedEx/POS | Major (ถ้าแสดง) |
| 26 | 35 แถว | `' s` แทน `'s`, `" 400 "`, `[W]` นำหน้า (id 382), `<table style="'width:" height:>` (id 381, 550) | ขยาย OBS-17 — เกิดซ้ำทั้งตาราง น่าจะเป็น bug escape ตอน sync | Minor |
| 27 | ไฟล์ export | CSV ไม่ escape `"` ใน HTML → csv parser ปกติอ่านได้ 1,220 แถวแทน 746 | ไม่ใช่ bug ระบบ แต่ถ้าใช้ไฟล์นี้อ้างอิงต้อง export ใหม่ให้ escape ถูก | Info |

### 4.3 ผลยืนยันจากระบบจริงบน staging (01–02/12)

| OBS | ผล |
| --- | --- |
| 1 | ยังเป็นจริง — มีหมายเหตุไทยบอกว่าเนื้อหาเป็นภาษาอังกฤษทุก modal |
| 4 | ไม่เป็นปัญหาแล้ว — ดีไซน์ใหม่ scroll ถึง disclaimer ได้ที่ 1366×768 (MX-07) |
| 5 | เปลี่ยนแล้ว — หัวข้อใหญ่เป็นชื่อสินค้า จุดท้ายเป็นส่วนของชื่อสินค้าเอง |
| 6 | คำเตือนแสดงทุกครั้ง (MX-10) แต่จับคู่ยาคนละตัว → BUG-MIMS-01 |
| 8, 12, 22 | ยืนยัน → BUG-MIMS-01 (Critical) |
| 9, 22 | ยืนยัน → BUG-MIMS-03 |
| 14, 21 | ไม่เป็นปัญหา — server normalise หัวข้อ tab ปฏิกิริยาระหว่างยาไม่ว่าง (DB-15) |
| 15 | ใช้ชุด generic ก่อน และ MedEx = POS (DB-16) |
| 16 | style ถูกตัด แต่ HTML อันตรายไม่ถูก sanitize ฝั่งหน้าเว็บ → BUG-MIMS-10 |
| 19 | ซ่อน Lab Interference, Special Patient Group, pils บางหัวข้อ; generic Indications ถูกซ่อน → BUG-MIMS-07, BUG-MIMS-11 (MX-19) |
| 23 | Smecta ซ่อนแถวหมวดหญิงตั้งครรภ์ (ผ่าน); Femoston ไม่มี tab อาการไม่พึงประสงค์ → BUG-MIMS-11 |
| 24 | ยืนยัน → BUG-MIMS-05 |
| 25 | API กรอง pils/bm แล้ว ไม่พบภาษามาเลย์ (MX-22) |

รายละเอียด bug ทั้ง 11 ตัว (BUG-MIMS-01 – 11) พร้อมภาพหลักฐาน: Excel ชีต "Bugs"

## 5. ความเสี่ยงและหมายเหตุ

- เคสกลุ่ม A/B ส่วนใหญ่ต้องให้ Dev ช่วย (mock MIMS, trigger sync, เข้า DB/log) ทดสอบผ่าน UI อย่างเดียวไม่ได้
- ห้ามยิง bulk sync / load test ใส่ MIMS production — เสียโควต้าและอาจผิดเงื่อนไข license
- เนื้อหา MIMS มีลิขสิทธิ์ — screenshot/evidence ใช้ภายในเท่านั้น
- ตั้งแต่ 2026-12-02 staging ตอบ 403 ให้ User-Agent "HeadlessChrome" — รัน automation แบบ headed หรือขอ DevOps whitelist
- Staging DB มี connection limit ต่ำ — ผล NF-07 บน STG ใช้ตัดสินตาม KPI ไม่ได้ ถ้าเจอ "Too many connections" ให้รันซ้ำบน pre-prod
- นอก scope แต่เห็นในภาพ POS: "ราคา (หลังหักส่วนลด)" ฿28.04 คือราคาก่อน VAT (ส่วนลด ฿0) — label ชวนสับสน แจ้งทีม POS แยก

## 6. Open Questions (ไม่มี SRS)

| # | คำถามถึง Dev/PO | กระทบเคส | พบจากระบบจริง (02/12) — ยังต้องยืนยัน |
| --- | --- | --- | --- |
| 1 | สินค้าถูก map กับ MIMS ด้วยอะไร (barcode / ชื่อสามัญ / admin map เอง) และใครดูแล | DB-06, DB-07, DB-08, API-10 | - |
| 2 | Sync ทำงานเมื่อไร (cron / manual / on-demand ตอนเปิด modal), MIMS endpoint/version, rate limit, quota | API-07, API-08, DB-09, NF-07 | - |
| 3 | "ในร้านนี้" หมายถึงอะไร — MedEx = ร้านผู้ขาย, POS = สาขาที่ login? นับสินค้าสต็อก 0/ปิดขายไหม | MX-09 – MX-12, POS-11 | MedEx = ร้านผู้ขายของสินค้าที่เปิด; POS = ทุกร้านใน MedEx |
| 4 | POS: role ใดเห็นปุ่ม MIMS (cashier / เภสัชกร) | POS-09 | - |
| 5 | MIMS ยกเลิกตัวยา → ซ่อนปุ่ม หรือแสดงข้อมูลเดิม | DB-04 | - |
| 6 | Cache TTL ของ API ข้อมูลยา และกลไก invalidate หลัง sync | DB-03, NF-06 | Cache-Control: no-cache — cache อยู่ในหน้าเว็บเท่านั้น |
| 7 | MedEx มีปุ่มข้อมูลยาที่จุดอื่นนอกจากหน้ารายละเอียดสินค้าไหม (การ์ดสินค้า, ผลค้นหา) | MX-15 | มีเฉพาะหน้ารายละเอียดสินค้า |
| 8 | AMPICILLIN ใน Anafranil / Co Aprovel ใส่เพิ่มเพื่อทดสอบ หรือมาจาก sync | DB-12, MX-18 | ยังพบ → BUG-MIMS-01 |
| 9 | ชื่อสามัญมาจาก field ไหนของ MIMS และทำไม 6/17 แถวเป็น NULL | DB-11 | หน้าจอใช้ชื่อสินค้า MIMS แทน → BUG-MIMS-03 |
| 10 | สินค้าที่มีตัวยาเดียวกันจับคู่อย่างไร: ตัวยาตรงทั้งชุด / ตรงบางตัว / substring | MX-18 | - |
| 11 | ข้อมูลมีแค่ 17 แถว แต่ POS โชว์ปุ่ม MIMS ที่ PCO00004 (ALSOFF) ซึ่งไม่อยู่ในชุดนี้ — เป็นข้อมูลบางส่วนใช่ไหม | POS-01 | POS แสดงปุ่มทุกแถว → BUG-MIMS-06 |
| 12 | แต่ละ tab ทั้ง 7 ดึงจาก section_type + หัวข้อไหน และถ้ามีหลายชุดใช้ชุดไหนก่อน | DB-15, DB-16, MX-19, MX-20 | generic ก่อน (Cozaar id 54 ทั้ง 2 ฝั่ง); ข้อบ่งใช้ใช้ pils → BUG-MIMS-07 |
| 13 | Section ที่ไม่ตรงกับ 7 tabs ตั้งใจซ่อนหรือไม่ | MX-19 | ซ่อน Lab Interference, Special Patient Group, ATC section, pils บางหัวข้อ, brief/full เมื่อมี generic |
| 14 | ยาที่ไม่มีชุด generic (Femoston) panel กลุ่มยา/หมวดหญิงตั้งครรภ์แสดงอะไร | MX-21 | ซ่อนแถวที่ไม่มีค่า; ไม่มี tab อาการไม่พึงประสงค์ → BUG-MIMS-11 |
| 15 | ใช้ lang ไหนบ้าง — pils/bm (มาเลย์) ควรถูกกรองตอน sync หรือตอนแสดง | MX-22 | API กรอง bm แล้ว (MX-22 Pass) |
