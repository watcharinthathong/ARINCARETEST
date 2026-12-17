# BUG REPORT — MedEx Marketplace / Arinlink PO & Order Management

**ระบบที่ทดสอบ**: Arincare MedEx Marketplace (User + Admin/arinlink)
**Environment**: Staging (`app-stg.arincare.com`, `admin-stg.arincare.com`)
**พบระหว่าง**: Playwright automated regression testing, 2026-09-09 ถึง 2026-09-11, 2026-10-15
**ผู้ทดสอบ**: QA Automation (Claude Code)
**อ้างอิง Test Plan**: `docs/test-cases/Arincare_MedEx_ProductCardInCartBadge_TestPlan.md` หัวข้อ 12–13
**หมายเหตุ**: บั๊กทั้งหมดในรายงานนี้ยืนยันซ้ำได้จริงผ่าน automated test ที่รันจริงบน staging (ไม่ใช่ one-off) — ดู TC-ID อ้างอิงแต่ละรายการเพื่อรันซ้ำ/ตรวจสอบ

---

## 🟢 ถอนรายงาน — "โปรโมชั่นแถมสินค้าไม่ทำงาน" (เดิม BUG-001, 2026-09-11)

รายงานฉบับก่อนหน้าระบุว่าโปรโมชั่นแถมสินค้า (free gift) ไม่ทำงาน — หลังตรวจสอบซ้ำอย่างละเอียดพบว่า **เป็นข้อผิดพลาดของ automated test เองทั้งหมด ไม่ใช่บั๊กจริงของระบบ** สรุปสาเหตุทีละประเด็น:

1. **PROMO-B-005 (Order-level, ≥1,500)** — เทสเดิมเช็คเงื่อนไขจาก "ราคารวม" (gross) แต่ระบบจริงเช็คจาก **net_amount** (ยอดสุทธิหลังหักส่วนลดโปรโมชั่นแล้ว แต่ก่อนหักคูปอง) — ยืนยันจาก Business/Product owner ทดสอบซ้ำแบบ clean-cart: qty=5 (ราคารวม 1,550≥1,500 แต่ยอดสุทธิ 1,243.26<1,500) ไม่ได้ของแถม ถูกต้องแล้ว; qty=10 (ยอดสุทธิ 2,486.53≥1,500) **ได้ COOL BABY จริง** ✅
2. **PROMO-B-012 (ตามจำนวนซื้อ)** — เทสเดิมค้นหาด้วยรหัส `PCO00110` ซึ่งชื่อ "ACCUPRIL" ตรงกัน แต่จริงๆ เป็นสินค้าคนละตัวจากคนละร้าน ("ACCUPRIL 40MG.7'S." จาก "บริษัท พระบิดาโอสถ จำกัด" ไม่ใช่ร้านที่ตั้งโปรโมชั่นไว้) — แคตตาล็อก staging มีชื่อสินค้าซ้ำข้ามร้าน รหัสที่ถูกต้องคือ `PCO00108` ("ACCUPRIL 10MG.14'S." จาก "บริษัททดสอบการซื้อสินค้า B (MKPv2)") ยืนยันจากหน้ารายละเอียดสินค้าที่โชว์ข้อความโปรโมชั่นตรงตัว ("แถม CARDURA เมื่อซื้อ ACCUPRIL ครบจำนวน") — ทดสอบใหม่ด้วยรหัสถูกต้อง **ได้ CARDURA จริง** ✅
3. **PROMO-B-013 (Product Combination)** — เทสเดิมเช็ค substring ผิด ค้นหา `"50'S.+เข็ม"` แต่ชื่อสินค้าแถมจริงคือ `"50'S.+แถมเข็ม"` (มีคำว่า "แถม" แทรกอยู่) — ของแถมปรากฏอยู่จริงในตะกร้าตลอดมา แค่ automation หาไม่เจอเพราะพิมพ์ substring ผิด — ทดสอบใหม่ด้วย substring ที่ถูกต้อง **ได้ของแถมจริง** ✅

**สรุป**: โปรโมชั่นแถมสินค้าทั้ง 3 ประเภทที่ทดสอบได้ **ทำงานถูกต้องทั้งหมด ไม่มีบั๊กจริง** — ยืนยันเพิ่มด้วยว่าของแถมที่ได้รับแล้วจาก net_amount เข้าเงื่อนไข จะไม่ถูกริบคืนแม้ใส่คูปองลดยอดต่อภายหลัง (`TC-CARTPRICE-022`) ตรงตาม business rule ที่ยืนยันจากผู้ใช้ — ขออภัยสำหรับความเข้าใจผิดในรอบรายงานก่อนหน้า ไม่ต้องดำเนินการใดๆ กับหัวข้อนี้

**TC-ID อ้างอิงผลทดสอบล่าสุด**: `TC-CARTPRICE-015`, `TC-CARTPRICE-018`, `TC-CARTPRICE-019`, `TC-CARTPRICE-022` (ทั้งหมดใน `tests/medex/cart-promotion-price-calculation.spec.ts`, รัน 8/8 Pass)

---

## BUG-001: โปรโมชั่นระดับ Order หลายตัว apply พร้อมกันได้ ไม่จำกัดแค่ตัวที่ threshold สูงสุดที่เข้าเงื่อนไข

```
Severity   : 🟠 Major
Priority   : P2
Status     : New
Environment: Staging | Desktop Chrome
Found-in   : staging
```

**สรุป**: โปรโมชั่นระดับ Order (PROMO-B-001 ถึง PROMO-B-004 ซึ่งมี threshold ยอดซื้อขั้นต่ำต่างกัน) **apply พร้อมกันหลายตัวในคำสั่งซื้อเดียว** แทนที่จะเลือกใช้เฉพาะตัวที่ threshold สูงสุดที่เข้าเงื่อนไข (พฤติกรรมมาตรฐานทั่วไปของระบบโปรโมชั่นแบบขั้นบันได)

**Steps to Reproduce**:
1. เพิ่มสินค้าในตะกร้า/ใบเสนอราคาให้ยอดรวมประมาณ 1,550 บาท (เข้าเงื่อนไข PROMO-B-001 เท่านั้น, ยังไม่ถึง PROMO-B-002 ที่ต้องการ ≥ 3,000 บาท)
2. ตรวจรายการโปรโมชั่นที่ apply จริง

**Expected**: ควร apply เฉพาะโปรโมชั่นที่ threshold สูงสุดที่เข้าเงื่อนไขจริง (ในกรณีนี้คือ PROMO-B-001 เท่านั้น)

**Actual**: พบว่า **PROMO-B-002 (ต้องการยอด ≥ 3,000 บาท) ก็ยัง apply อยู่ ทั้งที่ยอดจริงมีแค่ ~1,550 บาท** — ยืนยันซ้ำทั้งฝั่ง User (MedEx cart) และฝั่ง Admin (PO Quotation): พบพร้อมกันถึง 3 โปรโมชั่น stack กัน ("ลดออเดอร์ 50 บาท เมื่อครบ 1,000.-", "ลดออเดอร์ 5% เมื่อครบ 1,000.-", "PROMO-B-002") บนใบเสนอราคาเดียวกันที่มียอดเพียง 1,550 บาท

**Impact**: ส่วนลดที่ลูกค้า/คำสั่งซื้อได้รับเกินกว่าที่ควร (revenue leakage) เนื่องจากโปรโมชั่นหลายระดับ stack กันโดยไม่ได้ตั้งใจ — ยังไม่ยืนยันกับ Dev ว่าเป็น business rule ที่ตั้งใจออกแบบไว้จริง (เช่น อนุญาตให้ stack ได้ตามนโยบาย) หรือเป็น config/logic ผิดพลาด ควรยืนยันความตั้งใจก่อนปล่อย production

**TC-ID อ้างอิง**: `TC-CARTPRICE-013`, `TC-CARTPRICE-014` (User), และสังเกตซ้ำใน `tests/arinlink/po-order-e2e.spec.ts` (Admin PO)

---

## BUG-002: เงื่อนไขการใช้คูปองที่ระบุไว้เองไม่ถูกบังคับใช้จริงบนหน้า Admin PO Quotation

```
Severity   : 🟠 Major
Priority   : P2
Status     : New
Environment: Staging | Desktop Chrome
Found-in   : staging
```

**สรุป**: คูปอง `REGULAR_PRICE_10_PC` ("คูปอง 10% สินค้าราคาปกติ") ระบุเงื่อนไขการใช้งาน 2 ข้อไว้ในตัวการ์ดคูปองเอง แต่ **ทั้ง 2 เงื่อนไขไม่ถูกบังคับใช้จริงเมื่อกด "ใช้โค้ด" บนหน้าใบเสนอราคา (PO) ฝั่ง Admin**:

1. เงื่อนไขระบุ: **"เฉพาะออเดอร์ที่สั่งผ่าน Marketplace ในระบบ Arincare เท่านั้น"** — แต่หน้า PO เป็นการสร้างใบเสนอราคาโดย Admin โดยตรง ไม่ใช่ Marketplace checkout ของลูกค้า และคูปองก็ยัง apply สำเร็จ ไม่มี error ใดๆ
2. เงื่อนไขระบุ: **"สินค้าราคาพิเศษ จะไม่ร่วมลดกับคูปองนี้"** — แต่สินค้าที่ใช้ทดสอบ (ACCU-CHEK ACTIVE) มีส่วนลดระดับสินค้าอยู่แล้ว (ราคาพิเศษจาก PROMO-B-009) และคูปองก็ยังคำนวณส่วนลด 10% บนฐานราคาที่ลดแล้วนั้นต่อ (147.25 = 10% ของ 1,472.50 ซึ่งเป็นราคาหลังหักส่วนลดสินค้าแล้ว)

**Steps to Reproduce**:
1. เข้าหน้าสร้างใบเสนอราคา (Admin PO) → เพิ่มสินค้า ACCU-CHEK ACTIVE 5 กล่อง (เข้าเงื่อนไขส่วนลดสินค้า PROMO-B-009 อยู่แล้ว) → บันทึก
2. กด "ใส่รหัส" ข้างแถว "โค้ดคูปองส่วนลด" → เลือกคูปอง REGULAR_PRICE_10_PC → กด "ใช้โค้ด"

**Expected**: ระบบควรปฏิเสธการใช้คูปอง (แสดง error ตามเงื่อนไขที่ระบุไว้) เนื่องจากผิดทั้ง 2 เงื่อนไข (ไม่ใช่ Marketplace order + สินค้ามีราคาพิเศษอยู่แล้ว)

**Actual**: คูปอง apply สำเร็จทันที ไม่มี error ใดๆ ระบบ recalculate ยอดลดให้ปกติ (Summary เปลี่ยนถูกต้องตามสูตร แต่ตัวคูปองเองไม่ควรถูกอนุญาตให้ใช้ตั้งแต่แรก)

**Impact**: risk ด้านการควบคุมส่วนลด (discount control) — Admin สามารถใช้คูปองที่มีไว้สำหรับลูกค้าปลายทางผ่านช่องทาง Marketplace มาลดราคาในใบเสนอราคาที่สร้างเองได้โดยไม่ติด validation ใดๆ ควรตรวจสอบว่าเป็นความตั้งใจ (Admin มีสิทธิ์พิเศษข้าม validation) หรือเป็นช่องโหว่ของ logic การตรวจสอบเงื่อนไขคูปองที่ควรใช้ร่วมกันทุกช่องทาง

**TC-ID อ้างอิง**: `TC-PO-ADMIN-014` (`tests/arinlink/po-quotation.spec.ts`)

---

## BUG-003: ฟอร์มแนบหลักฐานการโอนเงินค้างเงียบเมื่อกรอกเวลาไม่ครบ 2 หลัก โดยไม่มี error message ที่มองเห็นได้

```
Severity   : 🟡 Minor
Priority   : P4
Status     : New
Environment: Staging | Desktop Chrome
Found-in   : staging
```

**สรุป**: ช่องกรอกเวลาที่ชำระเงิน (ชั่วโมง/นาที) ในโมดัล "แนบหลักฐานการโอน" ฝั่ง User มี native HTML5 validation `minlength="2"` — ถ้ากรอกตัวเลขหลักเดียว (เช่น "0" แทน "00") ปุ่ม "ตกลง" จะดูเหมือนกดได้ปกติแต่โมดัลไม่ปิด ระบบไม่แสดง error message ที่มองเห็นได้บนหน้าจอ (มีแค่ browser tooltip "Please lengthen this text to 2 characters" ที่อาจถูกมองข้ามได้ง่าย)

**Steps to Reproduce**:
1. ไปหน้าชำระเงิน → เลือกโอนผ่านธนาคาร → กด "แนบหลักฐานการโอน"
2. กรอกเวลาที่ชำระเงินเป็นตัวเลขหลักเดียว เช่น ชั่วโมง = "9" (ไม่ใช่ "09")
3. กด "ตกลง"

**Expected**: ควรมี error message ที่ชัดเจนแสดงบนหน้าจอ (ไม่ใช่แค่ browser native tooltip) บอกผู้ใช้ว่าต้องกรอก 2 หลัก หรือ auto-format ให้เป็น 2 หลักให้อัตโนมัติ

**Actual**: โมดัลค้าง ไม่ปิด ไม่มี error message ที่ผู้ใช้ทั่วไปจะสังเกตเห็นง่าย ผู้ใช้อาจสับสนว่าปุ่มไม่ทำงาน

**Impact**: กระทบ UX ระดับต่ำ — ผู้ใช้ที่กรอกเวลาไม่ครบหลักอาจไม่เข้าใจว่าทำไมกดปุ่มแล้วไม่มีอะไรเกิดขึ้น เสี่ยงเลิกทำรายการกลางคัน แต่ไม่ใช่ blocker เพราะยังกรอกใหม่ให้ถูกได้

**TC-ID อ้างอิง**: พบระหว่างเขียน automation `tests/medex/cart-payment-bank-transfer-e2e.spec.ts` (แก้ไขฝั่ง automation ด้วย `padStart(2,'0')` แล้ว แต่ user ทั่วไปในสถานการณ์จริงไม่มีทางแก้ไขแบบนี้ได้)

---

## BUG-004: ปุ่ม +/− ของช่องจำนวนบนการ์ดสินค้าไม่ถูก disable ที่ขอบเขตค่าสูงสุด/ต่ำสุด

```
Severity   : 🟡 Minor
Priority   : P3
Status     : New
Environment: Staging | Desktop Chrome
Found-in   : staging
```

**สรุป**: ช่องจำนวนสินค้าบนการ์ด (`.productQuantity`, min/max attribute ตาม stock จริง) **clamp ค่าตัวเลขถูกต้อง** เมื่อกด "+"/"−" เกินขอบเขต แต่ปุ่ม "+"/"−" เอง **ไม่ถูกตั้ง `disabled` เมื่อค่าชนเพดาน/พื้นแล้ว** — ต่างจาก Test Plan ที่คาดหวังไว้ (DI-09/DI-10) ว่าปุ่มต้อง Disabled พร้อมข้อความแจ้ง

**Steps to Reproduce**:
1. เปิดการ์ดสินค้า ACCIN-BP 5G. (หรือสินค้าใดก็ได้ที่มี stock จำกัด)
2. ตั้งค่าในช่องจำนวนเท่ากับค่า `max` ของ input (อ่านจาก attribute `max` ของ `.productQuantity`)
3. กดปุ่ม "+" อีกครั้ง → ตรวจสอบ state ของปุ่ม "+"
4. ทำกลับกันที่ค่าต่ำสุดกับปุ่ม "−"

**Expected**: ปุ่ม "+" ต้อง disabled ที่ค่าสูงสุด, ปุ่ม "−" ต้อง disabled ที่ค่าต่ำสุด (ตาม DI-09/DI-10)

**Actual**: ค่าตัวเลขยัง clamp ถูกต้อง (ไม่ไต่ขึ้น/ลงเกินขอบเขต) แต่ปุ่มทั้งสองยังอยู่ใน state "enabled" เสมอ ไม่มี visual/aria cue บอกผู้ใช้ว่ากดต่อไม่มีผลแล้ว

**Impact**: UX เท่านั้น — ไม่กระทบข้อมูล/ราคา เพราะค่าจริงยัง clamp ถูกต้อง ผู้ใช้อาจกดปุ่มซ้ำโดยไม่รู้ว่าไม่มีผลแล้ว

**TC-ID อ้างอิง**: `DI-09`, `DI-10` (`tests/medex/product-listing-perf-functional.spec.ts`, รันจริงบน staging 2026-10-15)

---

## BUG-005: ช่องจำนวนสินค้าเหลือ "ว่างเปล่า" หลัง blur ถ้าพิมพ์ค่าว่าง/เว้นวรรค/ตัวอักษรที่ไม่ใช่ตัวเลข

```
Severity   : 🟡 Minor   (ปรับลดจาก 🟠 Major เดิม — ดู Update ด้านล่าง)
Priority   : P4
Status     : New
Environment: Staging | Desktop Chrome
Found-in   : staging
```

**สรุป**: ช่องจำนวนสินค้า sanitize ค่าได้ปกติสำหรับ 0, ค่าติดลบ, ทศนิยม, และค่าเกิน max (ปรับ/clamp กลับเป็นตัวเลขที่ใช้ได้ทันที) **แต่ถ้าพิมพ์ค่าว่าง, เว้นวรรคอย่างเดียว, หรือตัวอักษร (เช่น "abc" ซึ่ง browser กรองออกจนเหลือว่าง) แล้ว blur ออกจากช่อง ค่าจะเหลือเป็น "ว่างเปล่า" ค้างไว้** ไม่ auto-correct กลับเป็นค่า default ใดๆ

**Steps to Reproduce**:
1. เปิดการ์ดสินค้า ACCIN-BP 5G.
2. ลบค่าในช่องจำนวนจนว่างเปล่า (หรือพิมพ์เว้นวรรค/ตัวอักษร) แล้วคลิกออกจากช่อง (blur)
3. สังเกตค่าที่เหลือในช่อง

**Expected**: ควร auto-correct กลับเป็นค่าที่ใช้ได้ (เช่น 1 หรือค่าก่อนหน้า) ตั้งแต่ตอน blur แทนที่จะปล่อยว่างไว้

**Actual**: ช่องจำนวนเหลือว่างเปล่าหลัง blur ไม่มีการปรับค่ากลับทันที

**Impact**: UX เท่านั้น เป็น Minor — **ไม่กระทบข้อมูล/ความถูกต้องของตะกร้า** (ดู Update) ผู้ใช้แค่เห็นช่องว่างค้างชั่วคราวจนกว่าจะกด "เพิ่มลงตะกร้า"

**🔎 Update (2026-10-15) — ทดสอบขั้นต่อยืนยันแล้วว่าไม่ร้ายแรงอย่างที่กังวลไว้เดิม**: เพิ่มเคส `DI-11-follow-up` ทดสอบกด "เพิ่มลงตะกร้า" ต่อจากสถานะช่องว่างโดยตรง — ยืนยันด้วย screenshot จริงว่า **frontend บล็อกการส่งไว้ก่อนถึง API และแสดง toast แจ้งเตือนชัดเจน "กรุณาใส่จำนวนที่ต้องการสั่งซื้อ"** ไม่มี network request ไปที่ cart API เลย จึงไม่มีความเสี่ยงที่ qty ว่าง/NaN จะหลุดเข้าตะกร้าจริงตามที่เคยกังวลไว้ — ปรับ Severity จาก Major ลงเป็น Minor (เหลือแค่ปัญหา UX เล็กน้อยที่ blur ไม่ auto-correct ค่า ไม่ใช่ data integrity risk)

**TC-ID อ้างอิง**: `DI-11`, `DI-11-follow-up` (`tests/medex/product-listing-perf-functional.spec.ts`, รันจริงบน staging 2026-10-15)

---

## BUG-006: รูปภาพสินค้าทั้งหน้าไม่มี Lazy Loading เลย (รวมถึงรูป below-the-fold)

```
Severity   : 🟡 Minor
Priority   : P3
Status     : New
Environment: Staging | Desktop Chrome
Found-in   : staging
```

**สรุป**: รูปภาพบนการ์ดสินค้าทุกใบ (ทั้งแถวแรกที่เห็นและแถวที่อยู่ไกลเกินจอแรก) **ไม่มี attribute `loading="lazy"` เลยสักใบ** — ยืนยันตรงกับหลักฐาน DOM ที่สำรวจไว้ก่อนหน้า (`docs/medex-cart-badge-discovery/dom-card-before-add.html`) และยืนยันซ้ำด้วย automated test จริงบน staging

**Steps to Reproduce**:
1. เปิดหน้า MedEx Marketplace
2. ตรวจ attribute `loading` ของ `<img>` ในการ์ดลำดับที่ 12 เป็นต้นไป (below-the-fold บนความสูงจอปกติ)

**Expected**: รูป below-the-fold ควรมี `loading="lazy"` (ตาม LZ-01) เพื่อลด Page weight/เวลาโหลดเริ่มต้น

**Actual**: ไม่มี `loading` attribute เลย (เท่ากับ eager-load ทุกรูปพร้อมกันไม่ว่าจะอยู่ตำแหน่งไหนของหน้า)

**Impact**: Performance เท่านั้น — กระทบ Page weight/เวลาโหลดหน้าแรกตาม KPI หัวข้อ 3 (Page weight ≤ 1.5 MB) โดยเฉพาะหน้าที่มีสินค้าจำนวนมาก ไม่กระทบความถูกต้องของข้อมูล

**TC-ID อ้างอิง**: `LZ-01` (`tests/medex/product-listing-perf-functional.spec.ts`, รันจริงบน staging 2026-10-15)

---

## BUG-007 → ข้อจำกัดของ Staging (ไม่ใช่ defect): API ตอบ HTTP 500/502 ภายใต้โหลด 100 VUs

```
Severity   : — (เดิม 🔴 Critical)
Priority   : —
Status     : Closed — Environment Limitation (ไม่นับเป็นบั๊กของระบบ)
Environment: Staging | k6 (ไม่ใช่ browser)
Found-in   : staging
```

> **🔄 อัปเดต 2026-10-22 — จัดประเภทใหม่**: ผู้ใช้ยืนยันว่า error ชุดนี้มาจาก**ข้อจำกัดของ server STG เอง** ไม่ใช่บั๊กของแอป — สอดคล้องกับที่เคยพบใน load test รอบก่อน (2026-09-10, endpoint report) ว่า staging ตั้ง MySQL `max_connections` ไว้ต่ำ ทำให้ตอบ 500 "Too many connections" เมื่อ VU สูง
>
> **ผลต่อการตัดสิน**: ผล PF-08 บน staging **ใช้ตัดสิน Pass/Fail ตาม KPI หัวข้อ 3 ไม่ได้** → เปลี่ยนสถานะ PF-08 เป็น **Blocked** (ไม่ใช่ Fail) — ตรงกับความเสี่ยงที่ Test Plan หัวข้อ 7.2 ระบุไว้ ("Staging spec ต่ำกว่า Production → ผล Load test ไม่สะท้อนจริง")
>
> **ทางไปต่อ**: PF-08 ถึง PF-14 ต้องรันบน environment ที่ spec ใกล้ production (Pre-prod หรือ staging ที่ขยาย `max_connections`/connection pool แล้ว) — บน STG ปัจจุบันไล่โหลดต่อไม่ได้ข้อมูลที่ใช้ตัดสินใจได้ และเสี่ยงกระทบทีมอื่นที่ใช้ STG ร่วมกัน
>
> **สิ่งที่ยังใช้ได้จากรอบนี้**: (1) k6 script + endpoint ที่ยืนยันแล้ว พร้อมรันซ้ำบน env ที่เหมาะสม (2) baseline ไว้เทียบ: ที่ 100 VUs บน STG error 17.57%, Add-to-cart p95 9.4s (3) ยืนยันว่า cart quantity ไม่ inflate จากการยิง POST ซ้ำ
>
> รายละเอียดผลรันเดิมด้านล่างเก็บไว้เป็นข้อมูลอ้างอิง

**สรุป**: รัน k6 load test จริงที่ PROFILE=baseline (PF-08 ในตาราง Scenario A — 100 VUs, ramp 5 นาที, hold 15 นาที, ramp-down 2 นาที) ใส่ endpoint ที่ยืนยันแล้วจาก Network capture จริง (`GET /api/medex/companies/{id}/product-lists/shops`, `POST /v3/companies/{id}/arinlink/cart`) — **server ตอบ HTTP 500/502 จริงจำนวนมาก ไม่ใช่ timeout/client error** ที่ระดับโหลดซึ่งยังต่ำกว่าเป้าหมาย PF-09 (500 VUs) ถึง 5 เท่า

**Steps to Reproduce**:
1. `export ARIN_TOKEN=...` (token จริงจาก login) + `COMPANY_ID`, `SKU`, `UNIT_ID` ตามบัญชีทดสอบ
2. `PROFILE=baseline k6 run scripts/perf/k6_medex_productlist.js`
3. รอให้ครบ 22 นาที (5m ramp → 15m hold ที่ 100 VUs → 2m ramp-down) แล้วดูสรุปท้าย run

**Expected** (ตาม KPI หัวข้อ 3 ของ Test Plan): Error rate < 0.1% (เป้าหมาย) / < 1% (ยอมรับได้); API รายการสินค้า p95 ≤ 800ms (เป้าหมาย) / ≤ 1,500ms (ยอมรับได้); API Add-to-cart p95 ≤ 1,000ms (เป้าหมาย) / ≤ 2,000ms (ยอมรับได้)

**Actual** (รันจริง 2026-10-15, 32,927 requests รวม):
- **Error rate รวม 17.57%** (เกินเป้าหมาย 175 เท่า, เกินแม้แต่ขีดจำกัด "ยอมรับได้" ที่ 1%)
- แยกตาม endpoint: Products listing error 16.03% (4,619× HTTP 500 + 91× HTTP 502 จาก 29,353 requests), **Add-to-cart error 30.08%** (1,075× HTTP 500 จาก 3,574 requests) — เกือบ 1 ใน 3 ของการเพิ่มสินค้าลงตะกร้าล้มเหลว
- **Add-to-cart p95 = 9,365ms** (เกินเป้าหมาย 1,000ms เกือบ 9.4 เท่า และเกินขีด "ยอมรับได้" 2,000ms เกือบ 4.7 เท่า)
- Products listing p95 = 939ms (เกินเป้าหมาย 800ms เล็กน้อย แต่ยังอยู่ในขีด "ยอมรับได้" 1,500ms)
- ยืนยันว่า payload/endpoint ถูกต้อง 100% จาก smoke test ก่อนหน้า (0% error ที่ 2-3 VUs) — ความล้มเหลวนี้คือระบบรับโหลดไม่ไหวจริง ไม่ใช่ request ผิดรูปแบบ

**Impact (ประเมินเดิมก่อนจัดประเภทใหม่ — ดูอัปเดตด้านบน)**: Go/No-Go blocker ตาม Exit Criteria หัวข้อ 2 ของ Test Plan ("ผ่าน KPI ทุกตัวในหัวข้อ 3 ที่ระดับ 500 VUs และไม่ล่มที่ 1,000 VUs") ถ้าระบบเริ่มตอบ 500 ไปแล้วเกือบ 1 ใน 3 ครั้งของ Add-to-cart ตั้งแต่ 100 VUs การไล่ทดสอบ PF-09 (500 VUs)/PF-10 (Stress)/PF-11 (Spike) ต่อมีความเสี่ยงสูงที่จะยิ่งแย่กว่านี้มาก — ควรหยุดและแจ้ง Dev/DevOps ตรวจสอบ root cause (DB connection pool, timeout config, resource limit ของ staging) ก่อนไล่ระดับโหลดต่อ แทนที่จะรัน PF-09 ทันที

**หมายเหตุด้าน Data Integrity**: ตรวจสอบแล้วว่า cart quantity ไม่ inflate จากการยิง POST ซ้ำหลายพันครั้ง (backend set ค่าแบบ absolute ไม่ใช่ increment) — เคลียร์ตะกร้าทดสอบเรียบร้อยหลังรันเสร็จ ไม่มีข้อมูลสกปรกตกค้าง

**ไฟล์หลักฐาน**: `perf-results/k6-medex-pf08-run.log` (summary เต็ม), `perf-results/k6-medex-pf08-raw.json` (raw request-level data)

**TC-ID อ้างอิง**: `PF-08` (`scripts/perf/k6_medex_productlist.js`, รันจริงบน staging 2026-10-15)

---

## BUG-008: Add-to-cart พร้อมกันบนตะกร้าว่าง สร้างตะกร้า/order ซ้ำหลายใบ — หน้าตะกร้ากับ badge ชี้คนละตะกร้า

```
Severity   : 🟠 Major
Priority   : P2
Status     : New
Environment: Staging | API (ยืนยันทั้ง curl และ Playwright)
Found-in   : staging
```

**สรุป**: ถ้าตะกร้ายังว่าง แล้วมี `POST /v3/companies/{id}/arinlink/cart` เข้ามาพร้อมกันหลายครั้ง backend สร้างตะกร้า/order ใหม่แยกต่อ 1 request แทนที่จะรวมเป็นตะกร้าเดียว (race ตอนสร้างตะกร้า) — ถ้ามีตะกร้าอยู่แล้วไม่เกิด

**Steps to Reproduce**:
1. ล้างตะกร้าให้ว่าง (`GET .../arinlink/cart` ได้ `cart: null`)
2. ยิง POST payload สินค้าเดียวกัน (เช่น catalog 2564 ACCIN-BP 5G., qty 1) พร้อมกัน 10 request
3. เทียบ `GET {api-stg}/v3/companies/{id}/arinlink/cart` กับ `GET {api2-stg}/api/companies/{id}/arinlink/cart/count`

**Expected**: ได้ตะกร้าเดียว มีรายการ ACCIN-BP 5G. 1 รายการ, หน้าตะกร้าและ badge อ้างตะกร้าเดียวกัน

**Actual** (2026-10-22, ทำซ้ำได้ 3 ครั้ง):
- ครั้งแรก: เกิด order OR-261022-0039 ถึง 0048 (10 ใบ), detail 22251–22260 — ต้องลบทั้งหมด 10 รายการ
- รอบ automation: เกิด 2 รายการ, หน้าตะกร้าแสดง `LC-261022-SWHUW` แต่ badge นับ `LC-261022-WWWST`
- ผลต่อผู้ใช้: กดลบในหน้าตะกร้าแล้วสินค้ายังอยู่ (ลบได้ทีละ order และ backend สร้างตะกร้าใบใหม่ทุกครั้งที่ลบ), badge ตะกร้ากับหน้าตะกร้าไม่ตรงกัน

**Impact**: ผู้ใช้จริงเจอได้เมื่อกดเพิ่มสินค้าชิ้นแรกพร้อมกันจากหลาย tab/อุปกรณ์ หรือ client retry — ตะกร้าค้างลบไม่ออกและยอดใน badge ผิด เสี่ยงสั่งซื้อซ้ำ/ข้อมูล order ขยะใน DB

**TC-ID อ้างอิง**: `PF-12` แบบย่อส่วน (`tests/medex/product-listing-remaining.spec.ts`); สคริปต์เคลียร์ตะกร้า: `docs/medex-productlist-perf-discovery/drain-cart.sh`

---

## BUG-009: ข้อมูลทดสอบหลุดขึ้นหน้ารายการสินค้าจริง (ชื่อการค้า/ชื่อสามัญ)

```
Severity   : 🟠 Major
Priority   : P2
Status     : New
Environment: Staging | Desktop Chrome
Found-in   : staging
```

**Actual** (หน้า `/companies/marketplace?page=1`, 2026-10-22): `PROSCAR 5 MG TABLETS 30'S` ชื่อสามัญเป็น "สินค้าทดสอบ_365bc_2", การ์ด "สินค้าทดสอบ_365bc_1", การ์ด "ติ๊กขย. 9 เอง admin" ชื่อสามัญ "สินค้าทดสอบ 3"

**Expected**: ไม่มีคำว่า "ทดสอบ/test" บนหน้าที่ร้านค้าเห็น (DI-03) — ยืนยันข้อสังเกต 5.1 #2 ของ Test Plan และพบเพิ่ม 2 รายการ

**Impact**: ความน่าเชื่อถือของแพลตฟอร์มยา ถ้าข้อมูลชุดนี้ไปถึง production — ควรตรวจว่าเป็น seed data ของ staging เท่านั้นหรือมีใน master data จริง

**TC-ID อ้างอิง**: `DI-03`

---

## BUG-010: Add-to-cart ล้มเหลว (HTTP 500) แล้ว modal ยืนยันค้างเงียบ ไม่มีข้อความแจ้งผู้ใช้

```
Severity   : 🟡 Minor
Priority   : P3
Status     : New
Environment: Staging | Desktop Chrome (mock 500 ด้วย page.route)
Found-in   : staging
```

**Steps**: Mock `POST .../arinlink/cart` ให้ตอบ 500 → กด "เพิ่มสินค้าลงตะกร้า" → กด "ตกลง" ใน modal

**Expected**: แสดงข้อความให้ลองใหม่ (DI-17)

**Actual**: POST ถูกยิงและได้ 500 แต่ modal "ยืนยันการเพิ่มสินค้าในรายการสั่งซื้อ" ค้างอยู่เหมือนเดิม ไม่มี toast/ข้อความ — ส่วนที่ทำงานถูก: จำนวนบนการ์ดไม่ค้าง, ไม่ขึ้นป้ายว่าอยู่ในตะกร้า

**Impact**: เมื่อ backend error จริง (เช่น timeout หรือ server ล่มชั่วคราว) ผู้ใช้จะกดซ้ำโดยไม่รู้ว่าล้มเหลว

**TC-ID อ้างอิง**: `DI-17`

---

## BUG-011: เมนู sidebar ไม่ไฮไลต์หน้าปัจจุบัน

```
Severity   : 🟢 Trivial
Priority   : P4
Status     : New
```

เข้า `/companies/marketplace/promotion` แล้วเมนู "สินค้าโปรโมชั่น" มีสไตล์เหมือนเมนูอื่นทุกค่า (class, สีพื้น, สีตัวอักษร, font-weight) — มีแค่ breadcrumb ที่บอกหน้าปัจจุบัน **TC-ID**: `DI-19`

---

## BUG-012: รูปสินค้าไม่ optimize และไม่มี Cache-Control

```
Severity   : 🟡 Minor
Priority   : P3
Status     : New
```

รูปจาก `media-stg.arincare.com/images/arinlink-catalog/*` (CloudFront → S3) ทั้งการ์ดหลักและ sidebar Nicha AI (LZ-06: 3 รูปไม่มี `loading="lazy"`, 1 รูป 640px แสดงที่ 191px): เป็น JPEG ทั้งหมดไม่ใช่ WebP/AVIF, ขนาดจริง 640×640 แต่แสดงที่ 151×151 โดยไม่มี `srcset` (ใหญ่เกินจำเป็น ~4 เท่าต่อด้าน), และ**ไม่มี header `Cache-Control` เลย** (เกณฑ์ max-age ≥ 7 วัน) — ขนาดไฟล์ 27–97KB ยังผ่านเกณฑ์ ≤100KB **TC-ID**: `LZ-03`, `LZ-05`, `LZ-06` (เกี่ยวข้องกับ BUG-006 ที่ไม่มี lazy loading)

---

## BUG-013: Add-to-cart API ไม่มี rate limit

```
Severity   : 🟠 Major
Priority   : P2
Status     : New
Environment: Staging | API
```

ยิง `POST .../arinlink/cart` 50 request พร้อมกันด้วย token เดียว (หลังมีตะกร้าอยู่แล้ว) ได้ HTTP 200 ทั้ง 50 ครั้ง ไม่มี 429/`Retry-After` (DB-06) — client เดียว (หรือ script/บอท) ที่ยิงถี่ใช้ทรัพยากร backend/DB ได้ไม่จำกัด **TC-ID**: `DB-06`

**ข้อสังเกตเพิ่ม (ไม่นับเป็นบั๊ก)**: Add-to-cart สินค้าหมดสต็อกถูกปฏิเสธถูกต้อง (ไม่เข้าตะกร้า) แต่ตอบ **HTTP 200** + `{"code":"01","message":"Catalog not enough"}` แทน 4xx — client/monitoring ที่ดูแค่ status code จะนับเป็นสำเร็จ (DI-15)

---

## BUG-014: badge "อยู่ในตะกร้าแล้ว" บนการ์ดสินค้าไม่แสดงแล้ว (regression)

```
Severity   : 🟠 Major
Priority   : P2
Status     : New
Environment: Staging | Desktop Chrome
Found-in   : staging
```

**สรุป**: ฟีเจอร์ In-Cart Badge (Test Plan `Arincare_MedEx_ProductCardInCartBadge_TestPlan.md`) ที่เคยผ่านเทสแล้ว ตอนนี้ไม่แสดง badge บนการ์ดหลังเพิ่มสินค้า

**Steps to Reproduce**:
1. ตะกร้าว่าง → หน้า MedEx Marketplace
2. การ์ด BILAXTEN KIDS 10 MG TABLETS 10'S ตั้งจำนวน 2 → "เพิ่มสินค้าลงตะกร้า" → "ตกลง"
3. ดูการ์ด แล้ว reload หน้าแล้วดูอีกครั้ง

**Expected**: การ์ดแสดง badge "อยู่ในตะกร้าแล้ว · 2 แผง" (`.in-cart-badge`) ทั้งทันทีและหลัง reload

**Actual** (2026-10-22): ไม่มี `.in-cart-badge` และไม่มีข้อความ "อยู่ในตะกร้าแล้ว" บนการ์ดเลย ทั้งทันทีและหลัง reload — ขณะที่ส่วนอื่นถูกต้อง: ตะกร้า (API) มี 2 แผง ราคา 120, ไอคอนตะกร้าที่ header ขึ้น 1, หน้าตะกร้าและ badge ชี้ตะกร้าเดียวกัน

**ยืนยันว่าไม่ใช่ปัญหาของเทส**: เทสเดิม `TC-BADGE-C01` (@smoke, `tests/medex/product-card-in-cart-badge.spec.ts`) ที่เคยผ่านก็ fail ด้วยอาการเดียวกัน และภาพหน้าจอไม่มี badge ให้เห็นด้วยตา

**Impact**: ผู้ซื้อไม่รู้ว่าสินค้าไหนอยู่ในตะกร้าแล้ว เสี่ยงกดเพิ่มซ้ำ/สั่งผิดจำนวน — ควรรัน suite `product-card-in-cart-badge` ทั้งชุดเพื่อดูขอบเขตของ regression

**TC-ID อ้างอิง**: `DI-13`, `TC-BADGE-C01`

---

## สรุปผลรวม

| Bug ID | Severity | Priority | สถานะ |
|---|---|---|---|
| BUG-008 | 🟠 Major | P2 | New |
| BUG-014 | 🟠 Major | P2 | New |
| BUG-009 | 🟠 Major | P2 | New |
| BUG-013 | 🟠 Major | P2 | New |
| BUG-010 | 🟡 Minor | P3 | New |
| BUG-012 | 🟡 Minor | P3 | New |
| BUG-011 | 🟢 Trivial | P4 | New |
| BUG-001 | 🟠 Major | P2 | New |
| BUG-002 | 🟠 Major | P2 | New |
| BUG-003 | 🟡 Minor | P4 | New |
| BUG-004 | 🟡 Minor | P3 | New |
| BUG-005 | 🟡 Minor | P4 | New |
| BUG-006 | 🟡 Minor | P3 | New |

**ผลรีเทส 2026-10-22** (`tests/medex/product-listing-perf-functional.spec.ts`, chromium):

| Bug ID | ผลรีเทส | หมายเหตุ |
|---|---|---|
| BUG-004 | ❌ ยังพบ | DI-09/DI-10: ปุ่ม +/− ยังไม่ disable ที่ขอบเขต |
| BUG-005 | ❌ ยังพบ | DI-11: abc/ว่าง/เว้นวรรค ยังเหลือช่องว่างหลัง blur; DI-11-follow-up ยังผ่าน (frontend บล็อก + toast ถูกต้อง) |
| BUG-006 | ❌ ยังพบ | LZ-01: รูป below-the-fold ยังไม่มี `loading="lazy"` |
| BUG-007 | — ไม่ต้องรีเทส | ปิดเป็น Environment Limitation ของ STG — PF-08 ต้องรันใหม่บน env ที่ spec ใกล้ production |

เคสที่เคยผ่านยังผ่านเหมือนเดิม (DI-11 กรณี 0/−5/1.5/99999999, DB-02, LZ-02) — ยกเว้น **DB-01 Fail 1 ครั้งในรอบเต็ม (นับได้ 2 requests)** แต่รันซ้ำเฉพาะเคส 2 รอบผ่านทั้งคู่ ถือเป็น flaky จาก request เบื้องหลังของหน้าที่ยิงตรงจังหวะ ไม่ใช่ regression ของ debounce — เพิ่ม log รายชื่อ URL ใน assertion แล้ว ถ้าเกิดซ้ำจะระบุได้ว่าเป็น request ใด

**Defect Escape Rate**: N/A (พบระหว่าง regression testing บน staging ก่อนเข้า production — found-in: staging ทุกรายการ)

**ข้อเสนอแนะ**: ไม่มี Critical bug ที่ยืนยันแล้ว (BUG-007 ปิดเป็นข้อจำกัดของ STG) — **Load test PF-08 ถึง PF-14 ต้องย้ายไปรันบน env ที่ spec ใกล้ production** ก่อนจะตัดสิน Exit Criteria ด้าน performance ได้ BUG-008 (ตะกร้าซ้ำจาก concurrent add) และ BUG-013 (ไม่มี rate limit) ควรแก้ก่อน เพราะเป็น logic/security ที่ไม่ขึ้นกับ spec ของ server BUG-001/BUG-002 ควรได้รับการยืนยัน business intent จากทีม Product ก่อนว่าเป็นพฤติกรรมที่ตั้งใจออกแบบหรือไม่ เนื่องจากมีผลกระทบด้านรายได้ (ส่วนลดเกินควบคุม) BUG-003 ถึง BUG-006 เป็น UX/Performance ระดับต่ำทั้งหมด แก้ไขได้เมื่อสะดวก ไม่ใช่ blocker

**บทเรียนสำหรับรอบทดสอบถัดไป**: ทุกกรณีที่เคยรายงานผิดว่าเป็นบั๊ก (เดิม BUG-001) มีต้นเหตุร่วมกันคือ **สมมติฐานของ automated test ไม่ตรงกับพฤติกรรมจริงของระบบ** (เช็คตัวแปรผิด/ใช้ข้อมูลทดสอบผิดร้าน/พิมพ์ข้อความผิด) ไม่ใช่ตัวระบบเอง — ควรตรวจสอบ **สินค้าที่ใช้ทดสอบทุกตัวต้องยืนยันว่ามาจากร้าน "บริษัททดสอบการซื้อสินค้า B (MKPv2)" จริง** (เช็คจากหน้ารายละเอียดสินค้าหรือ seller-group ในตะกร้า) ก่อนสรุปผลเป็นบั๊กทุกครั้ง เพราะแคตตาล็อก staging มีสินค้าชื่อซ้ำข้ามร้านจริง
