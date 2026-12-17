# TEST PLAN — MedEx (ARINCARE SHOP) หน้ารายการสินค้า: Performance & Functional/UI

```
เลขที่ : TP-MEDEX-PRODLIST-2026-01
Feature: หน้ารายการสินค้า MedEx (ARINCARE SHOP) — Performance (Load/Stress/Spike/Soak) + Data Integrity/UI
Platform: MedEx Marketplace (Web-App, app-stg.arincare.com)
QA     : Watcharin | ผู้เสนอแผนต้นฉบับ: @OOG
วันที่ : 2026-10-15 — ___
ที่มา  : Test Plan จาก @OOG (Oct 15, 2026) — แปลงเข้าโครงสร้างโปรเจกต์ docs/test-cases/
```

---

## 1. ขอบเขตและวัตถุประสงค์

ทดสอบหน้า **รายการสินค้า MedEx (ARINCARE SHOP)** ใน 2 มิติ: ประสิทธิภาพ/ความเสถียร (Scenario A) และความถูกต้องของข้อมูล/UI (Scenario B) เป้าหมายคือ Critical/Major defect = 0 และผ่าน KPI ในหัวข้อ 3 ก่อนตรวจรับ

**องค์ประกอบที่อยู่ในขอบเขต (อ้างอิงจากภาพหน้าจอ)**

| ส่วนของหน้า | องค์ประกอบที่ทดสอบ |
| --- | --- |
| Header | ช่องค้นหา (ชื่อสินค้า/ชื่อสามัญทางยา/ชื่อบริษัท/รหัสสินค้า), ปุ่มค้นหา, ปุ่มตะกร้าสินค้าของฉัน |
| Top menu | รายการสินค้า, การซื้อของฉัน, คูปองส่วนลด, ที่อยู่จัดส่งสินค้า, รายการโปรด, MedEx Rewards, วิธีการใช้งาน MKP v.2 |
| Sidebar | สินค้าทั้งหมด, สินค้าปักตะกร้า, สินค้าโปรโมชั่น, รายชื่อบริษัทผู้ผลิต ▾, สินค้าแนะนำโดย Nicha AI, หมวดหมู่สินค้า ▾, กลุ่มยา ▾, รายการโปรด (i), รายชื่อร้านค้า ▾ |
| Tab หลัก | สินค้าปักตะกร้า, สินค้าโปรโมชั่น, สินค้าแนะนำโดย Nicha AI, ลิงก์ "ดูรายการสินค้าทั้งหมด >>" |
| Product Card | รูปแบนเนอร์, ปุ่มหัวใจ (Favorite), ชื่อการค้า, ชื่อสามัญ/สารสำคัญ, Tag โปรโมชั่น, ขายแล้ว X \[หน่วย\], ราคา/หน่วย, Dropdown หน่วย, "X ร้านหยิบสินค้าลงตะกร้า", ปุ่ม − / จำนวน / +, ปุ่มเพิ่มสินค้าลงตะกร้า |

**นอกขอบเขตรอบนี้:** ขั้นตอน Checkout/ชำระเงิน, คูปอง, MedEx Rewards (ทดสอบเฉพาะว่าเมนูเปิดได้), ความแม่นยำของโมเดล Nicha AI (ทดสอบแค่การโหลดและแสดงผล)

## 2. Test Strategy & Environment

ทดสอบบน **Staging ที่ใช้ spec และ data volume ใกล้ Production** (จำนวน SKU, รูป, ร้านค้าเท่าจริง) ห้ามยิง Load test ใส่ Production

| ประเภท | วิธีการ | เครื่องมือ |
| --- | --- | --- |
| Front-end performance | วัด TTI/LCP/CLS ต่อ Tab, รัน 5 รอบเอาค่ามัธยฐาน, ทั้ง Cold cache และ Warm cache | Lighthouse CI, WebPageTest, Chrome DevTools (Performance, Network) |
| API load / stress / spike | ยิง API ดึงรายการสินค้าและ Add-to-cart ตาม Workload model | k6 (หรือ JMeter) + Grafana |
| Server monitoring | ดู CPU, Memory, DB connection pool, Redis hit ratio, slow query ระหว่างรัน | Grafana/Prometheus, APM (New Relic/Datadog) |
| Functional & UI | Manual black-box + Automation regression | Playwright / Cypress |
| Data integrity | เทียบค่าบน UI กับ DB/API response แบบ field-by-field | SQL query, Postman |

**Browser / Device:** Chrome, Edge, Safari ล่าสุด · Desktop 1920×1080 และ 1366×768 · Mobile (iOS Safari, Android Chrome) · Network profile: Fast 4G และ Slow 4G (throttled)

**Test data:** บัญชีร้านค้าทดสอบ ≥ 1,000 บัญชี (สำหรับ VUs), สินค้าครอบคลุมทุกหน่วย (หลอด/แผง/กล่อง), สินค้าหมดสต็อก, สินค้ามีโปร/ไม่มีโปร, สินค้าหลายหน่วยขาย

**Entry criteria**

- [ ] Build บน Staging ผ่าน smoke test
- [ ] มี baseline ข้อมูลสินค้าและ Cache TTL ที่ทีม Dev ยืนยัน
- [ ] Monitoring dashboard พร้อมก่อนเริ่ม Load test

**Exit criteria**

- [ ] ผ่าน KPI ทุกตัวในหัวข้อ 3 ที่ระดับ 500 VUs และไม่ล่มที่ 1,000 VUs
- [ ] Functional pass rate ≥ 95%, Critical/Major open = 0
- [ ] ไม่มีข้อมูลราคา/หน่วยไม่ตรงกับ DB

## 3. Performance KPIs (เกณฑ์ตรวจรับ)

ค่าด้านล่างเป็นค่าเสนอตามมาตรฐาน Core Web Vitals และ e-commerce ทั่วไป ควรให้ทีมธุรกิจยืนยันก่อนเริ่มทดสอบ

| Metric | จุดวัด | เป้าหมาย (Pass) | ยอมรับได้ | Fail |
| --- | --- | --- | --- | --- |
| LCP | หน้าแรก (Tab สินค้าปักตะกร้า) | ≤ 2.5 s | ≤ 4.0 s | > 4.0 s |
| TTI | ต่อ Tab เมื่อเข้าครั้งแรก | ≤ 3.5 s | ≤ 5.0 s | > 5.0 s |
| CLS | ระหว่างรูปแบนเนอร์โหลด | ≤ 0.1 | ≤ 0.25 | > 0.25 |
| INP | คลิก +/−, Dropdown หน่วย, สลับ Tab | ≤ 200 ms | ≤ 500 ms | > 500 ms |
| สลับ Tab (Warm cache) | คลิก Tab จนการ์ดแสดงครบ | ≤ 1.0 s | ≤ 2.0 s | > 2.0 s |
| API รายการสินค้า p95 | ที่ 500 VUs | ≤ 800 ms | ≤ 1,500 ms | > 1,500 ms |
| API Add-to-cart p95 | ที่ 500 VUs | ≤ 1,000 ms | ≤ 2,000 ms | > 2,000 ms |
| Error rate (HTTP 5xx + timeout) | ทุกระดับโหลด | < 0.1% | < 1% | ≥ 1% |
| Redis cache hit ratio | API สินค้าปักตะกร้า/โปรโมชั่น | ≥ 90% | ≥ 80% | < 80% |
| Page weight หน้าแรก | Above-the-fold | ≤ 1.5 MB | ≤ 2.5 MB | > 2.5 MB |

## 4. Scenario A — Load, Stress & Spike

**Workload model (สัดส่วนพฤติกรรม VU):** ดูรายการสินค้า/สลับ Tab 60% · เลือกหมวดหมู่/กลุ่มยา/บริษัท 15% · ค้นหา 10% · ปรับจำนวนและเพิ่มลงตะกร้า 15% · Think time 2–5 s

| TC | ชื่อเคส | ขั้นตอน / Load profile | ผลที่คาดหวัง | Priority |
| --- | --- | --- | --- | --- |
| PF-01 | TTI Tab สินค้าปักตะกร้า (Cold) | ล้าง cache → เปิดหน้า MedEx → วัดจนการ์ด 6 ใบแรกกดได้ | LCP ≤ 2.5 s, TTI ≤ 3.5 s | High |
| PF-02 | TTI Tab สินค้าโปรโมชั่น | คลิก Tab สินค้าโปรโมชั่น ครั้งแรกและครั้งที่ 2 | ครั้งแรก ≤ 3.5 s, ครั้งถัดไป ≤ 1.0 s | High |
| PF-03 | TTI Tab สินค้าแนะนำโดย Nicha AI | คลิก Tab Nicha AI, บันทึกเวลา API recommendation แยก | ≤ 3.5 s; ระหว่างรอมี Skeleton/Loading ไม่ใช่จอว่าง | High |
| PF-04 | TTI สินค้าทั้งหมด / ดูรายการสินค้าทั้งหมด >> | คลิกเมนู sidebar และลิงก์ขวาบน | ≤ 3.5 s; มี Pagination หรือ Infinite scroll ไม่โหลดทั้งหมดทีเดียว | High |
| PF-05 | TTI หน้าร้าน ARINCARE SHOP | เลือกร้านจาก "รายชื่อร้านค้า ▾" | ≤ 3.5 s | Medium |
| PF-06 | สลับ Tab ไปมา (Cache) | สลับ 3 Tab วน 10 รอบ ดู Network ว่ายิงซ้ำหรือใช้ cache | รอบ 2 เป็นต้นไป ≤ 1.0 s, response มาจาก cache (HIT) | High |
| PF-07 | เลือกหมวดหมู่ย่อย | เปิด หมวดหมู่สินค้า ▾ / กลุ่มยา ▾ / รายชื่อบริษัทผู้ผลิต ▾ แล้วเลือกรายการ | Dropdown เปิด ≤ 300 ms, ผลลัพธ์ ≤ 1.5 s | Medium |
| PF-08 | Baseline load | 100 VUs, ramp 5 นาที, hold 15 นาที | ผ่าน KPI ทุกตัว ใช้เป็นค่าเปรียบเทียบ | High |
| PF-09 | Load test เป้าหมาย | 500 VUs, ramp 10 นาที, hold 30 นาที | API รายการสินค้า p95 ≤ 800 ms, Error < 0.1% | Critical |
| PF-10 | Stress test | เพิ่มทีละ 250 VUs ทุก 5 นาที จาก 500 → 1,500 หรือจนพัง | ระบุ Breaking point; เมื่อเกินรับไหวต้องตอบ 429/503 อย่างสุภาพ ไม่ใช่ค้าง | Critical |
| PF-11 | Spike test | 50 → 1,000 VUs ภายใน 30 s, hold 5 นาที, ลดกลับ 50 | ไม่มี 5xx เกิน 1%, ระบบกลับมาปกติภายใน 2 นาทีหลังลดโหลด | Critical |
| PF-12 | Add-to-cart พร้อมกัน สินค้าเดียวกัน | 500 VUs กดเพิ่มลงตะกร้า SKU เดียวพร้อมกัน | ไม่มี Deadlock / 500, จำนวนในตะกร้าแต่ละร้านถูกต้อง, ตัวนับ "X ร้านหยิบสินค้าลงตะกร้า" ไม่เพี้ยน | Critical |
| PF-13 | ผลกระทบข้าม API | ระหว่าง PF-12 วัด API ดึงรายการสินค้าไปพร้อมกัน | p95 ของ API รายการสินค้าเพิ่มไม่เกิน 20% จาก baseline | High |
| PF-14 | Soak / Endurance | 300 VUs ต่อเนื่อง 4 ชั่วโมง | ไม่มี Memory leak, Response time ไม่ไต่ขึ้นเกิน 10% | Medium |
| PF-15 | Network ช้า | Throttle Slow 4G เปิดหน้าแรก | การ์ดแสดง Skeleton ก่อน, ข้อความไม่กระโดด (CLS ≤ 0.1) | Medium |

**สิ่งที่ต้องเก็บทุกเคส:** p50/p90/p95/p99, RPS, Error rate แยกตาม endpoint, CPU/Memory ของ App & DB, Redis hit ratio, DB slow query > 500 ms

## 5. Scenario B — Data Integrity & UI Validation

จากภาพหน้าจอพบจุดน่าสงสัย **6 รายการ** ที่ควรเปิดเป็น Defect ทันทีหลังยืนยันกับ DB (ตาราง 5.1) ส่วนเคสทดสอบเต็มอยู่ในตาราง 5.2

### 5.1 ข้อสังเกตจากภาพหน้าจอ (ต้องยืนยันกับ DB)

| # | สินค้า | สิ่งที่เห็น | ทำไมน่าสงสัย | Severity เสนอ |
| --- | --- | --- | --- | --- |
| 1 | ACCIN-BP 5G. | รูปบนการ์ดเป็นแบนเนอร์ TIGERPLAST PLASTIC PLASTER (KUROMI) 8's ราคา 19.40 แต่การ์ดแสดง ACCIN-BP 210 บาท/หลอด | รูปไม่ตรงกับสินค้า ผู้ซื้ออาจสั่งผิด | Major |
| 2 | PROSCAR 5 MG TABLETS 30'S | ช่องชื่อสามัญแสดง "สินค้าทดสอบ\_365bc\_2" | ข้อมูลทดสอบหลุดขึ้นหน้าจริง | Major |
| 3 | TANSY ONE 1.5 MG | แบนเนอร์ระบุแผงละ 41 (แพ็ค 10 แผง 410) แต่การ์ดแสดง 42 บาท/แผง | ราคาแบนเนอร์กับราคาขายไม่ตรงกัน | Major |
| 4 | CITAZOL TABLETS 50 mg. | จำนวน 0, ปุ่มเพิ่มลงตะกร้าเป็นสีเทา, ร้านหยิบแสดง "-" แต่ไม่มีข้อความบอกเหตุผล | ผู้ใช้ไม่รู้ว่าสินค้าหมดหรือระบบเสีย ควรมีป้าย "สินค้าหมด"/"แจ้งเมื่อมีของ" | Minor |
| 5 | ACCIN-BP 5G. | ชื่อสามัญสะกด "BENZOLY PEROXIDE" | ที่ถูกคือ BENZOYL PEROXIDE (ข้อมูลยาต้องแม่นยำ) | Minor |
| 6 | ทุกการ์ด | ราคา "1580 บาท" ไม่มีคอมมา ขณะที่บางใบมีทศนิยม (85.25) บางใบไม่มี (210) | รูปแบบตัวเลขไม่สม่ำเสมอ ควรเป็น 1,580.00 หรือกำหนดมาตรฐานเดียว | Trivial |

หมายเหตุ: ราคาในแบนเนอร์ส่วนใหญ่ดูเป็นราคาหลังหักส่วนลด 3% ของราคาการ์ด (เช่น 85.25 → 82.69, 1,580 → 1,532.60) ควรยืนยันกติกานี้กับทีมธุรกิจ แล้วใช้เป็นสูตรตรวจในเคส DI-06

### 5.2 Test Cases

| TC | ชื่อเคส | ขั้นตอน | ผลที่คาดหวัง | Priority |
| --- | --- | --- | --- | --- |
| DI-01 | รูปภาพตรงกับสินค้า | เทียบรูปแบนเนอร์ทุกการ์ดกับ SKU ใน DB | รูปและชื่อในรูปตรงกับชื่อการค้าบนการ์ด 100% | Critical |
| DI-02 | รูปเสีย / ไม่มีรูป | ตั้ง URL รูปของ SKU ทดสอบให้ 404 | แสดงรูป Placeholder, Layout การ์ดไม่พัง | Medium |
| DI-03 | ชื่อการค้า + ชื่อสามัญ | เทียบกับ DB, ชื่อยาวเกิน 2 บรรทัด | ตรง DB, ไม่มีคำว่า "ทดสอบ/test", ชื่อยาวถูกตัดด้วย "…" และมี Tooltip | High |
| DI-04 | Tag โปรโมชั่น | ตรวจสินค้าที่มี/ไม่มีโปรใน DB, สินค้าโปรหมดอายุ | Tag แสดงเฉพาะสินค้าที่โปรยัง Active, หายไปเมื่อหมดอายุ | High |
| DI-05 | ราคาต่อหน่วย | เลือกหน่วยใน Dropdown (หลอด/แผง/กล่อง) ทีละหน่วย | ราคาเปลี่ยนตามหน่วยและตรงกับ DB, หน่วยท้ายราคาตรงกับ Dropdown | Critical |
| DI-06 | ราคาแบนเนอร์ vs ราคาการ์ด | คำนวณจากสูตรที่ยืนยันแล้ว (เช่น × 0.97) | ราคาในแบนเนอร์ = ราคาการ์ดตามสูตร ทุก SKU | High |
| DI-07 | ตัวนับขายแล้ว | เทียบ "ขายแล้ว 520 หลอด", "2K", "1.3K" กับยอดขายจริง | ตัวย่อ K ถูกต้อง (1,250 → 1.2K หรือ 1.3K ตามกติกา), หน่วยตรงกับหน่วยขาย | Medium |
| DI-08 | ตัวนับร้านหยิบลงตะกร้า | ร้าน A เพิ่มสินค้าลงตะกร้า → ร้าน B รีเฟรช | ตัวเลขเพิ่ม 1 ภายในระยะ Cache TTL, กรณี 0 แสดงตามที่กำหนด (ไม่ใช่ "-" ปนกับ 0) | Medium |
| DI-09 | ปุ่ม + | กด + จาก 1 ไปจนถึงสต็อกสูงสุด / Max order | หยุดที่ค่าสูงสุด, มีข้อความแจ้ง, ปุ่ม + Disabled | High |
| DI-10 | ปุ่ม − | กด − จาก 1 | ไม่ต่ำกว่า 1 (หรือ Min order), ปุ่ม − Disabled ที่ค่าต่ำสุด | High |
| DI-11 | พิมพ์จำนวนเอง | พิมพ์ 0, −5, 1.5, abc, 99999, ว่าง, วางข้อความ | รับเฉพาะจำนวนเต็มในช่วงที่อนุญาต, ค่าผิดถูกปรับหรือแจ้งเตือน | High |
| DI-12 | เปลี่ยนหน่วยหลังตั้งจำนวน | ตั้งจำนวน 5 แผง → เปลี่ยนเป็นกล่อง | จำนวนรีเซ็ตหรือแปลงตามกติกา, ราคา/สต็อกอ้างอิงหน่วยใหม่ | Medium |
| DI-13 | เพิ่มลงตะกร้าปกติ | เลือกหน่วย + จำนวน → กดเพิ่มสินค้าลงตะกร้า | ตะกร้าได้ SKU/หน่วย/จำนวน/ราคาถูกต้อง, มี Toast ยืนยัน, Badge ตะกร้าอัปเดต | Critical |
| DI-14 | Button spam | ดับเบิลคลิกและคลิกรัว 10 ครั้งใน 1 s | ยิง API 1 ครั้ง (ปุ่ม Disabled/Loading ระหว่างรอ), ตะกร้าไม่เพิ่มซ้ำ, ไม่มี 500 | Critical |
| DI-15 | สินค้าหมดสต็อก | ดูการ์ดสินค้าสต็อก 0 (เช่น CITAZOL) | มีป้ายสถานะชัดเจน, ปุ่ม Disabled, กดผ่าน API ตรงก็ถูกปฏิเสธ | High |
| DI-16 | สต็อกหมดระหว่างดูหน้า | ร้าน A เปิดหน้าค้าง → ร้าน B ซื้อหมด → ร้าน A กดเพิ่ม | แจ้ง "สินค้าไม่พอ" อย่างสุภาพ ไม่ใช่ Error ทั่วไป | High |
| DI-17 | API ล้มเหลว | จำลอง 500/timeout ของ Add-to-cart | แสดงข้อความให้ลองใหม่, จำนวนบน UI ไม่ค้าง, ไม่เพิ่มครึ่ง ๆ | High |
| DI-18 | ปุ่มหัวใจ (Favorite) | กดหัวใจ → ไปดูเมนูรายการโปรด → กดยกเลิก | สถานะตรงกันทั้ง 2 ที่, กดรัวไม่สลับเพี้ยน | Medium |
| DI-19 | Tab active state | สลับ Tab และ Sidebar | ขีดเส้นใต้/ไฮไลต์ตรงกับ Tab ปัจจุบัน, Sidebar กับ Tab sync กัน | Low |
| DI-20 | Responsive | เปิดที่ 1366, 768, 375 px | การ์ดเรียงใหม่ไม่ล้น, ปุ่ม −/+ กดได้ (≥ 44 px บนมือถือ) | Medium |

## 6. Key Checklist สำหรับตรวจรับงาน

### 6.1 Lazy Loading & Image Optimization

| TC | ชื่อเคส | วิธีตรวจ | ผลที่คาดหวัง | Priority |
| --- | --- | --- | --- | --- |
| LZ-01 | รูปนอกจอไม่โหลดก่อน | DevTools > Network (Img) เปิดหน้าโดยไม่เลื่อน | โหลดเฉพาะรูปการ์ดแถวแรกที่เห็น, รูปที่เหลือโหลดเมื่อเลื่อนใกล้ถึง | High |
| LZ-02 | รูป LCP ไม่ถูก Lazy | ตรวจ attribute รูปการ์ดใบแรก | รูปบนสุดไม่มี `loading="lazy"` และมี `fetchpriority="high"` หรือ preload | Medium |
| LZ-03 | ขนาดและฟอร์แมตรูป | ดูขนาดไฟล์และ Dimension ของรูปการ์ด | WebP/AVIF, ≤ 100 KB ต่อรูป, ขนาดใกล้ขนาดแสดงจริง (ใช้ `srcset`) | High |
| LZ-04 | ไม่มี Layout shift | Lighthouse วัด CLS | รูปกำหนด width/height หรือ aspect-ratio, CLS ≤ 0.1 | High |
| LZ-05 | CDN & Cache header | ดู Response header ของรูป | เสิร์ฟผ่าน CDN, `Cache-Control: max-age` ≥ 7 วัน | Medium |
| LZ-06 | รูปในเมนู Nicha AI sidebar | ตรวจรูปไอคอนแคปซูลขนาดใหญ่ใน sidebar | Lazy load และบีบอัดเหมือนรูปสินค้า | Low |

### 6.2 API Debounce & Throttle

| TC | ชื่อเคส | วิธีตรวจ | ผลที่คาดหวัง | Priority |
| --- | --- | --- | --- | --- |
| DB-01 | กด + รัว 10 ครั้ง | DevTools > Network นับ request | ตัวเลขบน UI ขึ้นทันที แต่ยิง API ≤ 1 ครั้งหลังหยุดกด (Debounce 300–500 ms ตามที่ Dev กำหนด) | Critical |
| DB-02 | กด + แล้ว − สลับกัน | กด +, −, +, − เร็ว ๆ | ค่าสุดท้ายถูกต้อง, ไม่เกิด Race condition (response เก่ามาทับค่าใหม่) | High |
| DB-03 | สลับ Tab รัว | คลิก 3 Tab สลับเร็ว 10 ครั้ง | Request ก่อนหน้าถูก Cancel (AbortController), แสดงเฉพาะข้อมูลของ Tab สุดท้าย | High |
| DB-04 | สลับหมวดหมู่ / กลุ่มยารัว | เลือกหมวดหมู่ต่างกัน 5 ครั้งใน 2 s | ยิง API เฉพาะครั้งสุดท้าย หรือ Cancel ของเก่า, ผลไม่สลับกลับ | High |
| DB-05 | พิมพ์ค้นหา | พิมพ์ "paracetamol" ต่อเนื่อง | ยิง Suggestion API หลังหยุดพิมพ์ ≥ 300 ms ไม่ใช่ทุกตัวอักษร | Medium |
| DB-06 | Server-side rate limit | ยิง Add-to-cart ตรงจาก script 50 req/s ด้วย token เดียว | Server ตอบ 429 พร้อม `Retry-After`, ไม่ทำให้ระบบช้าลงสำหรับผู้ใช้อื่น | High |
| DB-07 | Idempotency | ส่ง Add-to-cart ซ้ำด้วย request เดียวกัน 2 ครั้ง | ตะกร้าไม่เพิ่มซ้ำ (มี Idempotency key หรือตรวจซ้ำฝั่ง server) | High |

### 6.3 Cache Syncing (Redis)

ต้องได้ค่า **Cache TTL และกลไก Invalidate** ของแต่ละ API จากทีม Dev ก่อน จึงจะกำหนดเวลาที่คาดหวังได้ (ตัวอย่างด้านล่างใช้ TTL = 5 นาที)

| TC | ชื่อเคส | ขั้นตอน | ผลที่คาดหวัง | Priority |
| --- | --- | --- | --- | --- |
| CS-01 | แก้ราคาใน DB | แก้ราคา SKU ใน Back office → จับเวลาจนหน้าเว็บเปลี่ยน | เปลี่ยนภายใน TTL (≤ 5 นาที) หรือทันทีถ้ามี Event invalidate | Critical |
| CS-02 | ราคาในตะกร้ากับราคาหน้าการ์ด | แก้ราคาระหว่าง TTL แล้วเพิ่มลงตะกร้า | ตะกร้า/Checkout ใช้ราคาจาก DB จริงเสมอ และแจ้งเมื่อราคาเปลี่ยน | Critical |
| CS-03 | เพิ่ม/ลบสินค้าปักตะกร้า | Admin เพิ่มและลบ SKU ออกจากรายการปักตะกร้า | Tab สินค้าปักตะกร้าอัปเดตภายใน TTL, ไม่มี SKU ค้าง | High |
| CS-04 | โปรโมชั่นเริ่ม/หมดอายุ | ตั้งโปรให้เริ่มและหมดในอีก 2 นาที | Tag โปรและราคาโปรขึ้น/หายตรงเวลา (คลาดเคลื่อน ≤ TTL), ไม่ขายราคาโปรหลังหมดอายุ | Critical |
| CS-05 | สต็อกหมด | ตั้งสต็อก SKU = 0 | ปุ่มเพิ่มลงตะกร้า Disabled ภายใน TTL, API Add-to-cart ปฏิเสธทันที (เช็ก DB ไม่ใช่ cache) | Critical |
| CS-06 | Cache ล่ม | ปิด Redis ชั่วคราวระหว่างโหลด 200 VUs | ระบบ Fallback ไป DB ได้, ไม่ล่ม, Response ช้าลงแต่ไม่มี 5xx เกิน 1% | High |
| CS-07 | Cache stampede | ล้าง cache ขณะมี 500 VUs | ไม่เกิด Query พุ่งใส่ DB พร้อมกัน (มี Lock/Request coalescing) | High |
| CS-08 | ข้อมูลข้ามร้านค้า | Login ร้าน A และร้าน B | Cache ไม่ปนกัน (เช่น ราคาพิเศษเฉพาะร้าน, รายการโปรด) | Critical |

## 7. k6 Script ตั้งต้น, ความเสี่ยง และกำหนดการ

### 7.1 k6 script (Load + Spike) — ต้องแทน endpoint ด้วยของจริงจากทีม Dev

```javascript
import http from 'k6/http';
import { check, sleep, group } from 'k6';

const BASE = __ENV.BASE_URL; // staging URL
const TABS = ['pinned', 'promotion', 'nicha-ai'];

export const options = {
  scenarios: {
    load:  { executor: 'ramping-vus', startVUs: 0,
             stages: [{ duration: '10m', target: 500 }, { duration: '30m', target: 500 }, { duration: '5m', target: 0 }] },
    spike: { executor: 'ramping-vus', startTime: '50m', startVUs: 50,
             stages: [{ duration: '30s', target: 1000 }, { duration: '5m', target: 1000 }, { duration: '1m', target: 50 }] },
  },
  thresholds: {
    'http_req_duration{api:products}': ['p(95)<800'],
    'http_req_duration{api:cart}':     ['p(95)<1000'],
    http_req_failed: ['rate<0.001'],
  },
};

export default function () {
  const headers = { Authorization: `Bearer ${__ENV.TOKEN}` }; // ใช้ token ร้านค้าทดสอบ
  group('browse tabs', () => {
    for (const t of TABS) {
      const r = http.get(`${BASE}/api/products?tab=${t}&page=1`, { headers, tags: { api: 'products' } });
      check(r, { 'products 200': (x) => x.status === 200 });
      sleep(Math.random() * 3 + 2);
    }
  });
  if (Math.random() < 0.15) {
    group('add to cart', () => {
      const r = http.post(`${BASE}/api/cart/items`,
        JSON.stringify({ sku: __ENV.SKU, unit: 'box', qty: 1 }),
        { headers: { ...headers, 'Content-Type': 'application/json' }, tags: { api: 'cart' } });
      check(r, { 'cart 2xx': (x) => x.status >= 200 && x.status < 300 });
    });
  }
}
```

### 7.2 ความเสี่ยง

| ความเสี่ยง | ผลกระทบ | แนวทางลด |
| --- | --- | --- |
| Staging spec ต่ำกว่า Production | ผล Load test ไม่สะท้อนจริง | ระบุสัดส่วน spec ในรายงาน หรือทดสอบช่วง Off-peak บน Pre-prod |
| ยังไม่รู้ Cache TTL และกลไก Invalidate | ตัดสิน Pass/Fail ของ CS-01–05 ไม่ได้ | ขอเอกสารจาก Dev ก่อนเริ่มทดสอบ |
| Nicha AI เรียกบริการภายนอก | Spike อาจเกิดค่าใช้จ่ายหรือโดน rate limit | Mock AI endpoint ในรอบ Load, ทดสอบจริงเฉพาะ 50 VUs |
| Load test สร้างตะกร้าค้างจำนวนมาก | ข้อมูลสกปรกกระทบเคสอื่น | ใช้ร้านทดสอบแยก และมี script ล้างข้อมูลหลังรัน |
| Test data หลุดขึ้นหน้าจริง (เช่น ข้อ 5.1 #2) | ความน่าเชื่อถือของแพลตฟอร์มยา | เพิ่มเคสสแกนคำว่า "ทดสอบ/test" ใน Regression ทุกรอบ |

### 7.3 กำหนดการ (เสนอ)

| กิจกรรม | ระยะเวลา | ผู้รับผิดชอบ |
| --- | --- | --- |
| ยืนยัน KPI, Endpoint, Cache TTL, เตรียม Test data | 2 วัน | QA + Dev + PO |
| Functional & UI (DI, LZ, DB, CS) | 3 วัน | QA |
| Performance (PF-01 – PF-15) | 3 วัน | QA Performance + DevOps |
| แก้ไขและ Retest | 3 วัน | Dev + QA |
| สรุปผลและ Sign-off | 1 วัน | QA + PM |

### 7.4 Sign-off

- [ ] ผ่าน KPI หัวข้อ 3 ที่ 500 VUs และพบ Breaking point ชัดเจน
- [ ] ข้อสังเกต 5.1 ทั้ง 6 ข้อได้รับการยืนยันและปิดหรือมีแผนแก้
- [ ] Critical/Major defect เปิดค้าง = 0
- [ ] QA Lead และ PM ลงนาม
