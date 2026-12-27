# POS เว็บ — สำรวจเพื่อเทียบ parity กับ POS Desktop

เก็บเมื่อ 27/12/2026 บน pos-stg (BETA 2.4.19) ร้าน **Watcharin TestTest (1469) สาขาสำนักงานใหญ่** ด้วย `scripts/discovery/snapshot.ts pos`
ใช้คู่กับหน้าจอที่เก็บไว้ก่อนหน้า: [../README.md](../README.md) (บิล, สมัครสมาชิก, คูปอง, จัดส่ง, ประวัติ — 17/12) และ [../e-prescription/README.md](../e-prescription/README.md) (MPS — 23/12)
เทียบกับรายการ feature ใน ClickUp [POS Desktop](https://app.clickup.com/t/14ynekyt4mj) (ณ 23–25/12) — ภาพ .png อยู่ในโฟลเดอร์นี้แต่ไม่เข้า git

**ไม่ได้กดยืนยันอะไรเลย:** ชำระเงิน, คืนสินค้า, ยกเลิกบิล, บันทึกอุณหภูมิ, บันทึก encounter, บันทึกสต๊อค, พิมพ์ — เปิดหน้าต่างแล้วปิด; พักบิลเก็บในเบราว์เซอร์ชั่วคราวของสคริปต์เท่านั้น

## หน้าจอที่เก็บรอบนี้

| ไฟล์ | หน้าจอ |
|---|---|
| [login](login.fields.md) | เข้าสู่ระบบเพื่อตั้งค่า POS — ช่องเดียวรับ **อีเมล / รหัสสาขา (BRxxxx)**, ลืมรหัสผ่าน |
| [staff-lock-screen](staff-lock-screen.fields.md) | เข้างานพนักงาน (รหัสพนักงาน + รหัสผ่าน), ปุ่ม **EN** (ภาษา), สวิตช์มุมขวาบน, ลิงก์ "เปลี่ยนการตั้งค่า POS" |
| [hdr-eprescription-loaded](hdr-eprescription-loaded.fields.md) | กล่อง e-Prescription (filter "รายการทั้งหมด") |
| [hdr-sound-menu](hdr-sound-menu.fields.md) | เมนูเสียงแจ้งเตือน: เล่นครั้งเดียว / เล่นวนซ้ำ |
| [staff-tab-sales-summary](staff-tab-sales-summary.fields.md) | โปรไฟล์พนักงาน › สรุปยอดขายรายวัน (แยกทุกช่องทางชำระ) |
| [staff-tab-printer](staff-tab-printer.fields.md) | › เลือกเครื่องพิมพ์ใบเสร็จ (radio `printer` + บันทึก) |
| [staff-tab-qr](staff-tab-qr.fields.md) | › ตั้งค่า QR Payment (`select[name="qrpayment"]`) |
| [staff-tab-settings](staff-tab-settings.fields.md) | › ตั้งค่าการใช้งาน: Quick POS, ไม่แสดงที่อยู่บนฉลากยา |
| [search-results](search-results.fields.md) | ผลค้นหาสินค้า: ปุ่ม "ลงตะกร้า" หรือ "เพิ่มสต๊อคสินค้า" (สินค้าไม่มีสต๊อค), แบ่งหน้า |
| [add-stock](add-stock.fields.md) | เพิ่มสต๊อค: หน่วย, จำนวน, ราคา 1–5 |
| [product-modal](product-modal.fields.md) | เลือกสินค้า: หน่วย, จำนวน, คงเหลือ, **EXP + เตือน "Lot ใกล้หมดอายุ"**, ปุ่มราคา 5 ระดับ, ราคา |
| [cart-1-item](cart-1-item.fields.md) | ตะกร้า 1 แถว + สรุปราคา/ส่วนลด/ภาษี 7% |
| [cart-edit-qty](cart-edit-qty.fields.md) | แก้จำนวน/หน่วย/ราคาในแถว (`i[title="เพิ่มจำนวนสินค้า"]`) |
| [cart-label-print](cart-label-print.fields.md) | พิมพ์ฉลากยา (`i[title="พิมพ์ฉลากยา"]`) |
| [cart-row-mims](cart-row-mims.fields.md) | ข้อมูลยา MIMS ของแถว |
| [pay-ma-dialog](pay-ma-dialog.fields.md) | กดชำระเงิน → "สำหรับลูกค้า Medical Adherence" (ข้าม / ตรวจสอบ) |
| [pay-summary](pay-summary.fields.md) | สรุปยอด: ส่วนลดท้ายบิล, MaxPoint, วิธีชำระ, แป้นตัวเลข, ปุ่มเงินด่วน |
| [coupon](coupon.fields.md) | คูปอง: HatoHub, แคมเปญหมดอายุ, กรอกโค้ด + Check, ใช้ Coupon |
| [customer-card](customer-card.fields.md) | ลูกค้าในบิล: แพ้ยา, ชื่อสามัญ, โรคประจำตัว, ดูรายละเอียด, ยกเลิก |
| [customer-detail](customer-detail.fields.md) | ข้อมูลสมาชิก/คนไข้: ทั่วไป, ใบกำกับภาษี, การแพทย์, หมายเหตุ, ซื้อบ่อย 5 อันดับ, ประวัติ 1/3/6/12 เดือน |
| [customer-edit-form](customer-edit-form.fields.md) | แก้ไขสมาชิก (มี `citizen_id`, `price_level`) |
| [customer-encounter](customer-encounter.fields.md) | แท็บบันทึกการตรวจ: New Encounter, CC, อาการ, คำแนะนำ, รายการยา, บันทึก/รีเซ็ต |
| [bill-return](bill-return.fields.md) | รายการบิล › คืนสินค้า: เลือกรายการ, จำนวนคืน, หมายเหตุ, ปุ่ม คืนสินค้า / พิมพ์ / ยกเลิกบิล |
| [held-list](held-list.fields.md) | รายการขายที่พัก: ทำต่อ / ลบ (ปุ่มเปลี่ยนเป็น "รายการพักบิล N") |
| [temperature](temperature.fields.md) | บันทึกอุณหภูมิ & ความชื้น: เช้า/เย็น, ค่าด่วน, เลือกเภสัชกร |

## ตาราง parity (POS เว็บ ↔ POS Desktop)

สถานะ Desktop ตาม task: ✅ port แล้ว · ⏳ ยังไม่ port · ✖ ไม่ port · ❓ ไม่มีในรายการของ task (ต้องถาม Dev)

| หมวด | สิ่งที่ POS เว็บมี | หน้าจอ | Desktop |
|---|---|---|---|
| เข้าระบบ | อีเมลหรือรหัสสาขาในช่องเดียว, ลืมรหัสผ่าน | login | ✅ |
| | เข้างานพนักงาน, ออกจากระบบ | staff-lock-screen | ✅ |
| | "เปลี่ยนการตั้งค่า POS" | staff-lock-screen | ✅ (เปลี่ยนชื่อเป็น "ล็อกอินร้านใหม่") |
| | ปุ่ม EN สลับภาษา | staff-lock-screen | ⏳ |
| | สวิตช์มุมขวาบนหน้าเข้างาน (น่าจะเป็นโหมด offline เดิม) | staff-lock-screen | ✖ (ไปทำใหม่ใน Phase II) — ยังไม่ได้ยืนยันว่าเป็นสวิตช์อะไร |
| | **Esc ที่หน้าหลัก = ล็อกกลับไปหน้าเข้างาน** | — | ❓ task บอกว่า Esc มีครบ แต่ต้องเช็คว่าล็อกเหมือนกันไหม |
| ค้นหาสินค้า | ค้นหา (Ctrl+Q), สแกน, Quick POS | search-results | ✅ |
| | checkbox "ค้นหาจากสินค้าทั้งหมด" | main | ❓ |
| | สินค้าไม่มีสต๊อค → ปุ่ม "เพิ่มสต๊อคสินค้า" + ราคา 1–5 | add-stock | ✅ |
| หน้าต่างสินค้า | หน่วย, จำนวน, ราคา 5 ระดับ | product-modal | ✅ |
| | แสดงคงเหลือ + EXP + เตือน "Lot ใกล้หมดอายุ" | product-modal | ❓ ไม่มีในรายการ |
| ตะกร้า | แก้จำนวน/หน่วย/ราคา, ลบ | cart-edit-qty | ✅ |
| | ลิงก์ชื่อสินค้าไป wiki.arincare.com, ไอคอน ? (tooltip) | cart-1-item | ❓ (Desktop ห้ามโหลดเนื้อหาภายนอก) |
| | checkbox "ส่งวิธีใช้ยา" ในแถว | cart-1-item | ❓ |
| | **ปุ่ม MIMS ในแถว** | cart-row-mims | ⏳ (task บอกว่ายังไม่ไล่ commit MIMS) |
| ฉลากยา | ภาษา, ข้อมูลยาเพิ่มเติม, ฉลากแบบเดิม, ไม่แสดงที่อยู่, บันทึกเป็นค่าเริ่มต้น, ส่งวิธีใช้ยา, รีเซ็ต | cart-label-print | ✅ (ต้องเทียบทีละช่อง) |
| ส่วนลด/คูปอง | ส่วนลดท้ายบิล | pay-summary | ✅ |
| | คูปอง: กรอกโค้ด + Check, ใช้ Coupon | coupon | ✅ |
| | คูปอง: ปุ่ม HatoHub, แคมเปญหมดอายุ | coupon | ❓ |
| | ไอคอน MaxPoint ข้างช่องส่วนลด | pay-summary | ⏳ (MaxMe) |
| ชำระเงิน | Medical Adherence (เบอร์ → ตรวจสอบ/ข้าม) | pay-ma-dialog | ⏳ (MedAd) |
| | เงินสด, โอนเงิน, บัตรเครดิต, ช่องทางที่ร้านเพิ่มเอง | pay-summary | ✅ |
| | ปุ่ม ⊕ เพิ่มช่องทางชำระจากหน้าชำระ | pay-summary | ✅ (มีเทส TC-PAY-001) |
| | MaxMe Wallet, MaxMe QR, THAI QR | pay-summary | ⏳ |
| | แป้นตัวเลข, ปุ่มเงินด่วน 1000/500/100/50/20 (แทนค่า ไม่บวกสะสม) | pay-summary | ✅ (เช็คว่าแทนค่าเหมือนกัน) |
| บิล | รายการบิล + ค้นหา/สแกน | ../bills-loaded | ✅ |
| | ไอคอนในแถว: พิมพ์, คืนสินค้า, ยกเลิกบิล | bill-return | ✅ |
| | ส่งใบกำกับภาษีเข้า MedEx | — (1469 ไม่ได้เปิด) | ✅ แต่ต้องใช้บริษัท 4 |
| | พักบิล → "รายการพักบิล N" ทำต่อ/ลบ | held-list | ✅ |
| ลูกค้า | ค้นหา (Ctrl+M), การ์ดลูกค้า (แพ้ยา/ชื่อสามัญ/โรคประจำตัว) | customer-card | ✅ |
| | รายละเอียด, ซื้อบ่อย 5 อันดับ, ประวัติ 1/3/6/12 เดือน | customer-detail | ✅ (ซื้อบ่อย 5 อันดับ ❓) |
| | แก้ไขสมาชิก (มีเลขบัตรประชาชน, ระดับราคา) | customer-edit-form | ✅ |
| | บันทึกการตรวจ (encounter) | customer-encounter | ✅ |
| | สมัครสมาชิก บุคคล/นิติบุคคล | ../register-* | ✅ |
| Header | e-Prescription inbox + เสียงแจ้งเตือน | hdr-eprescription-loaded, hdr-sound-menu | ✅ |
| | จอลูกค้า (เปิดหน้าต่างใหม่) | — | ✅ |
| | ป้ายเวอร์ชัน BETA 2.4.19 | main | ❓ |
| โปรไฟล์พนักงาน | สรุปยอดขายรายวัน | staff-tab-sales-summary | ✅ |
| | เลือกเครื่องพิมพ์ใบเสร็จ | staff-tab-printer | ✅ (Desktop ย้ายไปปุ่ม 🖨 บนแถบบน) |
| | ตั้งค่า QR Payment | staff-tab-qr | ⏳ (ไปกับ QR payment) |
| | Quick POS | staff-tab-settings | ✅ |
| | "ไม่แสดงที่อยู่บนฉลากยา" เป็นค่าประจำเครื่อง | staff-tab-settings | ❓ |
| บริการอื่นๆ | บันทึกอุณหภูมิ & ความชื้น | temperature | ✅ |
| | บริการจัดส่ง, ประวัติการทำรายการ | ../delivery, ../history | ⏳ |

## ยังไม่ได้เห็นบนร้าน 1469 (ต้องใช้ร้าน/ข้อมูลอื่น)
- ปุ่ม Telepharmacy บน header (เฉพาะร้าน tele), รับยาด้วยรหัส/QR, ขย.12 — ใช้ร้าน 1468 ([../e-prescription](../e-prescription/README.md))
- แต้ม/คูปอง HatoHub ของสมาชิก, e-Referral, ส่งใบกำกับภาษีเข้า MedEx (บริษัท 4)
- ป๊อปอัปประกาศจากหลังบ้าน (สคริปต์ปิดอัตโนมัติ), เตือนเวลาเครื่องไม่ตรง, หน้าปิดปรับปรุง, โฆษณาตอนเครื่องว่าง
- หน้าต่างจอลูกค้า (เปิดเป็นหน้าต่างแยก สคริปต์ไม่ได้เก็บ)

## หมายเหตุการเก็บ
- **กด Esc ตอนไม่มีหน้าต่างเปิด = POS ล็อกกลับไปหน้าเข้างาน** ขั้น `close` ของ snapshot ใช้ Esc เมื่อหาปุ่ม × ไม่เจอ จึงห้ามสั่ง `close` ซ้ำ
- แท็บ "บันทึกการตรวจ" กับเมนู "บันทึกอุณหภูมิ" ต้องใช้ `do:` เพราะมีคำว่า "บันทึก" (แค่เปิดหน้าต่าง ไม่บันทึกอะไร)
- แถวตะกร้าไม่ใช่ `<tr>` แต่เป็น `div.col-*` — ไอคอนใช้ `title`: `ยกเลิก`, `พิมพ์ฉลากยา`, `เพิ่มจำนวนสินค้า`, ปุ่ม `button.cart-mims-button`
- แถวรายการบิลเป็น `tbody tr` — ไอคอน `i[title="พิมพ์"]`, `i[title="คืนสินค้า"]`, `i[title="ยกเลิกบิล"]`
- เมนู header: `a[title="e-Prescription"]`, `nav li.nav-item:nth-of-type(2) a` (จอลูกค้า), `.error-message-notify button` (เสียง), `nav a[title*="<ชื่อพนักงาน>"]` (โปรไฟล์)
