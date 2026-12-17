"""
create-blocklist-excel.py
สร้าง Excel รวม Test Plan + Test Case สำหรับฟีเจอร์ "บล็อกการเข้าถึง (Security / Blocklist)"
เนื้อหาแปลงมาจาก TEST-CASES-Blocklist.md (52 เคส, 6 กลุ่ม A-F)
Sheets: Test Plan, Test Cases, สรุป & Coverage
สถานะ: ยังไม่ execute เคสใดเลย (Not Run ทั้งหมด) — สร้างไว้เพื่อเตรียม test round บน staging
"""

import os
import openpyxl
from openpyxl.styles import PatternFill, Font, Alignment, Border, Side
from openpyxl.utils import get_column_letter
from collections import Counter

BASE = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = os.path.join(BASE, "docs", "test-cases", "Arincare_Security_Blocklist_TestCases.xlsx")

# ── Styles (ตาม convention เดิม: create-medex-cart-badge-excel.py) ──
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
SUBHEAD_FONT = Font(name="Tahoma", bold=True, size=10, color="1F4E78")


def write_table(ws, row, headers, data_rows, col_widths, header_col_start=1):
    for col, (h, w) in enumerate(zip(headers, col_widths), start=header_col_start):
        c = ws.cell(row, col, h)
        c.fill = HEADER_FILL
        c.font = HEADER_FONT
        c.alignment = CENTER
        c.border = BORDER
        ws.column_dimensions[get_column_letter(col)].width = max(
            ws.column_dimensions[get_column_letter(col)].width or 0, w)
    row += 1
    for data in data_rows:
        for col, val in enumerate(data, start=header_col_start):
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
# Test Plan content (จากหัวเอกสาร TEST-CASES-Blocklist.md)
# ══════════════════════════════════════════════════════════════════════════════

PLAN_META = [
    ("เลขที่เอกสาร", "TC-SEC-BLOCKLIST-2026-01"),
    ("Module", "Security"),
    ("Feature", "บล็อกการเข้าถึง (Blocklist) — User-Agent / IP Rule Management + Enforcement"),
    ("Environment", "Staging (admin-stg.arincare.com/blocked-access-rules)"),
    ("Total Cases", "52"),
]

PLAN_WARNINGS = [
    "ห้ามรันชุดนี้บน Production — มีเคสเพิ่ม rule แล้วบล็อก traffic จริง",
    "เตรียมช่องทางสำรองเข้าถึง admin (VPN / SSH / whitelist IP ของ QA) เพื่อกัน self-lockout",
    "ทุกเคสที่สร้าง rule ต้องลบทิ้ง + กด \"ล้าง Redis Cache\" ใน Post-condition เสมอ",
    "อย่าใช้ Postman ยิงเทส enforcement เพราะมี rule \"Postman\" อยู่ในระบบ — ให้ใช้ curl หรือ Playwright แทน",
]

PLAN_EXIT = [
    "Pass rate ≥ 95%",
    "Critical bugs = 0 (open)",
    "TC-BL-015 (False Positive) ผ่าน 100% — ห้ามมี UA ผู้ใช้จริงถูกบล็อก",
    "TC-BL-031 (Whitelist) ผ่าน 100% — payment/webhook ต้องเข้าได้เสมอ",
    "TC-BL-039 + TC-BL-034 ผ่าน — ลบ/ปิด rule แล้วต้องเลิกบล็อกจริง",
    "TC-BL-043 ผ่าน — Redis ล่มแล้วเว็บต้องไม่ล่มตาม",
    "TC-BL-046 ถึง 050 (Security) ผ่านทั้งหมด",
    "มี Runbook สำหรับผู้ดูแลระบบ ล็อกตัวเองออกจากระบบ",
    "QA + PM sign-off",
]

MATRIX_HEADERS = ["Group", "ช่วง", "หัวข้อ", "จำนวน", "Critical", "High"]
MATRIX = [
    ("A", "TC-BL-001 – 012", "CRUD & Form Validation", 12, 1, 6),
    ("B", "TC-BL-013 – 024", "Matching Logic — User-Agent", 12, 4, 6),
    ("C", "TC-BL-025 – 032", "Matching Logic — IP / CIDR", 8, 3, 4),
    ("D", "TC-BL-033 – 039", "Enforcement & Status Toggle", 7, 4, 3),
    ("E", "TC-BL-040 – 045", "Redis Cache", 6, 3, 3),
    ("F", "TC-BL-046 – 052", "Security & Authorization", 7, 5, 2),
]

PLAN_DISCOVERY = [
    "Selector จริง (สำรวจ 2026-09-14 ผ่าน docs/blocklist-discovery/): List filter select#filter-type[name=type], "
    "search input[name=q]; ตาราง table.table-bordered; toggle สถานะเป็นฟอร์ม POST /blocked-access-rules/{id}/toggle; "
    "ลบใช้ native window.confirm(\"ยืนยันการลบกฎการบล็อกนี้?\"); Add form: select#input-type, select#input-match-type, "
    "input#input-pattern, input#input-description, checkbox[name=is_active]",
    "match_type มี 4 ค่าจริง: contains/exact/regex/cidr — cidr แยกเป็น match_type ของตัวเอง ไม่ auto จาก type=ip (กระทบ TC-BL-026)",
    "ปุ่ม \"ล้าง Redis Cache\" เป็นแค่ <a href=\"/blocked-access-rules/clear-cache\"> ธรรมดา (GET, ไม่มี CSRF token ผูกเลย) "
    "— ต้องตรวจร่วมกับ TC-BL-047/048",
    "ปัจจุบันบน staging มี rule 16 รายการ เป็น User-Agent ทั้งหมด — ยังไม่มี IP-type rule เลย ต้องสร้างเองก่อนรัน Group C",
    "หน้านี้มี PHP Debugbar inject element ปลอมท้าย DOM เหมือนหน้า Popup Notification เดิม (table/input[name=uri,ip,method] "
    "ปลอม) — เขียน automation ต้อง scope selector ที่ table.table-bordered เท่านั้น ห้าม query document กว้างๆ",
]

# ══════════════════════════════════════════════════════════════════════════════
# Test Cases — แปลงมาจาก TEST-CASES-Blocklist.md ทั้ง 52 เคส
# tuple: (tc_id, group, priority, type, precondition, test_data, steps, expected)
# ══════════════════════════════════════════════════════════════════════════════

GA = "A - CRUD & Form Validation"
GB = "B - Matching Logic (User-Agent)"
GC = "C - Matching Logic (IP/CIDR)"
GD = "D - Enforcement & Status Toggle"
GE = "E - Redis Cache"
GF = "F - Security & Authorization"

CASES = [
("TC-BL-001", GA, "Critical", "Functional",
 "Login ด้วย account role = Admin; อยู่ที่หน้า บล็อกการเข้าถึง (Security / Blocklist); ยังไม่มี rule pattern \"QATestBot\"",
 "Type=User-Agent, Match=contains, Pattern=QATestBot, Description=\"QA Test - Functional\", Active=ติ๊ก",
 "1. คลิก \"+ เพิ่มกฎการบล็อก\"\n2. เลือกประเภท = User-Agent\n3. เลือก Match = contains\n4. กรอก Pattern = QATestBot\n"
 "5. กรอกคำอธิบาย\n6. ตรวจว่า checkbox Active ติ๊กอยู่\n7. คลิก \"บันทึก\"",
 "Redirect กลับหน้า list + success message; rule ใหม่ปรากฏพร้อม badge ถูกต้อง; ตัวเลข \"ทั้งหมด X รายการ\" +1\n"
 "Post-condition: ลบ rule นี้ + ล้าง Redis Cache"),

("TC-BL-002", GA, "High", "Negative/Validation",
 "อยู่ที่หน้า \"เพิ่มกฎการบล็อก\"", "Pattern/Value เว้นว่าง",
 "1. เลือก Type=User-Agent, Match=contains\n2. เว้น Pattern/Value ว่าง\n3. คลิก \"บันทึก\"",
 "ไม่บันทึกลง DB; แสดง validation error ภาษาไทยเฉพาะช่อง Pattern/Value; ค่าช่องอื่นไม่หาย (ไม่ reset form)"),

("TC-BL-003", GA, "High", "Negative/Edge",
 "อยู่ที่หน้าเพิ่มกฎการบล็อก", "Pattern = \"   \" (space 3 ตัว)",
 "1. กรอก Pattern = \"   \"\n2. คลิก \"บันทึก\"",
 "ระบบต้อง trim แล้วถือว่าว่างเปล่า → แสดง validation error; ห้ามบันทึกสำเร็จเพราะ \"contains ค่าว่าง\" จะ match ทุก request "
 "→ บล็อกทั้งระบบ (ถ้าบันทึกได้ = 🔴 Critical Bug)"),

("TC-BL-004", GA, "Medium", "Negative",
 "มี rule \"python-requests\" (contains, User-Agent) อยู่แล้ว", "-",
 "1. เพิ่ม rule ใหม่ Type=User-Agent, Match=contains, Pattern=python-requests\n2. คลิก \"บันทึก\"",
 "แสดง error \"รายการนี้มีอยู่แล้วในระบบ\" หรือ merge เป็นรายการเดียว ไม่เกิดรายการซ้ำ\n"
 "Note: ถ้าระบบอนุญาตให้ซ้ำได้ ให้ยืนยันกับ SA ว่าเป็น design ที่ตั้งใจ"),

("TC-BL-005", GA, "Medium", "Edge",
 "มี rule \"python-requests\" อยู่แล้ว", "Pattern = \"PYTHON-REQUESTS\" (ตัวพิมพ์ใหญ่)",
 "1. เพิ่ม rule ใหม่ด้วย Pattern ตัวพิมพ์ใหญ่ทั้งหมด\n2. คลิก \"บันทึก\"",
 "เนื่องจาก match เป็น Case-Insensitive ควรถือว่าซ้ำและแจ้งเตือน; ถ้าบันทึกได้ = rule ซ้ำซ้อนกระทบ performance (Minor Bug)"),

("TC-BL-006", GA, "High", "Functional",
 "มี rule \"QATestBot\" อยู่ในระบบ", "-",
 "1. คลิก \"แก้ไข\" ที่แถว QATestBot\n2. ตรวจว่า form pre-fill ค่าเดิมครบ\n3. แก้ Pattern เป็น QATestBotEdited + แก้ Description\n"
 "4. คลิก \"บันทึก\"",
 "Form pre-fill ถูกต้องครบทุกช่อง; หลังบันทึกตารางแสดงค่าใหม่; ไม่เกิดรายการใหม่เพิ่ม; rule เดิมไม่หลงเหลือ "
 "(ทดสอบ enforcement ร่วมด้วย ดู TC-BL-042)"),

("TC-BL-007", GA, "High", "Functional",
 "มี rule \"QATestBotEdited\" อยู่", "-",
 "1. คลิก \"ลบ\" ที่แถวนั้น\n2. สังเกตว่ามี confirm dialog หรือไม่\n3. กด \"ยกเลิก\" → ตรวจว่า rule ยังอยู่\n"
 "4. คลิก \"ลบ\" อีกครั้ง → กดยืนยัน",
 "ต้องมี confirm dialog (ถ้าไม่มี = 🟠 Major UX Bug — ลบ security rule ได้ทันทีไม่ยืนยัน); ยกเลิก → rule ยังอยู่ครบ; "
 "ยืนยัน → rule หายจากตาราง จำนวนรวมลด 1\n"
 "🔎 ยืนยันจริง 2026-09-14: ใช้ native window.confirm(\"ยืนยันการลบกฎการบล็อกนี้?\") มี dialog จริง"),

("TC-BL-008", GA, "Low", "Functional",
 "-", "-",
 "1. เข้าหน้าเพิ่มกฎการบล็อก กรอกข้อมูลครบ\n2. คลิก \"ยกเลิก\"",
 "กลับหน้า list โดยไม่บันทึก; ไม่มี rule ใหม่เกิดขึ้น"),

("TC-BL-009", GA, "Medium", "Functional",
 "มีทั้ง rule ประเภท User-Agent และ IP อย่างน้อยประเภทละ 1", "-",
 "1. เลือก dropdown ประเภท = User-Agent → ค้นหา\n2. เลือก = IP → ค้นหา\n3. เลือก = ทั้งหมด → ค้นหา",
 "ข้อ 1 เห็นเฉพาะ badge User-Agent; ข้อ 2 เห็นเฉพาะ badge IP; ข้อ 3 เห็นครบทุกรายการ; ตัวเลขรวม+pagination อัปเดตตาม filter\n"
 "🔎 พบจริง 2026-09-14: ปัจจุบัน staging ไม่มี rule ประเภท IP เลย (16 rule เป็น User-Agent ทั้งหมด) — filter type=ip "
 "จะได้ \"ไม่พบรายการกฎการบล็อก\" ต้องสร้าง IP rule เองก่อนถึงจะเทสเคสนี้ได้ครบ"),

("TC-BL-010", GA, "Medium", "Functional",
 "-",
 "คำค้น: \"python\" (เจอ python-requests/httpx), \"PYTHON\" (case-insensitive), \"Automation\" (จากคำอธิบาย), "
 "\"ไม่มีคำนี้แน่นอน\" (ไม่เจอ), \"%\" (ทดสอบ SQL LIKE wildcard)",
 "1. ค้นหาแต่ละคำทีละคำ",
 "คำค้น 1-3 แสดงผลถูกต้อง; คำค้น 4 แสดง empty state เข้าใจง่าย ไม่ error; คำค้น 5 ต้องค้นหา \"%\" ตามตัวอักษร "
 "ไม่ match ทุกรายการ (ถ้า match ทุกรายการ = SQL LIKE injection 🟠 Major)"),

("TC-BL-011", GA, "Low", "Functional",
 "มีข้อมูล > 10 รายการ (ปัจจุบัน 16 รายการ/2 หน้า)", "-",
 "1. ตรวจหน้า 1 แสดง 10 รายการ\n2. คลิกหน้า 2 → แสดง 6 รายการที่เหลือไม่ซ้ำ\n3. ทดสอบปุ่ม « ‹ › »\n"
 "4. ตั้ง filter=User-Agent แล้วเปลี่ยนหน้า",
 "ข้อมูลไม่ซ้ำ/ไม่ตกหล่นข้ามหน้า; filter/keyword คงอยู่เมื่อเปลี่ยนหน้า (state persistence)\n"
 "🔎 พบจริง: pagination href=\"#\" ใน HTML แต่มี JS navigate ไป ?page=2 จริง ไม่ใช่ dead link"),

("TC-BL-012", GA, "Medium", "Edge/Boundary",
 "-",
 "Pattern ยาว 255 ตัวอักษร (ควรบันทึกได้); 256 ตัวอักษร (ตัด/error ที่เข้าใจได้); 10,000 ตัวอักษร (ต้องไม่ 500); "
 "1 ตัวอักษร เช่น \"a\" (ควรเตือนเพราะจะบล็อก UA เกือบทั้งหมด)",
 "1. ทดสอบบันทึกแต่ละความยาว",
 "มี maxlength ที่ frontend + validate ซ้ำที่ backend; ไม่มี stack trace/SQL error หลุดหน้าจอ; pattern สั้นมากควรมี "
 "warning/confirm ก่อนบันทึก (Improvement)"),

# ── GROUP B ──
("TC-BL-013", GB, "Critical", "Functional",
 "active rule Type=User-Agent, Match=contains, Pattern=QATestBot; ล้าง Redis Cache แล้ว",
 "UA: \"Mozilla/5.0 (compatible; QATestBot/1.0; +http://test.com/bot)\"",
 "1. ยิง GET request พร้อม UA ข้างต้น",
 "ได้ HTTP 403 (หรือ status ตาม spec); body แสดงหน้า blocked ที่กำหนด; มี log บันทึก timestamp/IP/UA"),

("TC-BL-014", GB, "Critical", "Functional",
 "active rule pattern = QATestBot",
 "UA-1 qatestbot/1.0, UA-2 QATESTBOT/1.0, UA-3 QaTeStBoT/1.0",
 "1. ยิงแต่ละ UA",
 "ทั้ง 3 กรณีต้องถูกบล็อก (403); ถ้ามีกรณีใดหลุด = 🔴 Critical (bypass แค่เปลี่ยน case)"),

("TC-BL-015", GB, "Critical", "Functional/Regression",
 "เปิดใช้งาน rule ทั้งหมดตามหน้า production",
 "6 UA จริง: Chrome/Windows, Safari/iPhone, Firefox/Mac, Chrome/Android, LINE, Googlebot",
 "1. ยิงแต่ละ UA ที่ \"ไม่ควร\" ถูกบล็อก",
 "ทุกตัวต้องได้ HTTP 200; ถ้ามีตัวใดถูกบล็อก = 🔴 Critical (บล็อกผู้ใช้จริง)\n"
 "Note: ข้อ 6 (Googlebot) ต้องยืนยันกับ PM ว่าอนุญาตจริงเพื่อ SEO"),

("TC-BL-016", GB, "High", "Edge",
 "มี rule \"curl\", \"Selenium\", \"libredtail\"",
 "rule curl vs UA \"Mozilla/5.0 (Accuracy Browser)\" → คาดว่าผ่าน; rule Selenium vs UA \"SeleniumSafeBrowser/1.0\" "
 "→ คาดว่าบล็อก (ตาม contains); rule libredtail vs UA \"LibreOffice/7.5\" → คาดว่าผ่าน",
 "1. ยิงแต่ละคู่",
 "พฤติกรรมตรงนิยาม contains ตาม spec; ถ้าเจอ false-positive จาก contains ที่ block เกินจำเป็น escalate ให้ SA "
 "พิจารณาเปลี่ยนเป็น regex"),

("TC-BL-017", GB, "High", "Functional",
 "สร้าง rule Match=exact, Pattern=\"QATestBot/1.0\"",
 "UA-1 \"QATestBot/1.0\" (ควรบล็อก); UA-2 \"QATestBot/1.0.1\" (ควรผ่าน); UA-3 \"Mozilla QATestBot/1.0\" (ควรผ่าน); "
 "UA-4 \" QATestBot/1.0 \" มี space (ตรวจ trim)",
 "1. ยิงแต่ละ UA",
 "เฉพาะ UA-1 ถูกบล็อก; ถ้า UA-2/UA-3 ถูกบล็อกด้วย = exact ทำงานเหมือน contains (🟠 Major Bug)"),

("TC-BL-018", GB, "High", "Functional",
 "สร้าง rule Match=regex, Pattern=\"^QABot/[0-9]+\\.[0-9]+$\"",
 "UA-1 \"QABot/1.0\" (ควรบล็อก); UA-2 \"QABot/12.34\" (ควรบล็อก); UA-3 \"QABot/x.y\" (ควรผ่าน); "
 "UA-4 \"MyQABot/1.0\" (ควรผ่าน เพราะมี ^)",
 "1. ยิงแต่ละ UA",
 "ผลตรงตาม regex ทุกกรณี; ยืนยัน regex flavor ที่ backend ใช้จริง (PCRE/POSIX) กับ Dev"),

("TC-BL-019", GB, "High", "Negative",
 "-", "Pattern regex ไม่ถูกต้อง: \"[unclosed\", \"(((\", \"*invalid\"",
 "1. เพิ่ม rule Match=regex ด้วย pattern เหล่านี้\n2. คลิก \"บันทึก\"\n3. ถ้าบันทึกได้ → ยิง request ทดสอบ",
 "ระบบต้อง validate regex ตอนบันทึกและแสดง error ที่เข้าใจง่าย; ถ้าบันทึกได้แล้วทำเว็บ 500 ตอน match = 🔴 Critical "
 "(ทั้งเว็บล่มจาก regex ผิด)"),

("TC-BL-020", GB, "High", "Edge/Negative",
 "-", "curl -H \"User-Agent:\" (header ว่าง)",
 "1. ยิง request โดยไม่มี User-Agent header",
 "ระบบต้องไม่ error (ไม่ 500); พฤติกรรมตรงกับ policy ที่ SA กำหนด; ต้องไม่มี rule \"contains ค่าว่าง\" หลงเหลืออยู่ "
 "(เกี่ยวกับ TC-BL-003)"),

("TC-BL-021", GB, "Medium", "Edge",
 "-",
 "UA-1 ภาษาไทย \"ทดสอบข้อมูล/1.0\"; UA-2 มี emoji \"Bot🤖Crawler/2.0\"; UA-3 \"Mozilla/5.0 <script>alert(1)</script>\"; "
 "UA-4 \"Mozilla/5.0 ' OR '1'='1\"",
 "1. ยิงแต่ละ UA",
 "ระบบประมวลผลได้โดยไม่ error; UA-3 เมื่อถูกบันทึกลง log แล้วแสดงในหน้า admin ต้อง escape ไม่เกิด Stored XSS; "
 "UA-4 ไม่เกิด SQL error/ข้อมูลถูกแก้ไขใน DB"),

("TC-BL-022", GB, "Medium", "Edge/Performance",
 "-", "UA ยาว 8,000 ตัวอักษร (A ล้วน)",
 "1. ยิง request ด้วย UA ยาวมาก",
 "ไม่ทำให้ server 500/timeout; response time ยังปกติ (< 1s); ถ้า web server ตอบ 431/414 ยอมรับได้ แต่ต้องไม่ 500"),

("TC-BL-023", GB, "High", "Security",
 "active rule pattern = GPTBot",
 "UA-1 \"GPT Bot/1.0\" (คาดว่าผ่าน — bypass); UA-2 \"GPT-Bot/1.0\" (คาดว่าผ่าน); UA-3 \"GPTBot\\t/1.0\" (คาดว่าบล็อก)",
 "1. ยิงแต่ละ UA",
 "ผลลัพธ์สอดคล้องพฤติกรรม contains; บันทึกเป็น Known Limitation ว่า contains bypass ได้ง่าย ควรเสริม rate limit/IP "
 "reputation (ไม่ใช่บั๊ก แต่ควรแจ้ง PM)"),

("TC-BL-024", GB, "Medium", "Integration",
 "rule A \"QATest\" (Active) + rule B \"QATestBot\" (Inactive)", "UA: \"QATestBot/1.0\"",
 "1. ยิง request ด้วย UA ข้างต้น",
 "ถูกบล็อกจาก rule A (ที่ Active); log ระบุว่า match rule ไหน; ถ้า log ไม่ระบุ rule ID = จุดปรับปรุง (ตาม incident ในอนาคต)"),

# ── GROUP C ──
("TC-BL-025", GC, "Critical", "Functional",
 "มีเครื่อง/VM ทดสอบที่ทราบ public IP แน่ชัด และไม่ใช่ IP ของ QA เอง; จด IP ของ QA ไว้กันล็อกตัวเอง",
 "Pattern = 203.0.113.45 (IP เครื่องทดสอบ)",
 "1. เพิ่ม rule Type=IP, Pattern=203.0.113.45, Active\n2. ล้าง Redis Cache\n3. ยิง request จากเครื่องที่ IP ตรงกัน\n"
 "4. ยิง request จากเครื่อง QA (IP อื่น)",
 "ข้อ 3 ถูกบล็อก (403); ข้อ 4 ผ่านปกติ (200)\nPost-condition: ลบ rule + ล้าง cache"),

("TC-BL-026", GC, "Critical", "Functional",
 "rule Type=IP, Pattern=203.0.113.0/24",
 "Boundary: 203.0.113.0 (บล็อก-network addr), .1 (บล็อก), .128 (บล็อก), .255 (บล็อก-broadcast), "
 "203.0.112.255 (ผ่าน-นอกวงล่าง), 203.0.114.0 (ผ่าน-นอกวงบน)",
 "1. ยิง request จากแต่ละ IP",
 "ผลตรงตามการคำนวณทุกจุด; ถ้าขอบเขต subnet คำนวณผิด = 🔴 Critical"),

("TC-BL-027", GC, "High", "Negative/Validation",
 "-",
 "999.999.999.999, 192.168.1, 192.168.1.0/33, 192.168.1.0/-1, abc.def.ghi.jkl, 192.168.1.1;DROP (ทั้งหมดควร reject); "
 "0.0.0.0/0 (ระวังพิเศษ — จะบล็อกทั้งอินเทอร์เน็ต)",
 "1. ทดสอบบันทึกแต่ละค่า",
 "ทุกค่าแสดง validation error ภาษาไทยเข้าใจง่าย; ไม่มีค่าใดถูกบันทึกลง DB; ถ้า 0.0.0.0/0 บันทึกได้และ active = 🔴 Critical "
 "(เว็บล่มทั้งระบบ)"),

("TC-BL-028", GC, "Medium", "Functional/Edge",
 "-",
 "::1, 2001:db8::1, 2001:db8::/32, 2001:0db8:0000:0000:0000:0000:0000:0001 (รูปแบบเต็ม ต้อง match กับรูปแบบย่อ)",
 "1. ทดสอบบันทึกและ match แต่ละรูปแบบ",
 "ถ้า spec รองรับ IPv6 → บันทึกและ match ถูกต้อง รวมรูปแบบย่อ/เต็มที่เป็น IP เดียวกัน; ถ้ายังไม่รองรับ → ต้องแสดง error "
 "ชัดเจน ไม่ใช่บันทึกได้แต่ไม่ทำงาน (silent fail)"),

("TC-BL-029", GC, "Critical", "Integration/Security",
 "ตรวจว่าเว็บอยู่หลัง Cloudflare/nginx/Load Balancer หรือไม่; rule บล็อก IP 203.0.113.45", "-",
 "1. ยิง request จาก IP อื่นพร้อม header X-Forwarded-For: 203.0.113.45\n2. ยิง request จาก IP 203.0.113.45 จริง",
 "ทั้ง 2 ข้อควรถูกบล็อกเหมือนกัน (ถ้าระบบเชื่อ XFF จาก client ที่ไม่ใช่ trusted proxy = 🔴 Critical Security Bug "
 "เพราะ spoof header หลบเลี่ยงการบล็อกหรือใส่ร้าย IP คนอื่นได้); ต้องเชื่อ XFF เฉพาะจาก trusted proxy list เท่านั้น"),

("TC-BL-030", GC, "Medium", "Integration",
 "-", "Pattern = \"Chrome\" (ค่าที่ไม่ใช่ IP)",
 "1. เพิ่ม rule Type=IP, Pattern=\"Chrome\"",
 "ต้องถูกดิสก์ตอน validate เพราะไม่ใช่รูปแบบ IP; ถ้าบันทึกได้แล้วไปเทียบกับ User-Agent ด้วย = logic ปนกัน (🟠 Major)"),

("TC-BL-031", GC, "Critical", "Regression/Business Critical",
 "ตรวจสอบกับ DevOps ว่า IP/UA ต่อไปนี้อยู่ในระบบหรือไม่",
 "Payment Gateway webhook (2C2P/Omise callback IP), Health check/Uptime monitor, LINE Messaging API webhook, "
 "Internal API/Cron job server, Google Search Console/Googlebot",
 "1. ทดสอบเข้าถึงระบบจากแต่ละ IP/UA",
 "ทุกตัวเข้าถึงระบบได้ปกติ ไม่ถูกบล็อกจาก blocklist ทั้งหมด; ถ้า payment webhook โดนบล็อก = 🔴 ธุรกรรมสูญหาย escalate ทันที"),

("TC-BL-032", GC, "Critical", "Security/Usability",
 "-", "-",
 "1. ตรวจสอบ public IP ของเครื่องตัวเอง\n2. พยายามเพิ่ม rule Type=IP ด้วย IP ตัวเอง\n"
 "3. พยายามเพิ่ม rule Type=User-Agent ด้วยค่า UA ของ browser ที่ใช้อยู่จริง (เช่น contains \"Chrome\")",
 "ระบบควรมีการเตือนและ/หรือดิสก์ พร้อมข้อความอธิบาย; ถ้าไม่มีการป้องกัน admin ล็อกตัวเองออกจากระบบได้จริง ไม่มีทางแก้ไข "
 "นอกจากเข้าถึง DB = 🟠 Major (ควรมีอย่างน้อย confirm dialog เตือน)\n"
 "Note: ถ้าล็อกตัวเองจริง ให้แก้ผ่าน SQL/แก้ตรง DB แล้วล้าง Redis cache"),

# ── GROUP D ──
("TC-BL-033", GD, "Critical", "Functional",
 "rule \"Postman\" มีสถานะ \"ปิดใช้งาน\" (ตามหน้าจอปัจจุบัน); ล้าง Redis Cache แล้ว", "UA: \"PostmanRuntime/7.36.0\"",
 "1. ยิง request ด้วย UA ข้างต้น",
 "request เข้าเว็บได้ปกติ (200); ถ้ายังถูกบล็อก = ระบบไม่เช็ค field is_active (🔴 Critical)"),

("TC-BL-034", GD, "Critical", "Functional",
 "-", "-",
 "1. สร้าง rule \"QATestBot\" สถานะเปิด → ยืนยันว่าบล็อกได้จริง\n2. กดเปลี่ยนสถานะเป็น \"ปิดใช้งาน\"\n"
 "3. ยิง request ด้วย UA เดิมทันที (ไม่กดล้าง cache)\n4. บันทึกเวลาที่เริ่มผ่านได้",
 "ต้องผ่านทันทีหรือภายใน TTL ที่กำหนดตาม spec; ถ้าต้องกด \"ล้าง Redis Cache\" ด้วยมือเสมอ ต้องระบุไว้ชัดเจนในคู่มือ admin "
 "มิฉะนั้นถือเป็น 🟠 Major UX Bug"),

("TC-BL-035", GD, "High", "Functional",
 "-", "-",
 "1. เปิดใช้งาน rule ที่ปิดอยู่\n2. ยิง request ที่ควรถูกบล็อก",
 "ต้องถูกบล็อกภายใน TTL ที่กำหนด; delay ตอน \"เริ่มบล็อก\" ควรน้อยกว่า delay ตอน \"เลิกบล็อก\" เพราะเวลาเจอ attack จริง "
 "ต้องบล็อกให้ไวที่สุด"),

("TC-BL-036", GD, "High", "Functional",
 "-", "-", "1. ยิง request ที่ถูกบล็อก แล้วตรวจสอบ response ทุกส่วน",
 "Status code ตรงตาม spec (เช่น 403 Forbidden); ไม่รั่วข้อมูลระบบ (ไม่มี framework version/stack trace/server path); "
 "ไม่มี header Set-Cookie session ใหม่; หน้าที่แสดงเข้าใจง่าย ไม่ดูเหมือน false positive; ระวังการตอบ 200 พร้อมหน้าเปล่า "
 "เพราะ SEO/monitoring จะตรวจไม่เจอ"),

("TC-BL-037", GD, "Critical", "Integration",
 "-",
 "ยิงด้วย UA ที่ถูกบล็อกทุก path: GET /, GET /login, POST /api/v1/xxx (ควรบล็อกทั้งหมด); GET /static/app.css "
 "(ตรวจ policy); GET /health (ควรผ่านให้ monitoring ทำงาน); GET /robots.txt (ควรผ่าน)",
 "1. ยิงแต่ละ path",
 "middleware ทำงานครอบคลุมทุก route ตาม spec; ถ้า /api/* หลุด = bypass เข้าระบบสำคัญได้ (🔴 Critical)"),

("TC-BL-038", GD, "High", "Functional",
 "-", "-", "1. ยิง request ที่ถูกบล็อกหลายครั้ง แล้วตรวจ log",
 "ทุกครั้งที่บล็อกมี log บันทึก timestamp, IP, User-Agent, rule ที่ match, URL ที่เข้า; log ไม่บันทึกข้อมูลอ่อนไหว "
 "(password, token); log ไม่โตเร็วจนกินพื้นที่ disk เมื่อเจอ bot ยิงถี่ (ควรมี rate limit ใน log)"),

("TC-BL-039", GD, "Critical", "Functional",
 "-", "-",
 "1. สร้าง rule \"QATestBot\" → ยืนยันว่าบล็อกได้\n2. ลบ rule\n3. ยิง request ด้วย UA เดิม",
 "ต้องผ่านทันที (200); ถ้ายังถูกบล็อกหลังลบแล้ว = cache ค้าง (🔴 Critical) — ผู้ใช้จริงเข้าเว็บไม่ได้แม้ admin ลบ rule ไปแล้ว"),

# ── GROUP E ──
("TC-BL-040", GE, "High", "Functional",
 "-", "-",
 "1. คลิกปุ่ม \"ล้าง Redis Cache\"\n2. สังเกต feedback",
 "แสดง success message ทันที; ตรวจสอบใน Redis ว่า key ที่เกี่ยวข้องถูกลบจริง (redis-cli KEYS \"blocklist*\"); "
 "ล้างเฉพาะ key ของ blocklist — ห้ามเป็น FLUSHALL ที่ทำลาย session ผู้ใช้ทั้งระบบ (ถ้าเป็น FLUSHALL = 🔴 Critical)\n"
 "🔎 พบจริง 2026-09-14: ปุ่มนี้เป็นแค่ <a href=\"/blocked-access-rules/clear-cache\"> ธรรมดา (GET, ไม่มี CSRF token) "
 "— ควรตรวจร่วมกับ TC-BL-047/048"),

("TC-BL-041", GE, "Critical", "Integration",
 "-", "-",
 "1. ยิง request ด้วย UA \"QAFreshBot/1.0\" → ควรผ่าน (200)\n2. เพิ่ม rule contains \"QAFreshBot\" Active (ไม่กดล้าง cache)\n"
 "3. ยิง request ซ้ำทุก 10 วินาที จับเวลาที่จะถูกบล็อก",
 "ต้องถูกบล็อกภายในเวลาที่ยอมรับได้ตาม spec; บันทึกเวลาจริงเทียบกับ baseline"),

("TC-BL-042", GE, "High", "Integration",
 "-", "-",
 "1. rule contains \"QABotA\" (active) → ยืนยันว่าบล็อก UA \"QABotA/1.0\" ได้\n2. แก้ pattern เป็น \"QABotB\"\n"
 "3. ยิง UA \"QABotA/1.0\" → ควรผ่าน\n4. ยิง UA \"QABotB/1.0\" → ควรบล็อก",
 "ทั้ง 2 กรณีต้องถูกต้องตามข้างต้น; ถ้า pattern เก่ายังบล็อกอยู่ = cache ไม่ invalidate ตอน update (🟠 Major)"),

("TC-BL-043", GE, "Critical", "Integration/Resilience",
 "ประสานงาน DevOps เพื่อ stop Redis service ชั่วคราวบน staging", "-",
 "1. หยุด Redis\n2. เข้าเว็บด้วย UA ปกติ\n3. เข้าเว็บด้วย UA ที่ควรถูกบล็อก\n4. เข้าหน้า admin Blocklist\n"
 "5. กดปุ่ม \"ล้าง Redis Cache\"\n6. เปิด Redis กลับมา",
 "ข้อ 2: ผู้ใช้ปกติต้องเข้าได้เสมอ (fallback อ่าน DB) ไม่กระทบเว็บทั้งระบบ; ข้อ 3: policy ต้องระบุชัดว่า fail-open "
 "หรือ fail-closed ยืนยันกับ SA/PM; ข้อ 4-5: หน้า admin ไม่ crash, กดล้าง cache แสดง error เข้าใจง่าย; "
 "ข้อ 6: กลับมาทำงานปกติโดยไม่ต้อง restart app"),

("TC-BL-044", GE, "Medium", "Integration",
 "ข้ามถ้าเป็น deploy แบบ single instance", "-",
 "1. เพิ่ม rule ใหม่จาก instance A\n2. ยิง request ซ้ำ 20 ครั้งผ่าน load balancer",
 "ทั้ง 20 ครั้งได้ผลลัพธ์เหมือนกัน (บล็อกทุกครั้ง); ถ้าผลลัพธ์ต่างกันไปมา = cache ไม่ sync ข้าม instance (🟠 Major)"),

("TC-BL-045", GE, "Low", "Edge",
 "-", "-",
 "1. เปิดหน้าเดียวกันพร้อมกันบน browser 2 ตัว\n2. Browser A บันทึกค่า X\n3. Browser B บันทึกค่า Y",
 "ไม่เกิด data corruption; ผลสุดท้ายเป็นค่าใดค่าหนึ่งที่บันทึกไว้ (last-write-wins ยอมรับได้); cache สะท้อนค่าล่าสุดถูกต้อง"),

# ── GROUP F ──
("TC-BL-046", GF, "Critical", "Security",
 "-", "-",
 "1. Login ด้วย account role อื่น (ไม่ใช่ admin)\n2. เข้า URL หน้า Blocklist โดยตรง\n3. Logout แล้วเข้า URL เดิมโดยไม่ login",
 "ข้อ 2 ต้องแสดง 403 หรือ redirect พร้อมข้อความอธิบาย; ข้อ 3 ต้อง redirect ไปหน้า login; ต้องไม่มีข้อมูล rule รั่วออกมา"),

("TC-BL-047", GF, "Critical", "Security",
 "-", "-",
 "1. ดู endpoint จาก DevTools Network tab ตอนกดบันทึก\n2. ยิง POST ตรงด้วย curl โดยไม่มี session/token\n"
 "3. ยิง POST ด้วย session ของ user ธรรมดา\n4. ยิง DELETE rule id ที่มีอยู่โดยไม่มีสิทธิ์",
 "ข้อ 2-4 ทุกข้อต้องได้ 401/403; ถ้าสำเร็จข้อใดข้อหนึ่ง = 🔴 Critical (attacker แก้ไข blocklist ทั้งระบบได้)"),

("TC-BL-048", GF, "High", "Security",
 "-", "-",
 "1. Login เป็น admin ไว้ใน browser\n2. สร้างหน้า HTML ภายนอกที่มี form auto-submit ไปยัง endpoint ลบ rule\n"
 "3. เปิดหน้านั้นขณะ session admin ยังอยู่",
 "request ต้องถูกดิสก์เพราะไม่มี CSRF token ที่ถูกต้อง; ถ้า rule ถูกลบสำเร็จ = 🔴 Critical CSRF\n"
 "🔎 พบจริง: ปุ่ม \"ล้าง Redis Cache\" เป็น GET link ธรรมดาไม่มี CSRF token — ควรตรวจแยกว่าเข้าข่ายความเสี่ยงนี้ด้วย "
 "แม้ผลกระทบจะต่ำกว่าการลบ rule"),

("TC-BL-049", GF, "Critical", "Security",
 "-",
 "' OR '1'='1, '; DROP TABLE blocklist;--, 1' UNION SELECT null,username,password FROM users--, admin'--, %' OR 1=1--",
 "1. กรอกแต่ละค่าในช่อง Pattern/Value → บันทึก\n2. กรอกแต่ละค่าในช่อง \"ค้นหา Pattern หรือคำอธิบาย\" → ค้นหา",
 "ค่าถูกบันทึก/ค้นหาเป็น string ธรรมดา; ไม่มี SQL error/stack trace แสดง; ตาราง blocklist และ users ยังอยู่ครบ; "
 "ต้องใช้ prepared statement (ตรวจสอบร่วมกับ Dev ผ่าน code review)"),

("TC-BL-050", GF, "Critical", "Security",
 "-",
 "<script>alert('XSS')</script>, <img src=x onerror=alert(1)>, \"><svg/onload=alert(1)>, javascript:alert(1)",
 "1. บันทึก rule โดยใส่ค่าเหล่านี้ในช่อง Pattern และ คำอธิบาย\n2. กลับไปหน้า list\n3. เปิดแก้ไข rule นั้น",
 "แสดงเป็น text ธรรมดาในตาราง ไม่มี alert เด้ง; ดู page source แล้วเห็นว่าถูก escape (&lt;script&gt;); "
 "หน้า edit เมื่อโหลดค่าเข้า input ก็ต้อง escape ถูกต้อง"),

("TC-BL-051", GF, "High", "Security/Performance",
 "ทดสอบเฉพาะเมื่อรองรับ Match Type = regex",
 "Pattern: (a+)+$ , ([a-zA-Z]+)*$ ; UA ที่ยิง: \"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaX\" (a 30 ตัว)",
 "1. เพิ่ม rule regex ด้วย pattern ข้างต้น\n2. ให้ DevOps monitor CPU ของ app server\n3. ยิง request 10 ครั้งด้วย UA ข้างต้น",
 "response time < 1s ทุกครั้ง; CPU ไม่พุ่งค้าง; ถ้า timeout หรือ CPU 100% = 🔴 Critical (attacker/admin พิมพ์ผิดทำให้ระบบล่มได้); "
 "แนวทางแก้: จำกัดความยาว regex + ตั้ง match timeout + ตรวจ pattern อันตราย"),

("TC-BL-052", GF, "Medium", "Performance",
 "seed rule จำนวน 500 รายการเข้า staging DB", "-",
 "1. วัดเวลาโหลดหน้า list (ควร < 2s)\n2. ทดสอบ pagination และ search ว่ายังเร็วอยู่\n"
 "3. วัด response time ของหน้าเว็บทั่วไป ก่อน vs หลัง seed\n4. รัน k6/ab ยิง 100 concurrent users",
 "หน้า admin โหลด < 2s; overhead ที่เพิ่มขึ้นจาก blocklist < 50ms ต่อ request (P95); ไม่มี N+1 query; "
 "การ match ควรทำงานผ่าน cache ไม่ query DB ทุก request\nPost-condition: ลบ rule ที่ seed ทั้ง 500 รายการ"),
]

GROUP_LABELS = {
    GA: "CRUD & Form Validation",
    GB: "Matching Logic (User-Agent)",
    GC: "Matching Logic (IP/CIDR)",
    GD: "Enforcement & Status Toggle",
    GE: "Redis Cache",
    GF: "Security & Authorization",
}

# ══════════════════════════════════════════════════════════════════════════════
# Build workbook
# ══════════════════════════════════════════════════════════════════════════════

wb = openpyxl.Workbook()

# --- Sheet 0: Test Plan ---
wp = wb.active
wp.title = "Test Plan"
wp.column_dimensions["A"].width = 30
wp.column_dimensions["B"].width = 40
wp.column_dimensions["C"].width = 30
wp.column_dimensions["D"].width = 10
wp.column_dimensions["E"].width = 10
wp.column_dimensions["F"].width = 10

r = 1
wp.cell(r, 1, "TEST PLAN — Security / Blocklist (User-Agent & IP Rule Management)").font = TITLE_FONT
r += 2

for k, v in PLAN_META:
    wp.cell(r, 1, k).font = BOLD_FONT
    wp.cell(r, 2, v).font = BODY_FONT
    wp.cell(r, 2).alignment = WRAP_TOP
    r += 1
r += 1

wp.cell(r, 1, "⚠️ คำเตือนก่อน Execute").font = SECTION_FONT
r += 1
r = write_bullets(wp, r, PLAN_WARNINGS)

wp.cell(r, 1, "Test Case Matrix").font = SECTION_FONT
r += 1
r = write_table(wp, r, MATRIX_HEADERS, MATRIX, [8, 18, 32, 10, 10, 10])

wp.cell(r, 1, "Exit Criteria").font = SECTION_FONT
r += 1
r = write_bullets(wp, r, PLAN_EXIT)

wp.cell(r, 1, "🔎 Discovery Findings จริงจาก Staging (2026-09-14)").font = SECTION_FONT
r += 1
r = write_bullets(wp, r, PLAN_DISCOVERY)

# --- Sheet 1: Test Cases ---
ws = wb.create_sheet("Test Cases")
headers = ["TC-ID", "กลุ่ม", "Priority", "Type", "Precondition",
           "Test Data", "Steps", "Expected Result", "Actual Result", "Status", "Notes"]
widths = [12, 30, 10, 18, 34, 30, 40, 46, 16, 11, 10]

for col, (h, w) in enumerate(zip(headers, widths), start=1):
    c = ws.cell(1, col, h)
    c.fill = HEADER_FILL
    c.font = HEADER_FONT
    c.alignment = CENTER
    c.border = BORDER
    ws.column_dimensions[get_column_letter(col)].width = w
ws.freeze_panes = "A2"

PRI_STYLE = {
    "Critical": (CRIT_FILL, CRIT_FONT),
    "High": (HIGH_FILL, HIGH_FONT),
}

for i, (tc_id, group, pri, typ, pre, data, steps, expected) in enumerate(CASES, start=2):
    row = [tc_id, group, pri, typ, pre, data, steps, expected, "-", "Not Run", "Manual — ยังไม่ execute"]
    for col, val in enumerate(row, start=1):
        c = ws.cell(i, col, val)
        c.border = BORDER
        c.font = BOLD_FONT if col == 1 else BODY_FONT
        c.alignment = CENTER if col in (1, 3, 4, 9, 10) else WRAP_TOP
    pri_cell = ws.cell(i, 3)
    fill, font = PRI_STYLE.get(pri, (None, None))
    if fill:
        pri_cell.fill = fill
        pri_cell.font = font
    status_cell = ws.cell(i, 10)
    status_cell.fill = NOTRUN_FILL
    status_cell.font = NOTRUN_FONT
    ws.row_dimensions[i].height = 110

# --- Sheet 2: สรุป & Coverage ---
ws2 = wb.create_sheet("สรุป & Coverage")
ws2.column_dimensions["A"].width = 45
ws2.column_dimensions["B"].width = 14


def section_title(row, text):
    c = ws2.cell(row, 1, text)
    c.font = SECTION_FONT
    return row + 1


r = 1
r = section_title(r, "Test Case Summary — Security / Blocklist")
r += 1

meta = [
    ("Feature", "บล็อกการเข้าถึง (Blocklist) — User-Agent / IP Rule Management + Enforcement"),
    ("อ้างอิง", "TEST-CASES-Blocklist.md (TC-SEC-BLOCKLIST-2026-01)"),
    ("Environment", "Staging (admin-stg.arincare.com/blocked-access-rules)"),
    ("จำนวน Test Case ทั้งหมด", len(CASES)),
    ("สถานะ", "Not Run ทั้งหมด (ยังไม่ execute)"),
]
for k, v in meta:
    ws2.cell(r, 1, k).font = BOLD_FONT
    ws2.cell(r, 2, v).font = BODY_FONT
    ws2.cell(r, 1).border = BORDER
    ws2.cell(r, 2).border = BORDER
    r += 1
r += 1

r = section_title(r, "สรุปตาม Priority")
ws2.cell(r, 1, "Priority").font = HEADER_FONT
ws2.cell(r, 1).fill = HEADER_FILL
ws2.cell(r, 2, "จำนวน").font = HEADER_FONT
ws2.cell(r, 2).fill = HEADER_FILL
r += 1
pri_counts = Counter(c[2] for c in CASES)
for pri in ["Critical", "High", "Medium", "Low"]:
    if pri in pri_counts:
        ws2.cell(r, 1, pri).font = BODY_FONT
        ws2.cell(r, 2, pri_counts[pri]).font = BODY_FONT
        r += 1
ws2.cell(r, 1, "รวม").font = BOLD_FONT
ws2.cell(r, 2, len(CASES)).font = BOLD_FONT
r += 2

r = section_title(r, "สรุปตามประเภท (Type)")
ws2.cell(r, 1, "Type").font = HEADER_FONT
ws2.cell(r, 1).fill = HEADER_FILL
ws2.cell(r, 2, "จำนวน").font = HEADER_FONT
ws2.cell(r, 2).fill = HEADER_FILL
r += 1
type_counts = Counter(c[3] for c in CASES)
for t, n in sorted(type_counts.items()):
    ws2.cell(r, 1, t).font = BODY_FONT
    ws2.cell(r, 2, n).font = BODY_FONT
    r += 1
r += 1

r = section_title(r, "สรุปตามกลุ่ม (Group)")
ws2.cell(r, 1, "กลุ่ม").font = HEADER_FONT
ws2.cell(r, 1).fill = HEADER_FILL
ws2.cell(r, 2, "จำนวน").font = HEADER_FONT
ws2.cell(r, 2).fill = HEADER_FILL
r += 1
group_counts = Counter(c[1] for c in CASES)
for g in [GA, GB, GC, GD, GE, GF]:
    ws2.cell(r, 1, g).font = BODY_FONT
    ws2.cell(r, 2, group_counts[g]).font = BODY_FONT
    r += 1
ws2.cell(r, 1, "รวม").font = BOLD_FONT
ws2.cell(r, 2, len(CASES)).font = BOLD_FONT
r += 2

r = section_title(r, "หมายเหตุ")
notes = [
    "เคสทั้งหมดยังไม่ได้ execute จริงบน staging — Excel นี้เตรียมไว้สำหรับรอบทดสอบถัดไป",
    "Group F (Security: SQLi/XSS/ReDoS/self-lockout) และ TC-BL-043 (Redis ล่ม) กระทบ staging ที่ใช้ร่วมกับทีมอื่น "
    "ควรยืนยันขอบเขต/เวลาที่จะรันกับทีมก่อนเริ่ม",
    "Group C (IP/CIDR) ต้องสร้าง IP-type rule เองก่อน เพราะ staging ปัจจุบันมีแต่ rule ประเภท User-Agent (ดู TC-BL-009)",
    "ทุกเคสที่สร้าง rule ทดสอบต้องลบทิ้ง + กด \"ล้าง Redis Cache\" เสมอ เพื่อไม่ทิ้งขยะบน shared staging",
]
for note in notes:
    ws2.cell(r, 1, "• " + note).font = BODY_FONT
    ws2.cell(r, 1).alignment = WRAP_TOP
    r += 1

os.makedirs(os.path.dirname(OUT), exist_ok=True)
wb.save(OUT)
print(f"Saved: {OUT}")
print(f"Test Cases: {len(CASES)}")
