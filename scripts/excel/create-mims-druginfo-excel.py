"""
create-mims-druginfo-excel.py
สร้าง Excel รวม Test Plan + Test Case สำหรับ "MIMS Drug Information — เชื่อม MIMS API → เก็บลง DB → แสดงที่ MedEx และ POS"
ไม่มี SRS — เนื้อหาอ้างอิงจากภาพหน้าจอ MedEx (modal ข้อมูลยา) และ POS (ปุ่ม MIMS ในบิล) ดู
docs/test-cases/Arincare_MIMS_DrugInfo_TestPlan.md
Sheets: Test Plan, Test Cases, สรุป & Coverage, Test Data - Mapping / Sections / ตามเคส
Test Data อ่านจาก data/mims-druginfo.testdata.ts ผ่าน `npx tsx` (ต้องรันจาก repo ที่ npm install แล้ว)
สถานะ: ผลรัน 2026-12-01/02
ภาพผลเทส: ต้องมี Pillow (เช่น python -m venv + pip install openpyxl pillow) ไม่มีจะข้ามการแปะรูป อยู่ใน EXECUTED (POS: tests/pos/mims-pos.spec.ts, MedEx: tests/medex/mims-medex.spec.ts 3 จอ, API/IDOR: docs/mims-discovery/probe-api.ts)
"""

import json
import os
import subprocess
import openpyxl
from openpyxl.styles import PatternFill, Font, Alignment, Border, Side
from openpyxl.utils import get_column_letter
from collections import Counter

BASE = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = os.path.join(BASE, "docs", "test-cases", "Arincare_MIMS_DrugInfo_TestPlan_TestCases.xlsx")

# ── Styles (ตาม convention เดิม: create-medex-productlist-perf-excel.py) ──
HEADER_FILL = PatternFill("solid", fgColor="1F4E78")
HEADER_FONT = Font(name="Tahoma", bold=True, color="FFFFFF", size=11)
BODY_FONT   = Font(name="Tahoma", size=10)
BOLD_FONT   = Font(name="Tahoma", size=10, bold=True)
NOTRUN_FILL = PatternFill("solid", fgColor="D9D9D9")
NOTRUN_FONT = Font(name="Tahoma", bold=True, color="404040", size=10)
CRIT_FILL   = PatternFill("solid", fgColor="F8CBAD")
CRIT_FONT   = Font(name="Tahoma", bold=True, color="833C00", size=10)
HIGH_FILL   = PatternFill("solid", fgColor="FFE699")
HIGH_FONT   = Font(name="Tahoma", bold=True, color="7F6000", size=10)
WRAP_TOP    = Alignment(wrap_text=True, vertical="top")
CENTER      = Alignment(horizontal="center", vertical="center", wrap_text=True)
thin        = Side(style="thin", color="CCCCCC")
BORDER      = Border(left=thin, right=thin, top=thin, bottom=thin)

TITLE_FONT   = Font(name="Tahoma", bold=True, size=14, color="1F4E78")
SECTION_FONT = Font(name="Tahoma", bold=True, size=12, color="1F4E78")


def write_table(ws, row, headers, data_rows, col_widths):
    for col, (h, w) in enumerate(zip(headers, col_widths), start=1):
        c = ws.cell(row, col, h)
        c.fill = HEADER_FILL
        c.font = HEADER_FONT
        c.alignment = CENTER
        c.border = BORDER
        ws.column_dimensions[get_column_letter(col)].width = max(
            ws.column_dimensions[get_column_letter(col)].width or 0, w)
    row += 1
    for data in data_rows:
        for col, val in enumerate(data, start=1):
            c = ws.cell(row, col, val)
            c.border = BORDER
            c.font = BODY_FONT
            c.alignment = WRAP_TOP
        ws.row_dimensions[row].height = 40
        row += 1
    return row + 1


def write_bullets(ws, row, items, col=1):
    for item in items:
        c = ws.cell(row, col, "• " + item)
        c.font = BODY_FONT
        c.alignment = WRAP_TOP
        row += 1
    return row + 1


# ══════════════════════════════════════════════════════════════════════════════
# Test Plan content
# ══════════════════════════════════════════════════════════════════════════════

PLAN_META = [
    ("เลขที่เอกสาร", "TP-MIMS-DRUGINFO-2026-01"),
    ("Module", "Integration (MIMS) / MedEx Marketplace / POS"),
    ("Feature", "MIMS Drug Information — Backend ดึงข้อมูลยาจาก MIMS API → เก็บลง DB → แสดง modal \"ข้อมูลยา\" ที่ MedEx และปุ่ม MIMS ที่ POS"),
    ("Environment", "Staging: app-stg.arincare.com (MedEx — ร้านผู้ซื้อ Arincare Pharmacy), pos-stg.arincare.com (POS — Watcharin TestTest สาขาสำนักงานใหญ่), api-stg.arincare.com"),
    ("ปรับปรุง", "2026-12-02 — ปรับให้ตรงกับหน้าจอจริงบน staging (modal ดีไซน์ใหม่ทั้ง MedEx และ POS) และผลรันจริง"),
    ("ที่มา", "ไม่มี SRS — ใช้ภาพหน้าจอ + พฤติกรรมจริงบนระบบ, คำถามค้างอยู่ใน sheet นี้ (Open Questions)"),
]

PLAN_SCOPE_IN = [
    "Integration: Auth กับ MIMS API, ดึง monograph, error/retry/rate limit, bulk sync, ยาสูตรผสม",
    "Data: การ map สินค้า ↔ MIMS, upsert ลง DB, อัปเดต/ลบข้อมูลเมื่อ MIMS เปลี่ยน, partial failure",
    "MedEx: ปุ่ม MIMS เฉพาะหน้ารายละเอียดสินค้า (ไม่มีบนการ์ดผลค้นหา), modal: หัว = ชื่อสินค้า + 'ตัวยา · กลุ่มยา' + ป้ายกลุ่มยา, tab ภาพรวม / ข้อบ่งใช้ / ขนาดและวิธีใช้ / ข้อควรระวัง / อาการไม่พึงประสงค์ / ปฏิกิริยาระหว่างยา / คำแนะนำ (tab ที่ไม่มีข้อมูลถูกซ่อน), กล่องข้อมูลยา (ชื่อสามัญ / กลุ่มยา / รหัส ATC / หมวดหญิงตั้งครรภ์ — แถวที่ไม่มีค่าถูกซ่อน), สินค้าที่มีตัวยาเดียวกัน 'ในร้านนี้' + คำเตือน + ดูทั้งหมด, หมายเหตุไทย + disclaimer อังกฤษ, ปิดด้วย × / ESC / คลิกพื้นหลัง",
    "POS: ปุ่ม MIMS ทุกแถวในบิล (รวมสินค้าที่ไม่มีข้อมูล → 'ไม่พบข้อมูล MIMS สำหรับสินค้านี้'), modal ดีไซน์เดียวกับ MedEx, สินค้าที่มีตัวยาเดียวกัน 'ใน MedEx' ทุกร้าน (ปุ่มเปิด MedEx แท็บใหม่), ผลค้นหาไม่มีปุ่ม MIMS, ผลกระทบต่อบิล/คีย์ลัด/พักบิล",
    "Non-functional: ความปลอดภัย (credential, XSS, auth/IDOR), performance ของ modal, cache, logging, licensing",
]

PLAN_SCOPE_OUT = [
    "ความถูกต้องทางวิชาการของเนื้อหา MIMS (เป็นความรับผิดชอบของ MIMS) — ตรวจแค่ว่าตรงกับต้นทาง",
    "การคำนวณราคา/ภาษีของ POS (มีแผนทดสอบแยก)",
    "Telepharmacy / LIFF",
]

PLAN_ENTRY = [
    "Dev ยืนยันคำตอบของ Open Questions ข้อ 1–4 (กติกา map, รอบ sync, scope 'ร้านนี้', สิทธิ์ใน POS)",
    "มี MIMS sandbox credential สำหรับ staging หรือ mock server ที่จำลอง 401/404/429/5xx/timeout ได้",
    "QA มีสิทธิ์อ่าน DB ตารางข้อมูล MIMS + mapping และดู log ของ sync job",
    "มีสินค้าทดสอบครบ: map แล้ว, ยังไม่ map, ยาสูตรผสม, ตัวยาเดียวกันต่างความแรง/รูปแบบ ในร้านเดียวกัน",
]

PLAN_EXIT = [
    "Critical pass 100%, รวมทุกเคส pass ≥ 95%",
    "Critical/Major defect เปิดค้าง = 0",
    "ข้อมูลบน MedEx = POS = DB = MIMS response สำหรับสินค้าตัวอย่าง 20 รายการ (field-by-field)",
    "ไม่พบ MIMS credential ฝั่ง client และไม่มี stored XSS",
    "QA Lead และ PM ลงนาม",
]

MATRIX_HEADERS = ["Group", "ช่วง", "หัวข้อ", "จำนวน", "Critical", "High"]

OBS_HEADERS = ["#", "จุดที่เห็น", "สิ่งที่เห็น", "ทำไมต้องยืนยัน", "Severity เสนอ"]
OBSERVATIONS = [
    ("1", "MedEx modal — ทุก tab", "หัว tab เป็นภาษาไทย แต่เนื้อหาเป็นภาษาอังกฤษทั้งหมด (disclaimer แจ้งไว้แล้ว)",
     "ยืนยันว่าเป็น requirement จริง ไม่ใช่ข้อมูลภาษาไทยที่ขาดหาย", "Info"),
    ("2", "MedEx modal — Panel ข้อมูลยา", "หมวดยาสำหรับหญิงตั้งครรภ์ = \"IM/IV/Parenteral/PO: B\"",
     "เป็นระบบตัวอักษรของ FDA ที่เลิกใช้แล้ว (PLLR 2015) — ยืนยันว่าแสดงตาม MIMS ตรงตัว และไม่มี label ให้ผู้ใช้ตีความผิด", "Info"),
    ("3", "MedEx modal — ภาพรวม", "สินค้าเป็นยาฉีด (Powder for Injection) แต่ Pharmacokinetics พูดถึงการดูดซึมทางทางเดินอาหาร",
     "เนื้อหาเป็น monograph ระดับตัวยา ไม่ใช่ระดับสินค้า — ยืนยันระดับการ map (ตัวยา หรือ ผลิตภัณฑ์)", "Info"),
    ("4", "MedEx modal — layout", "modal สูงกว่า viewport: disclaimer ด้านล่างถูกตัด และมี scroll ซ้อน 2 ชั้น (เนื้อหา + หน้า)",
     "จอเล็ก (1366×768) อาจมองไม่เห็น disclaimer ซึ่งเป็นเงื่อนไข license", "Minor"),
    ("5", "MedEx modal — subtitle", "\"Penicillins · AMPI INJ.500MG.(GDH).\" มีจุดเกินท้าย",
     "ตรวจว่ามาจากชื่อสินค้าใน DB หรือเกิดตอนต่อ string", "Trivial"),
    ("6", "MedEx — สินค้าที่มีตัวยาเดียวกัน", "เทียบเฉพาะชื่อตัวยา ไม่เทียบความแรง/รูปแบบ (มีคำเตือนสีส้ม)",
     "เสี่ยงจ่ายยาแทนผิดความแรง — ต้องทดสอบให้คำเตือนแสดงทุกครั้งที่มีรายการ", "Major (ถ้าไม่มีคำเตือน)"),
    ("7", "POS — แถวในบิล", "แถวสินค้าที่มีปุ่ม MIMS เป็นพื้นสีชมพู",
     "ยืนยันความหมาย (แถวที่เลือก / เตือนยา / มีข้อมูล MIMS) — ถ้าไม่มีความหมายอาจทำให้เภสัชกรเข้าใจผิด", "Info"),
    # ── จากข้อมูลตาราง mapping ที่ได้รับ 2026-11-26 (17 แถว, สร้าง 2026-11-09 13:53) ──
    ("8", "DB mapping — id 12, 14", "Anafranil (clomipramine) = \"CLOMIPRAMINE, AMPICILLIN\"; "
     "Co Aprovel (irbesartan + HCTZ) = \"HYDROCHLOROTHIAZIDE, IRBESARTAN, AMPICILLIN\"",
     "ทั้ง 2 ตัวไม่มี ampicillin จริง และ AMPICILLIN ต่อท้ายหลังรายการที่เรียงตัวอักษรแล้ว — ดูเป็นข้อมูลที่ใส่เพิ่มเองหรือ bug ตอน parse "
     "ถ้าเป็นของจริง modal ของ AMPICILLIN จะแนะนำ Anafranil/Co Aprovel เป็นยาตัวเดียวกัน", "Critical (ถ้าไม่ใช่ test data)"),
    ("9", "DB mapping — id 3, 4, 8, 11, 15, 16", "ชื่อสามัญเป็น NULL 6/17 แถว: Cyclogest (progesterone), Inderal (propranolol), "
     "Orfarin (warfarin), Xylocaine (lidocaine), Femoston (estradiol/dydrogesterone), Nebilet (nebivolol)",
     "ทั้งหมดเป็นยาเดี่ยว/สูตรที่รู้ตัวยาชัด — ส่วนสินค้าที่มีตัวยาเดียวกันจะหาไม่เจอ และหัว modal อาจว่าง (warfarin เป็นยา high-alert)", "Major"),
    ("10", "DB mapping — id 11", "map กับ \"Xylocaine 10% Pump Spray [Discontinued]\"",
     "สินค้า map กับ MIMS product ที่เลิกผลิตแล้ว — ต้องดูว่าระบบแสดงอย่างไร (DB-04)", "Minor"),
    ("11", "DB mapping — mims_type", "มี 3 ระดับปนกัน: GGPI (ตัวยา+ความแรง+รูปแบบ), Product (ยี่ห้อ), GenericItem (ตัวยา+รูปแบบ ไม่มีความแรง)",
     "เนื้อหาและความละเอียดต่างกันตามระดับ — ต้องทดสอบ modal ครบทั้ง 3 ระดับ, ชื่อ MIMS ใช้ตัวพิมพ์ปน (metroNIDAZOLE, CeleBREX) ต้องแสดงตรงตัว", "Info"),
    ("12", "DB mapping — ชื่อสามัญ", "เก็บหลายตัวยาเป็น string คั่นด้วย \", \" ในคอลัมน์เดียว",
     "ถ้าเทียบด้วย LIKE จะจับคู่ผิด (เช่น AMPICILLIN กับ AMPICILLIN SODIUM / SULBACTAM, AMPICILLIN) — ต้องทดสอบกติกาการจับคู่ (MX-18)", "Major (ถ้าจับคู่ด้วย substring)"),
    ("13", "DB mapping — product code", "id 4 ใช้ \"PCO00158-A\" (มี suffix) ต่างจากแถวอื่น, created_at = updated_at ทุกแถว (ยังไม่เคย re-sync)",
     "ตรวจว่า join กับสินค้าถูกตัวและไม่ชนกับ PCO00158; รอบ re-sync จริงยังไม่เคยเกิด → DB-02/DB-03 ยังไม่มีหลักฐาน", "Info"),
    # ── จากข้อมูลตาราง section เนื้อหา (mapping 1 = Ampicillin, 2 = Cozaar; ได้มาถึงแถว 66) ──
    ("14", "DB section — id 9, 60", "หัวข้อ section ประเภท generic สะกด \"Drug Interacions\" แต่ประเภท brief/full สะกด \"Drug Interactions\"",
     "ถ้าโค้ดเลือก tab ด้วยชื่อหัวข้อแบบตรงตัว tab ปฏิกิริยาระหว่างยาของยาที่มีแค่ generic (Ampicillin) จะว่าง — ข้อมูล interaction หายถือเป็นความเสี่ยงต่อผู้ป่วย", "Critical (ถ้า tab ว่าง)"),
    ("15", "DB section — section_type", "ยาตัวเดียวมีเนื้อหาหลายชุด: generic + pils (Ampicillin), generic + brief + full (Cozaar) "
     "แต่ละชุดเนื้อหาต่างกัน (เช่น Contraindications ของ brief = \"Hypersensitivity. Pregnancy.\" แต่ full ไม่มีคำว่า Pregnancy)",
     "ต้องรู้ว่าแต่ละ tab เลือกจากชุดไหน และ MedEx/POS ต้องเลือกชุดเดียวกัน — ไม่งั้นข้อห้ามใช้ที่แสดงจะไม่เท่ากันในแต่ละที่", "Major"),
    ("16", "DB section — content HTML", "เก็บ HTML ดิบจาก MIMS รวม markup เสีย: <div style=\"'padding-left:\">, <font color='\"'>, <i></i> ว่าง, <br> นำหน้า",
     "ต้องให้ sanitizer อนุญาต <b>/<i>/<em>/<sub>/<ul>/<table> แต่ตัด style/script — ยืนยันว่ามีช่องทาง stored XSS จริง (NF-03)", "Major"),
    ("17", "DB section — id 38, 40, 49", "เครื่องหมาย ' ถูกแทนด้วย \" \\' \" มีช่องว่าง: \"30 ' s\", \"losartan ' s\", \"' 952 '\"",
     "อาจเป็น bug ตอน escape/parse ของเรา ไม่ใช่ของ MIMS — เทียบกับ raw response (API-09)", "Minor"),
    ("18", "DB section — id 6/7, 56/57/58", "เนื้อหาซ้ำกัน: Monitoring Parameters มี Overdosage อยู่ข้างใน และมี section Overdosage แยกอีก; Patient Counselling ซ้ำกับ Special Precautions",
     "ถ้าแสดงทุก section ผู้ใช้จะเห็นข้อความซ้ำ", "Minor"),
    ("19", "DB section — ไม่ตรงกับ 7 tabs", "มี section ที่ไม่ตรงกับ tab ใด: Administration, Monitoring Parameters, Food Interaction, Lab Interference, "
     "Storage, Packing/Presentation, Poison Schedule, ATC Classification, PILS (ข้อมูลสำหรับผู้ป่วย); Ampicillin ไม่มี 'Indications' แยก มีแค่ 'Indications and Dosage'",
     "ต้องยืนยันว่าแต่ละ section ไปอยู่ tab ไหนหรือตั้งใจซ่อน, tab ข้อบ่งใช้ของ Ampicillin อาจว่างหรือซ้ำกับขนาดและวิธีใช้", "Major"),
    ("20", "DB section — id 46", "\"Please refer to MIMS website for the mentioned table/diagram\" — MIMS ไม่ส่งตารางมา",
     "ผู้ใช้กดไปดูไม่ได้ (ไม่มีลิงก์) — ยืนยันการแสดงผลกับ PO", "Info"),
    # ── จาก section01.csv ครบ 746 แถว (mapping 1–17) ──
    ("21", "DB section — ทุก mapping", "\"Drug Interacions\" (สะกดผิด) อยู่ในชุด generic ครบ 16/16 mapping; Ampicillin, metroNIDAZOLE, "
     "ondansetron, allopurinol มีแค่ชุด generic จึงไม่มีหัวข้อที่สะกดถูกเลย",
     "ยืนยัน OBS-14 ว่าเป็นปัญหาทั้งระบบ ไม่ใช่แถวเดียว — ถ้าจับคู่ด้วยชื่อตรงตัว tab ปฏิกิริยาระหว่างยาของ 4 ยานี้จะว่าง", "Critical (ถ้า tab ว่าง)"),
    ("22", "DB section — Contents", "Contents จาก MIMS: Anafranil = Clomipramine, Co Aprovel = Irbesartan + Hydrochlorothiazide; "
     "6 สินค้าที่ชื่อสามัญ NULL มี Contents ครบ (Progesterone, Propranolol, Warfarin, Lidocaine, Estradiol/dydrogesterone, Nebivolol)",
     "ยืนยัน OBS-8 (AMPICILLIN ไม่ได้มาจาก MIMS) และ OBS-9 (MIMS มีข้อมูลตัวยา แต่ sync ไม่เติมชื่อสามัญ)", "Critical / Major"),
    ("23", "DB section — mapping 15, 9", "Femoston (15) ไม่มีชุด generic → ไม่มี MIMS Class และ Pregnancy Category; Smecta (9) ไม่มี Pregnancy Category; "
     "บาง mapping ค่า Pregnancy Category ยาวมาก (Xylocaine 130+ ตัวอักษร)",
     "panel ข้อมูลยาต้องมี fallback และ layout ไม่พังเมื่อค่ายาว", "Major"),
    ("24", "DB section — ATC (id 278, 723)", "ATC หลายรหัสต่อกันไม่มีตัวคั่น: \"metronidazolemetronidazole… - (A01AB17J01XD01…)\"",
     "bug ตอน parse ฝั่งเรา หรือข้อมูลต้นทาง — เทียบ raw response ของ MIMS", "Minor"),
    ("25", "DB section — lang bm", "มีเนื้อหาภาษามาเลย์ (pils/bm) 141 แถว และแถว 615 ของ bm เป็นภาษาอังกฤษ",
     "ต้องไม่แสดงภาษามาเลย์บน MedEx/POS — ยืนยันกติกาการเลือก lang", "Major (ถ้าแสดง)"),
    ("26", "DB section — artifact 35 แถว", "' s แทน 's, ตัวเลขมีช่องว่างล้อม (\" 400 \"), [W] นำหน้า (id 382), <table style=\"'width:\" height:> (id 381, 550)",
     "ขยาย OBS-17 — เกิดซ้ำทั้งตาราง น่าจะเป็น bug escape ตอน sync", "Minor"),
    ("27", "ไฟล์ export section01.csv", "export ไม่ escape \" ใน HTML ทำให้ CSV parser ปกติอ่านได้ 1,220 แถวแทน 746",
     "ไม่ใช่ bug ของระบบ แต่ถ้าทีมใช้ CSV นี้เป็นข้อมูลอ้างอิงต้อง export ใหม่ด้วยการ escape ที่ถูกต้อง", "Info"),
    ("29", "MedEx — PONSTAN 500 MG (PCO00182)", "หลัง re-sync 15/12 สินค้า map กับ MIMS แล้ว แต่ Contents = Methyldopa, กลุ่ม Other Antihypertensives (ยาลดความดัน) ทั้งที่ Ponstan = mefenamic acid",
     "ถ้าไม่ใช่ข้อมูลเทส = แสดงข้อมูลยาผิดตัว (เสี่ยงต่อผู้ป่วย) — ยืนยันกับ Dev", "Critical (ถ้าไม่ใช่ test data)"),
    ("30", "MedEx + POS — AMPI หลัง re-sync", "ไม่มี tab คำแนะนำ และไม่มีหมวดยาสำหรับหญิงตั้งครรภ์ (เดิม IM/IV/Parenteral/PO: B); หลายตัวเปลี่ยนเป็น 'Z (…)' ข้อความยาว",
     "ยืนยันว่ามาจาก MIMS ชุดใหม่จริง ไม่ใช่ sync ไม่ครบ", "Info"),
    ("31", "POS vs MedEx — สินค้าที่ MIMS ไม่มีรูป", "MedEx แสดงรูปสินค้าของร้าน (arinlink-catalog) แทน, POS แสดงกล่องสีเทา + ชื่อสินค้า",
     "ยืนยันพฤติกรรมที่ต้องการให้เหมือนกันทั้ง 2 ที่", "Minor"),
    # ── Feedback (2026-12-09) — แจ้งใน ClickUp FIX-1 เป็น FB-MIMS-01 ──
    ("28", "MedEx + POS — หัว modal ข้อมูลยา", "Feedback FB-MIMS-01: ไม่มีรูปยา — response /mims ไม่มี field รูป, section ใน DB 746 แถวไม่มีรูป; "
     "รูปในการ์ดสินค้าที่มีตัวยาเดียวกันเป็น image_url ของร้าน (arinlink-catalog) ไม่ใช่ของ MIMS",
     "เสนอ sync รูปสินค้า/packshot จาก MIMS มาแสดงที่หัว modal ให้เภสัชกรเทียบเม็ดยา/กล่องได้ (ไม่มีรูปให้ซ่อนช่อง) — ต้องยืนยันสิทธิ์ใช้รูปตาม license", "Feedback"),
]

OPEN_Q_HEADERS = ["#", "คำถามถึง Dev/PO", "กระทบเคส", "พบจากระบบจริง (02/12) — ยังต้องยืนยัน"]
OPEN_QUESTIONS = [
    ("1", "สินค้าถูก map กับ MIMS ด้วยอะไร (barcode / ชื่อสามัญ / admin map เอง) และใครดูแล", "DB-06, DB-07, DB-08, API-10", "-"),
    ("2", "Sync ทำงานเมื่อไร (cron / manual / on-demand ตอนเปิด modal), MIMS endpoint/version, rate limit, quota", "API-07, API-08, DB-09, NF-07", "-"),
    ("3", "\"ในร้านนี้\" หมายถึงอะไร — MedEx = ร้านผู้ขาย, POS = สาขาที่ login? นับสินค้าสต็อก 0/ปิดขายหรือไม่", "MX-09 – MX-12, POS-11", "MedEx = ร้านผู้ขายของสินค้าที่เปิด (/mims/alternatives?store_company_id=); POS = ทุกร้านใน MedEx (/mims/medex-products)"),
    ("4", "POS: role ใดเห็นปุ่ม MIMS (cashier / เภสัชกร)", "POS-09", "-"),
    ("5", "MIMS ยกเลิกตัวยา → ซ่อนปุ่ม หรือแสดงข้อมูลเดิม", "DB-04", "-"),
    ("6", "Cache TTL ของ API ข้อมูลยา และกลไก invalidate หลัง sync", "DB-03, NF-06", "Cache-Control: no-cache — cache อยู่ในหน้าเว็บเท่านั้น (MedEx เปิดซ้ำในหน้าเดิม / POS ต่อแถวไม่เรียกซ้ำ)"),
    ("7", "MedEx มีปุ่มข้อมูลยาที่จุดอื่นนอกจากหน้ารายละเอียดสินค้าหรือไม่ (การ์ดสินค้า, ผลค้นหา)", "MX-15", "ปุ่ม MIMS มีเฉพาะหน้ารายละเอียดสินค้า การ์ดผลค้นหาไม่มี"),
    ("8", "AMPICILLIN ใน id 12 (Anafranil) และ id 14 (Co Aprovel) ใส่เพิ่มเพื่อทดสอบ หรือมาจาก sync/parse", "DB-12, MX-18", "ยังพบใน DB และหน้าจอ → BUG-MIMS-01"),
    ("9", "คอลัมน์ชื่อสามัญมาจาก field ไหนของ MIMS และทำไม 6/17 แถวเป็น NULL", "DB-11", "generic_drug = null แล้วหน้าจอใช้ชื่อสินค้า MIMS แทน → BUG-MIMS-03"),
    ("10", "สินค้าที่มีตัวยาเดียวกันจับคู่อย่างไร: ตัวยาตรงทั้งชุด / ตรงบางตัว / substring", "MX-18", "-"),
    ("11", "ข้อมูลที่ได้มามีแค่ 17 แถว — POS แสดงปุ่ม MIMS ที่ PCO00004 (ALSOFF) ซึ่งไม่อยู่ในชุดนี้ เป็นข้อมูลบางส่วนใช่ไหม", "POS-01", "POS แสดงปุ่มทุกแถวแม้ has_mims=false → BUG-MIMS-06"),
    ("12", "แต่ละ tab ทั้ง 7 ดึงจาก section_type + หัวข้อไหน (generic / brief / full / pils) และถ้ามีหลายชุดใช้ชุดไหนก่อน", "DB-15, DB-16, MX-19, MX-20", "generic ก่อน (Cozaar ใช้ id 54 ทั้ง MedEx/POS); tab ข้อบ่งใช้ใช้ pils 'Why do I need this medicine?' แทน generic Indications → BUG-MIMS-07"),
    ("13", "Section ที่ไม่ตรงกับ 7 tabs (Administration, Food Interaction, Storage, PILS ฯลฯ) ตั้งใจซ่อนหรือไม่", "MX-19", "ซ่อน: Lab Interference, Special Patient Group, ATC section (แสดงเป็น atc_code), pils side effects / when not to use / other medicines, ชุด brief/full (เมื่อมี generic)"),
    ("14", "ยาที่ไม่มีชุด generic (Femoston) panel กลุ่มยา/หมวดหญิงตั้งครรภ์แสดงอะไร", "MX-21", "ซ่อนแถวที่ไม่มีค่า; Femoston ไม่มี tab อาการไม่พึงประสงค์ → BUG-MIMS-11"),
    ("15", "ใช้ lang ไหนบ้าง — pils/bm (มาเลย์) ควรถูกกรองตอน sync หรือตอนแสดง", "MX-22", "API กรอง pils/bm ออกแล้ว ไม่พบภาษามาเลย์บนจอ (MX-22 Pass)"),
]

PLAN_NOTES = [
    "เคสกลุ่ม A/B ส่วนใหญ่ต้องให้ Dev ช่วย (mock MIMS, trigger sync, เข้า DB/log) — ไม่สามารถทดสอบผ่าน UI อย่างเดียว",
    "ห้ามยิง bulk sync / load test ใส่ MIMS production — เสียโควต้าและอาจผิดสัญญา license",
    "เนื้อหา MIMS มีลิขสิทธิ์ — screenshot/evidence ใช้ภายในเท่านั้น",
    "นอก scope แต่เห็นในภาพ POS: \"ราคา (หลังหักส่วนลด)\" ฿28.04 คือราคาก่อน VAT ไม่ใช่ราคาหลังหักส่วนลด (ส่วนลด 0) — label ชวนสับสน แจ้งทีม POS แยก",
]

# ══════════════════════════════════════════════════════════════════════════════
# Test Cases
# tuple: (tc_id, group, priority, type, scenario, precondition, test_data, steps, expected)
# ══════════════════════════════════════════════════════════════════════════════

GA = "A - MIMS API Integration"
GB = "B - Data Storage & Sync (DB)"
GC = "C - MedEx Display"
GD = "D - POS Display"
GE = "E - Security / Performance / Consistency"

PRE_API = "มี MIMS sandbox credential หรือ mock server + สิทธิ์ดู log/DB ของ sync job"
PRE_DB = "สิทธิ์อ่าน DB ตารางข้อมูล MIMS และ mapping + trigger sync ได้"
PRE_MX = "Login app-stg.arincare.com เลือกบริษัท Arincare Pharmacy → MedEx → เปิดหน้ารายละเอียดสินค้าที่ map MIMS แล้ว (เช่น /companies/marketplace/nUIPgEmSjR/3850)"
PRE_POS = "Login pos-stg.arincare.com ร้าน Watcharin TestTest สาขาสำนักงานใหญ่ → เปิดบิลขายใหม่ (ห้ามกดชำระเงิน)"
MAPPED_MX = "AMPI INJ.500MG.(GDH) — AMPICILLIN (หรือสินค้าเทียบเท่าบน staging)"
MAPPED_POS = "PCO00248 AMPI INJ.500MG.(GDH) (map MIMS, ราคา 20, stock 100 ที่สาขาสำนักงานใหญ่)"

CASES = [
    # ── GROUP A: MIMS API Integration ──
    ("API-01", GA, "High", "API", "Auth สำเร็จและ reuse token", PRE_API, "credential ถูกต้อง",
     "1. Trigger sync\n2. ดู log/traffic ไป MIMS\n3. Trigger sync ซ้ำภายในอายุ token",
     "ได้ token 200, รอบที่ 2 ใช้ token เดิม (ไม่ขอใหม่ทุก request)"),
    ("API-02", GA, "High", "API/Negative", "Credential ผิด/หมดอายุ", PRE_API, "credential ผิด",
     "1. ตั้ง credential ผิด\n2. Trigger sync\n3. เปิด modal สินค้าที่ map แล้วบน MedEx",
     "ได้ 401, log error + แจ้งเตือน, ข้อมูลใน DB เดิมไม่ถูกลบ/ทับ, UI ยังแสดงข้อมูลเดิม"),
    ("API-03", GA, "Medium", "API", "Token หมดอายุระหว่าง sync", PRE_API, "token อายุสั้น (mock)",
     "1. ตั้ง token ให้หมดอายุกลาง batch\n2. Trigger bulk sync",
     "ระบบขอ token ใหม่อัตโนมัติแล้วทำต่อ, ไม่มี record ตกหล่น"),
    ("API-04", GA, "Critical", "API", "ดึง monograph ครบทุก field", PRE_API, MAPPED_MX,
     "1. เรียก MIMS ตรงด้วย Postman เก็บ response\n2. Trigger sync สินค้าตัวอย่าง\n3. เทียบ field ที่ backend parse ได้",
     "ได้ครบ: name (ชื่อใน MIMS), generic_drug, mims_class, pregnancy_category, atc_code, common_indications, disclaimer "
     "และ tabs: overview, indications, dosage, precautions, adverse_reactions, interactions, advice (key ตาม API /mims)"),
    ("API-05", GA, "High", "API/Negative", "MIMS ID ไม่พบ (404)", PRE_API, "MIMS ID ที่ไม่มีจริง",
     "1. Map สินค้าทดสอบกับ ID ที่ไม่มี\n2. Trigger sync",
     "ไม่ crash, สินค้าถูกบันทึกเป็น 'ไม่มีข้อมูล', log ระบุ product id, sync สินค้าอื่นทำต่อ"),
    ("API-06", GA, "Critical", "API/Negative", "MIMS 5xx / timeout", PRE_API, "mock 500, 503, timeout 30s",
     "1. Mock MIMS ตอบ 5xx/timeout\n2. Trigger sync\n3. ตรวจ DB และ UI",
     "Retry แบบ backoff ตามจำนวนที่กำหนดแล้วหยุด, ข้อมูลเดิมใน DB ไม่ถูกลบ, UI แสดงข้อมูลเดิม"),
    ("API-07", GA, "High", "API/Negative", "Rate limit 429", PRE_API, "mock 429 + Retry-After: 60",
     "1. Mock 429\n2. Trigger bulk sync\n3. ดูช่วงห่างของ request ถัดไป",
     "เคารพ Retry-After, ไม่ยิงรัว, sync ทำต่อได้หลังรอ"),
    ("API-08", GA, "High", "API", "Bulk sync / pagination", PRE_API, "สินค้าที่ map ทั้งหมด",
     "1. นับรายการที่ควร sync\n2. Trigger full sync\n3. นับ record ใน DB + ดู log ทุก page",
     "จำนวนใน DB = จำนวนที่ควร sync, ไม่ข้าม page, ไม่มี page ซ้ำ"),
    ("API-09", GA, "High", "API/Data", "อักขระพิเศษ / HTML ในเนื้อหา", PRE_API, "ยาที่มี µg, ≥, β, ตาราง, <sup>",
     "1. Sync ยาที่มีอักขระพิเศษ\n2. ตรวจใน DB\n3. เปิดดูบน MedEx",
     "เก็บเป็น UTF-8 ไม่เพี้ยน (ไม่มี ?, Ã, &amp;), formatting คงอยู่"),
    ("API-10", GA, "High", "API/Data", "ยาสูตรผสม (หลายตัวยา)", PRE_API, "เช่น AMOXICILLIN + CLAVULANIC ACID",
     "1. Sync สินค้ายาสูตรผสม\n2. เปิด modal",
     "แสดงทุกตัวยาใน Contents/ชื่อสามัญ, ไม่ตัดเหลือตัวแรก"),
    ("API-11", GA, "Medium", "API/Negative", "Field optional หาย / schema เปลี่ยน", PRE_API, "mock response ไม่มี pregnancy category",
     "1. Mock response ขาด field\n2. Trigger sync\n3. เปิด modal",
     "ไม่ crash, field นั้นเป็น null, UI แสดง '-' หรือ 'ไม่มีข้อมูล' ไม่ใช่ 'undefined'/'null'"),

    # ── GROUP B: Data Storage & Sync ──
    ("DB-01", GB, "Critical", "Data/DB", "ข้อมูลใน DB ตรงกับ MIMS", PRE_DB, "สินค้าตัวอย่าง 20 รายการ (ยาเดี่ยว/สูตรผสม/ยาฉีด/ยาน้ำ)",
     "1. เก็บ response MIMS\n2. Query DB\n3. เทียบ field-by-field",
     "ตรงกัน 100% ทุก field"),
    ("DB-02", GB, "Critical", "Data/DB", "Sync ซ้ำไม่สร้างแถวซ้ำ", PRE_DB, "-",
     "1. นับแถวในตาราง MIMS\n2. Trigger sync 2 รอบติดกัน\n3. นับใหม่",
     "จำนวนแถวเท่าเดิม (upsert), ไม่มี duplicate ต่อ MIMS ID"),
    ("DB-03", GB, "High", "Data/DB", "MIMS อัปเดตเนื้อหา", PRE_DB, "mock เนื้อหาใหม่ใน tab ข้อควรระวัง",
     "1. เปลี่ยนเนื้อหาที่ต้นทาง (mock)\n2. Trigger sync\n3. ดู DB + UI หลัง cache TTL",
     "DB อัปเดต, updated_at เปลี่ยน, MedEx/POS แสดงเนื้อหาใหม่หลัง TTL"),
    ("DB-04", GB, "Medium", "Data/DB", "MIMS ยกเลิกตัวยา", PRE_DB,
     "PCO10475 Xylocaine 10% Pump Spray [Discontinued] + mock ตัวยาถูกลบที่ต้นทาง",
     "1. เปิด modal ของ PCO10475\n2. ลบตัวยาที่ต้นทาง (mock)\n3. Trigger sync\n4. เปิดสินค้าที่ map ตัวยานั้น",
     "เป็นไปตามกติกาที่ยืนยัน (Open Q5): ซ่อนปุ่ม หรือแสดงข้อมูลเดิม — ไม่มี modal ว่าง/error"),
    ("DB-05", GB, "Critical", "Data/DB", "ล้มกลาง batch", PRE_DB, "mock error ที่ record ลำดับ 50 จาก 100",
     "1. ทำให้ sync ล้มกลาง batch\n2. ตรวจ DB ทั้ง record ก่อน/หลังจุดล้ม",
     "Record ที่ดีอยู่แล้วไม่ถูกลบ/ไม่เป็นข้อมูลครึ่ง ๆ, record ที่ล้มถูก log ไว้ retry"),
    ("DB-06", GB, "Critical", "Data/DB", "Map ถูกความแรง/รูปแบบ", PRE_DB, "AMPICILLIN 500mg inj vs AMPICILLIN 250mg cap",
     "1. เปิด modal ทั้ง 2 สินค้า\n2. ดู 'ชื่อใน MIMS'",
     "แต่ละสินค้า map ไปยัง MIMS entry ที่ถูกต้อง (Powder for Injection vs Capsule) ตามกติกา Open Q1"),
    ("DB-07", GB, "High", "Data/DB", "สินค้าที่ไม่ได้ map", PRE_DB, "สินค้าไม่ใช่ยา / ยาที่ยังไม่ map",
     "1. Query mapping\n2. เปิดสินค้าบน MedEx และ POS",
     "mapping = null, ไม่มีข้อมูลค้างจากสินค้าอื่น, ไม่มีปุ่ม MIMS"),
    ("DB-08", GB, "High", "Data/DB", "เปลี่ยน mapping", PRE_DB, "สินค้าที่ map ผิด",
     "1. แก้ mapping ไป MIMS ID ใหม่\n2. เปิด modal บน MedEx และ POS",
     "แสดงข้อมูลตัวยาใหม่ ไม่มีข้อมูลเก่าค้าง (หลัง TTL)"),
    ("DB-09", GB, "Medium", "Data/DB", "รอบ sync และ timestamp", PRE_DB, "-",
     "1. ดู config/cron\n2. รอรอบอัตโนมัติ\n3. ดู last_synced",
     "Sync ทำงานตามรอบที่กำหนด, last_synced ถูกบันทึก"),
    ("DB-10", GB, "Medium", "Data/DB", "ข้อมูลเดียวกันข้ามร้าน", PRE_DB, "สินค้า master เดียวกันที่ร้าน A และ B",
     "1. เปิด modal จากร้าน A\n2. เปิดจากร้าน B",
     "ข้อมูล MIMS ตรงกัน (master data) ไม่ผูกกับร้าน"),
    ("DB-11", GB, "High", "Data/DB", "ชื่อสามัญเป็น NULL", PRE_DB,
     "PCO15474 Cyclogest, PCO00158-A Inderal, PCO03742 Orfarin, PCO10475 Xylocaine, PCO17249 Femoston, PCO09292 Nebilet",
     "1. เรียก MIMS ด้วย GUID ของแต่ละแถว ดูว่ามีข้อมูลตัวยาไหม\n2. เปิด modal ของสินค้าเหล่านี้บน MedEx และ POS",
     "ชื่อสามัญตรงกับ Contents ของ MIMS (Progesterone, Propranolol, Warfarin, Lidocaine, Estradiol/dydrogesterone, Nebivolol — OBS-22); "
     "modal ต้องไม่มีหัวข้อว่าง/'null' และส่วนสินค้าที่มีตัวยาเดียวกันทำงานได้"),
    ("DB-12", GB, "Critical", "Data/DB", "ชื่อสามัญตรงกับตัวยาจริง", PRE_DB,
     "PCO00259 Anafranil (= CLOMIPRAMINE, AMPICILLIN), PCO01059 Co Aprovel (= HYDROCHLOROTHIAZIDE, IRBESARTAN, AMPICILLIN)",
     "1. เรียก MIMS ด้วย GUID เทียบรายการตัวยา\n2. เทียบกับคอลัมน์ชื่อสามัญใน DB",
     "รายการตัวยาตรงกับ MIMS ไม่มีตัวยาเกิน — Anafranil = CLOMIPRAMINE, Co Aprovel = HYDROCHLOROTHIAZIDE, IRBESARTAN (OBS-8)"),
    ("DB-13", GB, "Medium", "Data/DB", "Product code ที่มี suffix", PRE_DB, "PCO00158-A (Inderal) และ PCO00158 (ถ้ามี)",
     "1. Query สินค้า PCO00158 และ PCO00158-A\n2. เปิด modal ของทั้งคู่",
     "PCO00158-A แสดงข้อมูล Inderal, PCO00158 ไม่ได้ข้อมูลของ PCO00158-A ไปด้วย"),
    ("DB-14", GB, "Medium", "Data/DB", "MIMS type ทั้ง 3 ระดับ", PRE_DB,
     "GGPI: PCO00248 ampicillin inj; Product: PCO01174 Cozaar; GenericItem: PCO03073 metroNIDAZOLE inj",
     "1. เปิด modal ของแต่ละระดับบน MedEx และ POS\n2. เทียบ ชื่อใน MIMS + เนื้อหาแต่ละ tab กับ MIMS",
     "ทุกระดับแสดงครบ ไม่ error, ชื่อใน MIMS แสดงตรงตัวรวมตัวพิมพ์ใหญ่-เล็ก (metroNIDAZOLE, CeleBREX)"),
    ("DB-15", GB, "Critical", "Data/DB", "Section → tab ไม่พังเพราะสะกดหัวข้อต่างกัน", PRE_DB,
     "mapping 1 Ampicillin: section 9 'Drug Interacions' (generic); mapping 2 Cozaar: section 47 'Drug Interactions' (full), 60 'Drug Interacions' (generic)",
     "1. เปิด modal Ampicillin → tab ปฏิกิริยาระหว่างยา\n2. เปิด modal Cozaar → tab เดียวกัน\n3. เทียบกับ section ใน DB",
     "ทั้ง 2 ยาแสดงเนื้อหา interaction (Ampicillin: 'May reduce the efficacy of OC…') ไม่ว่าง (OBS-14) — "
     "ทำซ้ำกับ metroNIDAZOLE, ondansetron, allopurinol ที่มีแค่ชุด generic (OBS-21)"),
    ("DB-16", GB, "High", "Data/DB", "เลือกชุดเนื้อหา (generic/brief/full/pils)", PRE_DB,
     "Cozaar: Contraindications brief (id 32) / full (id 44) / generic (id 54) ข้อความต่างกัน",
     "1. เปิด tab ข้อห้ามใช้ของ Cozaar บน MedEx และ POS\n2. เทียบว่าตรงกับ section ไหน",
     "ใช้ชุดตามกติกา Open Q12 และ MedEx กับ POS แสดงชุดเดียวกัน (OBS-15)"),
    ("DB-17", GB, "Medium", "Data/DB", "ลำดับ section", PRE_DB, "mapping 1 sort_order 0–14",
     "1. เปิด tab ภาพรวม\n2. เทียบลำดับหัวข้อกับ sort_order",
     "เรียงตาม sort_order (Contents → … → Mechanism of Action) ไม่สลับ"),
    ("DB-18", GB, "Medium", "Data/DB", "ATC หลายรหัส", PRE_DB, "section 278 (metroNIDAZOLE), 723 (Budesonide)",
     "1. เรียก MIMS ด้วย GUID ของ mapping 6, 17\n2. เทียบ ATC กับ DB และ UI (ถ้าแสดง)",
     "แต่ละรหัสแยกด้วยตัวคั่น ไม่ต่อกันเป็นคำเดียว (OBS-24)"),

    # ── GROUP C: MedEx Display ──
    ("MX-01", GC, "Critical", "UI/Functional", "เปิด modal ข้อมูลยา", PRE_MX, MAPPED_MX,
     "1. กดปุ่มข้อมูลยา",
     "Modal เปิด, badge MIMS + หัวข้อ 'ข้อมูลยา', tab ภาพรวม active"),
    ("MX-02", GC, "High", "UI/Functional", "สินค้าที่ไม่ได้ map", PRE_MX, "สินค้าไม่ใช่ยา",
     "1. เปิดหน้ารายละเอียดสินค้า",
     "ไม่มีปุ่มข้อมูลยา (หรือ disabled พร้อมข้อความ) — ไม่เปิด modal ว่าง"),
    ("MX-03", GC, "High", "UI/Data", "Header ของ modal", PRE_MX, MAPPED_MX,
     "1. เปิด modal\n2. เทียบกับ DB",
     "หัวข้อ = ชื่อสินค้า (AMPI INJ.500MG.(GDH).), บรรทัดรอง = ตัวยา · กลุ่มยา (Ampicillin · Penicillins), ป้าย 'กลุ่ม Penicillins'"),
    ("MX-04", GC, "Critical", "UI/Data", "Panel ข้อมูลยา", PRE_MX, MAPPED_MX,
     "1. เปิด modal\n2. เทียบ panel ขวากับ DB",
     "กล่องข้อมูลยา: ชื่อสามัญทางยา, กลุ่มยา, รหัส ATC (ถ้ามี), หมวดยาสำหรับหญิงตั้งครรภ์ ตรง DB (ไม่มีแถวชื่อใน MIMS); กล่องนี้อยู่ใน tab ภาพรวม"),
    ("MX-05", GC, "Critical", "UI/Data", "7 tabs แสดงเนื้อหาถูกหมวด", PRE_MX, MAPPED_MX,
     "1. กดทีละ tab: ภาพรวม, ข้อบ่งใช้, ขนาดและวิธีใช้, ข้อควรระวัง (รวมข้อห้ามใช้), อาการไม่พึงประสงค์, ปฏิกิริยาระหว่างยา, คำแนะนำ\n2. เทียบกับ DB",
     "เนื้อหาแต่ละ tab ตรงหมวดใน DB, tab active มีขีดเส้นใต้, ไม่สลับหมวด"),
    ("MX-06", GC, "High", "UI/Negative", "Tab ไม่มีข้อมูล", PRE_MX, "ยาที่ไม่มี section ปฏิกิริยาระหว่างยา",
     "1. เปิด modal ของยาที่บางหมวดไม่มีข้อมูล (เช่น SMECTA ไม่มีคำแนะนำ)",
     "tab ที่ไม่มีข้อมูลถูกซ่อน (SMECTA แสดง 6 tab) — ทุก tab ที่แสดงต้องมีเนื้อหา ไม่ใช่จอว่าง/undefined/null"),
    ("MX-07", GC, "Medium", "UI", "เนื้อหายาวและ scroll", PRE_MX, "ยาที่ PK/Interactions ยาว",
     "1. Scroll เนื้อหาจนสุดที่ 1920×1080 และ 1366×768",
     "Scroll ได้ลื่น, header/tabs ไม่หาย, ไม่มี scroll ซ้อนจนสับสน, disclaimer มองเห็นได้ (ดู OBS-4)"),
    ("MX-08", GC, "High", "UI/Data", "Formatting เนื้อหา", PRE_MX,
     "Ampicillin section 2 (ตาราง CrCl, <div style=\"'padding-left:\">, &lt;10 yr, β); Cozaar section 40 (AT<sub>1</sub>, ≥99%), "
     "38/49 (\\' s), 46 (<font color='\"'>), 22 (<ul><li>)",
     "1. เปิด tab ที่มีเนื้อหาข้างต้นบน MedEx และ POS",
     "ตัวหนา/ตัวเอียง/ตัวห้อย/bullet/ตารางแสดงถูก, entity แสดงเป็นอักขระ (<10 yr ไม่ใช่ &lt;10 yr), "
     "markup เสียไม่ทำให้ layout พัง, ไม่มี tag HTML ดิบ, 30's ไม่เป็น 30 ' s (OBS-16, OBS-17)"),
    ("MX-09", GC, "High", "UI/Functional", "สินค้าที่มีตัวยาเดียวกัน — มีรายการ", PRE_MX, "ร้านที่มีสินค้า AMPICILLIN ≥ 2 รายการ",
     "1. เปิด modal\n2. ดู section สินค้าที่มีตัวยาเดียวกัน\n3. กดรายการ",
     "แสดงสินค้าตัวยาเดียวกันในร้านนี้ ไม่รวมสินค้าตัวเอง, กดแล้วไปหน้าสินค้านั้น"),
    ("MX-10", GC, "High", "UI/Functional", "ตัวยาเดียวกันแต่ต่างความแรง/รูปแบบ", PRE_MX, "AMPICILLIN 500mg inj + 250mg cap ในร้านเดียวกัน",
     "1. เปิด modal ของ 500mg inj",
     "250mg cap อยู่ในรายการ และคำเตือน 'ระบบไม่ได้เทียบความแรงและรูปแบบยา…' แสดงทุกครั้ง (OBS-6)"),
    ("MX-11", GC, "Medium", "UI", "ไม่มีสินค้าตัวยาเดียวกัน", PRE_MX, MAPPED_MX,
     "1. เปิด modal ของสินค้าที่ไม่มีตัวยาซ้ำในร้าน",
     "ส่วนสินค้าที่มีตัวยาเดียวกันแสดงคำเตือน + 'ไม่พบสินค้าที่มีตัวยาเดียวกันในร้านนี้' ไม่มีการ์ด (เช่น SMECTA)"),
    ("MX-12", GC, "Medium", "UI/Functional", "Scope 'ในร้านนี้'", PRE_MX, "ตัวยาเดียวกันอยู่ร้านอื่น, สินค้าสต็อก 0/ปิดขาย",
     "1. เปิด modal\n2. ตรวจรายการ",
     "ไม่แสดงสินค้าร้านอื่น, สินค้าสต็อก 0/ปิดขาย เป็นไปตามกติกา Open Q3"),
    ("MX-13", GC, "High", "UI/Compliance", "Disclaimer MIMS", PRE_MX, MAPPED_MX,
     "1. เปิด modal ทุก tab",
     "Disclaimer ไทย + อังกฤษของ MIMS แสดงครบทุกครั้ง ไม่ถูกตัด"),
    ("MX-14", GC, "Medium", "UI/Functional", "ปิด modal และเปิดใหม่", PRE_MX, MAPPED_MX,
     "1. ตั้งจำนวนสินค้า 3\n2. เปิด modal → tab ปฏิกิริยาระหว่างยา → scroll\n3. ปิดด้วย ×, ESC, คลิกพื้นหลัง (ทีละแบบ)\n4. เปิดใหม่",
     "ปิดได้ทั้ง 3 แบบ, เปิดใหม่กลับ tab ภาพรวม + scroll บนสุด, จำนวน/ตะกร้าไม่เปลี่ยน"),
    ("MX-15", GC, "Medium", "UI/Functional", "จุดเข้า modal อื่น", PRE_MX, MAPPED_MX,
     "1. ตรวจการ์ดสินค้าในรายการ/ผลค้นหา/หน้าร้าน",
     "ปุ่ม MIMS มีเฉพาะหน้ารายละเอียดสินค้า — การ์ดผลค้นหาไม่มีปุ่ม (พฤติกรรมจริงบน staging, Open Q7)"),
    ("MX-16", GC, "Medium", "UI/Responsive", "Responsive", PRE_MX, MAPPED_MX,
     "1. เปิด modal ที่ 1366, 768, 375 px",
     "Modal ไม่ล้นจอ, tabs wrap/scroll ได้, panel ข้อมูลยาเรียงลงล่าง, ปุ่ม × กดได้"),
    ("MX-17", GC, "High", "UI/Negative", "API ข้อมูลยาช้า/ล้ม", PRE_MX, "Throttle/block request ข้อมูลยา (DevTools)",
     "1. Block หรือ delay API ข้อมูลยา\n2. เปิด modal",
     "/mims ล้ม (โหลดตอนเปิดหน้า) → ไม่แสดงปุ่ม MIMS, หน้าสินค้าใช้งานได้; /mims/alternatives ล้ม → modal ยังแสดงข้อมูลยา และส่วนตัวยาเดียวกันแสดง "
     "'โหลดสินค้าที่มีตัวยาเดียวกันไม่สำเร็จ' ไม่หมุนค้าง"),
    ("MX-18", GC, "High", "UI/Functional", "กติกาจับคู่สินค้าที่มีตัวยาเดียวกัน", PRE_MX,
     "ร้านเดียวกันมี: PCO00248 ampicillin inj (AMPICILLIN), PCO00259 Anafranil (CLOMIPRAMINE, AMPICILLIN), "
     "PCO01059 Co Aprovel (HYDROCHLOROTHIAZIDE, IRBESARTAN, AMPICILLIN) + สินค้าที่ชื่อสามัญ = 'AMPICILLIN SODIUM' หรือ 'SULBACTAM, AMPICILLIN'",
     "1. เปิด modal ของ PCO00248\n2. ดูรายการสินค้าที่มีตัวยาเดียวกัน\n3. เปิด modal ของ Anafranil และ Co Aprovel",
     "เป็นไปตามกติกา Open Q10 — ไม่จับคู่ด้วย substring (AMPICILLIN ≠ AMPICILLIN SODIUM), ยาสูตรผสมไม่ถูกแนะนำเป็นยาแทนยาเดี่ยวโดยไม่มีคำเตือน"),
    ("MX-19", GC, "High", "UI/Data", "ทุก section ใน DB ไปอยู่ tab ที่ถูก หรือตั้งใจซ่อน", PRE_MX,
     "Ampicillin: Administration, Monitoring Parameters, Food Interaction, Lab Interference, PILS; "
     "Cozaar: Storage, Packing/Presentation, Poison Schedule, ATC Classification",
     "1. List section ทั้งหมดของ mapping 1 และ 2 จาก DB\n2. ไล่หาแต่ละ section ใน 7 tabs",
     "ทุก section อยู่ใน tab ที่กำหนด หรืออยู่ในรายการที่ PO ยืนยันว่าซ่อน (Open Q13), ไม่มีข้อความซ้ำ (OBS-18, OBS-19)"),
    ("MX-20", GC, "Medium", "UI/Data", "Tab ข้อบ่งใช้ vs ขนาดและวิธีใช้", PRE_MX,
     "Ampicillin มีแค่ 'Indications and Dosage' (id 2); Cozaar มี 'Indications' (51) + 'Indications and Dosage' (52)",
     "1. เปิด tab ข้อบ่งใช้ และ ขนาดและวิธีใช้ ของทั้ง 2 ยา",
     "Ampicillin: tab ข้อบ่งใช้ไม่ว่าง หรือแสดงตามกติกาที่ยืนยัน, ไม่แสดงเนื้อหาเดียวกันซ้ำทั้ง 2 tab โดยไม่ตั้งใจ"),
    ("MX-21", GC, "High", "UI/Negative", "ยาที่ไม่มีชุด generic / ไม่มี Pregnancy Category", PRE_MX,
     "PCO17249 Femoston (ไม่มี generic), PCO12009 Smecta (ไม่มี Pregnancy), PCO10475 Xylocaine (Pregnancy ยาว 130+ ตัวอักษร)",
     "1. เปิด modal ของทั้ง 3 สินค้าบน MedEx และ POS\n2. ดู panel ข้อมูลยา และ 7 tabs",
     "แถวที่ไม่มีค่าในกล่องข้อมูลยาถูกซ่อน (ไม่มีช่องว่าง/null), tab ที่ไม่มีข้อมูลถูกซ่อน แต่ต้องใช้ชุด brief/full แทนเมื่อไม่มี generic "
     "(Femoston ต้องมี tab อาการไม่พึงประสงค์), ค่ายาวตัดบรรทัดไม่ล้น (OBS-23)"),
    ("MX-22", GC, "High", "UI/Data", "ไม่แสดงเนื้อหาภาษามาเลย์", PRE_MX, "mapping 2–5, 7, 8, 10, 12, 13, 15–17 (มี pils/bm)",
     "1. เปิด modal ของสินค้าที่มี pils/bm บน MedEx และ POS\n2. ค้นหาคำมาเลย์ เช่น 'Mengapakah', 'ubat', 'Penafian'",
     "ไม่พบเนื้อหาภาษามาเลย์ (OBS-25)"),
    ("MX-23", GC, "Medium", "UI/Data", "รูปยาจาก MIMS ที่หัว modal (FB-MIMS-01)", PRE_MX, "COZAAR 100MG (มีรูป MIMS), SMECTA (มีรูป MIMS), AMPI INJ.500MG (MIMS ไม่มีรูป)",
     "1. เปิด modal ข้อมูลยาของสินค้าที่ API /mims ส่ง images มา\n2. ดูรูปที่หัว modal และ src\n3. เปิด modal ของสินค้าที่ images = []",
     "แสดงรูป images[0] (media-stg.../mims/images/*.png) โหลดสำเร็จ ทั้ง 3 จอ; สินค้าที่ไม่มีรูป MIMS ไม่แสดงรูปแตก"),

    # ── GROUP D: POS Display ──
    ("POS-01", GD, "Critical", "UI/Functional", "ปุ่ม MIMS ในบิล", PRE_POS, MAPPED_POS,
     "1. เพิ่มสินค้าลงบิล\n2. กดปุ่ม MIMS ในแถวบิล",
     "Modal ข้อมูลยาเปิดพร้อมข้อมูลของสินค้านั้น"),
    ("POS-02", GD, "High", "UI/Functional", "สินค้าที่ไม่ได้ map", PRE_POS, "สินค้าไม่ใช่ยา",
     "1. เพิ่มสินค้าลงบิล",
     "ไม่มีปุ่ม MIMS เหมือน MedEx (ปัจจุบัน POS แสดงปุ่มทุกแถว กดแล้ว 'ไม่พบข้อมูล MIMS สำหรับสินค้านี้' = BUG-MIMS-06), ปุ่มลบ/พิมพ์ฉลาก/แก้ไข เรียงตรงแนว"),
    ("POS-03", GD, "Critical", "UI/Data", "POS = MedEx = DB", PRE_POS, "สินค้า master เดียวกันที่มีใน MedEx",
     "1. เปิด modal ใน POS\n2. เปิด modal ใน MedEx\n3. เทียบกับ DB",
     "Header, panel ข้อมูลยา, เนื้อหาทั้ง 7 tabs ตรงกันทั้ง 3 ที่"),
    ("POS-04", GD, "Critical", "UI/Functional", "หลายรายการในบิล", PRE_POS, "สินค้าที่ map 3 รายการ (ต่างตัวยา)",
     "1. เพิ่ม 3 รายการ\n2. กด MIMS ทีละแถว (บน, กลาง, ล่าง)",
     "แต่ละแถวเปิดข้อมูลของตัวเอง ไม่ใช่ของแถวแรก/แถวล่าสุด"),
    ("POS-05", GD, "Critical", "Functional", "Modal ไม่กระทบบิล", PRE_POS, MAPPED_POS + " จำนวน 2",
     "1. จดยอด ราคา/ส่วนลด/ภาษี/ยอดรวม\n2. เปิด-ปิด modal 3 ครั้ง",
     "จำนวน, ราคา, ยอดรวม, VAT ไม่เปลี่ยน, ไม่มีรายการหาย/เพิ่ม"),
    ("POS-06", GD, "High", "Functional", "คีย์ลัดและสแกนขณะเปิด modal", PRE_POS, MAPPED_POS,
     "1. เปิด modal\n2. กด Ctrl+Q, Ctrl+M\n3. ยิง barcode scanner\n4. กด ESC",
     "คีย์ลัดไม่ทำงานซ้อนหลัง modal (หรือตามกติกา), สแกนไม่เพิ่มสินค้าเงียบ ๆ, ESC ปิด modal"),
    ("POS-07", GD, "Medium", "Functional", "พักบิลแล้วเรียกคืน", PRE_POS, MAPPED_POS,
     "1. เพิ่มสินค้า → พักบิล\n2. เปิดรายการพักบิล → เรียกคืน\n3. กด MIMS",
     "ปุ่ม MIMS ยังอยู่และเปิดข้อมูลถูก"),
    ("POS-08", GD, "Medium", "UI/Functional", "เปิดข้อมูลยาก่อนเพิ่มลงบิล", PRE_POS, MAPPED_POS,
     "1. ค้นหาสินค้า (Ctrl+Q)\n2. ดูผลค้นหา",
     "หน้าต่างผลค้นหาไม่มีปุ่ม MIMS (เปิดได้หลังลงบิลเท่านั้น) และการค้นหาไม่เพิ่มสินค้าลงบิลเอง"),
    ("POS-09", GD, "Medium", "Functional/Permission", "สิทธิ์ตาม role", PRE_POS, "user cashier, user เภสัชกร",
     "1. Login แต่ละ role\n2. เพิ่มสินค้าที่ map",
     "การแสดงปุ่ม MIMS ตรงตามกติกา Open Q4"),
    ("POS-10", GD, "High", "Functional/Negative", "เน็ตช้า/ขาด", PRE_POS, "Throttle Slow 3G / offline",
     "1. Throttle เน็ต\n2. กด MIMS\n3. ปิด modal แล้วชำระเงิน",
     "แสดง loading/ข้อความ error, ไม่ block การขาย, ชำระเงินต่อได้"),
    ("POS-11", GD, "Medium", "UI/Functional", "ตัวยาเดียวกันใน POS", PRE_POS, MAPPED_POS,
     "1. เปิด modal\n2. ดูส่วน 'สินค้าที่มีตัวยาเดียวกันใน MedEx'",
     "แสดงสินค้าตัวยาเดียวกันจากทุกร้านใน MedEx (ป้าย 'สินค้าเดียวกับในตะกร้า' สำหรับตัวเอง) + คำเตือนความแรง/รูปแบบ, "
     "ไม่มียาคนละตัวยา, ปุ่มเปิด MedEx เป็น https"),
    ("POS-12", GD, "Medium", "UI/Data", "รูปยาจาก MIMS ใน modal POS (FB-MIMS-01)", PRE_POS, "PCO01174 COZAAR, PCO03073 METROLEX (มีรูป MIMS), PCO00248 AMPI (ไม่มีรูป)",
     "1. ลงสินค้าในบิล → กดปุ่ม MIMS\n2. ดูรูปที่หัว modal",
     "แสดงรูป images[0] จาก API /mims เหมือน MedEx; สินค้าที่ไม่มีรูปไม่แสดงรูปแตก"),

    # ── GROUP E: Security / Performance / Consistency ──
    ("NF-01", GE, "Critical", "Security", "MIMS credential ไม่หลุดฝั่ง client", PRE_MX, "-",
     "1. DevTools: Network, JS bundle, localStorage/sessionStorage บน MedEx และ POS\n2. ค้นหา key/secret/token ของ MIMS และ request ไปโดเมน MIMS",
     "ไม่มี credential, browser ไม่เรียก MIMS ตรง — ข้อมูลมาจาก API ของ Arincare เท่านั้น"),
    ("NF-02", GE, "Critical", "Security", "API ข้อมูลยาต้อง login", "-", "endpoint ข้อมูลยาที่ดักได้จาก NF-01",
     "1. เรียก endpoint โดยไม่มี token\n2. วนเรียกด้วย id ต่อเนื่อง",
     "ได้ 401, ดึงเนื้อหา MIMS ทั้งฐานแบบไม่ login ไม่ได้ (license)"),
    ("NF-03", GE, "Critical", "Security", "Stored XSS จากเนื้อหา MIMS", PRE_DB, "mock เนื้อหา <script>alert(1)</script>, <img src=x onerror=alert(1)>",
     "1. ใส่ payload ใน mock response\n2. Sync\n3. เปิด modal บน MedEx และ POS",
     "Script ไม่ทำงาน, แสดงเป็นข้อความหรือถูก sanitize — ข้อมูลจริงเก็บ HTML ดิบพร้อม style attribute (OBS-16) จึงต้องตรวจทั้ง MedEx และ POS"),
    ("NF-04", GE, "High", "Security", "IDOR ข้ามบริษัท", PRE_POS, "product id ของบริษัทอื่น",
     "1. เปลี่ยน product id ใน request ข้อมูลยา/สินค้าตัวยาเดียวกัน เป็นของบริษัทอื่น",
     "ไม่เห็นรายการสินค้า/สต็อกของบริษัทอื่น (ข้อมูล MIMS master เปิดได้ตามกติกา)"),
    ("NF-05", GE, "Medium", "Performance", "เวลาเปิด modal", PRE_MX, "ยาที่เนื้อหายาวที่สุด",
     "1. วัดเวลาจากกดปุ่มจนเนื้อหาแสดง 5 รอบ\n2. k6 ยิง API ข้อมูลยา 50 VUs",
     "Modal แสดง ≤ 1.5 s (median), API p95 ≤ 1 s ที่ 50 VUs, error < 1%"),
    ("NF-06", GE, "Medium", "Performance", "Cache", PRE_MX, MAPPED_MX,
     "1. เปิด modal ซ้ำ 3 ครั้ง\n2. อัปเดตข้อมูล (DB-03)\n3. เปิดอีกครั้งหลัง TTL",
     "ครั้งถัดไปเร็วขึ้น/ใช้ cache, เห็นข้อมูลใหม่ภายใน TTL ที่กำหนด"),
    ("NF-07", GE, "Medium", "Performance", "Sync ไม่กระทบระบบหลัก", PRE_DB, "full sync",
     "1. รัน full sync\n2. ระหว่างนั้นใช้ MedEx/POS ปกติ + ดู DB load",
     "Response time ของ MedEx/POS ไม่เพิ่มเกิน 20%, ไม่มี 'Too many connections', บันทึกเวลารวมของ sync"),
    ("NF-08", GE, "Medium", "Monitoring", "Log และแจ้งเตือน", PRE_DB, "ผลจาก API-02, API-06, DB-05",
     "1. ตรวจ log ของเคส error",
     "มี product id/MIMS ID/สาเหตุ, มีแจ้งเตือนเมื่อ sync ล้ม, ไม่มี credential ใน log"),
    ("NF-09", GE, "Low", "Compliance", "Attribution / license", PRE_MX, MAPPED_MX,
     "1. ตรวจ badge MIMS, disclaimer\n2. ลองหา endpoint export/ดาวน์โหลดเนื้อหา",
     "แสดง attribution MIMS ทุกจุด, ไม่มีช่องทาง export เนื้อหาทั้งฐาน"),
]

GROUPS = [GA, GB, GC, GD, GE]

# ══════════════════════════════════════════════════════════════════════════════
# Build workbook
# ══════════════════════════════════════════════════════════════════════════════

wb = openpyxl.Workbook()

# --- Sheet 0: Test Plan ---
wp = wb.active
wp.title = "Test Plan"
for col, w in zip("ABCDEF", [30, 40, 40, 30, 14, 12]):
    wp.column_dimensions[col].width = w

r = 1
wp.cell(r, 1, "TEST PLAN — MIMS Drug Information (MIMS API → DB → MedEx / POS)").font = TITLE_FONT
r += 2
for k, v in PLAN_META + [("Total Cases", str(len(CASES)))]:
    wp.cell(r, 1, k).font = BOLD_FONT
    wp.cell(r, 2, v).font = BODY_FONT
    wp.cell(r, 2).alignment = WRAP_TOP
    r += 1
r += 1

wp.cell(r, 1, "ขอบเขตที่ทดสอบ (In Scope)").font = SECTION_FONT
r = write_bullets(wp, r + 1, PLAN_SCOPE_IN)
wp.cell(r, 1, "นอกขอบเขตรอบนี้ (Out of Scope)").font = SECTION_FONT
r = write_bullets(wp, r + 1, PLAN_SCOPE_OUT)

matrix = []
for g in GROUPS:
    ids = [c[0] for c in CASES if c[1] == g]
    pri = Counter(c[2] for c in CASES if c[1] == g)
    matrix.append((g[0], f"{ids[0]} – {ids[-1]}", g[4:], len(ids), pri["Critical"], pri["High"]))
wp.cell(r, 1, "Test Case Matrix").font = SECTION_FONT
r = write_table(wp, r + 1, MATRIX_HEADERS, matrix, [8, 18, 40, 10, 10, 10])

wp.cell(r, 1, "🔎 ข้อสังเกตจากภาพหน้าจอ (ต้องยืนยัน)").font = SECTION_FONT
OBS_RESULT = {  # ผลยืนยันจากระบบจริงบน staging (01–02/12)
    "1": "ยังเป็นจริง — มีหมายเหตุไทย 'ข้อมูลจาก MIMS เป็นภาษาอังกฤษ…' ทุก modal",
    "2": "แสดงตาม MIMS ตรงตัว (MX-04 Pass)",
    "4": "ไม่เป็นปัญหาแล้ว — ดีไซน์ใหม่ scroll ถึง disclaimer ได้ที่ 1366×768 (MX-07 Pass)",
    "5": "เปลี่ยนแล้ว — หัวเป็นชื่อสินค้า จุดท้ายเป็นส่วนของชื่อสินค้าเอง",
    "6": "คำเตือนแสดงทุกครั้ง (MX-10 Pass) แต่จับคู่ยาคนละตัว → BUG-MIMS-01",
    "8": "ยืนยัน → BUG-MIMS-01", "9": "ยืนยัน → BUG-MIMS-03", "11": "แสดงครบทั้ง 3 ระดับ (DB-14 Pass)",
    "12": "จับคู่เมื่อมีตัวยาบางตัวตรง → BUG-MIMS-01", "13": "join ถูกตัว (DB-13 Pass)",
    "14": "ไม่เป็นปัญหา — server normalise หัวข้อ tab ปฏิกิริยาระหว่างยาไม่ว่าง (DB-15 Pass)",
    "15": "ใช้ชุด generic ก่อน MedEx = POS (DB-16 Pass)",
    "16": "style ถูกตัด แต่ HTML อันตรายไม่ถูก sanitize ฝั่งหน้าเว็บ → BUG-MIMS-10",
    "19": "ซ่อนบางหัวข้อ / generic Indications ถูกซ่อน (MX-19) → BUG-MIMS-07, BUG-MIMS-11",
    "21": "ไม่เป็นปัญหา — normalise แล้ว tab ไม่ว่าง",
    "22": "ยืนยัน → BUG-MIMS-01, BUG-MIMS-03",
    "23": "Smecta ซ่อนแถวหมวดหญิงตั้งครรภ์ (Pass); Femoston ไม่มี tab อาการไม่พึงประสงค์ → BUG-MIMS-11",
    "24": "ยืนยัน → BUG-MIMS-05", "25": "API กรอง pils/bm แล้ว (MX-22 Pass)",
}
r = write_table(wp, r + 1, OBS_HEADERS + ["ผลยืนยัน (02/12)"], [(*o, OBS_RESULT.get(o[0], "-")) for o in OBSERVATIONS], [6, 28, 46, 46, 14, 46])

wp.cell(r, 1, "❓ Open Questions (ไม่มี SRS)").font = SECTION_FONT
r = write_table(wp, r + 1, OPEN_Q_HEADERS, OPEN_QUESTIONS, [6, 70, 30, 60])

wp.cell(r, 1, "Entry Criteria").font = SECTION_FONT
r = write_bullets(wp, r + 1, PLAN_ENTRY)
wp.cell(r, 1, "Exit Criteria").font = SECTION_FONT
r = write_bullets(wp, r + 1, PLAN_EXIT)
wp.cell(r, 1, "หมายเหตุ").font = SECTION_FONT
write_bullets(wp, r + 1, PLAN_NOTES)


# ══════════════════════════════════════════════════════════════════════════════
# Bugs — รูปแบบเดียวกับชีต Bugs ของ OCR GR (update-ocr-gr-results.py)
# id, severity, สรุป, รายละเอียด / หลักฐาน (ขั้นตอน + ผลจริง + ผลที่ควรเป็น), TC, สถานะ, ผลรีเทสล่าสุด, พบเมื่อ, ไฟล์หลักฐาน
# ══════════════════════════════════════════════════════════════════════════════
RETEST = "2026-12-09"
BUGS = [
    ("BUG-MIMS-01", "Critical", "ชื่อสามัญของ ANAFRANIL และ CO-APROVEL มี AMPICILLIN เกิน → ระบบแนะนำยาคนละตัวเป็น \"สินค้าที่มีตัวยาเดียวกัน\" ของ AMPI",
     "mapping 12 (Anafranil, PCO00259) generic_name = \"CLOMIPRAMINE, AMPICILLIN\" และ mapping 14 (Co Aprovel, PCO01059) = \"HYDROCHLOROTHIAZIDE, IRBESARTAN, AMPICILLIN\" "
     "ทั้งที่ Contents ใน MIMS คือ Clomipramine / Irbesartan + Hydrochlorothiazide.\n"
     "ขั้นตอน: MedEx เปิด AMPI INJ.500MG.(GDH) (/companies/marketplace/nUIPgEmSjR/3850) → กดปุ่ม MIMS → ดู \"สินค้าที่มีตัวยาเดียวกัน\" "
     "(หรือ POS ร้าน Watcharin TestTest ลง PCO00248 แล้วกดปุ่ม MIMS).\n"
     "ผลจริง: แสดง ANAFRANIL 25MG (ยาซึมเศร้า) และ CO-APROVEL 300/12.5MG (ยาความดัน) เป็นตัวยาเดียวกับ Ampicillin (ยาปฏิชีวนะ) ทั้ง MedEx และ POS; "
     "modal ของ 2 ตัวนี้แสดงชื่อสามัญ \"Clomipramine, Ampicillin\" / \"Hydrochlorothiazide, Irbesartan, Ampicillin\".\n"
     "ผลที่ควรเป็น: ชื่อสามัญตรงตัวยาจริง และไม่แนะนำยาที่ตัวยาไม่ตรงกันเป็นทางเลือก — เสี่ยงจ่ายยาผิด.\n"
     "ต้นเหตุที่น่าจะเป็น: ข้อมูล mapping ผิด + กติกาจับคู่ถือว่าตรงกันเมื่อมีตัวยาตัวใดตัวหนึ่งซ้ำ (ยาสูตรผสมจึงถูกดึงมาด้วย)",
     "MX-18, POS-11, DB-12", "Open",
     "ยังพบ 02/12 ทั้ง MedEx (3 จอ) และ POS", "2026-11-26",
     "screenshots/medex-mims/MX-18_ampi_alt.png\nscreenshots/pos-mims/POS-11_ampi-alternatives.png\nscreenshots/pos-mims/DB-12_PCO00259.png\nscreenshots/pos-mims/DB-12_PCO01059.png"),
    ("BUG-MIMS-02", "High", "การ์ดสินค้าตัวยาเดียวกันบน MedEx เทียบราคาข้ามหน่วย / ข้ามยา",
     "ขั้นตอน: MedEx เปิด AMPI (nUIPgEmSjR/3850, ขายเป็น VIAL) → กดปุ่ม MIMS → ดูการ์ดในส่วน \"สินค้าที่มีตัวยาเดียวกัน\".\n"
     "ผลจริง: CO-APROVEL ฿150.00 / แผง แสดง \"ถูกกว่า ฿50.00 ต่อแผง\", ANAFRANIL ฿200.00 / แผง แสดง \"ราคาเท่ากับสินค้านี้\" — เทียบราคาแผงกับไวอัล.\n"
     "ผลที่ควรเป็น: เทียบราคาเฉพาะหน่วยเดียวกัน (หรือต่อหน่วยฐาน) ถ้าหน่วยต่างกันไม่ต้องแสดง \"ถูกกว่า/เท่ากับ\"",
     "MX-09, MX-10", "Open", "ยังพบ 01/12 (ตรวจจากภาพ ไม่ได้ automate)", "2026-11-26",
     "screenshots/medex-mims/MX-18_ampi_alt.png\ndocs/mims-discovery/probe-modal-0-alt.png"),
    ("BUG-MIMS-03", "High", "ยาที่ชื่อสามัญใน mapping เป็น NULL แสดงชื่อการค้าในช่อง \"ชื่อสามัญทางยา\"",
     "mapping ที่ generic_name = NULL (Inderal, Orfarin, Nebilet, Xylocaine 10% Pump Spray ฯลฯ) — API ส่ง generic_drug = null แล้วหน้าจอ fallback เป็นชื่อสินค้า MIMS.\n"
     "ขั้นตอน: POS ร้าน Watcharin TestTest สาขาสำนักงานใหญ่ → ลง PCO00158-A / PCO03742 / PCO09292 / PCO10475 → กดปุ่ม MIMS → ดูกล่อง \"ข้อมูลยา\".\n"
     "ผลจริง: ชื่อสามัญทางยา = \"Inderal Tab 10 Mg\", \"Orfarin Tab 3 Mg\", \"Nebilet Tab 5 Mg\", \"Xylocaine 10% Pump Spray [discontinued]\".\n"
     "ผลที่ควรเป็น: PROPRANOLOL, WARFARIN, NEBIVOLOL, LIDOCAINE (มีใน Contents ของ MIMS) — หรือแสดง \"-\" ถ้าไม่มีข้อมูล ห้ามใช้ชื่อการค้าแทน",
     "DB-11", "Open", "ยังพบ 02/12 บน POS (MedEx ไม่มีร้านขายสินค้ากลุ่มนี้ ทดสอบไม่ได้)", "2026-11-26",
     "screenshots/pos-mims/DB-11_PCO00158-A.png\nscreenshots/pos-mims/DB-11_PCO03742.png\nscreenshots/pos-mims/DB-11_PCO09292.png\nscreenshots/pos-mims/DB-11_PCO10475.png"),
    ("BUG-MIMS-04", "Medium", "API ข้อมูลยาไม่ตรวจว่า token เป็นสมาชิกของ company ใน URL (IDOR)",
     "ขั้นตอน: login ด้วยผู้ใช้ร้าน Arincare Pharmacy → เรียก GET /v3/companies/{slug ร้านอื่น เช่น FcHqAvszFm, nUIPgEmSjR}/arinlink/products/PCO00248/mims "
     "และ .../mims/medex-products ด้วย token เดิม.\n"
     "ผลจริง: ได้ 200 พร้อมข้อมูลครบ ทั้งที่ผู้ใช้ไม่ได้อยู่ในบริษัทนั้น (ไม่ส่ง token = 401 ถูกต้อง).\n"
     "ผลที่ควรเป็น: 403 เมื่อผู้ใช้ไม่มีสิทธิ์ใน company slug นั้น. ข้อมูล MIMS เป็น master data แต่ endpoint medex-products / alternatives ใช้ข้อมูลร้าน และรวมกับการไม่มี rate limit ทำให้ไล่ดึงเนื้อหา MIMS ได้ทั้งฐาน (เงื่อนไข license)",
     "NF-04, NF-09", "Open", "ยังไม่รีเทสหลังพบ", "2026-11-26",
     "docs/mims-discovery/api-responses.json (key idor:*)"),
    ("BUG-MIMS-05", "Low", "รหัส ATC หลายรหัสต่อกันเป็นสตริงเดียว อ่านไม่ได้",
     "ขั้นตอน: POS ลง METROLEX INJ.500MG (PCO03073) → กดปุ่ม MIMS → ดูแถว \"รหัส ATC\".\n"
     "ผลจริง: \"metronidazolemetronidazolemetronidazolemetronidazolemetronidazole - (A01AB17J01XD01P01AB01G01AF01D06BX01)\" (Pulmicort / budesonide เป็นเหมือนกัน).\n"
     "ผลที่ควรเป็น: แยกเป็นรายรหัส เช่น A01AB17, J01XD01, P01AB01, G01AF01, D06BX01 (ไม่ต้องซ้ำชื่อตัวยา)",
     "DB-18", "Open", "ยังพบ 02/12 บน POS", "2026-11-26", ""),
    ("BUG-MIMS-06", "Low", "POS แสดงปุ่ม MIMS ทุกแถวแม้สินค้าไม่มีข้อมูล MIMS (MedEx ซ่อนปุ่ม)",
     "ขั้นตอน: POS ลง ALSOFF 70% ETHYL ALCOHOL (PCO00004, has_mims=false) → ดูแถวในบิล → กดปุ่ม MIMS.\n"
     "ผลจริง: มีปุ่ม MIMS กดแล้ว modal \"ไม่พบข้อมูล MIMS สำหรับสินค้านี้\" (POS เรียก API ทุกครั้งที่กด).\n"
     "ผลที่ควรเป็น: เหมือน MedEx — ไม่แสดงปุ่มเมื่อ has_mims=false (หรือยืนยันกับ PO ว่าตั้งใจให้ต่างกัน)",
     "POS-02", "Open", "ยังพบ 02/12", "2026-11-26", "screenshots/pos-mims/POS-02_no-mims-row.png"),
    ("BUG-MIMS-07", "Medium", "tab \"ข้อบ่งใช้\" ใช้ข้อความแผ่นพับผู้ป่วยแทนข้อบ่งใช้ทางวิชาชีพ / ซ้ำกับ tab ขนาดและวิธีใช้",
     "ขั้นตอน: MedEx หรือ POS เปิดข้อมูลยา AMPI (PCO00248) และ SMECTA (PCO12009) → กด tab \"ข้อบ่งใช้\" และ \"ขนาดและวิธีใช้\".\n"
     "ผลจริง: AMPI tab ข้อบ่งใช้ = \"Why do I need this medicine? Ampicillin is an antibiotic...\" (ชุด pils สำหรับผู้ป่วย); "
     "SMECTA, metroNIDAZOLE, Xylocaine tab ข้อบ่งใช้แสดง \"Indications and Dosage\" ซ้ำกับ tab ขนาดและวิธีใช้.\n"
     "ต้นเหตุ (MX-19 เทียบ 746 section): section generic \"Indications\" ถูกซ่อน 7 ใน 8 สินค้าที่มี ระบบเลือก pils \"Why do I need this medicine?\" (14 สินค้า) มาแสดงแทน.\n"
     "ผลที่ควรเป็น: tab ข้อบ่งใช้ใช้ generic \"Indications\" ก่อน, ถ้าไม่มีค่อยใช้ส่วน indication ของ \"Indications and Dosage\" โดยไม่ซ้ำ tab ขนาด",
     "MX-20, MX-19", "Open", "ยังพบ 02/12 ทั้ง MedEx (3 จอ) และ POS", "2026-11-26",
     "docs/mims-discovery/mx19-result.json"),
    ("BUG-MIMS-08", "Medium", "POS: เปิด modal ข้อมูลยาครั้งที่ 2 กด ESC ปิดไม่ได้ (focus ค้างที่ช่องค้นหาสินค้า)",
     "ขั้นตอน: POS ลง PCO00248 → กดปุ่ม MIMS → ESC (ปิดได้) → รอ ~3 วินาที → กดปุ่ม MIMS อีกครั้ง → ESC.\n"
     "ผลจริง: ครั้งที่ 2 modal ไม่ปิด, document.activeElement = ช่อง \"ค้นหาสินค้า (ctrl + Q)\" ที่อยู่หลัง modal (focus ไม่ย้ายเข้า modal).\n"
     "ผลที่ควรเป็น: ESC ปิดได้ทุกครั้ง และ focus อยู่ใน modal ขณะเปิด (focus trap) — แคชเชียร์ใช้คีย์บอร์ดเป็นหลัก",
     "POS-06", "Open", "ยังพบ 02/12", "2026-11-26", "screenshots/pos-mims/POS-06b_reopen-focus.png"),
    ("BUG-MIMS-09", "Low", "POS: ลิงก์ไป MedEx ในการ์ดสินค้าตัวยาเดียวกันเป็น http:// ไม่ใช่ https://",
     "ขั้นตอน: POS ลง PCO00248 → กดปุ่ม MIMS → ดู href ของปุ่มเปิด MedEx (a.mims-add) ในการ์ด.\n"
     "ผลจริง: http://app-stg.arincare.com/companies/marketplace/FcHqAvszFm/2719 (ทุกการ์ด).\n"
     "ผลที่ควรเป็น: https:// (หรือ path แบบ relative เหมือนฝั่ง MedEx)",
     "MX-08", "Open", "ยังพบ 02/12", "2026-11-26", ""),
    ("BUG-MIMS-10", "High", "XSS: เนื้อหา section และ \"ข้อบ่งใช้ที่พบบ่อย\" ถูก render เป็น HTML โดยไม่ sanitize ทั้ง MedEx และ POS",
     "ขั้นตอน (จำลองข้อมูลที่มี HTML อันตราย): ดัก response ของ GET .../arinlink/products/PCO00248/mims แล้วต่อท้าย sections[].body และ common_indications ด้วย "
     "<img src=x onerror=...>, <svg onload=...>, <details open ontoggle=...>, <script>, <iframe srcdoc=...>, <a href=\"javascript:...\"> → เปิด modal ข้อมูลยา ครบทุก tab.\n"
     "ผลจริง: onerror / onload / ontoggle ทำงาน (window flag ถูกตั้ง) และ <script>, <iframe srcdoc>, javascript: หลุดเข้า DOM ทั้ง MedEx และ POS; "
     "ช่องอื่น (ชื่อยา, กลุ่มยา, ชื่อ tab, หัวข้อ section) escape ถูกต้อง.\n"
     "ผลที่ควรเป็น: sanitize HTML ด้วย allowlist (b, i, br, p, ul/li, table, sub/sup) ก่อน v-html และตัด on* / javascript: / iframe / script.\n"
     "หมายเหตุ: ยืนยันฝั่ง client แล้ว — ต้องให้ Dev ยืนยันว่า server sanitize ก่อนบันทึกจาก MIMS หรือไม่ (ตอนนี้เห็นว่าตัดแค่ style) "
     "ถ้าไม่ = stored XSS ที่ทำงานกับทุกร้านที่เปิดข้อมูลยา → ยกเป็น Critical",
     "NF-03", "Open", "พบ 02/12 (headed, chromium)", "2026-12-02",
     "screenshots/medex-mims/NF-03_xss.png\nscreenshots/pos-mims/NF-03_xss.png\nutils/mims-xss.ts"),
    ("BUG-MIMS-11", "High", "ยาที่ไม่มีชุด generic (Femoston) ไม่มี tab \"อาการไม่พึงประสงค์\" และเนื้อหาชุด full หลายหัวข้อไม่แสดง",
     "ขั้นตอน: เรียก /mims ของ PCO17249 (Femoston 1/10 FC tab, mapping 15 — ไม่มี section ชุด generic) หรือเปิด modal ข้อมูลยาของสินค้านี้.\n"
     "ผลจริง: มี 6 tab ไม่มี \"อาการไม่พึงประสงค์\" ทั้งที่ DB มี section full \"Adverse Drug Reactions\"; full Indications, Dosage and Administration, OverDosage, Actions, Storage ก็ไม่แสดง "
     "(tab ข้อบ่งใช้ใช้ pils, tab ขนาดใช้แค่ brief \"Administration\").\n"
     "ผลที่ควรเป็น: เมื่อไม่มีชุด generic ให้ใช้ชุด full / brief map เข้า tab เดียวกัน (Adverse Drug Reactions → อาการไม่พึงประสงค์, Dosage and Administration → ขนาดและวิธีใช้, Indications → ข้อบ่งใช้)",
     "MX-19, MX-21, DB-16", "Open", "พบ 02/12 (จาก API — ไม่มีร้านขาย Femoston บน MedEx / POS)", "2026-12-02",
     "docs/mims-discovery/mx19-result.json\ndocs/mims-discovery/mx19-section-tab-map.ts"),
]
# ── รีเทสรอบ 2026-12-02 บ่าย (headed): spec MedEx + POS ทั้งไฟล์, probe-api.ts, mx19-section-tab-map.ts ──
RETEST_RES = {
    "BUG-MIMS-01": "รีเทส 02/12 ยังพบ — MedEx: AMPI แนะนำ CO-APROVEL + ANAFRANIL (MX-18 Fail); POS: carousel มี ANAFRANIL / CO-APROVEL (POS-11 Fail); "
                   "ชื่อสามัญ \"Clomipramine, Ampicillin\" / \"Hydrochlorothiazide, Irbesartan, Ampicillin\" (DB-12 Fail ทั้ง 2 ตัว)",
    "BUG-MIMS-02": "รีเทส 02/12 ยังพบ (ตรวจจากภาพ) — CO-APROVEL ฿150.00 / แผง \"ถูกกว่า ฿50.00 ต่อแผง\", ANAFRANIL ฿200.00 / แผง \"ราคาเท่ากับสินค้านี้\" เทียบกับ AMPI ที่ขายเป็น VIAL",
    "BUG-MIMS-03": "รีเทส 02/12 ยังพบ — POS ชื่อสามัญ = \"Inderal Tab 10 Mg\", \"Orfarin Tab 3 Mg\", \"Xylocaine 10% Pump Spray [discontinued]\", \"Nebilet Tab 5 Mg\" (DB-11 Fail 4/4)",
    "BUG-MIMS-04": "รีเทส 02/12 ยังพบ — token ร้าน Arincare Pharmacy เรียก slug FcHqAvszFm / nUIPgEmSjR ได้ 200 ทั้ง /mims และ /mims/medex-products (4/4); ไม่ส่ง token = 401",
    "BUG-MIMS-05": "รีเทส 02/12 ยังพบ — METROLEX รหัส ATC = \"metronidazolemetronidazole… - (A01AB17J01XD01P01AB01G01AF01D06BX01)\" (DB-18 Fail)",
    "BUG-MIMS-06": "รีเทส 02/12 ยังพบ — ALSOFF (PCO00004) มีปุ่ม MIMS 1 ปุ่ม (POS-02 Fail); กดแล้ว \"ไม่พบข้อมูล MIMS สำหรับสินค้านี้\" (POS-02b Pass)",
    "BUG-MIMS-07": "รีเทส 02/12 ยังพบ — AMPI tab ข้อบ่งใช้ขึ้นต้น \"Why do I need this medicine?\", SMECTA ข้อบ่งใช้ซ้ำ tab ขนาด (MX-20 Fail); "
                   "MX-19: generic Indications ซ่อน 7/8, \"Indications and Dosage\" อยู่ 2 tab ใน 3 สินค้า",
    "BUG-MIMS-08": "รีเทส 02/12 ยังพบ — เปิดครั้งที่ 2 กด ESC modal ไม่ปิด, focus อยู่ที่ \"ค้นหาสินค้า (ctrl + Q)\" (POS-06b Fail)",
    "BUG-MIMS-09": "รีเทส 02/12 ยังพบ — href ทุกการ์ดเป็น http://app-stg.arincare.com/companies/marketplace/… (MX-08 POS Fail)",
    "BUG-MIMS-10": "รีเทส 02/12 ยังพบ — payload ใน section.body + common_indications ทำงาน ทั้ง MedEx และ POS (NF-03 Fail ทั้ง 2 ฝั่ง); ยังรอ Dev ยืนยันฝั่ง server",
    "BUG-MIMS-11": "รีเทส 02/12 ยังพบ — Femoston (PCO17249) tabs = overview, indications, dosage, precautions, interactions, advice (ไม่มี adverse_reactions); full Adverse Drug Reactions ซ่อน 6/6",
}
BUGS = [(*b[:6], RETEST_RES.get(b[0], b[6]), *b[7:]) for b in BUGS]

# ── รีเทสรอบ 2026-12-09 (headed) หลัง FIX-1 merge staging — สถานะ + ผลรีเทสล่าสุด (ผลรอบ 02/12 ต่อท้ายไว้) ──
RETEST_1209 = {
    "BUG-MIMS-01": ("Open", "รีเทส 09/12 ยังพบ (Dev: รอแก้ข้อมูล mapping + กติกาจับคู่) — MedEx AMPI ยังแนะนำ CO-APROVEL + ANAFRANIL (MX-18 Fail); "
                    "POS carousel ยังมี ANAFRANIL / CO-APROVEL (POS-11 Fail); ชื่อสามัญยัง \"Clomipramine, Ampicillin\" / \"Hydrochlorothiazide, Irbesartan, Ampicillin\" (DB-12 Fail)"),
    "BUG-MIMS-02": ("Fixed", "รีเทส 09/12 ผ่าน — การ์ด CO-APROVEL / ANAFRANIL (แผง) บนหน้า AMPI (VIAL) ไม่แสดง \"ถูกกว่า / เท่ากับ\" แล้ว (MX-09b Pass)"),
    "BUG-MIMS-03": ("Fixed", "รีเทส 09/12 ผ่าน — POS ซ่อนแถวชื่อสามัญเมื่อไม่มีข้อมูล ไม่แสดงชื่อการค้าแทน (Inderal / Orfarin / Xylocaine / Nebilet, DB-11 Pass 4/4)"),
    "BUG-MIMS-04": ("Pending Verify", "Dev แจ้งแก้แล้ว 03/12 (route MIMS ต้องเป็นสมาชิกบริษัท + จำกัด 60 ครั้ง/นาที) — QA ยังไม่ได้รีเทส: ต้องเรียก API ด้วย slug บริษัทอื่น รอยืนยันว่าอนุญาตให้ทดสอบ"),
    "BUG-MIMS-05": ("Fixed", "รีเทส 09/12 ผ่าน — METROLEX รหัส ATC = \"A01AB17, J01XD01, P01AB01, G01AF01, D06BX01\" (DB-18 Pass)"),
    "BUG-MIMS-06": ("Open", "รีเทส 09/12 ยังพบ (Dev: รอ PO ตัดสินใจซ่อนปุ่มหรือไม่) — ALSOFF (PCO00004) ยังมีปุ่ม MIMS (POS-02 Fail)"),
    "BUG-MIMS-07": ("Fixed", "รีเทส 09/12 ผ่าน — tab ข้อบ่งใช้แสดง \"Indications\" ทุกสินค้า (generic Indications แสดง 8/8, ที่เหลือตัดจาก Indications and Dosage) ไม่ใช่ pils และไม่ซ้ำ tab ขนาด (MX-20 Pass)"),
    "BUG-MIMS-08": ("Fixed", "รีเทส 09/12 ผ่าน — เปิด modal ครั้งที่ 2 กด ESC ปิดได้ (POS-06b Pass)"),
    "BUG-MIMS-09": ("Open", "รีเทส 09/12 ยังพบ (Dev: รอแก้ env APP_URL ของ pos-v2) — href การ์ดยังเป็น http://app-stg.arincare.com/… (MX-08 POS Fail)"),
    "BUG-MIMS-10": ("Open", "รีเทส 09/12 ยังพบ (Dev: รอตัดสินใจใช้ DOMPurify) — payload ใน section.body + common_indications ยังทำงานทั้ง MedEx และ POS (NF-03 Fail)"),
    "BUG-MIMS-11": ("Fixed", "รีเทส 09/12 ผ่าน — Femoston (PCO17249) มี tab adverse_reactions แล้ว (ครบ 7 tab)"),
}
# ── 09/12 บ่าย: คำตัดสินจากทีม + รีเทส BUG-04 (docs/mims-discovery/idor-retest.ts) — ต่อหน้าผลรอบเช้า ──
DECISION_1209 = {
    "BUG-MIMS-01": ("Invalid", "ทีมยืนยัน 09/12: ANAFRANIL / CO-APROVEL ที่มี AMPICILLIN เป็นข้อมูล mapping ที่สร้างมาเทส ไม่ใช่ bug — ปิด"),
    "BUG-MIMS-06": ("As Designed", "ทีมยืนยัน 09/12: POS แสดงปุ่ม MIMS ทุกสินค้า (ไม่มีข้อมูล → modal 'ไม่พบข้อมูล MIMS') — ตั้งใจให้ต่างจาก MedEx"),
    "BUG-MIMS-09": ("Stg Only", "ทีมยืนยัน 09/12: ลิงก์ http:// เกิดเฉพาะ staging (env APP_URL) — ควรเช็คอีกครั้งหลังขึ้น production"),
    "BUG-MIMS-10": ("Stg Only", "ทีมยืนยัน 09/12: เกิดเฉพาะ staging — ควรเช็ค NF-03 อีกครั้งหลังขึ้น production ว่า HTML ถูก sanitize"),
    "BUG-MIMS-04": ("Blocked", "ทีมให้ Block ไว้ 09/12 (ไม่อยู่ใน FIX-2) — รีเทส 09/12 บ่าย ยังพบ — login Arincare Pharmacy (lbeIdC5mld) แล้วใช้ token เดิมเรียก GET .../products/PCO00248/mims และ /mims/medex-products "
                    "ด้วย slug บริษัทที่ผู้ใช้ไม่ได้เป็นสมาชิก (FcHqAvszFm 'บริษัททดสอบการซื้อสินค้า B (MKPv2)', nUIPgEmSjR 'แล้วแต่ดวงค้ายา' — ไม่อยู่ในหน้าเลือกบริษัท) ได้ 200 ทั้ง 4 request; "
                    "บริษัทที่เป็นสมาชิก (Rms1aiDKlL) 200, ไม่ส่ง token 401"),
}
for k, (st, txt) in DECISION_1209.items():
    RETEST_1209[k] = (st, txt + ("" if k == "BUG-MIMS-04" else "\n— รอบ 09/12 เช้า: " + RETEST_1209[k][1]))
BUGS = [(*b[:5], RETEST_1209[b[0]][0], RETEST_1209[b[0]][1] + "\n— รอบ 02/12: " + b[6], *b[7:]) if b[0] in RETEST_1209 else b for b in BUGS]
BUG_CODE = {f"B{i}": b[0] for i, b in enumerate(BUGS, start=1)}  # B1..B11 ที่ใช้ใน FINDINGS / spec
# Feedback (ไม่ใช่ defect) — ตรงกับหัวข้อ 💡 Feedback ใน ClickUp FIX-1
BUGS.append(("FB-MIMS-01", "Feedback", "ดึงรูปสินค้าจาก MIMS มาแสดงใน modal ข้อมูลยา (MedEx + POS)",
    "ตอนนี้: หัว modal ข้อมูลยาแสดงแค่ชื่อยา / กลุ่มยา ไม่มีรูปยา — response GET .../products/{code}/mims ไม่มี field รูป และ section MIMS ใน DB (746 แถว) ไม่มีรูป; "
    "รูปที่เห็นมีแค่ในการ์ดสินค้าที่มีตัวยาเดียวกัน (image_url รูปสินค้าของร้านจาก arinlink-catalog ไม่ใช่รูปจาก MIMS).\n"
    "เสนอ: sync รูปสินค้า / packshot จาก MIMS (ถ้า MIMS API และ license ให้ใช้) เก็บลง media ของเรา แล้วแสดงที่หัว modal ทั้ง MedEx และ POS "
    "ให้เภสัชกรเทียบเม็ดยา / กล่องยาได้; สินค้าไม่มีรูปให้ซ่อนช่องรูป (ไม่แสดงรูปแตก).\n"
    "ต้องยืนยัน: PO / MIMS เรื่องสิทธิ์ใช้รูปตาม license และ field รูปใน MIMS API",
    "MX-01, POS-01", "Feedback", "เสนอ 09/12 — รอ PO / Dev พิจารณา", "2026-12-09", "docs/mims-discovery/api-responses.json"))
BUGS.append(("BUG-MIMS-12", "Medium", "POS ไม่แสดงรูปยาจาก MIMS ใน modal ข้อมูลยา (MedEx แสดงแล้ว)",
    "ขั้นตอน: POS ร้าน Watcharin TestTest ลง PCO01174 (COZAAR 100MG) หรือ PCO03073 (METROLEX) → กดปุ่ม MIMS.\n"
    "ผลจริง: API /mims ส่ง images = [\"https://media-stg.arincare.com/mims/images/A3B7A054-….png\"] แต่หัว modal เป็นกล่องสีเทา + ชื่อสินค้า "
    "ไม่มี <img> และไม่มี request ไป /mims/images เลย.\n"
    "ผลที่ควรเป็น: แสดงรูปจาก MIMS เหมือน MedEx (MX-23 ผ่านทั้ง 3 จอ) — FB-MIMS-01 ขอทั้ง MedEx และ POS",
    "POS-12", "Open", "พบ 15/12 (headed) — POS-12 Fail ทั้ง COZAAR และ METROLEX", "2026-12-15", "tests/pos/mims-pos.spec.ts (POS-12)"))
RETEST = "2026-12-15"
RETEST_1215 = {
    "BUG-MIMS-01": "รีเทส 15/12 (หลัง re-sync ข้อมูล MIMS ทั้งชุด): ข้อมูลเทสถูกล้างแล้ว — ANAFRANIL = CLOMIPRAMINE, CoAprovel = HYDROCHLOROTHIAZIDE, IRBESARTAN; AMPI ไม่แนะนำ 2 ตัวนี้ (MX-18, POS-11, DB-12 Pass)",
    "BUG-MIMS-02": "regression 15/12 ผ่าน (MX-09 Pass; MX-09b ไม่มีการ์ดหน่วยต่างกันให้ตรวจ)",
    "BUG-MIMS-03": "regression 15/12 ผ่าน (DB-11 Pass)",
    "BUG-MIMS-04": "รีเทส 15/12 ยังเหมือนเดิม — token Arincare Pharmacy เรียก slug ที่ไม่ใช่สมาชิก (FcHqAvszFm, nUIPgEmSjR) ได้ 200 ทั้ง /mims และ /mims/medex-products",
    "BUG-MIMS-05": "regression 15/12 ผ่าน — METROLEX ATC = J01XD01, P01AB01, G01AF01 (DB-18 Pass)",
    "BUG-MIMS-06": "15/12: ALSOFF (PCO00004) มีข้อมูล MIMS แล้ว (ethanol 70%) — ทดสอบด้วย mock has_mims=false: ปุ่มยังแสดง + modal 'ไม่พบข้อมูล MIMS' ตามดีไซน์ (POS-02, POS-02b Pass)",
    "BUG-MIMS-07": "regression 15/12 ผ่าน (MX-20 Pass)",
    "BUG-MIMS-08": "regression 15/12 ผ่าน (POS-06b Pass)",
    "BUG-MIMS-09": "15/12 staging ยังเป็น http:// (MX-08 POS) — รอเช็คบน production",
    "BUG-MIMS-10": "15/12 staging payload ยังทำงานทั้ง MedEx และ POS (NF-03) — รอเช็คบน production",
    "BUG-MIMS-11": "regression 15/12 ผ่าน — Femoston มีครบ 7 tab",
}
FB_1215 = ("Partial", "รีเทส 15/12: API /mims เพิ่ม field images (12/19 สินค้ามีรูป, media-stg.../mims/images/*.png โหลดได้ 200 ทุกไฟล์ และรูปตรงตัวยา) — "
           "MedEx แสดงรูปที่หัว modal ถูกต้องทั้ง 3 จอ (MX-23 Pass), สินค้าที่ MIMS ไม่มีรูป (AMPI) แสดงรูปสินค้าของร้านแทน; POS ยังไม่แสดง → BUG-MIMS-12")
BUGS = [(*b[:5], FB_1215[0], FB_1215[1], *b[7:]) if b[0] == "FB-MIMS-01" else
        (*b[:6], RETEST_1215[b[0]] + "\n— รอบ 09/12: " + b[6], *b[7:]) if b[0] in RETEST_1215 else b for b in BUGS]

# ── ผลการรัน (2026-12-01) — id → (Actual Result, Status, Notes); ที่ไม่อยู่ในนี้ = Not Run ──
MX3 = "MedEx 3 จอ (Desktop/Pixel 7/iPhone 13)"
EXECUTED = {
    # รอบ 2026-12-02 — docs/mims-discovery/api-db-checks.ts (API ↔ DB) และ nf-perf-cache.ts
    "API-04": ("AMPI: name, generic_drug, mims_class, pregnancy_category, common_indications, disclaimer, 7 tab ครบ; กลุ่มยา/หมวดหญิงตั้งครรภ์ตรง DB; atc_code = null (DB ไม่มี ATC ของ AMPI)", "Pass", "ชื่อใน MIMS (name) มีใน API แต่ไม่แสดงบนจอ (ดีไซน์ใหม่)"),
    "API-09": ("section ที่มี ° β <sub> ≥ <table ≤ <sup> และแสดงจริง 42 รายการ ตรง DB ทุกตัว ไม่มี mojibake", "Pass", ""),
    "API-10": ("CO-APROVEL Contents = 'Irbesartan + Hydrochlorothiazide' ครบทั้ง 2 ตัวยา", "Pass", "generic_drug ยังมี AMPICILLIN เกิน = B1"),
    "DB-01": ("section ที่แสดง 252 รายการ (17 สินค้า) ข้อความตรง DB 100%", "Pass", "เทียบ DB ↔ ที่แสดงเท่านั้น — DB ↔ MIMS ต้นทางต้องให้ Dev export"),
    "DB-10": ("17 สินค้า response เหมือนกันทุก byte ระหว่างร้าน Arincare Pharmacy กับ Watcharin TestTest", "Pass", ""),
    "DB-13": ("PCO00158 → has_mims=false, PCO00158-A → Inderal — ไม่รั่วข้ามรหัส", "Pass", ""),
    "DB-14": ("GGPI / Product / GenericItem ทั้ง 17 ตัว 200 + มี tab, ชื่อคงตัวพิมพ์ (metroNIDAZOLE, CeleBREX)", "Pass", "ชื่อใน MIMS ไม่แสดงบนจอแล้ว (ดีไซน์ใหม่)"),
    "DB-16": ("Cozaar ข้อห้ามใช้ใช้ชุด generic (id 54) ทั้ง MedEx และ POS", "Pass", "กติกาเลือกชุดยังต้องยืนยัน (Open Q12) — ยาไม่มี generic ดู B11"),
    "DB-17": ("ลำดับ section ทุก tab ทั้ง 17 สินค้าตรง sort_order", "Pass", ""),
    "NF-05": ("ผู้ใช้เดียว 5 รอบ (median): MedEx คลิก→modal 70 ms, →รายการตัวยาเดียวกัน 288 ms, เปิดหน้า→ปุ่ม 1.2 s; POS คลิก→modal 1.19 s ทุกครั้งแม้ไม่เรียก API (หน่วงฝั่ง client)", "Pass", "ยังไม่ทดสอบโหลด 50 VUs (staging DB จำกัด connection)"),
    "NF-06": ("Cache-Control: no-cache (ไม่มี HTTP cache); MedEx เปิดซ้ำในหน้าเดิมไม่เรียก API, เปิดหน้าใหม่เรียก /alternatives ทุกครั้ง; POS เรียกครั้งแรกครั้งเดียวต่อแถว", "Pass", "TTL ฝั่ง server ต้องถาม Dev"),
    "NF-09": ("disclaimer MIMS (ไทย+อังกฤษ) ทุก modal ทั้ง MedEx/POS, ไม่มีปุ่ม export/พิมพ์/คัดลอก", "Pass", "API ให้เนื้อหาทีละสินค้า + B4 IDOR → ไล่ดึงได้ถ้ารู้รหัส"),
    # C - MedEx (tests/medex/mims-medex.spec.ts)
    "MX-01": ("ปุ่ม MIMS เปิด modal, tab ภาพรวม active", "Pass", MX3),
    "MX-02": ("PONSTAN (has_mims=false) ไม่มีปุ่ม MIMS", "Pass", MX3),
    "MX-03": ("ดีไซน์ใหม่: หัว = ชื่อสินค้า, รอง = 'Ampicillin · Penicillins' + chip กลุ่มยา", "Pass", "Expected ปรับตามดีไซน์ใหม่แล้ว (02/12)"),
    "MX-04": ("AMPI/COZAAR ชื่อสามัญ, กลุ่มยา, หมวดหญิงตั้งครรภ์ ตรง DB; มีแถวรหัส ATC เพิ่ม, ไม่มีแถวชื่อใน MIMS", "Pass", MX3),
    "MX-05": ("7 tab ครบตามลำดับ ทุก tab มีเนื้อหา", "Pass", MX3),
    "MX-06": ("tab ที่ไม่มีข้อมูลถูกซ่อน (SMECTA ไม่มี tab คำแนะนำ) แทนข้อความ 'ไม่มีข้อมูล'", "Pass", "Expected ปรับตามหน้าจอจริงแล้ว (02/12) — ยืนยันกับ PO ว่าตั้งใจซ่อน tab"),
    "MX-07": ("scroll ลงเห็น disclaimer, carousel ไม่บัง", "Pass", MX3),
    "MX-08": ("MedEx: ไม่มี HTML ดิบ/entity/encoding เสีย (AMPI, COZAAR) | POS: ลิงก์ carousel เป็น http://", "Fail", "B9 (POS)"),
    "MX-09": ("ไม่รวมตัวเอง, กดการ์ดไปหน้าสินค้า ?source=mims_alternative", "Pass", "B2 เทียบราคาข้ามหน่วย (ตรวจด้วยตา)"),
    "MX-10": ("คำเตือน 'ระบบไม่ได้เทียบความแรงและรูปแบบยา' แสดงทุกครั้ง", "Pass", MX3),
    "MX-11": ("SMECTA: 'ไม่พบสินค้าที่มีตัวยาเดียวกันในร้านนี้'", "Pass", MX3),
    "MX-12": ("รายการมาจากร้านเดียวกันเท่านั้น", "Pass", MX3),
    "MX-13": ("disclaimer ไทย + อังกฤษครบ (MedEx + POS)", "Pass", MX3),
    "MX-14": ("ปิดด้วย ESC / × / คลิกพื้นหลัง ได้, เปิดใหม่กลับ tab ภาพรวม", "Pass", MX3),
    "MX-15": ("การ์ดผลค้นหาไม่มีปุ่ม MIMS — มีเฉพาะหน้ารายละเอียดสินค้า", "Pass", "Open Q7 ได้คำตอบจากของจริง"),
    "MX-16": ("modal ไม่ล้นจอที่ 1280/412/390 px", "Pass", MX3),
    "MX-17": ("/mims 500 → ไม่แสดงปุ่ม หน้าใช้ได้; /alternatives 500 → 'โหลดสินค้าที่มีตัวยาเดียวกันไม่สำเร็จ' ไม่หมุนค้าง", "Pass", "ยังไม่ได้ทดสอบกรณีช้า (timeout)"),
    "MX-18": ("AMPI แนะนำ CO-APROVEL และ ANAFRANIL เป็นตัวยาเดียวกัน (generic มี AMPICILLIN เกิน)", "Fail", "B1 Critical"),
    "MX-20": ("AMPI tab ข้อบ่งใช้ = ข้อความ pils 'Why do I need this medicine?'; SMECTA ข้อบ่งใช้ซ้ำ tab ขนาดและวิธีใช้", "Fail", "B7"),
    "MX-21": ("SMECTA ไม่มีหมวดหญิงตั้งครรภ์ → ซ่อนแถว (ไม่ใช่ '-'), ไม่มีช่องว่าง", "Pass", "Expected ปรับตามดีไซน์ใหม่แล้ว (02/12) — Femoston ดู BUG-MIMS-11"),
    "MX-19": ("API ส่ง section ตามหัวข้อสม่ำเสมอ 17 สินค้า แต่: (1) generic 'Indications' ถูกซ่อน 7/8 ตัว ใช้ pils 'Why do I need this medicine?' แทน; (2) 'Indications and Dosage' ซ้ำ 2 tab ใน 3 ตัว; (3) Femoston (ไม่มีชุด generic) ไม่มี tab อาการไม่พึงประสงค์ ทั้งที่ DB มี full 'Adverse Drug Reactions', ซ่อน full Indications / Dosage and Administration / OverDosage; (4) ซ่อน Lab Interference (8), Special Patient Group (5), pils side effects / when not to use / other medicines (14)", "Fail", "B7, B11 — docs/mims-discovery/mx19-section-tab-map.ts"),
    "MX-22": ("ไม่พบเนื้อหาภาษามาเลย์ทุก tab", "Pass", MX3),
    # D - POS (tests/pos/mims-pos.spec.ts — Watcharin TestTest สนญ.)
    "POS-01": ("ปุ่ม MIMS ในแถวบิลเปิดข้อมูลยา AMPI ถูกตัว", "Pass", ""),
    "POS-02": ("ALSOFF (has_mims=false) ยังมีปุ่ม MIMS → modal 'ไม่พบข้อมูล MIMS'", "Fail", "B6 (ไม่ตรงกับ MedEx ที่ซ่อนปุ่ม)"),
    "POS-03": ("ข้อมูลยา AMPI บน POS ตรง DB", "Pass", ""),
    "POS-04": ("หลายแถวในบิล แต่ละแถวเปิดข้อมูลของตัวเอง", "Pass", ""),
    "POS-05": ("เปิด-ปิด modal บิลไม่เปลี่ยน", "Pass", ""),
    "POS-06": ("ESC ปิดได้ครั้งแรก แต่เปิดครั้งที่ 2 focus ค้างช่องค้นหา ESC ปิดไม่ได้", "Fail", "B8"),
    "POS-08": ("dialog ผลค้นหาไม่มีปุ่ม MIMS — เปิดได้หลังลงบิลเท่านั้น, ค้นหาไม่เพิ่มลงบิลเอง", "Pass", "Expected ปรับตามหน้าจอจริงแล้ว (02/12)"),
    "POS-10": ("API 500 → แจ้งข้อความ ขายต่อได้", "Pass", ""),
    "POS-11": ("AMPI แนะนำ ANAFRANIL / CO-APROVEL", "Fail", "B1 Critical"),
    # B - DB (เห็นผลบนจอ POS)
    "DB-11": ("Inderal/Orfarin/Nebilet/Xylocaine ชื่อสามัญว่าง → POS แสดงชื่อการค้าแทน", "Fail", "B3"),
    "DB-12": ("ANAFRANIL / CO-APROVEL มี AMPICILLIN เกินในชื่อสามัญ", "Fail", "B1 Critical"),
    "DB-15": ("tab ปฏิกิริยาระหว่างยามีเนื้อหา (หัวข้อสะกดผิดถูก normalise)", "Pass", ""),
    "DB-18": ("METROLEX รหัส ATC ต่อกันเป็นสตริงเดียว", "Fail", "B5"),
    # E - Security
    "NF-01": ("browser เรียกเฉพาะ api-stg.arincare.com ไม่เรียก MIMS ตรง", "Pass", "POS + MedEx"),
    "NF-02": ("ไม่ส่ง token → 401", "Pass", "probe-api.ts"),
    "NF-03": ("แทรก payload ใน response /mims: section.body และ common_indications ถูก render เป็น HTML ดิบ — <img onerror>, <svg onload>, <details ontoggle> ทำงาน, <script>/<iframe srcdoc>/javascript: หลุดเข้า DOM ทั้ง MedEx และ POS (ช่องอื่น escape ถูก)", "Fail", "B10 — client ไม่ sanitize; ต้องให้ Dev ยืนยันฝั่ง server/DB"),
    "NF-04": ("ใช้ token ร้าน A เรียก slug ร้าน B ได้ข้อมูล", "Fail", "B4 IDOR"),
}
# ── รีเทส 09/12 หลัง FIX-1 ──
EXECUTED.update({
    "MX-09": ("ไม่รวมตัวเอง, กดการ์ดไปหน้าสินค้า ?source=mims_alternative; การ์ดหน่วยต่างกันไม่เทียบราคาแล้ว (MX-09b)", "Pass", "BUG-MIMS-02 Fixed 09/12"),
    "MX-19": ("หลัง FIX-1: generic \"Indications\" แสดง 8/8, \"Indications and Dosage\" อยู่ tab ขนาดอย่างเดียว (16/16), Femoston มี tab อาการไม่พึงประสงค์; "
              "ยังซ่อน Lab Interference / Special Patient Group / pils บางหัวข้อ (รอ PO ยืนยันว่าตั้งใจ)", "Pass", "BUG-MIMS-07, BUG-MIMS-11 Fixed 09/12"),
    "MX-20": ("AMPI / SMECTA tab ข้อบ่งใช้ = \"Indications\" ไม่ใช่ pils และไม่ซ้ำ tab ขนาด", "Pass", "BUG-MIMS-07 Fixed 09/12"),
    "MX-21": ("SMECTA ซ่อนแถวที่ไม่มีค่า; Femoston มีครบ 7 tab รวมอาการไม่พึงประสงค์", "Pass", "BUG-MIMS-11 Fixed 09/12"),
    "POS-06": ("ESC ปิดได้ทั้งครั้งแรกและครั้งที่ 2 (focus ไม่ค้างช่องค้นหาแล้ว)", "Pass", "BUG-MIMS-08 Fixed 09/12"),
    "DB-11": ("POS ซ่อนแถวชื่อสามัญเมื่อ generic_drug = null (Inderal / Orfarin / Xylocaine / Nebilet) ไม่แสดงชื่อการค้า", "Pass", "BUG-MIMS-03 Fixed 09/12"),
    "DB-18": ("METROLEX รหัส ATC = A01AB17, J01XD01, P01AB01, G01AF01, D06BX01", "Pass", "BUG-MIMS-05 Fixed 09/12"),
    "NF-04": ("Dev แจ้งแก้แล้ว 03/12 — QA ยังไม่ได้รีเทส (ผล 26/11: token ร้าน A เรียก slug ร้าน B ได้ 200)", "Fail", "BUG-MIMS-04 Pending Verify"),
})
EXECUTED.update({
    "MX-18": ("AMPI แนะนำ CO-APROVEL / ANAFRANIL — ทีมยืนยันว่าเป็น mapping ที่สร้างมาเทส", "Blocked", "BUG-MIMS-01 Invalid 09/12 — ต้องใช้ mapping จริงเทสกติกาจับคู่ใหม่"),
    "POS-11": ("AMPI แนะนำ ANAFRANIL / CO-APROVEL — ทีมยืนยันว่าเป็น mapping ที่สร้างมาเทส", "Blocked", "BUG-MIMS-01 Invalid 09/12 — ต้องใช้ mapping จริงเทสใหม่"),
    "DB-12": ("ANAFRANIL / CO-APROVEL มี AMPICILLIN ในชื่อสามัญ — ข้อมูลที่สร้างมาเทส", "Blocked", "BUG-MIMS-01 Invalid 09/12 — ต้องใช้ mapping จริงเทสใหม่"),
    "POS-02": ("ALSOFF (has_mims=false) มีปุ่ม MIMS → modal 'ไม่พบข้อมูล MIMS' ตามดีไซน์ (POS แสดงปุ่มทุกสินค้า)", "Pass", "BUG-MIMS-06 As Designed 09/12"),
    "MX-08": ("MedEx ผ่าน | POS ลิงก์การ์ดยังเป็น http:// บน staging", "Blocked", "BUG-MIMS-09 Stg Only 09/12 — รอเทสบน production"),
    "NF-03": ("payload ใน section.body + common_indications ยังทำงานทั้ง MedEx และ POS บน staging", "Blocked", "BUG-MIMS-10 Stg Only 09/12 — รอเทสบน production"),
    "NF-04": ("token Arincare Pharmacy เรียก slug บริษัทที่ไม่ได้เป็นสมาชิก (FcHqAvszFm, nUIPgEmSjR) ได้ 200 ทั้ง /mims และ /mims/medex-products", "Blocked", "BUG-MIMS-04 Blocked 09/12 — ทีมพักไว้ ยังได้ 200 (รอบ 09/12 บ่าย)"),
})
EXECUTED.update({
    "MX-02": ("mock /mims has_mims=false → ไม่มีปุ่ม MIMS (PONSTAN ตอนนี้ map กับ MIMS แล้ว — OBS-29)", "Pass", "15/12 ใช้ mock เพราะข้อมูลจริงเปลี่ยน"),
    "MX-04": ("AMPI: Ampicillin / Penicillins / ATC J01CA01 / ไม่มีหมวดหญิงตั้งครรภ์ (ซ่อนแถว); COZAAR: Losartan / ATC C09CA01 / 'PO: Z (…)'", "Pass", "expected ปรับตาม re-sync 15/12"),
    "MX-05": ("AMPI แสดง 6 tab ตามที่ API ส่ง (ไม่มีคำแนะนำ) เรียงตามลำดับมาตรฐาน ทุก tab มีเนื้อหา", "Pass", "OBS-30: AMPI ไม่มี tab คำแนะนำหลัง re-sync"),
    "MX-11": ("mock /alternatives ว่าง → 'ไม่พบสินค้าที่มีตัวยาเดียวกันในร้านนี้'", "Pass", "15/12 SMECTA มีตัวยาเดียวกันในร้านแล้ว 2 รายการ จึงใช้ mock"),
    "MX-18": ("AMPI ไม่แนะนำ ANAFRANIL / CO-APROVEL แล้ว (ข้อมูลจริงหลัง re-sync)", "Pass", "BUG-MIMS-01 Invalid — ข้อมูลเทสถูกล้าง 15/12"),
    "POS-11": ("AMPI แสดงตัวยาเดียวกันใน MedEx 11 รายการ ไม่มี ANAFRANIL / CO-APROVEL", "Pass", "15/12"),
    "DB-12": ("ANAFRANIL = CLOMIPRAMINE, CoAprovel = HYDROCHLOROTHIAZIDE, IRBESARTAN", "Pass", "15/12"),
    "POS-01": ("ปุ่ม MIMS เปิดข้อมูล AMPI ถูกตัว — 6 tab (ไม่มีคำแนะนำหลัง re-sync)", "Pass", "15/12"),
    "POS-02": ("mock has_mims=false (ALSOFF) → ยังแสดงปุ่ม MIMS ตามดีไซน์", "Pass", "BUG-MIMS-06 As Designed; ALSOFF มีข้อมูล MIMS แล้ว 15/12"),
    "POS-03": ("AMPI ตรง API: Ampicillin / Penicillins / ATC J01CA01 / ไม่มีหมวดหญิงตั้งครรภ์", "Pass", "expected ปรับตาม re-sync 15/12"),
    "DB-15": ("tab ปฏิกิริยาระหว่างยามีเนื้อหา (ข้อความใหม่หลัง re-sync)", "Pass", "15/12"),
    "MX-23": ("COZAAR / SMECTA แสดงรูป images[0] จาก /mims/images โหลดสำเร็จ ทั้ง 3 จอ; AMPI (ไม่มีรูป MIMS) แสดงรูปสินค้าของร้านแทน ไม่มีรูปแตก", "Pass", "FB-MIMS-01 — MedEx"),
    "POS-12": ("API ส่ง images แต่หัว modal POS เป็นกล่องสีเทา + ชื่อสินค้า ไม่มี <img> และไม่โหลด /mims/images (COZAAR, METROLEX)", "Fail", "BUG-MIMS-12"),
    "NF-04": ("15/12 token Arincare Pharmacy เรียก slug ที่ไม่ใช่สมาชิกยังได้ 200", "Blocked", "BUG-MIMS-04 Blocked"),
    "DB-13": ("PCO00158 = Air-X (simethicone) / PCO00158-A = Inderal — แยกกันถูก ไม่รั่วข้ามรหัส", "Pass", "15/12"),
})
for cid in ("DB-01", "API-09"):
    EXECUTED[cid] = ("-", "Blocked", "15/12 ข้อมูล MIMS re-sync ใหม่ทั้งชุด — dump DB (section01.csv) เดิมใช้เทียบไม่ได้ รอ dump ใหม่")
RETESTED_1215 = set(EXECUTED) - {"DB-01", "API-09"}
RETESTED_1209 = {"NF-04", "MX-09", "MX-19", "MX-20", "MX-21", "POS-06", "DB-11", "DB-18", "MX-18", "POS-11", "DB-12", "POS-02", "MX-08", "NF-03"}
BLOCKED = {cid: "รอ Dev: mock/sandbox MIMS API" for cid in
           ["API-01", "API-02", "API-03", "API-05", "API-06", "API-07", "API-08", "API-11"]}
BLOCKED.update({f"DB-0{i}": "รอ Dev: สั่ง sync / ดู log" for i in range(2, 10)})
PASS_FILL, PASS_FONT = PatternFill("solid", fgColor="C6EFCE"), Font(name="Tahoma", bold=True, color="006100", size=10)
FAIL_FILL, FAIL_FONT = PatternFill("solid", fgColor="FFC7CE"), Font(name="Tahoma", bold=True, color="9C0006", size=10)
BLK_FILL, BLK_FONT = PatternFill("solid", fgColor="FFEB9C"), Font(name="Tahoma", bold=True, color="9C5700", size=10)
STATUS_STYLE = {"Pass": (PASS_FILL, PASS_FONT), "Fail": (FAIL_FILL, FAIL_FONT), "Blocked": (BLK_FILL, BLK_FONT)}

import re as _re
def result_of(cid):
    if cid in EXECUTED:
        a, st, note = EXECUTED[cid]
        return (a, st, _re.sub(r"\bB(\d+)\b", lambda m: BUG_CODE.get(m.group(0), m.group(0)), note))
    if cid in BLOCKED:
        return ("-", "Blocked", BLOCKED[cid])
    return ("-", "Not Run", "-")

# --- Sheet 1: Test Cases (คอลัมน์เหมือนชีต Test Cases ของ OCR GR) ---
# ไม่มี SRS → Req ID = "-" และย้าย Scenario ไปเป็นบรรทัดแรกของ Steps
from openpyxl.worksheet.datavalidation import DataValidation
ws = wb.create_sheet("Test Cases")
headers = ["TC-ID", "Module", "Req ID", "Priority", "Type", "Prerequisites", "Test Data", "Steps",
           "Expected Result", "Actual Result", "Status", "Bug ID", "Tester", "Test Date", "Notes"]
widths = [14, 22, 10, 9, 12, 30, 30, 42, 45, 40, 11, 14, 14, 12, 30]
for col, (h, w) in enumerate(zip(headers, widths), start=1):
    c = ws.cell(1, col, h)
    c.fill = HEADER_FILL
    c.font = HEADER_FONT
    c.alignment = CENTER
    c.border = BORDER
    ws.column_dimensions[get_column_letter(col)].width = w
ws.freeze_panes = "B2"

PRI_STYLE = {"Critical": (CRIT_FILL, CRIT_FONT), "High": (HIGH_FILL, HIGH_FONT)}
RESULT_FILL = PatternFill("solid", fgColor="FFF2CC")  # คอลัมน์ผลรัน J–N เหมือน OCR
TESTER = "Automation (Playwright)"

def test_date(cid):
    if cid in RETESTED_1215:
        return "2026-12-15"
    if cid in RETESTED_1209:
        return "2026-12-09"
    if cid in ("NF-02", "NF-04"):
        return "2026-11-26"  # probe-api.ts
    if cid.startswith("MX-") and cid != "MX-19":
        return "2026-12-01"  # tests/medex/mims-medex.spec.ts 3 จอ
    return "2026-12-02"      # POS รันซ้ำ headed + api-db-checks / nf-perf-cache / mx19

for i, case in enumerate(CASES, start=2):
    cid, group, pri, typ, scenario, pre, data, steps, expected = case
    actual, status, note = result_of(cid)
    ran = status in ("Pass", "Fail")
    bug_ids = ", ".join(dict.fromkeys(_re.findall(r"BUG-MIMS-\d+", note))) or None
    if ran and bug_ids is None and status == "Fail":
        bug_ids = "-"
    row = [cid, group, "-", pri, typ, pre, data, f"Scenario: {scenario}\n{steps}", expected,
           None if actual == "-" else actual, status, bug_ids,
           TESTER if ran else None, test_date(cid) if ran else None, None if note == "-" else note]
    for col, val in enumerate(row, start=1):
        c = ws.cell(i, col, val)
        c.border = BORDER
        c.font = BOLD_FONT if col == 1 else BODY_FONT
        c.alignment = CENTER if col in (1, 3, 4, 5, 11, 12, 13, 14) else WRAP_TOP
        if 10 <= col <= 14:
            c.fill = RESULT_FILL
    if pri in PRI_STYLE:
        ws.cell(i, 4).fill, ws.cell(i, 4).font = PRI_STYLE[pri]
    ws.cell(i, 11).fill, ws.cell(i, 11).font = STATUS_STYLE.get(status, (NOTRUN_FILL, NOTRUN_FONT))
    ws.row_dimensions[i].height = 95

last = len(CASES) + 1
ws.auto_filter.ref = f"A1:O{last}"
dv = DataValidation(type="list", formula1='"Pass,Fail,Blocked,Not Run,Skip"', allow_blank=True)
ws.add_data_validation(dv)
dv.add(f"K2:K{last}")


# --- Sheet: Bugs (รูปแบบเดียวกับ OCR GR) ---
wbug = wb.create_sheet("Bugs", index=wb.sheetnames.index("Test Cases") + 1)
bug_headers = ["Bug ID", "Severity", "สรุป", "รายละเอียด / หลักฐาน", "TC ที่เกี่ยวข้อง", "สถานะ", f"ผลรีเทส (ล่าสุด {RETEST})", "พบเมื่อ", "ไฟล์อ้างอิง (สคริปต์ / ข้อมูลดิบ)"]
for col, (h, w) in enumerate(zip(bug_headers, [14, 10, 50, 90, 20, 12, 40, 12, 48]), start=1):
    c = wbug.cell(1, col, h)
    c.fill, c.font, c.alignment, c.border = HEADER_FILL, HEADER_FONT, CENTER, BORDER
    wbug.column_dimensions[get_column_letter(col)].width = w
SEV_FILL = {"Feedback": "FFDDEBF7", "Critical": "FFF4CCCC", "High": "FFFCE4D6", "Medium": "FFFFF2CC", "Low": "FFE2EFDA"}
ST_FILL = {"Open": "FFF4CCCC", "Fixed": "FFE2EFDA", "Pending Verify": "FFFFF2CC", "Invalid": "FFEDEDED", "As Designed": "FFEDEDED", "Stg Only": "FFDDEBF7", "Feedback": "FFDDEBF7", "Blocked": "FFFFEB9C", "Partial": "FFFFF2CC"}
for i, b in enumerate(BUGS, start=2):
    # คอลัมน์ I เก็บเฉพาะไฟล์ที่ไม่ใช่รูป — รูปอยู่คอลัมน์ J (ไฟล์ภาพหลักฐาน) ไม่ซ้ำกัน
    refs = "\n".join(x for x in b[8].split("\n") if x and not x.endswith(".png")) or None
    for col, val in enumerate((*b[:8], refs), start=1):
        c = wbug.cell(i, col, val)
        c.font = BOLD_FONT if col == 1 else BODY_FONT
        c.alignment = WRAP_TOP
        c.border = BORDER
    wbug.cell(i, 2).fill = PatternFill("solid", fgColor=SEV_FILL[b[1]])
    wbug.cell(i, 6).fill = PatternFill("solid", fgColor=ST_FILL[b[5]])
wbug.freeze_panes = "A2"

# --- Sheet 2: สรุป & Coverage ---
ws2 = wb.create_sheet("สรุป & Coverage")
ws2.column_dimensions["A"].width = 45
ws2.column_dimensions["B"].width = 60

r = 1
ws2.cell(r, 1, "Test Case Summary — MIMS Drug Information").font = SECTION_FONT
r += 2
for k, v in [
    ("Feature", "MIMS API → DB → MedEx / POS"),
    ("อ้างอิง", "Arincare_MIMS_DrugInfo_TestPlan.md (TP-MIMS-DRUGINFO-2026-01)"),
    ("Environment", "Staging (app-stg / pos-stg / api-stg.arincare.com)"),
    ("จำนวน Test Case ทั้งหมด", len(CASES)),
    ("Bug ที่พบ", " / ".join(f"{k} {v}" for k, v in Counter(b[1] for b in BUGS).items()) + f" — bug {sum(b[1] != "Feedback" for b in BUGS)} + feedback {sum(b[1] == "Feedback" for b in BUGS)} · สถานะ {RETEST[8:]}/{RETEST[5:7]}: " + " / ".join(f"{k} {v}" for k, v in Counter(b[5] for b in BUGS).items())),
    ("ผลรัน 2026-12-01/02 + รีเทส 09/12", " / ".join(f"{k} {v}" for k, v in Counter(result_of(c[0])[1] for c in CASES).most_common())),
]:
    ws2.cell(r, 1, k).font = BOLD_FONT
    ws2.cell(r, 2, v).font = BODY_FONT
    r += 1
r += 1

for title, idx, order in [
    ("สรุปตาม Priority", 2, ["Critical", "High", "Medium", "Low"]),
    ("สรุปตามกลุ่ม (Group)", 1, GROUPS),
    ("สรุปตามประเภท (Type)", 3, None),
]:
    ws2.cell(r, 1, title).font = SECTION_FONT
    r += 1
    for col, h in enumerate(["หัวข้อ", "จำนวน"], start=1):
        ws2.cell(r, col, h).font = HEADER_FONT
        ws2.cell(r, col).fill = HEADER_FILL
    r += 1
    counts = Counter(c[idx] for c in CASES)
    for k in order or sorted(counts):
        ws2.cell(r, 1, k).font = BODY_FONT
        ws2.cell(r, 2, counts[k]).font = BODY_FONT
        r += 1
    ws2.cell(r, 1, "รวม").font = BOLD_FONT
    ws2.cell(r, 2, len(CASES)).font = BOLD_FONT
    r += 2

ws2.cell(r, 1, "หมายเหตุ").font = SECTION_FONT
write_bullets(ws2, r + 1, PLAN_NOTES)

# ══════════════════════════════════════════════════════════════════════════════
# Test Data sheets — อ่านจาก data/mims-druginfo.testdata.ts (แหล่งเดียว ไม่ copy ข้อมูลซ้ำ)
# ══════════════════════════════════════════════════════════════════════════════

TD = json.loads(subprocess.run(
    ["npx", "tsx", "-e",
     "import * as d from './data/mims-druginfo.testdata.ts'; console.log(JSON.stringify(d))"],
    cwd=BASE, capture_output=True, text=True, check=True).stdout)

FLAG_FILL = PatternFill("solid", fgColor="FFC7CE")
FLAG_FONT = Font(name="Tahoma", size=10, color="9C0006")


def data_sheet(title, headers, widths, rows, height=None):
    """rows: list of (values, note) — แถวที่มี note ถูกไฮไลต์"""
    sh = wb.create_sheet(title)
    for col, (h, w) in enumerate(zip(headers, widths), start=1):
        c = sh.cell(1, col, h)
        c.fill, c.font, c.alignment, c.border = HEADER_FILL, HEADER_FONT, CENTER, BORDER
        sh.column_dimensions[get_column_letter(col)].width = w
    sh.freeze_panes = "A2"
    sh.auto_filter.ref = f"A1:{get_column_letter(len(headers))}{len(rows) + 1}"
    for i, (vals, note) in enumerate(rows, start=2):
        for col, v in enumerate(list(vals) + [note], start=1):
            c = sh.cell(i, col, "NULL" if v is None else v)
            c.border, c.font, c.alignment = BORDER, BODY_FONT, WRAP_TOP
        if height:
            sh.row_dimensions[i].height = height
        for col in range(1, len(headers) + 1):
            c = sh.cell(i, col)
            if note:
                c.fill = FLAG_FILL
                if col == len(headers):
                    c.font = FLAG_FONT


# --- Sheet: Test Data - Mapping ---
null_generic = {c["productCode"]: c["expectedGeneric"] for c in TD["nullGenericCases"]}
wrong_ing = {c["productCode"]: c["expected"] for c in TD["wrongIngredientCases"]}
type_sample = {v: k for k, v in TD["mimsTypeSamples"].items()}
map_rows = []
for m in TD["mimsMappings"]:
    code, notes = m["productCode"], []
    if code in null_generic:
        notes.append(f"DB-11 / OBS-9: ชื่อสามัญ NULL — ควรเป็น {null_generic[code]} (ยืนยันกับ MIMS)")
    if code in wrong_ing:
        notes.append(f"DB-12 / OBS-8: ตัวยาเกิน — ควรเป็น {wrong_ing[code]}")
    if code == TD["discontinuedProduct"]:
        notes.append("DB-04 / OBS-10: MIMS product เลิกผลิต")
    if code == TD["suffixProduct"]["productCode"]:
        notes.append(f"DB-13 / OBS-13: code มี suffix — ต้องไม่ชน {TD['suffixProduct']['baseCode']}")
    if code in type_sample:
        notes.append(f"DB-14: ตัวแทน MIMS type {type_sample[code]}")
    if m["mimsName"] in TD["mixedCaseNames"]:
        notes.append("DB-14: ชื่อตัวพิมพ์ปน ต้องแสดงตรงตัว")
    if code == TD["sameIngredientCase"]["source"]:
        notes.append("MX-18: สินค้าต้นทางสำหรับจับคู่ตัวยาเดียวกัน")
    vals = (m["id"], code, m["mimsGuid"], m["mimsType"], m["mimsName"], m["genericName"],
            m["createdAt"], m["updatedAt"], m["deletedAt"])
    map_rows.append((vals, "\n".join(notes)))
data_sheet("Test Data - Mapping",
           ["id", "product_code", "mims_guid", "mims_type", "ชื่อใน MIMS", "ชื่อสามัญ",
            "created_at", "updated_at", "deleted_at", "ใช้ในเคส / ข้อสังเกต"],
           [6, 14, 42, 13, 38, 34, 19, 19, 11, 52], map_rows)

# --- Sheet: Test Data - Sections ---
mapping_name = {m["id"]: m["mimsName"] for m in TD["mimsMappings"]}
interaction_ids = {c["sectionId"] for c in TD["interactionSections"]}
format_ids = {c["sectionId"] for c in TD["formattingCases"]}
atc_ids = {c["sectionId"] for c in TD["atcConcatenated"]}
artifact_ids = set(TD["artifactSectionIds"])
sec_rows = []
for s in TD["mimsSections"]:
    notes = []
    if s["id"] in interaction_ids:
        notes.append("DB-15 / OBS-14: ต้องลง tab ปฏิกิริยาระหว่างยา"
                     + (" — หัวข้อสะกดผิด" if s["title"] == "Drug Interacions" else ""))
    if s["mappingId"] == 2 and s["title"] == "Contraindications":
        notes.append(f"DB-16 / OBS-15: ข้อห้ามใช้ชุด {s['type']}")
    if s["id"] in format_ids:
        notes.append("MX-08: formatting")
    if s["title"] in TD["unmappedSectionTitles"]:
        notes.append("MX-19 / OBS-19: ไม่ตรงกับ 7 tabs")
    if s["title"] == "Indications and Dosage":
        notes.append("MX-20")
    if s["lang"] == "bm":
        notes.append("MX-22 / OBS-25: ภาษามาเลย์ ต้องไม่แสดง")
    if s["id"] in atc_ids:
        notes.append("DB-18 / OBS-24: ATC ต่อกัน")
    if s["id"] in artifact_ids:
        notes.append("OBS-26: artifact จากการ parse")
    vals = (s["id"], s["mappingId"], mapping_name[s["mappingId"]], s["type"], s["lang"] or "-",
            s["title"], s["sortOrder"], s["snippet"], s["body"], s["createdAt"])
    sec_rows.append((vals, "\n".join(notes)))
data_sheet("Test Data - Sections",
           ["id", "mapping_id", "ยา (ชื่อใน MIMS)", "section_type", "lang", "หัวข้อ", "sort_order",
            "Snippet (ใช้ assert บนจอ)", "body (HTML ดิบใน DB)", "created_at", "ใช้ในเคส / ข้อสังเกต"],
           [6, 11, 32, 13, 8, 40, 11, 50, 80, 19, 44], sec_rows, height=60)

# --- Sheet: Test Data - ตามเคส ---
case_rows = []
for k, p in TD["expectedPanel"].items():
    case_rows.append((("MX-03, MX-04, POS-03", f"Panel ข้อมูลยา — {k}", p["productCode"],
                       f"หัวข้อ: {p['title']}\nชื่อสามัญ: {p['genericName']}\nชื่อใน MIMS: {p['mimsName']}\n"
                       f"กลุ่มยา: {p['mimsClass']}\nหมวดหญิงตั้งครรภ์: {p['pregnancyCategory']}", "-"), ""))
for c in TD["formattingCases"]:
    case_rows.append((("MX-08", f"Formatting — section {c['sectionId']}", c["raw"], c["mustSee"], c["mustNotSee"]),
                      "คาดว่า fail จนกว่าจะแก้ (OBS-17)" if "' s" in c["mustNotSee"] else ""))
for k, v in TD["cozaarContraindications"].items():
    case_rows.append((("DB-16", f"Cozaar ข้อห้ามใช้ ชุด {k}", "PCO01174", v, "-"), ""))
sic = TD["sameIngredientCase"]
case_rows.append((("MX-18", "จับคู่ตัวยาเดียวกัน", sic["source"],
                   "ถ้า DB-12 แก้แล้ว ต้องไม่แนะนำ: " + ", ".join(sic["mustNotSuggestIfFixed"]),
                   "ไม่จับคู่ substring: " + ", ".join(sic["substringTraps"])),
                  "ต้องสร้างสินค้า substring trap บน staging ก่อน"))
case_rows.append((("DB-17", "ลำดับหัวข้อ Ampicillin (generic)", "PCO00248",
                   " → ".join(TD["ampicillinGenericOrder"]), "-"), ""))
case_rows.append((("MX-13", "Disclaimer", "ทุกสินค้า",
                   f"{TD['disclaimerThai']}\n{TD['disclaimerSnippet']}", "-"), ""))
for p in TD["xssPayloads"]:
    case_rows.append((("NF-03", "XSS payload (mock MIMS)", p, "แสดงเป็นข้อความ/ถูก sanitize",
                       "window.__mimsXss ต้องเป็น undefined"), "ใช้กับ mock เท่านั้น ห้ามใส่ DB ร่วม"))
data_sheet("Test Data - ตามเคส",
           ["TC-ID", "ชุดข้อมูล", "Input / Raw", "ต้องเห็น (Expected)", "ห้ามเห็น", "หมายเหตุ"],
           [18, 32, 44, 60, 36, 36], case_rows)

os.makedirs(os.path.dirname(OUT), exist_ok=True)
# ── ภาพผลเทสต่อเคส (คอลัมน์ P = ไฟล์, Q+ = ภาพย่อ) — ใช้ embed() ตัวเดียวกับ OCR GR ──
# ภาพจาก afterEach ของ spec (screenshots/medex-mims, pos-mims) + การ์ดหลักฐานเคส API (scripts/excel/mims-evidence-cards.ts)
# ไม่อยู่ใน git — ไม่มีไฟล์ก็แค่ไม่แปะ
import sys as _sys
_sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
try:
    from ocr_images import embed
    import PIL  # noqa: F401
except ImportError:
    embed = None
SHOT_DIRS = ["screenshots/mims-evidence", "screenshots/medex-mims", "screenshots/pos-mims"]

def shots_for(cid):
    pat = _re.compile(rf"(^|_){_re.escape(cid)}b?(_|\.)")
    out = []
    for d in SHOT_DIRS:
        p = os.path.join(BASE, d)
        if os.path.isdir(p):
            # ภาพที่ตั้งชื่อเฉพาะก่อน ภาพท้ายเทส (_end) ทีหลัง; ข้ามไฟล์ที่ขนาดเท่ากัน (ภาพซ้ำ)
            fs = sorted((f for f in os.listdir(p) if f.endswith(".png") and pat.search(f)), key=lambda f: (f.endswith("_end.png"), f))
            # ภาพท้ายเทส (_end) ซ้ำกับภาพที่ตั้งชื่อเฉพาะของเทสเดียวกัน → ไม่ใช้ _end
            test_of = lambda f: _re.match(r"((?:[A-Z]+-\d+b?_?)+)", f).group(1).rstrip("_")
            named = {test_of(f) for f in fs if not f.endswith("_end.png")}
            out += [os.path.join(d, f) for f in fs if not (f.endswith("_end.png") and test_of(f) in named)]
    seen, uniq = set(), []
    for f in out:
        size = os.path.getsize(os.path.join(BASE, f))
        if size not in seen:
            seen.add(size)
            uniq.append(f)
    return uniq[:3]

if embed:
    ws_tc = wb["Test Cases"]
    rows = [(r[0].row, [("res", f) for f in shots_for(r[0].value)]) for r in ws_tc.iter_rows(min_row=2)
            if r[10].value in ("Pass", "Fail", "Blocked") and shots_for(r[0].value)]
    embed(ws_tc, rows, 16, 15, "TC", titles=("ไฟล์ภาพผลเทส", "ภาพหน้าจอผลเทส"))
    # ชีต Bugs: คอลัมน์ I (ไฟล์หลักฐานเดิม) คงไว้ → J = ไฟล์ภาพ, K+ = ภาพย่อ
    _M, _P, _E = "screenshots/medex-mims/", "screenshots/pos-mims/", "screenshots/mims-evidence/"
    BUG_SHOTS = {
        "BUG-MIMS-01": [_M + "MX-18_ampi_alt.png", _P + "POS-11_ampi-alternatives.png", _P + "DB-12_PCO00259.png", _P + "DB-12_PCO01059.png"],
        "BUG-MIMS-02": [_M + "MX-18_ampi_alt.png", "docs/mims-discovery/probe-modal-0-alt.png"],
        "BUG-MIMS-03": [_P + "DB-11_PCO00158-A.png", _P + "DB-11_PCO03742.png", _P + "DB-11_PCO09292.png", _P + "DB-11_PCO10475.png"],
        "BUG-MIMS-04": [_E + "NF-04.png", "docs/mims-discovery/idor-retest-companies.png"],
        "BUG-MIMS-05": [_P + "DB-18_METROLEXB5_end.png"],
        "BUG-MIMS-06": [_P + "POS-02_no-mims-row.png", _P + "POS-02b_end.png"],
        "BUG-MIMS-07": [_M + "MX-20_indications_3850.png", _M + "MX-20_indications_98.png", _E + "MX-19.png"],
        "BUG-MIMS-08": [_P + "POS-06b_reopen-focus.png"],
        "BUG-MIMS-09": [_P + "MX-08_http_links.png"],
        "BUG-MIMS-10": [_M + "NF-03_xss.png", _P + "NF-03_xss.png"],
        "BUG-MIMS-11": [_E + "MX-19.png"],
        "BUG-MIMS-12": [_P + "POS-12_cozaar_end.png", _M + "MX-23_cozaar_mims-image.png"],
        "FB-MIMS-01": [_M + "MX-23_cozaar_mims-image.png", _M + "MX-23_smecta_mims-image.png"],
    }
    ws_bug = wb["Bugs"]
    missing = [f for fs in BUG_SHOTS.values() for f in fs if not os.path.exists(os.path.join(BASE, f))]
    if missing:
        print("ภาพ bug ที่ไม่พบ:", missing)
    brows = [(r[0].row, [("res", f) for f in BUG_SHOTS.get(r[0].value, []) if os.path.exists(os.path.join(BASE, f))])
             for r in ws_bug.iter_rows(min_row=2)]
    embed(ws_bug, [x for x in brows if x[1]], 10, 9, "bug", titles=("ไฟล์ภาพหลักฐาน", "ภาพหลักฐาน"))
    no_shot = [r[0].value for r in ws_tc.iter_rows(min_row=2) if r[10].value in ("Pass", "Fail") and not shots_for(r[0].value)]
    if no_shot:
        print("เคสที่รันแล้วแต่ไม่มีภาพ:", no_shot)

wb.save(OUT)
print(f"Saved: {OUT}")
print(f"Test Cases: {len(CASES)}")
print(Counter(c[2] for c in CASES))
for m in matrix:
    print(m)
