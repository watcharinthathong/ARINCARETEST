# Selector จากระบบจริง

เก็บด้วย `scripts/discovery/snapshot.ts --follow` แบบอ่านอย่างเดียว คือเปิดหน้าอย่างเดียว ไม่กดปุ่มใด ๆ ตรวจ DB ร้าน 1469 (122 รายการ: ตารางฝั่งสินค้า คลัง จัดซื้อ ขาย ใบกำกับ รายงาน ตั้งค่า + แถวบริษัท 1469) ก่อนและหลังรันแล้วไม่เปลี่ยน
ตารางที่มีหลายแถว เก็บเฉพาะแถวแรกเป็นตัวอย่าง (selector แบบ `tbody tr:nth-child(1) …`)
ต่อหน้ามี `.fields.md` (element + selector แนะนำ) และ `.aria.yml` (accessibility tree เต็ม) ส่วน `.png` อยู่เฉพาะในเครื่อง

| ระบบ | กลุ่ม | หน้า | เก็บเมื่อ |
|---|---|---|---|
| app-stg | [สินค้า/คลัง](app/products-inventory/README.md) | 21 (รวมแท็บ) | 17/12/2026 |
| app-stg | [สินค้าที่มีอยู่: modal ดูสินค้า + แก้ไข](app/products-detail/README.md) | 17: modal view_btn + แก้ไข PCO00001 7 แท็บ + [PCU00044](app/products-detail/pcu/README.md) 7 แท็บ | 27/12/2026 |
| app-stg | [จัดซื้อ](app/purchasing/README.md) | 15 (รวมแท็บ) | 17/12/2026 |
| app-stg | [PO ที่มีอยู่: แก้ไข + modal พิมพ์ + เมนูสถานะ](app/purchasing-detail/README.md) | 7 (ใช้ PO ร่าง PO261200001; รวมเมนูสถานะในตาราง) | 27/12/2026 |
| app-stg | [GR: modal เพิ่มสินค้ารับเข้า / Auto GR / เพิ่มผู้จัดจำหน่าย](app/gr-modals/README.md) | 10 (ใช้ GR ร่าง GR2600168 ไม่บันทึก) | 27/12/2026 |
| app-stg › Auto GR ด้วยเลข OR (MedEx) | [gr-modals/autogr-or](app/gr-modals/autogr-or/README.md) · [ค้นด้วยเลข PO](app/gr-modals/autogr-po/README.md) | 2 (OR-261225-0142 ผลค้น + เลือกทั้งหมด; ไม่กด "เพิ่มในใบรับสินค้า" เพราะบันทึกทันที) | 27/12/2026 |
| app-stg | [ขาย/ลูกค้า](app/sales-customers/README.md) | 14 (รวมแท็บ) | 17/12/2026 |
| app-stg | [ลูกค้าที่มีอยู่ (C00001)](app/customers-detail/README.md) | 6 (ค้นหา + ข้อมูลลูกค้า + 4 แท็บ) | 27/12/2026 |
| app-stg | [บิลขาย: modal รายละเอียด](app/sales-bills-detail/README.md) | 6 (บิลชำระแล้ว 4 แท็บ + บิลกำลังดำเนินการ) | 27/12/2026 |
| app-stg | [รายงาน](app/reports/README.md) | 40 | 17/12/2026 |
| app-stg | [ตั้งค่า](app/settings/README.md) | 29 (รวมแท็บ) | 17/12/2026 |
| admin-stg | [ArinLink](admin/arinlink/README.md) | 22 | 17/12/2026 |
| admin-stg | [Integrations](admin/integrations/README.md) | 11 | 17/12/2026 |
| admin-stg | [รายงาน](admin/reports/README.md) | 9 | 17/12/2026 |
| admin-stg | [ผู้ใช้/สิทธิ์/บริษัท/สินค้า/popup/package/OCR](admin/master-users-products/README.md) | 46 (รวมแท็บ) | 17/12/2026 |
| admin-stg | [ข้อมูลหลัก/import/อื่น ๆ](admin/master-data/README.md) | 42 (รวมแท็บ) | 17/12/2026 |
| pos-stg | [หน้าขาย + modal](pos/README.md) | 11 หน้าจอ (หน้าหลัก, บิล, สมัครสมาชิก 2 แบบ, คูปอง, บริการอื่นๆ, จัดส่ง, ประวัติ) | 17/12/2026 |
| pos-stg | [e-Prescription ร้านยาเครือข่าย](pos/e-prescription/README.md) | 10 หน้าจอ (รับใบสั่ง → จ่ายยา/ออกบิล) | 23/12/2026 |
| pos-stg | [parity กับ POS Desktop](pos/parity/README.md) | 25 หน้าจอ (login, หน้าเข้างาน, header, โปรไฟล์ 4 แท็บ, สินค้า/ตะกร้า/ฉลาก/MIMS, ชำระเงิน, คูปอง, ลูกค้า/encounter, คืนสินค้า, พักบิล, อุณหภูมิ) + ตาราง parity | 27/12/2026 |
| link-stg (ArinLink/MedEx ผู้ขาย) | [สินค้า/ออเดอร์/ลูกค้า/รายงาน/ตั้งค่า](link/README.md) | 19 (รวมหน้าแก้ไขสินค้า) | 17/12/2026 |
| mc-cms-demo | [encounter/orders/ยา](mc-cms/README.md) | 5 | 17/12/2026 |
| tele-cms | [คิว/เคส/บันทึกเภสัช/ใบสั่งยา](tele-cms/README.md) | 7 หน้าจอ (เคส CLOSED) + 10 หน้าจอส่งใบสั่งยา (23/12) | 17/12/2026, 23/12/2026 |
| LIFF (ผู้ป่วย) | — | ยังเก็บไม่ได้: LIFF SDK 2.28 เปิดนอกแอป LINE ไม่ได้ (LINE ตอบ 400 ให้อัป ≥2.31.1) และ LIFF ID เปลี่ยนเป็น `2013238687-h5aHSCrg` | 17/12/2026 |

admin-stg ตรวจ DB ระดับทั้งระบบ 161 ตาราง (arinlink, คูปอง, popup, role, ข้อมูลหลัก, integrations ฯลฯ) — การเปิดหน้าไม่ได้สร้าง/แก้ข้อมูล (แถวที่เพิ่มระหว่างรันเป็นออเดอร์ MedEx ของคนอื่นที่สร้างทั้งวัน)

pos-stg เก็บแบบกดตามลำดับ (ไม่ได้กดชำระเงิน/ลบ/คืนบิล) ตรวจ DB ร้าน 1469 แล้วไม่เปลี่ยน รายละเอียดอยู่ใน [pos/README](pos/README.md)

link-stg ใช้บริษัท ARINCARE SHOP (For Test) ตรวจ DB ทั้งระบบ 161 ตาราง (รวม link_catalogs/promotions/link_orders) + ร้าน 1469 ก่อน/หลังไม่เปลี่ยน

## สังเกตจากการเก็บ admin-stg
- `/reports/sellno-active` เด้งไป `/products` เองทุกครั้ง — ไม่ได้เก็บ
- ปุ่ม "ล้าง Redis Cache" (`/blocked-access-rules/clear-cache`) เป็นลิงก์ GET แต่ GET ไป path นี้ได้ error `BlockedAccessRuleController::show() does not exist` (ไม่ได้ล้าง cache จริง) — ควรให้ Dev ตรวจว่าปุ่มใช้งานได้ไหม
- มีลิงก์ `/companies/null/edit?tab=documents` ในหน้าแก้ไขบริษัท (id เป็น null)
- หน้า error ของ admin แสดง stack trace (debug mode เปิดอยู่)
- 0 element: `/integrations/payment-methods`, `/reports/never-use`, `/users/:id` (น่าจะโหลดช้า/ว่าง)

## ยังไม่ครอบคลุม (ต้องใช้ flow คลิก เพราะ URL ไปไม่ถึง)
- หน้าจอ GR หลังกด "เพิ่มในใบรับสินค้า" จาก Auto GR (กดแล้วบันทึกลง GR ทันที — ต้องได้รับอนุมัติก่อน)

## เก็บใหม่
รันคำสั่งที่อยู่ใน README ของแต่ละกลุ่มซ้ำ แล้วใช้ `git diff docs/selectors` ดูว่า UI ตรงไหนเปลี่ยน
