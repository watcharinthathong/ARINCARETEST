"""Prod smoke test หลัง deploy — คูปองกำหนดยอดขั้นต่ำตามพื้นที่จัดส่ง (Area-Based)
รูปแบบตาม docs/test-cases/Arincare_OCR_GR_TestCases_v0.2.xlsx
(README / Test Cases 15 คอลัมน์ ช่องเหลือง + Status dropdown / Traceability สูตร / Summary / Open Issues)
"""
import os
import openpyxl
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.worksheet.datavalidation import DataValidation
from openpyxl.formatting.rule import CellIsRule

BASE = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = os.path.join(BASE, "docs", "test-cases", "Arincare_Coupon_AreaBasedMinAmount_ProdSmoke_TestCases.xlsx")

F = "Tahoma"
HEADER_FILL = PatternFill("solid", fgColor="1F4E78")
HEADER_FONT = Font(name=F, bold=True, color="FFFFFF", size=10)
BODY = Font(name=F, size=10)
BOLD = Font(name=F, size=10, bold=True)
TITLE = Font(name=F, size=14, bold=True, color="1F4E78")
INPUT_FILL = PatternFill("solid", fgColor="FFF2CC")   # ช่องเหลือง = tester กรอก
WARN_FILL = PatternFill("solid", fgColor="F8CBAD")
WRAP = Alignment(wrap_text=True, vertical="top")
CENTER = Alignment(horizontal="center", vertical="top", wrap_text=True)
thin = Side(style="thin", color="BFBFBF")
BORDER = Border(left=thin, right=thin, top=thin, bottom=thin)

COUPON = "QA-PROD-AREA-<YYYYMMDD>"

README = [
    ("Test Cases — Prod Smoke หลัง deploy: คูปองกำหนดยอดขั้นต่ำตามพื้นที่จัดส่ง (Area-Based)", None),
    ("อ้างอิง", "ClickUp 14yneky39te • Test plan staging: Arincare_Coupon_AreaBasedMinAmount_TestPlan.md (TP-COUPON-2026-01)"),
    ("จัดทำ", "QA — v0.1 (15 ธ.ค. 2026) — ร่างจากผล retest staging 2026-12-15 (automated 27/27 ผ่าน, บั๊ก PO ค้าง 2)"),
    ("เป้าหมาย", "ยืนยันว่า deploy แล้วฟีเจอร์ทำงานบน prod และ **คูปองปกติเดิมไม่พัง** — ไม่ใช่การเทสซ้ำทั้ง 41 เคสของ staging"),
    ("ระยะเวลาโดยประมาณ", "45–60 นาที (manual) โดย 1 QA"),
    ("", ""),
    ("⚠️ กติกาความปลอดภัยบน prod", None),
    ("1", "ใช้เฉพาะร้าน/บัญชีทดสอบที่ทีมกำหนดให้ใช้บน prod (ดู OI-1) — ห้ามใช้บัญชีลูกค้าจริง"),
    ("2", f"คูปองทดสอบ: โค้ด {COUPON}, ส่วนลด 1 บาท, จำนวนคูปองรวม 1–2 ใบ, 1 ใบ/user, ใช้ได้วันนี้วันเดียว"),
    ("3", "เรท Default/Fallback ทั่วประเทศตั้งสูงมาก (เช่น 1,000,000 บาท) ร้านจริงนอกพื้นที่ทดสอบจะใช้ไม่ได้ เรทเฉพาะตั้งเฉพาะตำบลของร้านทดสอบ"),
    ("4", "ห้ามกดชำระเงินจริง (เว้น PRD-E2E-01 ที่ต้องได้รับอนุมัติก่อน — OI-3) ห้ามกด \"สร้าง Order\" บนหน้า PO"),
    ("5", "ทำกลุ่ม CLN (Cleanup) ทุกครั้ง แม้เทสจะ fail กลางทาง — ปิดคูปอง, ยกเลิกใบเสนอราคา, คืนที่อยู่, ล้างตะกร้า"),
    ("6", "Read-only ก่อน write: ทำ PRD-REG-* และ PRD-ADM-01/02 ก่อนสร้างคูปอง ถ้า REG fail ให้หยุดและแจ้งทันที"),
    ("", ""),
    ("เกณฑ์ Go / Rollback", None),
    ("Rollback ทันที", "PRD-REG-01/02 Fail (คูปองปกติเดิมใช้ไม่ได้) หรือหน้า Create/Edit Coupon เปิดไม่ได้ (PRD-ADM-01/04)"),
    ("Hotfix (ไม่ rollback)", "เคส Area-Based อื่น Fail แต่คูปองปกติทำงาน — ปิดคูปอง Area-Based ทั้งหมดไว้ก่อน แจ้ง Dev"),
    ("รู้อยู่แล้ว", "PRD-PO-03 (TC-PO-ADDR-03C) และ PRD-PO-04 (TC-PO-COUPON-02) เป็นบั๊กค้างจาก staging — ถ้ายัง Fail ให้บันทึก ไม่ใช่เหตุ rollback "
                    "เว้น PM กำหนดว่าต้องแก้ก่อนขึ้น"),
    ("", ""),
    ("วิธีกรอก", "กรอกเฉพาะช่องเหลือง: Actual Result / Status (dropdown) / Bug ID / Tester / Test Date / Notes — Summary และ Traceability คำนวณเอง"),
]

# (TC-ID, Module, Req ID, Priority, Type, Prerequisites, Test Data, Steps, Expected, Notes)
CASES = [
    # --- Regression: คูปองปกติต้องไม่พัง (read-only, ทำก่อน) ---
    ("PRD-REG-01", "Regression", "SC-2", "High", "Regression",
     "ร้านทดสอบ prod login ได้ มีที่อยู่จัดส่ง default; มีคูปองปกติที่ active อยู่บน prod (ไม่เปิด Area-Based)",
     "คูปองปกติที่ active 1 ใบ (จดโค้ดไว้ใน Notes)",
     "1. Login MedEx ร้านทดสอบ\n2. ใส่สินค้าลงตะกร้าให้ยอดถึงขั้นต่ำของคูปองปกติ\n3. เปิด modal คูปอง\n4. ตรวจการ์ดคูปองปกติ แล้วกด \"ใช้โค้ด\"\n5. ลบคูปองออก (ไม่ชำระเงิน)",
     "การ์ดแสดงเงื่อนไขเดิม \"เมื่อซื้อสินค้าครบ X บาท\" (ไม่มีวงเล็บพื้นที่) apply สำเร็จ ส่วนลดใน summary ถูกต้อง ลบออกได้",
     "STOP ถ้า Fail → เกณฑ์ Rollback"),
    ("PRD-REG-02", "Regression", "SC-2", "High", "Regression",
     "Login admin prod; ลูกค้าร้านทดสอบ",
     "คูปองปกติเดียวกับ PRD-REG-01",
     "1. Arinlink → ทำใบเสนอราคา สร้างใบใหม่\n2. เลือก Sale Zone, ร้านทดสอบ (MKP), ซัพพลายเออร์, สินค้า ให้ถึงขั้นต่ำ\n3. บันทึกใบเสนอราคา\n4. \"ใส่รหัส\" ค้นหาคูปองปกติ กด \"ใช้โค้ด\"",
     "คูปองปกติ apply สำเร็จบน PO ส่วนลดคำนวณถูก ไม่ขึ้น error เรื่องที่อยู่",
     "ใช้ใบเสนอราคานี้ต่อใน PRD-PO-* ได้; ห้ามกด \"สร้าง Order\""),
    # --- Web-Admin ---
    ("PRD-ADM-01", "Web-Admin", "SC-1", "High", "Smoke",
     "Login admin prod ด้วยสิทธิ์สร้างคูปอง",
     "-",
     "1. Arinlink → Coupons → Create\n2. กรอก Step 1–2 ไป Step 3\n3. ตรวจ Toggle \"กำหนดยอดซื้อขั้นต่ำตามพื้นที่จัดส่ง\" แล้วเปิด\n4. กด \"เพิ่มกลุ่ม\" เปิดตัวเลือกพื้นที่",
     "Toggle แสดง เปิดแล้วเห็นกล่องเรท Default + การ์ดกลุ่มเรท; Tree พื้นที่โหลดครบ ภาค → จังหวัด → อำเภอ → ตำบล (ข้อมูลอ้างอิงพื้นที่บน prod ครบ)",
     "ยังไม่บันทึก"),
    ("PRD-ADM-02", "Web-Admin", "SC-1", "Medium", "Negative",
     "ต่อจาก PRD-ADM-01",
     "การ์ดเรทว่าง / มีชื่อแต่ไม่เลือกพื้นที่",
     "1. เปิด Toggle แต่ไม่กรอกการ์ด กด NEXT\n2. กรอกยอดขั้นต่ำแต่ไม่เลือกพื้นที่ กด NEXT",
     "ติด validation ทั้ง 2 กรณี ไม่ไป Step 4",
     "ยกเลิกฟอร์มหลังเทส (ไม่บันทึก)"),
    ("PRD-ADM-03", "Web-Admin", "SC-1, SC-6", "High", "Positive",
     "ผ่าน PRD-REG-01/02 แล้ว; รู้ตำบล/อำเภอ/จังหวัดของที่อยู่ร้านทดสอบ (T-ADDR-A)",
     f"โค้ด {COUPON} • ส่วนลด 1 บาท • จำนวน 1–2 ใบ, 1 ใบ/user • ใช้ได้วันนี้วันเดียว • Default 1,000,000 บาท • "
     "การ์ด 1: ตำบลของ T-ADDR-A = 200 บาท",
     "1. Create coupon ตาม Test Data\n2. Step 3 เปิด Toggle, ตั้ง Default, เพิ่มการ์ด 1 เลือก \"ตำบล\" ของ T-ADDR-A\n3. NEXT ไปจนถึง Step 6 → COMPLETE\n4. ค้นหาคูปองในหน้ารายการ",
     "บันทึกสำเร็จ (ไม่ค้าง Step 3 แบบบั๊กเดิม) คูปองอยู่ในรายการ จด coupon id ลง Notes",
     "จด coupon id — ใช้ใน CLN-01"),
    ("PRD-ADM-04", "Web-Admin", "SC-1", "High", "Regression",
     "ต่อจาก PRD-ADM-03; คูปองเก่า (สร้างก่อน deploy) 1 ใบ",
     "coupon id จาก PRD-ADM-03 + คูปองเก่า 1 ใบ",
     "1. เปิด Edit คูปอง PRD-ADM-03 → Step 3\n2. เปิด Edit คูปองเก่า → Step 3\n3. ออกโดยไม่บันทึก",
     "คูปองใหม่: Toggle ON + chip ตำบลถูกต้อง • คูปองเก่า: หน้าเปิดได้ Toggle OFF (บน staging คูปอง legacy บางใบไม่แสดง Toggle — ถ้าเจอบน prod ให้บันทึก)",
     "ห้ามกด COMPLETE บนคูปองเก่า"),
    # --- MedEx ---
    ("PRD-MKP-01", "MedEx", "SC-3, SC-6", "High", "Positive",
     "ร้านทดสอบ ที่อยู่ default = T-ADDR-A; ตะกร้ามีสินค้ายอด < 200 บาท",
     f"{COUPON}",
     "1. เปิดตะกร้า → modal คูปอง\n2. ค้นหา/หาการ์ด {COUPON}\n3. กด \"ใช้โค้ด\"",
     "เงื่อนไขแสดง \"เมื่อซื้อสินค้าครบ 200 บาท (ต.<ตำบล>)\" กดแล้วแจ้งยอดขาดเป็นตัวเลขถูกต้อง apply ไม่สำเร็จ",
     ""),
    ("PRD-MKP-02", "MedEx", "SC-3", "High", "Positive",
     "ต่อจาก PRD-MKP-01",
     "เพิ่มสินค้าจนยอด ≥ 200 บาท",
     "1. เพิ่มจำนวนสินค้า\n2. เปิด modal คูปอง กด \"ใช้โค้ด\" ที่ {COUPON}",
     "apply สำเร็จ summary \"ส่วนลดคูปอง\" = 1 บาท ยอดสุทธิลดลง 1 บาท",
     "ห้ามชำระเงิน"),
    ("PRD-MKP-03", "MedEx", "SC-4", "High", "Positive",
     "ต่อจาก PRD-MKP-02 (คูปอง apply อยู่); ร้านทดสอบมีที่อยู่ที่ 2 นอกพื้นที่ (T-ADDR-B) หรือเพิ่มชั่วคราวได้",
     "T-ADDR-B (จังหวัดอื่น)",
     "1. หน้าตะกร้ากด \"แก้ไข\" ที่อยู่จัดส่ง → เลือก T-ADDR-B\n2. กลับตะกร้า",
     "คูปองหลุดอัตโนมัติ + Warning Modal \"คูปองส่วนลดถูกยกเลิก\"; การ์ดแสดงเรท \"1,000,000 บาท (พื้นที่ทั่วไป)\"",
     "คืนที่อยู่เป็น T-ADDR-A ใน CLN-03"),
    # --- PO ---
    ("PRD-PO-01", "PO Admin", "SC-3, SC-6", "High", "Positive",
     "ใบเสนอราคาจาก PRD-REG-02 (เอาคูปองปกติออกก่อน) ยอด ≥ 200 บาท",
     "ที่อยู่จัดส่ง free text ครบ 3 ระดับของ T-ADDR-A",
     "1. แก้ \"ที่อยู่จัดส่ง\" เป็น T-ADDR-A แบบ ต./อ./จ.\n2. \"ใส่รหัส\" ค้นหา {COUPON}\n3. กด \"ใช้โค้ด\" แล้วบันทึก",
     "เงื่อนไขแสดง \"200 บาท (ต.<ตำบล>)\" apply สำเร็จ ส่วนลด 1 บาท บันทึกแล้ว reload ยังอยู่",
     ""),
    ("PRD-PO-02", "PO Admin", "SC-4", "High", "Positive",
     "ต่อจาก PRD-PO-01",
     "ที่อยู่จังหวัดอื่นแบบครบ 3 ระดับ",
     "1. แก้ที่อยู่จัดส่งเป็นจังหวัดอื่น\n2. กดบันทึกใบเสนอราคา",
     "คูปองหลุด + Warning Modal \"คูปองส่วนลดถูกยกเลิก… คูปองไม่ตรงตามเงื่อนไขการใช้งาน\" ส่วนลดกลับเป็น 0",
     ""),
    ("PRD-PO-03", "PO Admin", "SC-3", "Medium", "Known bug",
     "ต่อจาก PRD-PO-02",
     "\"จังหวัด<ของ T-ADDR-A> <รหัสไปรษณีย์>\" และ \"อำเภอ… จังหวัด…\" (ไม่มีตำบล)",
     "1. แก้ที่อยู่จัดส่งตาม Test Data ทีละแบบ\n2. เปิด modal คูปอง ค้นหา {COUPON}",
     "ควรได้ \"(พื้นที่ทั่วไป)\" ไม่ใช่ \"()\" และไม่ขึ้น \"กรุณาระบุที่อยู่จัดส่งก่อนเลือกใช้คูปองนี้\"",
     "บั๊กค้าง TC-PO-ADDR-03C (staging 2026-12-15 ยัง Fail) — บันทึกผล ไม่ใช่เหตุ rollback"),
    ("PRD-PO-04", "PO Admin", "SC-3", "Medium", "Known bug",
     "ต่อจาก PRD-PO-01 (ที่อยู่ T-ADDR-A)",
     f"{COUPON} (เงื่อนไข \"เฉพาะออเดอร์ที่สั่งผ่าน Marketplace\")",
     "1. ค้นหาและกด \"ใช้โค้ด\" บนหน้า PO",
     "ตามเงื่อนไขคูปอง ไม่ควร apply บน PO ได้",
     "บั๊กค้าง TC-PO-COUPON-02 (มีมาก่อนงานนี้) — บันทึกผล"),
    # --- E2E (optional) ---
    ("PRD-E2E-01", "E2E (optional)", "SC-3", "Low", "E2E",
     "ได้รับอนุมัติให้ชำระเงินจริงบน prod (OI-3) + มีขั้นตอนยกเลิก/คืนเงิน",
     "โอนเงินผ่านธนาคาร ยอดต่ำสุด",
     "1. ชำระเงินตะกร้าที่ apply {COUPON} ด้วยโอนเงินผ่านธนาคาร\n2. Admin approve\n3. ตรวจ Order Detail ทั้ง Admin และร้าน",
     "ยอดชำระ = ยอดหลังหักคูปอง 1 บาท; Order Detail ทั้ง 2 ฝั่งแสดงส่วนลดคูปองตรงกัน",
     "ข้าม (Skip) ถ้าไม่ได้อนุมัติ — staging ผ่านแล้ว 2026-12-15"),
    # --- Cleanup ---
    ("PRD-CLN-01", "Cleanup", "SC-1", "High", "Cleanup",
     "หลังจบทุกเคส (ทำแม้มีเคส Fail)",
     "coupon id จาก PRD-ADM-03",
     "1. Edit คูปอง → ตั้ง Expire at = เมื่อวาน หรือปิดใช้งาน\n2. ตรวจ MedEx ร้านทดสอบว่าคูปองไม่แสดงแล้ว",
     "คูปองทดสอบใช้ไม่ได้แล้ว",
     ""),
    ("PRD-CLN-02", "Cleanup", "SC-3", "High", "Cleanup",
     "หลังจบกลุ่ม PO",
     "ใบเสนอราคาจาก PRD-REG-02",
     "1. เปิดใบเสนอราคา → \"ยกเลิกใบเสนอราคา\"",
     "สถานะเป็นยกเลิก ไม่มี Order เกิดขึ้น",
     ""),
    ("PRD-CLN-03", "Cleanup", "SC-4", "High", "Cleanup",
     "หลังจบกลุ่ม MedEx",
     "T-ADDR-A",
     "1. ตั้งที่อยู่จัดส่ง default กลับเป็น T-ADDR-A (ลบ T-ADDR-B ถ้าเพิ่มชั่วคราว)\n2. ลบสินค้าออกจากตะกร้า",
     "ร้านทดสอบกลับสู่สภาพก่อนเทส",
     ""),
]

TRACE = [
    ("SC-1", "Web-Admin สร้าง/แก้ไขคูปอง Area-Based", "High"),
    ("SC-2", "คูปองปกติเดิมไม่ถูกกระทบ (Regression)", "High"),
    ("SC-3", "แสดงผล/ใช้คูปองใน MedEx + PO", "High"),
    ("SC-4", "เปลี่ยนที่อยู่ → คูปองหลุด + Warning Modal", "High"),
    ("SC-6", "Waterfall matching (ตำบล > … > Fallback)", "Medium"),
]

OPEN_ISSUES = [
    ("OI-1", "ร้าน/บัญชีทดสอบที่ใช้บน prod", "ทุกเคส", "ต้องรู้ร้าน + ที่อยู่ (T-ADDR-A) ก่อนวัน deploy", "ทุกเคส",
     "ขอ PM/ทีมยืนยันร้านทดสอบ prod และ login admin prod", "Open"),
    ("OI-2", "จำกัดคูปองให้เฉพาะร้านทดสอบได้ไหม", "SC-1", "ถ้าทำได้ ความเสี่ยงร้านจริงในตำบลเดียวกันใช้คูปองจะหมดไป", "PRD-ADM-03",
     "ตรวจ field Coupon Owner / Coupon Type บน prod ว่ารองรับ — ถ้าไม่ได้ ใช้มาตรการ 1 บาท + โควต้า 1–2 + 1 วัน", "Open"),
    ("OI-3", "อนุมัติชำระเงินจริงบน prod", "SC-3", "PRD-E2E-01 Skip จนกว่าจะอนุมัติ", "PRD-E2E-01",
     "ถาม PM/การเงิน ถ้าไม่อนุมัติให้ Skip (staging ผ่านแล้ว)", "Open"),
    ("OI-4", "บั๊กค้าง TC-PO-ADDR-03C / TC-PO-COUPON-02", "SC-3", "ถ้าไม่แก้ก่อน deploy PRD-PO-03/04 จะ Fail ตามคาด", "PRD-PO-03, PRD-PO-04",
     "PM ตัดสินว่าต้องแก้ก่อนขึ้นหรือไม่ (เกณฑ์ Go)", "Open"),
    ("OI-5", "ค่า Default 1,000,000 บาท ผ่าน validation ไหม", "SC-1", "ถ้าถูกจำกัดเพดาน ต้องเลือกค่าสูงสุดที่ใส่ได้แทน", "PRD-ADM-03, PRD-MKP-03",
     "ตรวจตอนทำ PRD-ADM-03", "Open"),
]

HEADERS = ["TC-ID", "Module", "Req ID", "Priority", "Type", "Prerequisites", "Test Data", "Steps",
           "Expected Result", "Actual Result", "Status", "Bug ID", "Tester", "Test Date", "Notes"]
WIDTHS = [13, 14, 11, 9, 12, 34, 34, 50, 46, 30, 11, 11, 12, 12, 34]
INPUT_COLS = {10, 11, 12, 13, 14, 15}


def header(ws, row, values, widths=None):
    for c, v in enumerate(values, 1):
        cell = ws.cell(row, c, v)
        cell.fill, cell.font, cell.alignment, cell.border = HEADER_FILL, HEADER_FONT, CENTER, BORDER
        if widths:
            ws.column_dimensions[openpyxl.utils.get_column_letter(c)].width = widths[c - 1]


wb = openpyxl.Workbook()

# README
ws = wb.active
ws.title = "README"
ws.column_dimensions["A"].width = 24
ws.column_dimensions["B"].width = 110
for r, (k, v) in enumerate(README, 1):
    a = ws.cell(r, 1, k)
    a.font = TITLE if r == 1 else BOLD
    if v is None and r > 1:
        a.fill = WARN_FILL if "⚠️" in k else PatternFill()
    if v:
        b = ws.cell(r, 2, v)
        b.font, b.alignment = BODY, WRAP

# Test Cases
ws = wb.create_sheet("Test Cases")
header(ws, 1, HEADERS, WIDTHS)
ws.freeze_panes = "B2"
n = len(CASES)
for i, (tc, mod, req, pri, typ, pre, data, steps, exp, note) in enumerate(CASES, 2):
    row = [tc, mod, req, pri, typ, pre, data, steps.replace("{COUPON}", COUPON), exp, None, "Not Run", None, None, None, note or None]
    for c, v in enumerate(row, 1):
        cell = ws.cell(i, c, v)
        cell.font = BOLD if c == 1 else BODY
        cell.alignment = CENTER if c in (1, 3, 4, 5, 11) else WRAP
        cell.border = BORDER
        if c in INPUT_COLS:
            cell.fill = INPUT_FILL
    ws.row_dimensions[i].height = 105
dv = DataValidation(type="list", formula1='"Not Run,Pass,Fail,Blocked,Skip"', allow_blank=False)
ws.add_data_validation(dv)
dv.add(f"K2:K{n + 1}")
for val, color in (("Pass", "C6EFCE"), ("Fail", "FFC7CE"), ("Blocked", "F8CBAD"), ("Skip", "D9D9D9")):
    ws.conditional_formatting.add(f"K2:K{n + 1}", CellIsRule(operator="equal", formula=[f'"{val}"'], fill=PatternFill("solid", fgColor=color)))
TC = f"'Test Cases'!$C$2:$C${n + 1}"
ST = f"'Test Cases'!$K$2:$K${n + 1}"
ID = f"'Test Cases'!$A$2:$A${n + 1}"

# Traceability
ws = wb.create_sheet("Traceability")
header(ws, 1, ["Req ID", "Scope (ย่อ)", "Priority", "# TC", "Pass", "Fail", "Not Run/Blocked/Skip", "Coverage", "TC-IDs"],
       [10, 44, 10, 8, 8, 8, 12, 16, 50])
for r, (req, desc, pri) in enumerate(TRACE, 2):
    match = f'ISNUMBER(SEARCH(", "&$A{r}&",", ", "&{TC}&","))'
    ids = ", ".join(c[0] for c in CASES if req in c[2].split(", "))
    vals = [req, desc, pri,
            f"=SUMPRODUCT(--{match})",
            f'=SUMPRODUCT(--{match},--({ST}="Pass"))',
            f'=SUMPRODUCT(--{match},--({ST}="Fail"))',
            f"=D{r}-E{r}-F{r}",
            f'=IF(D{r}=0,"ไม่มี TC",IF(F{r}>0,"มี Fail",IF(G{r}>0,"ยังไม่ครบ","ผ่านครบ")))',
            ids]
    for c, v in enumerate(vals, 1):
        cell = ws.cell(r, c, v)
        cell.font, cell.border = BODY, BORDER
        cell.alignment = WRAP if c in (2, 9) else CENTER

# Summary
ws = wb.create_sheet("Summary")
ws.cell(1, 1, "สรุป Prod Smoke — Area-Based Coupon").font = TITLE
header(ws, 3, ["Module", "High", "Medium", "Low", "Total", "Pass", "Fail", "Blocked", "Skip", "Not Run", "% Executed", "% Pass"],
       [18, 8, 8, 8, 8, 8, 8, 9, 8, 9, 11, 9])
MOD = f"'Test Cases'!$B$2:$B${n + 1}"
PRI = f"'Test Cases'!$D$2:$D${n + 1}"
mods = list(dict.fromkeys(c[1] for c in CASES))
for r, m in enumerate(mods, 4):
    row = [m] + [f'=COUNTIFS({MOD},$A{r},{PRI},"{p}")' for p in ("High", "Medium", "Low")] + [f"=SUM(B{r}:D{r})"] + \
          [f'=COUNTIFS({MOD},$A{r},{ST},"{s}")' for s in ("Pass", "Fail", "Blocked", "Skip", "Not Run")] + \
          [f'=IF(E{r}=0,0,(E{r}-J{r})/E{r})', f'=IF(E{r}-J{r}-I{r}=0,0,F{r}/(E{r}-J{r}-I{r}))']
    for c, v in enumerate(row, 1):
        cell = ws.cell(r, c, v)
        cell.font, cell.border, cell.alignment = (BOLD if c == 1 else BODY), BORDER, CENTER
        if c >= 11:
            cell.number_format = "0%"
tot = 4 + len(mods)
ws.cell(tot, 1, "รวม").font = BOLD
for c in range(2, 13):
    col = openpyxl.utils.get_column_letter(c)
    if c <= 10:
        v = f"=SUM({col}4:{col}{tot - 1})"
    elif c == 11:
        v = f"=IF(E{tot}=0,0,(E{tot}-J{tot})/E{tot})"
    else:
        v = f"=IF(E{tot}-J{tot}-I{tot}=0,0,F{tot}/(E{tot}-J{tot}-I{tot}))"
    cell = ws.cell(tot, c, v)
    cell.font, cell.border, cell.alignment = BOLD, BORDER, CENTER
    if c >= 11:
        cell.number_format = "0%"
g = tot + 2
ws.cell(g, 1, "ผลตัดสิน").font = BOLD
ws.cell(g, 2, f'=IF(COUNTIFS({ID},"PRD-REG-*",{ST},"Fail")>0,"ROLLBACK — คูปองปกติพัง",'
              f'IF(COUNTIFS({ST},"Not Run")>0,"ยังเทสไม่ครบ",'
              f'IF(COUNTIFS({ST},"Fail")-COUNTIFS({ID},"PRD-PO-03",{ST},"Fail")-COUNTIFS({ID},"PRD-PO-04",{ST},"Fail")>0,'
              f'"HOTFIX — ปิดคูปอง Area-Based แจ้ง Dev","GO")))').font = BOLD

# Open Issues
ws = wb.create_sheet("Open Issues")
header(ws, 1, ["รหัส", "ประเด็น", "Req ที่กระทบ", "ผลต่อการทดสอบ", "TC ที่เกี่ยวข้อง / Blocked", "Action", "สถานะ"],
       [8, 34, 12, 40, 22, 46, 10])
for r, row in enumerate(OPEN_ISSUES, 2):
    for c, v in enumerate(row, 1):
        cell = ws.cell(r, c, v)
        cell.font, cell.border = BODY, BORDER
        cell.alignment = CENTER if c in (1, 3, 7) else WRAP
        if c == 7:
            cell.fill = INPUT_FILL
    ws.row_dimensions[r].height = 48

wb.save(OUT)
print(f"Saved: {OUT} ({n} cases)")
