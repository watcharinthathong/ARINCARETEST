# Selectors — app · autogr-or

เก็บเมื่อ 27/12/2569 16:20:45 ด้วย `npx tsx scripts/discovery/snapshot.ts app docs/selectors/app/gr-modals/autogr-or /companies/goods-receipts/582043/edit click:gr_tab_general=a:text-is("ข้อมูลทั่วไป") select:#input-branch=>สำนักงานใหญ่ fill:#input-supplier=>TR compan key:y wait:2000 key:Enter wait:1000 fill:#document_at=>2026-12-27 key:Escape click:gr_autogr_modal=button:has-text("Auto GR") wait:1500 fill:#input-search-barcode=>OR-261225-0142 key:Enter wait:3000 @gr_autogr_or_result`
ภาพหน้าจอ (.png) อยู่ในโฟลเดอร์เดียวกันแต่ไม่เข้า git

| path | title | # element | ไฟล์ |
|---|---|---|---|
| `/companies/goods-receipts/:id/edit` | ARINCARE: Watcharin TestTest - แก้ไขใบรับสินค้า | 35 | [fields](companies_goods-receipts_id_edit.fields.md) · [aria](companies_goods-receipts_id_edit.aria.yml) |
| `/companies/goods-receipts/:id/edit › แท็บ "รายการสินค้า (0)"` | ARINCARE: Watcharin TestTest - แก้ไขใบรับสินค้า | 8 | [fields](companies_goods-receipts_id_edit__tab1.fields.md) · [aria](companies_goods-receipts_id_edit__tab1.aria.yml) |
| `/companies/goods-receipts/:id/edit › แท็บ "พิมพ์ใบรับสินค้า"` | ARINCARE: Watcharin TestTest - แก้ไขใบรับสินค้า | 8 | [fields](companies_goods-receipts_id_edit__tab2.fields.md) · [aria](companies_goods-receipts_id_edit__tab2.aria.yml) |
| `/companies/goods-receipts/:id/edit › gr_tab_general` | ARINCARE: Watcharin TestTest - แก้ไขใบรับสินค้า | 35 | [fields](gr_tab_general.fields.md) · [aria](gr_tab_general.aria.yml) |
| `/companies/goods-receipts/:id/edit › gr_autogr_modal` | ARINCARE: Watcharin TestTest - แก้ไขใบรับสินค้า | 37 | [fields](gr_autogr_modal.fields.md) · [aria](gr_autogr_modal.aria.yml) |
| `/companies/goods-receipts/:id/edit › gr_autogr_or_result` | ARINCARE: Watcharin TestTest - แก้ไขใบรับสินค้า | 39 | [fields](gr_autogr_or_result.fields.md) · [aria](gr_autogr_or_result.aria.yml) |

## Auto GR ด้วยเลขออเดอร์ MedEx (OR) — 27/12/2569
Auto GR ใช้ค้นด้วย **เลข OR ของ MedEx/Arinlink** (ผู้ใช้ยืนยัน) ใช้ OR-261225-0142 (link_orders id 4891, ร้าน 1469 เป็นผู้ซื้อ, สถานะ DELIVERED, PAID ยังไม่เคยทำ GR) — GR ที่เคยผูก OR สำเร็จในระบบ ออเดอร์อยู่สถานะ ACCEPTED/DELIVERED/COMPLETED (3/4/5)
- ค้น: `#input-search-barcode` → Enter → `GET /v3/companies/:code/arinlink/orders?q=<OR>&get_type=3`
- ผลค้น ([gr_autogr_or_result](gr_autogr_or_result.aria.yml)): แถวหัว "ใบสั่งซื้อเลขที่: <OR> ผู้จัดจำหน่าย: <ชื่อ>" + ปุ่ม `.modal:visible button:has-text("เลือกทั้งหมด")` และ `button:has-text("เพิ่มในใบรับสินค้า")` (disabled จนกว่าจะเลือก) แล้วตามด้วยแถวสินค้า มี checkbox ในคอลัมน์ "เลือก" — `.modal:visible tbody tr:has-text("PCO00639") input[type=checkbox]`
- หลังกดเลือกทั้งหมด ([step2/gr_autogr_or_select_all](step2/gr_autogr_or_select_all.aria.yml)) ปุ่มเปลี่ยนเป็น "ไม่เลือก" checkbox ทุกแถว checked และปุ่มเพิ่มเปิดใช้ได้
- ⚠️ **"เพิ่มในใบรับสินค้า" บันทึกทันที** (ไม่ต้องกดบันทึก): `POST /v2/goods-receipt-details` ทีละสินค้า + `PUT /v2/goods-receipts/<id>` เปลี่ยน supplier เป็นผู้จำหน่ายของ OR และผูก OR
- ผู้ใช้อนุมัติให้กดจริง 27/12/2569 ([step3](step3/README.md)): GR2600168 (id 582043) → `purchase_type=App\LinkOrder`, `purchase_id=4891`, supplier 13934, รายการ 2 ตัว, ยังสถานะเตรียมรายการ (ไม่ได้กดบันทึก/เปลี่ยนสถานะ GR) ; OR-261225-0142 สถานะไม่เปลี่ยน (DELIVERED)
- หลังเพิ่ม modal ปิด แท็บเปลี่ยนเป็น "รายการสินค้า (2)" แต่ละรายการเป็นหัวข้อ "1: <ชื่อ> จำนวน <n> <หน่วย> ราคารวม <x>" พร้อมปุ่มแก้ไข `button:has(i.fa-pencil)` / ลบ `button:has(i.fa-trash-o)` (ใช้ .nth())
- ยอด: GR รวม 922.24 + 263.76 = 1,186 = net ของ OR — ส่วนลดโปรโมชัน 100 บาทกระจายตามสัดส่วนยอดรายการ (OR total 1,286 เพราะ STERON มีส่วนลดรายการ 20 → 286) ได้ cost_per_unit 9.2224 / 87.92 ส่วน price_per_unit เป็นราคาก่อนลด 10 / 102; MFG = วันที่ทำรายการ, EXP = +3 เดือน (ตั้งเอง)

