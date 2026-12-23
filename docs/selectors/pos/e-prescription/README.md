# Selectors — pos · e-Prescription (ร้านยาเครือข่ายรับใบสั่งยาจาก tele-cms)

เก็บเมื่อ 23/12/2026 ร้าน **watcharin pharmary (1468) สาขาสำนักงานใหญ่ (1768)** ระหว่างรีเทส MPS261223-00001
login: `SNAP_POS_COMPANY='watcharin pharmary' SNAP_POS_BRANCH='สำนักงานใหญ่' HEADLESS=false npx tsx scripts/discovery/snapshot.ts pos <out> ...`
ภาพหน้าจอ (.png) อยู่ในโฟลเดอร์เดียวกันแต่ไม่เข้า git — เทสเคส: docs/test-cases/src/tele-pos-e2e.toml

| หน้าจอ | คืออะไร | ไฟล์ |
|---|---|---|
| `main-with-badge` | header มีไอคอน e-Prescription + badge จำนวนใบที่รอ | [fields](main-with-badge.fields.md) · [aria](main-with-badge.aria.yml) |
| `inbox-empty` | modal "e-Prescriptions list" ไม่มีใบ (No data.) | [fields](inbox-empty.fields.md) · [aria](inbox-empty.aria.yml) |
| `inbox-pending` | Inbox มีแถว "รอรับใบสั่ง MPS…" | [fields](inbox-pending.fields.md) · [aria](inbox-pending.aria.yml) |
| `detail-pending` | รายละเอียดใบ (รอรับใบสั่ง) + ปุ่ม รับใบสั่งยา / ไม่รับใบสั่งยา | [fields](detail-pending.fields.md) · [aria](detail-pending.aria.yml) |
| `after-accept` | alert "เรียบร้อย · รับใบสั่งยาแล้ว" | [fields](after-accept.fields.md) · [aria](after-accept.aria.yml) |
| `detail-ready` | รายละเอียดใบ (รอทำรายการ) + "หยิบรายการลงหน้าขาย" | [fields](detail-ready.fields.md) · [aria](detail-ready.aria.yml) |
| `cart-from-mps` | หน้าขายหลังหยิบรายการ ("ใบสั่งยา: MPS…") | [fields](cart-from-mps.fields.md) · [aria](cart-from-mps.aria.yml) |
| `medical-adherence` | dialog "สำหรับลูกค้า Medical Adherence" (ข้าม / ตรวจสอบ) หลังกดชำระเงิน | [fields](medical-adherence.fields.md) · [aria](medical-adherence.aria.yml) |
| `payment-summary` | dialog "สรุปยอด" วิธีชำระ + เงินรับชำระ + keypad | [fields](payment-summary.fields.md) · [aria](payment-summary.aria.yml) |
| `underpaid-alert` | alert "จำนวนเงินที่จ่ายมาน้อยกว่าราคาสินค้า" | [fields](underpaid-alert.fields.md) · [aria](underpaid-alert.aria.yml) |

## selector ที่ใช้จริง
| ขั้น | selector |
|---|---|
| เปิดกล่อง | `a[title="e-Prescription"]` (badge `.prescription-inbox-count`) |
| เลือกใบ | `button:has-text("MPS261223-00001")` (ข้อความแถว = "<สถานะ> <MPS>") |
| รับใบสั่ง | `button:text-is("รับใบสั่งยา")` · ไม่รับ `button:text-is("ไม่รับใบสั่งยา")` |
| ลงหน้าขาย | `button:has-text("หยิบรายการลงหน้าขาย")` |
| ชำระ | `button:text-is("ชำระเงิน")` → `[role=dialog] button:text-is("ข้าม")` → `[role=dialog] button:has-text("เงินสด")` → เงินรับชำระ `[role=dialog] input >> nth=2` → `[role=dialog] button:text-is("ชำระเงิน")` |

## หมายเหตุ
- กล่องโผล่เมื่อสาขาเป็นร้านยาเครือข่าย (`branches.enable_prescription = 1`, เปิดที่ telepharmacy-admin) — ไม่ขึ้นกับ `companies.telepharmacy_mode`
- ปุ่มเงินด่วน (1000/500/100/50/20 ฿) **แทนค่า** ไม่บวกสะสม — ใช้กรอกช่องเงินรับชำระแทน
- หลังชำระสำเร็จหน้าค้าง (น่าจะหน้าพิมพ์ใบเสร็จ) — ตรวจผลจาก DB
- POS 1468 มี popup Arincare x MIMS โผล่บางครั้งตอนเข้า
- **ตั้งใจไม่ได้เก็บ**: Telepharmacy dropdown (ปุ่มแรกใน header) — กดแล้ว POS เด้งไปหน้ารหัสพนักงาน; แท็บ Done; flow ไม่รับใบสั่งยา
