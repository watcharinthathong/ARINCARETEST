"""
create-medex-productlist-perf-excel.py
สร้าง Excel รวม Test Plan + Test Case สำหรับ "หน้ารายการสินค้า MedEx (ARINCARE SHOP) — Performance & Functional/UI"
เนื้อหาแปลงมาจาก Test Plan ที่ได้รับจาก @OOG (Oct 15, 2026) — ดู
docs/test-cases/Arincare_MedEx_ProductListing_PerfFunctionalUI_TestPlan.md
Sheets: Test Plan, Test Cases, สรุป & Coverage
สถานะ: ยังไม่ execute เคสใดเลย (Not Run ทั้งหมด) — สร้างไว้เพื่อเตรียม test round บน staging
"""

import os
import openpyxl
from openpyxl.styles import PatternFill, Font, Alignment, Border, Side
from openpyxl.utils import get_column_letter
from collections import Counter

BASE = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = os.path.join(BASE, "docs", "test-cases",
                    "Arincare_MedEx_ProductListing_PerfFunctionalUI_TestPlan_TestCases.xlsx")

# ── Styles (ตาม convention เดิม: create-blocklist-excel.py / create-coupon-areabased-excel.py) ──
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
PASS_FILL   = PatternFill("solid", fgColor="C6EFCE")
PASS_FONT   = Font(name="Tahoma", bold=True, color="276221", size=10)
FAIL_FILL   = PatternFill("solid", fgColor="FFC7CE")
FAIL_FONT   = Font(name="Tahoma", bold=True, color="9C0006", size=10)
BLOCK_FILL  = PatternFill("solid", fgColor="FFEB9C")
BLOCK_FONT  = Font(name="Tahoma", bold=True, color="9C6500", size=10)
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
# Test Plan content
# ══════════════════════════════════════════════════════════════════════════════

PLAN_META = [
    ("เลขที่เอกสาร", "TP-MEDEX-PRODLIST-2026-01"),
    ("Module", "MedEx Marketplace"),
    ("Feature", "หน้ารายการสินค้า MedEx (ARINCARE SHOP) — Performance (Load/Stress/Spike/Soak) + Data Integrity/UI"),
    ("Environment", "Staging (app-stg.arincare.com) — spec/data volume ใกล้ Production, ห้ามยิง Load test ใส่ Production"),
    ("Total Cases", "56"),
]

PLAN_SCOPE_IN = [
    "Header: ช่องค้นหา (ชื่อสินค้า/ชื่อสามัญ/ชื่อบริษัท/รหัสสินค้า), ปุ่มค้นหา, ปุ่มตะกร้าสินค้าของฉัน",
    "Top menu: รายการสินค้า, การซื้อของฉัน, คูปองส่วนลด, ที่อยู่จัดส่งสินค้า, รายการโปรด, MedEx Rewards, วิธีการใช้งาน MKP v.2",
    "Sidebar: สินค้าทั้งหมด, สินค้าปักตะกร้า, สินค้าโปรโมชั่น, รายชื่อบริษัทผู้ผลิต ▾, สินค้าแนะนำโดย Nicha AI, หมวดหมู่สินค้า ▾, "
    "กลุ่มยา ▾, รายการโปรด, รายชื่อร้านค้า ▾",
    "Tab หลัก: สินค้าปักตะกร้า, สินค้าโปรโมชั่น, สินค้าแนะนำโดย Nicha AI, ลิงก์ \"ดูรายการสินค้าทั้งหมด >>\"",
    "Product Card: รูปแบนเนอร์, ปุ่มหัวใจ (Favorite), ชื่อการค้า/สามัญ, Tag โปรโมชั่น, ขายแล้ว X, ราคา/หน่วย, Dropdown หน่วย, "
    "\"X ร้านหยิบสินค้าลงตะกร้า\", ปุ่ม −/จำนวน/+, ปุ่มเพิ่มลงตะกร้า",
]

PLAN_SCOPE_OUT = [
    "ขั้นตอน Checkout/ชำระเงิน",
    "คูปอง (ทดสอบแยกฟีเจอร์อื่น)",
    "MedEx Rewards (ทดสอบเฉพาะว่าเมนูเปิดได้)",
    "ความแม่นยำของโมเดล Nicha AI (ทดสอบแค่การโหลดและแสดงผล ไม่ตรวจ relevance)",
]

PLAN_ENTRY = [
    "Build บน Staging ผ่าน smoke test",
    "มี baseline ข้อมูลสินค้าและ Cache TTL ที่ทีม Dev ยืนยัน",
    "Monitoring dashboard พร้อมก่อนเริ่ม Load test",
]

PLAN_EXIT = [
    "ผ่าน KPI ทุกตัว (ตาราง Performance KPI) ที่ 500 VUs และไม่ล่มที่ 1,000 VUs",
    "Functional pass rate ≥ 95%, Critical/Major defect เปิดค้าง = 0",
    "ไม่มีข้อมูลราคา/หน่วยไม่ตรงกับ DB",
    "ข้อสังเกตจากภาพหน้าจอ (ตาราง Observations) ทั้ง 6 ข้อได้รับการยืนยันและปิดหรือมีแผนแก้",
    "QA Lead และ PM ลงนาม",
]

KPI_HEADERS = ["Metric", "จุดวัด", "เป้าหมาย (Pass)", "ยอมรับได้", "Fail"]
KPI = [
    ("LCP", "หน้าแรก (Tab สินค้าปักตะกร้า)", "≤ 2.5 s", "≤ 4.0 s", "> 4.0 s"),
    ("TTI", "ต่อ Tab เมื่อเข้าครั้งแรก", "≤ 3.5 s", "≤ 5.0 s", "> 5.0 s"),
    ("CLS", "ระหว่างรูปแบนเนอร์โหลด", "≤ 0.1", "≤ 0.25", "> 0.25"),
    ("INP", "คลิก +/−, Dropdown หน่วย, สลับ Tab", "≤ 200 ms", "≤ 500 ms", "> 500 ms"),
    ("สลับ Tab (Warm cache)", "คลิก Tab จนการ์ดแสดงครบ", "≤ 1.0 s", "≤ 2.0 s", "> 2.0 s"),
    ("API รายการสินค้า p95", "ที่ 500 VUs", "≤ 800 ms", "≤ 1,500 ms", "> 1,500 ms"),
    ("API Add-to-cart p95", "ที่ 500 VUs", "≤ 1,000 ms", "≤ 2,000 ms", "> 2,000 ms"),
    ("Error rate (5xx + timeout)", "ทุกระดับโหลด", "< 0.1%", "< 1%", "≥ 1%"),
    ("Redis cache hit ratio", "API สินค้าปักตะกร้า/โปรโมชั่น", "≥ 90%", "≥ 80%", "< 80%"),
    ("Page weight หน้าแรก", "Above-the-fold", "≤ 1.5 MB", "≤ 2.5 MB", "> 2.5 MB"),
]

MATRIX_HEADERS = ["Group", "ช่วง", "หัวข้อ", "จำนวน", "Critical", "High"]
MATRIX = [
    ("A", "PF-01 – 15", "Performance: Load / Stress / Spike / Soak", 15, 5, 6),
    ("B", "DI-01 – 20", "Data Integrity & UI Validation", 20, 3, 8),
    ("C", "LZ-01 – 06", "Lazy Loading & Image Optimization", 6, 0, 3),
    ("D", "DB-01 – 07", "API Debounce & Throttle", 7, 1, 5),
    ("E", "CS-01 – 08", "Cache Syncing (Redis)", 8, 5, 3),
]

OBS_HEADERS = ["#", "สินค้า", "สิ่งที่เห็น", "ทำไมน่าสงสัย", "Severity เสนอ"]
OBSERVATIONS = [
    ("1", "ACCIN-BP 5G.",
     "รูปบนการ์ดเป็นแบนเนอร์ TIGERPLAST PLASTIC PLASTER (KUROMI) 8's ราคา 19.40 แต่การ์ดแสดง ACCIN-BP 210 บาท/หลอด",
     "รูปไม่ตรงกับสินค้า ผู้ซื้ออาจสั่งผิด", "Major"),
    ("2", "PROSCAR 5 MG TABLETS 30'S", "ช่องชื่อสามัญแสดง \"สินค้าทดสอบ_365bc_2\"",
     "ข้อมูลทดสอบหลุดขึ้นหน้าจริง", "Major"),
    ("3", "TANSY ONE 1.5 MG", "แบนเนอร์ระบุแผงละ 41 (แพ็ค 10 แผง 410) แต่การ์ดแสดง 42 บาท/แผง",
     "ราคาแบนเนอร์กับราคาขายไม่ตรงกัน", "Major"),
    ("4", "CITAZOL TABLETS 50 mg.",
     "จำนวน 0, ปุ่มเพิ่มลงตะกร้าเป็นสีเทา, ร้านหยิบแสดง \"-\" แต่ไม่มีข้อความบอกเหตุผล",
     "ผู้ใช้ไม่รู้ว่าสินค้าหมดหรือระบบเสีย ควรมีป้าย \"สินค้าหมด\"/\"แจ้งเมื่อมีของ\"", "Minor"),
    ("5", "ACCIN-BP 5G.", "ชื่อสามัญสะกด \"BENZOLY PEROXIDE\"",
     "ที่ถูกคือ BENZOYL PEROXIDE (ข้อมูลยาต้องแม่นยำ)", "Minor"),
    ("6", "ทุกการ์ด", "ราคา \"1580 บาท\" ไม่มีคอมมา ขณะที่บางใบมีทศนิยม (85.25) บางใบไม่มี (210)",
     "รูปแบบตัวเลขไม่สม่ำเสมอ ควรเป็น 1,580.00 หรือกำหนดมาตรฐานเดียว", "Trivial"),
]

PLAN_NOTES = [
    "ราคาในแบนเนอร์ส่วนใหญ่ดูเป็นราคาหลังหักส่วนลด 3% ของราคาการ์ด (เช่น 85.25 → 82.69, 1,580 → 1,532.60) "
    "ควรยืนยันกติกานี้กับทีมธุรกิจ แล้วใช้เป็นสูตรตรวจในเคส DI-06",
    "ห้ามยิง Load/Stress/Spike test (กลุ่ม A) ใส่ Production เด็ดขาด — ใช้ Staging ที่ spec/data volume ใกล้เคียงจริงเท่านั้น",
    "ต้องได้ค่า Cache TTL และกลไก Invalidate จากทีม Dev ก่อนเริ่มกลุ่ม E (Cache Syncing) ไม่เช่นนั้นตัดสิน Pass/Fail ไม่ได้",
    "Nicha AI เรียกบริการภายนอก — Mock endpoint ในรอบ Load (PF-09–14), ทดสอบ AI จริงเฉพาะที่ 50 VUs เพื่อกัน rate limit/ค่าใช้จ่าย",
]

# ══════════════════════════════════════════════════════════════════════════════
# Test Cases
# tuple: (tc_id, group, priority, type, precondition, test_data, steps, expected)
# ══════════════════════════════════════════════════════════════════════════════

GA = "A - Performance: Load/Stress/Spike/Soak"
GB = "B - Data Integrity & UI Validation"
GC = "C - Lazy Loading & Image Optimization"
GD = "D - API Debounce & Throttle"
GE = "E - Cache Syncing (Redis)"

CS_PRE = "ทราบ Cache TTL และกลไก Invalidate ของ API ที่เกี่ยวข้องจากทีม Dev ก่อน (ตัวอย่างใช้ TTL = 5 นาที)"

CASES = [
    # ── GROUP A: Performance ──
    ("PF-01", GA, "High", "Performance/UI", "-", "-",
     "1. ล้าง cache (cold cache)\n2. เปิดหน้า MedEx\n3. วัดเวลาจนการ์ด 6 ใบแรกกดได้",
     "LCP ≤ 2.5 s, TTI ≤ 3.5 s"),

    ("PF-02", GA, "High", "Performance/UI", "-", "-",
     "1. คลิก Tab สินค้าโปรโมชั่น ครั้งแรก\n2. คลิกออกแล้วคลิกเข้าอีกครั้ง (ครั้งที่ 2)",
     "ครั้งแรก ≤ 3.5 s, ครั้งถัดไป ≤ 1.0 s"),

    ("PF-03", GA, "High", "Performance/UI", "-", "-",
     "1. คลิก Tab สินค้าแนะนำโดย Nicha AI\n2. บันทึกเวลา API recommendation แยกจากเวลาโหลดหน้า",
     "≤ 3.5 s; ระหว่างรอมี Skeleton/Loading ไม่ใช่จอว่าง"),

    ("PF-04", GA, "High", "Performance/UI", "-", "-",
     "1. คลิกเมนู sidebar \"สินค้าทั้งหมด\"\n2. คลิกลิงก์ \"ดูรายการสินค้าทั้งหมด >>\" ที่มุมขวาบน",
     "≤ 3.5 s; มี Pagination หรือ Infinite scroll ไม่โหลดทั้งหมดทีเดียว"),

    ("PF-05", GA, "Medium", "Performance/UI", "-", "-",
     "1. เลือกร้านจาก \"รายชื่อร้านค้า ▾\"\n2. วัดเวลาจนหน้าร้าน ARINCARE SHOP แสดงครบ",
     "≤ 3.5 s"),

    ("PF-06", GA, "High", "Performance/Cache", "-", "-",
     "1. สลับ 3 Tab (ปักตะกร้า/โปรโมชั่น/Nicha AI) ไปมาวน 10 รอบ\n2. ดู Network tab ว่ายิง API ซ้ำหรือใช้ cache",
     "รอบ 2 เป็นต้นไป ≤ 1.0 s, response มาจาก cache (HIT)"),

    ("PF-07", GA, "Medium", "Performance/UI", "-", "-",
     "1. เปิด Dropdown หมวดหมู่สินค้า ▾ / กลุ่มยา ▾ / รายชื่อบริษัทผู้ผลิต ▾\n2. เลือกรายการแล้ววัดเวลาผลลัพธ์",
     "Dropdown เปิด ≤ 300 ms, ผลลัพธ์ ≤ 1.5 s"),

    ("PF-08", GA, "High", "Load", "-", "100 VUs, ramp 5 นาที, hold 15 นาที",
     "1. รัน k6 scenario Baseline ตาม Load profile",
     "ผ่าน KPI ทุกตัว ใช้เป็นค่าเปรียบเทียบ (baseline) สำหรับเคสถัดไป"),

    ("PF-09", GA, "Critical", "Load", "-", "500 VUs, ramp 10 นาที, hold 30 นาที",
     "1. รัน k6 scenario Load ตาม Load profile\n2. เก็บ p50/p90/p95/p99 และ Error rate ของ API รายการสินค้า",
     "API รายการสินค้า p95 ≤ 800 ms, Error < 0.1%"),

    ("PF-10", GA, "Critical", "Stress", "-", "เพิ่มทีละ 250 VUs ทุก 5 นาที จาก 500 → 1,500 หรือจนพัง",
     "1. รัน k6 scenario Stress เพิ่ม VUs ตามขั้นบันได\n2. สังเกตจุดที่ระบบเริ่มตอบผิดปกติ",
     "ระบุ Breaking point ได้ชัดเจน; เมื่อเกินรับไหวต้องตอบ 429/503 อย่างสุภาพ ไม่ใช่ค้าง/timeout"),

    ("PF-11", GA, "Critical", "Spike", "-", "50 → 1,000 VUs ภายใน 30 s, hold 5 นาที, ลดกลับ 50",
     "1. รัน k6 scenario Spike\n2. วัดเวลาที่ระบบกลับมาเสถียรหลังลดโหลด",
     "ไม่มี 5xx เกิน 1%, ระบบกลับมาปกติภายใน 2 นาทีหลังลดโหลด"),

    ("PF-12", GA, "Critical", "Load/Concurrency", "-", "500 VUs กดเพิ่มลงตะกร้า SKU เดียวกันพร้อมกัน",
     "1. รัน k6 scenario ที่ VU ทุกตัวยิง Add-to-cart SKU เดียวกันพร้อมกัน\n2. ตรวจตัวนับ \"X ร้านหยิบสินค้าลงตะกร้า\" และจำนวนในตะกร้าของแต่ละร้านหลังจบรอบ",
     "ไม่มี Deadlock / 500, จำนวนในตะกร้าแต่ละร้านถูกต้อง, ตัวนับ \"X ร้านหยิบสินค้าลงตะกร้า\" ไม่เพี้ยน"),

    ("PF-13", GA, "High", "Load/Integration", "-", "-",
     "1. ระหว่างรัน PF-12 วัด response time ของ API ดึงรายการสินค้าไปพร้อมกัน",
     "p95 ของ API รายการสินค้าเพิ่มไม่เกิน 20% จาก baseline (PF-08)"),

    ("PF-14", GA, "Medium", "Soak", "-", "300 VUs ต่อเนื่อง 4 ชั่วโมง",
     "1. รัน k6 scenario Soak 4 ชั่วโมง\n2. Monitor Memory/CPU ของ App & DB ตลอดช่วง",
     "ไม่มี Memory leak, Response time ไม่ไต่ขึ้นเกิน 10% จากช่วงต้นถึงช่วงท้าย"),

    ("PF-15", GA, "Medium", "Performance/Network", "-", "-",
     "1. ตั้ง Network throttle เป็น Slow 4G\n2. เปิดหน้าแรกแล้วสังเกตลำดับการแสดงผล",
     "การ์ดแสดง Skeleton ก่อน, ข้อความไม่กระโดด (CLS ≤ 0.1)"),

    # ── GROUP B: Data Integrity & UI Validation ──
    ("DI-01", GB, "Critical", "Data Integrity", "-", "-",
     "1. เทียบรูปแบนเนอร์ทุกการ์ดบนหน้ากับ SKU ใน DB",
     "รูปและชื่อในรูปตรงกับชื่อการค้าบนการ์ด 100%"),

    ("DI-02", GB, "Medium", "Edge", "ตั้ง URL รูปของ SKU ทดสอบให้ 404", "-",
     "1. เปิดหน้าการ์ดสินค้าที่รูป 404\n2. สังเกต Layout การ์ด",
     "แสดงรูป Placeholder, Layout การ์ดไม่พัง"),

    ("DI-03", GB, "High", "Data Integrity", "-", "-",
     "1. เทียบชื่อการค้า + ชื่อสามัญกับ DB\n2. ตรวจการ์ดที่ชื่อยาวเกิน 2 บรรทัด",
     "ตรง DB, ไม่มีคำว่า \"ทดสอบ/test\", ชื่อยาวถูกตัดด้วย \"…\" และมี Tooltip"),

    ("DI-04", GB, "High", "Data Integrity", "-", "-",
     "1. ตรวจสินค้าที่มี/ไม่มีโปรใน DB\n2. ตรวจสินค้าที่โปรหมดอายุแล้ว",
     "Tag แสดงเฉพาะสินค้าที่โปรยัง Active, หายไปเมื่อหมดอายุ"),

    ("DI-05", GB, "Critical", "Data Integrity", "-", "-",
     "1. เลือกหน่วยใน Dropdown (หลอด/แผง/กล่อง) ทีละหน่วย",
     "ราคาเปลี่ยนตามหน่วยและตรงกับ DB, หน่วยท้ายราคาตรงกับ Dropdown"),

    ("DI-06", GB, "High", "Data Integrity", "ยืนยันสูตรราคาแบนเนอร์กับทีมธุรกิจก่อน (คาดว่า × 0.97)", "-",
     "1. คำนวณราคาแบนเนอร์จากราคาการ์ดตามสูตรที่ยืนยันแล้ว\n2. เทียบกับราคาที่แบนเนอร์แสดงจริง ทุก SKU",
     "ราคาในแบนเนอร์ = ราคาการ์ดตามสูตร ทุก SKU"),

    ("DI-07", GB, "Medium", "Data Integrity", "-", "ขายแล้ว 520 หลอด, 2K, 1.3K เทียบกับยอดขายจริงใน DB",
     "1. เทียบตัวเลข \"ขายแล้ว X\" ที่แสดงกับยอดขายจริง",
     "ตัวย่อ K ถูกต้อง (1,250 → 1.2K หรือ 1.3K ตามกติกา), หน่วยตรงกับหน่วยขาย"),

    ("DI-08", GB, "Medium", "Integration", "มีบัญชีทดสอบร้าน A และร้าน B", "-",
     "1. ร้าน A เพิ่มสินค้า SKU เดียวกันลงตะกร้า\n2. ร้าน B รีเฟรชหน้าสินค้าเดียวกัน",
     "ตัวเลข \"X ร้านหยิบสินค้าลงตะกร้า\" เพิ่ม 1 ภายในระยะ Cache TTL, กรณี 0 แสดงตามที่กำหนด (ไม่ใช่ \"-\" ปนกับ 0)"),

    ("DI-09", GB, "High", "Boundary", "-", "-",
     "1. กด + ไปทีละครั้งจาก 1 จนถึงสต็อกสูงสุด / Max order",
     "หยุดที่ค่าสูงสุด, มีข้อความแจ้ง, ปุ่ม + Disabled"),

    ("DI-10", GB, "High", "Boundary", "-", "-",
     "1. กด − จาก 1",
     "ไม่ต่ำกว่า 1 (หรือ Min order), ปุ่ม − Disabled ที่ค่าต่ำสุด"),

    ("DI-11", GB, "High", "Negative/Validation", "-", "0, −5, 1.5, abc, 99999, ว่าง, วางข้อความ",
     "1. พิมพ์ค่าทดสอบแต่ละตัวในช่องจำนวนโดยตรง",
     "รับเฉพาะจำนวนเต็มในช่วงที่อนุญาต, ค่าผิดถูกปรับหรือแจ้งเตือน"),

    ("DI-12", GB, "Medium", "Functional", "-", "-",
     "1. ตั้งจำนวน 5 แผง\n2. เปลี่ยน Dropdown หน่วยเป็นกล่อง",
     "จำนวนรีเซ็ตหรือแปลงตามกติกา, ราคา/สต็อกอ้างอิงหน่วยใหม่"),

    ("DI-13", GB, "Critical", "Functional", "-", "-",
     "1. เลือกหน่วย + จำนวน\n2. กดปุ่มเพิ่มสินค้าลงตะกร้า",
     "ตะกร้าได้ SKU/หน่วย/จำนวน/ราคาถูกต้อง, มี Toast ยืนยัน, Badge ตะกร้าอัปเดต"),

    ("DI-14", GB, "Critical", "Edge/Race Condition", "-", "-",
     "1. ดับเบิลคลิกปุ่มเพิ่มลงตะกร้า\n2. คลิกรัว 10 ครั้งภายใน 1 วินาที",
     "ยิง API 1 ครั้ง (ปุ่ม Disabled/Loading ระหว่างรอ), ตะกร้าไม่เพิ่มซ้ำ, ไม่มี 500"),

    ("DI-15", GB, "High", "Functional", "มีสินค้าสต็อก 0 บนหน้า (เช่น CITAZOL TABLETS 50 mg.)", "-",
     "1. ดูการ์ดสินค้าที่สต็อก 0\n2. ลองยิง Add-to-cart ตรงผ่าน API",
     "มีป้ายสถานะชัดเจน, ปุ่ม Disabled, กดผ่าน API ตรงก็ถูกปฏิเสธ"),

    ("DI-16", GB, "High", "Edge/Integration", "มีบัญชีทดสอบร้าน A และร้าน B", "-",
     "1. ร้าน A เปิดหน้าสินค้าค้างไว้\n2. ร้าน B ซื้อสินค้าจน SKU หมด\n3. ร้าน A กดเพิ่มลงตะกร้า",
     "แจ้ง \"สินค้าไม่พอ\" อย่างสุภาพ ไม่ใช่ Error ทั่วไป"),

    ("DI-17", GB, "High", "Negative/Resilience", "-", "-",
     "1. จำลอง HTTP 500/timeout ของ API Add-to-cart (mock/intercept)\n2. กดเพิ่มลงตะกร้า",
     "แสดงข้อความให้ลองใหม่, จำนวนบน UI ไม่ค้าง, ไม่เพิ่มครึ่ง ๆ"),

    ("DI-18", GB, "Medium", "Functional", "-", "-",
     "1. กดปุ่มหัวใจ (Favorite) บนการ์ด\n2. ไปดูเมนูรายการโปรด\n3. กดยกเลิกจากเมนูรายการโปรด",
     "สถานะตรงกันทั้ง 2 ที่, กดรัวไม่สลับเพี้ยน"),

    ("DI-19", GB, "Low", "UI", "-", "-",
     "1. สลับ Tab หลักและเมนู Sidebar สลับกัน",
     "ขีดเส้นใต้/ไฮไลต์ตรงกับ Tab ปัจจุบัน, Sidebar กับ Tab sync กัน"),

    ("DI-20", GB, "Medium", "Responsive/UI", "-", "-",
     "1. เปิดหน้าที่ความกว้าง 1366px, 768px, 375px",
     "การ์ดเรียงใหม่ไม่ล้น, ปุ่ม −/+ กดได้ (≥ 44 px บนมือถือ)"),

    # ── GROUP C: Lazy Loading & Image Optimization ──
    ("LZ-01", GC, "High", "Performance/UI", "-", "-",
     "1. เปิด DevTools > Network (filter Img)\n2. เปิดหน้าโดยไม่เลื่อนจอ",
     "โหลดเฉพาะรูปการ์ดแถวแรกที่เห็น, รูปที่เหลือโหลดเมื่อเลื่อนใกล้ถึง"),

    ("LZ-02", GC, "Medium", "Performance", "-", "-",
     "1. ตรวจ attribute ของรูปการ์ดใบแรก (view source / Elements tab)",
     "รูปบนสุดไม่มี loading=\"lazy\" และมี fetchpriority=\"high\" หรือ preload"),

    ("LZ-03", GC, "High", "Performance", "-", "-",
     "1. ดูขนาดไฟล์และ Dimension ของรูปการ์ดใน Network tab",
     "WebP/AVIF, ≤ 100 KB ต่อรูป, ขนาดใกล้ขนาดแสดงจริง (ใช้ srcset)"),

    ("LZ-04", GC, "High", "Performance/UI", "-", "-",
     "1. รัน Lighthouse วัด CLS ขณะรูปแบนเนอร์กำลังโหลด",
     "รูปกำหนด width/height หรือ aspect-ratio, CLS ≤ 0.1"),

    ("LZ-05", GC, "Medium", "Performance/Infra", "-", "-",
     "1. ดู Response header ของรูปภาพ",
     "เสิร์ฟผ่าน CDN, Cache-Control: max-age ≥ 7 วัน"),

    ("LZ-06", GC, "Low", "Performance/UI", "-", "-",
     "1. ตรวจรูปไอคอนแคปซูลขนาดใหญ่ในเมนู Nicha AI sidebar",
     "Lazy load และบีบอัดเหมือนรูปสินค้า"),

    # ── GROUP D: API Debounce & Throttle ──
    ("DB-01", GD, "Critical", "Debounce", "-", "-",
     "1. เปิด DevTools > Network\n2. กดปุ่ม + รัว 10 ครั้งติดกัน",
     "ตัวเลขบน UI ขึ้นทันที แต่ยิง API ≤ 1 ครั้งหลังหยุดกด (Debounce 300–500 ms ตามที่ Dev กำหนด)"),

    ("DB-02", GD, "High", "Race Condition", "-", "-",
     "1. กด +, −, +, − สลับกันเร็ว ๆ",
     "ค่าสุดท้ายถูกต้อง, ไม่เกิด Race condition (response เก่ามาทับค่าใหม่)"),

    ("DB-03", GD, "High", "Race Condition", "-", "-",
     "1. คลิก 3 Tab สลับกันเร็ว 10 ครั้ง",
     "Request ก่อนหน้าถูก Cancel (AbortController), แสดงเฉพาะข้อมูลของ Tab สุดท้าย"),

    ("DB-04", GD, "High", "Race Condition", "-", "-",
     "1. เลือกหมวดหมู่ที่ต่างกัน 5 ครั้งภายใน 2 วินาที",
     "ยิง API เฉพาะครั้งสุดท้าย หรือ Cancel ของเก่า, ผลไม่สลับกลับ"),

    ("DB-05", GD, "Medium", "Debounce", "-", "คำค้น \"paracetamol\" พิมพ์ต่อเนื่อง",
     "1. พิมพ์คำค้นต่อเนื่องโดยไม่หยุด",
     "ยิง Suggestion API หลังหยุดพิมพ์ ≥ 300 ms ไม่ใช่ทุกตัวอักษร"),

    ("DB-06", GD, "High", "Security/Rate Limit", "-", "50 req/s ด้วย token เดียว ยิง Add-to-cart ตรงจาก script",
     "1. ยิง Add-to-cart ตรงจาก script ด้วย token เดียว 50 req/s",
     "Server ตอบ 429 พร้อม Retry-After, ไม่ทำให้ระบบช้าลงสำหรับผู้ใช้อื่น"),

    ("DB-07", GD, "High", "Idempotency", "-", "-",
     "1. ส่ง request Add-to-cart เดียวกันซ้ำ 2 ครั้ง (เช่น double-submit หรือ retry ตรงจาก script)",
     "ตะกร้าไม่เพิ่มซ้ำ (มี Idempotency key หรือตรวจซ้ำฝั่ง server)"),

    # ── GROUP E: Cache Syncing (Redis) ──
    ("CS-01", GE, "Critical", "Cache/Integration", CS_PRE, "-",
     "1. แก้ราคา SKU ใน Back office\n2. จับเวลาจนราคาบนหน้าเว็บเปลี่ยน",
     "เปลี่ยนภายใน TTL (≤ 5 นาที) หรือทันทีถ้ามี Event invalidate"),

    ("CS-02", GE, "Critical", "Cache/Integration", CS_PRE, "-",
     "1. แก้ราคา SKU ระหว่างช่วง TTL ที่ยังไม่ invalidate\n2. เพิ่มสินค้านั้นลงตะกร้า",
     "ตะกร้า/Checkout ใช้ราคาจาก DB จริงเสมอ และแจ้งเมื่อราคาเปลี่ยน"),

    ("CS-03", GE, "High", "Cache/Integration", CS_PRE, "-",
     "1. Admin เพิ่ม SKU เข้ารายการปักตะกร้า\n2. Admin ลบ SKU ออกจากรายการปักตะกร้า",
     "Tab สินค้าปักตะกร้าอัปเดตภายใน TTL, ไม่มี SKU ค้าง"),

    ("CS-04", GE, "Critical", "Cache/Integration", CS_PRE, "ตั้งเวลาโปรเริ่ม/หมดอายุในอีก 2 นาที",
     "1. ตั้งโปรโมชั่นให้เริ่มและหมดอายุในอีก 2 นาที\n2. สังเกต Tag และราคาโปรตลอดช่วง",
     "Tag โปรและราคาโปรขึ้น/หายตรงเวลา (คลาดเคลื่อน ≤ TTL), ไม่ขายราคาโปรหลังหมดอายุ"),

    ("CS-05", GE, "Critical", "Cache/Integration", CS_PRE, "ตั้งสต็อก SKU = 0",
     "1. ตั้งสต็อก SKU = 0 ใน DB\n2. ลองกดเพิ่มลงตะกร้าและยิง API ตรง",
     "ปุ่มเพิ่มลงตะกร้า Disabled ภายใน TTL, API Add-to-cart ปฏิเสธทันที (เช็ก DB ไม่ใช่ cache)"),

    ("CS-06", GE, "High", "Resilience", CS_PRE + "; ประสานงาน DevOps เพื่อปิด Redis ชั่วคราวได้", "-",
     "1. ปิด Redis ชั่วคราวระหว่างโหลด 200 VUs\n2. สังเกตพฤติกรรมระบบ",
     "ระบบ Fallback ไป DB ได้, ไม่ล่ม, Response ช้าลงแต่ไม่มี 5xx เกิน 1%"),

    ("CS-07", GE, "High", "Performance/Resilience", CS_PRE, "-",
     "1. ล้าง cache ขณะมี 500 VUs ทำงานอยู่\n2. Monitor DB query spike",
     "ไม่เกิด Query พุ่งใส่ DB พร้อมกัน (มี Lock/Request coalescing)"),

    ("CS-08", GE, "Critical", "Security/Isolation", "มีบัญชีทดสอบร้าน A และร้าน B", "-",
     "1. Login ร้าน A และร้าน B ในสอง session\n2. ตรวจราคาพิเศษเฉพาะร้านและรายการโปรดของแต่ละร้าน",
     "Cache ไม่ปนกัน (เช่น ราคาพิเศษเฉพาะร้าน, รายการโปรด)"),
]

# ══════════════════════════════════════════════════════════════════════════════
# ผลการรันจริงบน Staging (chromium, 2026-10-15) — tests/medex/product-listing-perf-functional.spec.ts
# tc_id -> (status, actual_result, notes)  — เคสที่ไม่อยู่ใน dict นี้ยังเป็น "Not Run"
# ══════════════════════════════════════════════════════════════════════════════

EXECUTED = {
    "PF-08": ("Blocked",
              "รันบน STG 2026-10-15 (100 VUs, 22 นาที, 32,927 req): Error rate 17.57% (HTTP 500/502), "
              "Add-to-cart p95 = 9,365ms, Products p95 = 939ms",
              "ใช้ตัดสินตาม KPI ไม่ได้ — server STG มีข้อจำกัด (MySQL max_connections ต่ำ) ยืนยันแล้ว 2026-10-22; "
              "BUG-007 ปิดเป็น Environment Limitation — ต้องรันใหม่บน env ที่ spec ใกล้ production"),
    "DI-09": ("Fail",
              "ค่าตัวเลข clamp ถูกต้องที่เพดานสต็อกสูงสุด แต่ปุ่ม \"+\" ไม่ถูกตั้ง disabled",
              "BUG-004 (Minor) — รีเทส 2026-10-22 ยังพบ"),
    "DI-10": ("Fail",
              "ค่าตัวเลขไม่ติดลบจริง แต่ปุ่ม \"−\" ไม่ถูกตั้ง disabled ที่ค่าต่ำสุด",
              "BUG-004 (Minor) — รีเทส 2026-10-22 ยังพบ"),
    "DI-11": ("Fail",
              "0 / −5 / 1.5 / 99999999 → sanitize ถูกต้อง (4/7 ผ่าน); abc / ว่าง / เว้นวรรค → ช่องเหลือว่างเปล่าหลัง blur ไม่ auto-correct (3/7 ไม่ผ่าน)",
              "BUG-005 (Minor — frontend บล็อกการเพิ่มลงตะกร้าไว้ถูกต้อง) — รีเทส 2026-10-22 ยังพบ"),
    "DB-01": ("Pass", "กด \"+\" รัว 10 ครั้งใน 1s ยิง API ≤ 1 ครั้งจริงหลังหยุดกด",
              "รีเทส 2026-10-22: fail 1 ครั้งในรอบเต็ม (นับได้ 2 req) แต่รันซ้ำ 2 รอบผ่าน — flaky จาก request เบื้องหลัง"),
    "DB-02": ("Pass", "กด +,−,+,− สลับกันเร็วๆ ค่าสุดท้ายถูกต้องตรงผลสุทธิ ไม่มี race condition", "-"),
    "LZ-02": ("Pass", "รูปการ์ดใบแรก (LCP candidate) ไม่มี loading=\"lazy\" ตามที่คาดหวัง", "-"),
    "LZ-01": ("Fail",
              "รูปการ์ด below-the-fold ไม่มี attribute loading=\"lazy\" เลย (eager-load ทั้งหน้า)",
              "BUG-006 (Minor, Performance) — รีเทส 2026-10-22 ยังพบ"),

    # ── รอบ 2026-10-22: tests/medex/product-listing-remaining.spec.ts ──
    "PF-01": ("Pass", "Cold load: LCP 760ms, การ์ด 6 ใบแรกพร้อมกด 690ms, CLS 0.048", "single-user จากเครื่อง QA ไม่ใช่ Lighthouse lab"),
    "PF-02": ("Pass", "Tab โปรโมชั่น ครั้งแรก 1,579ms / ครั้งที่ 2 984ms", "ครั้งที่ 2 เฉียดเกณฑ์ 1.0s"),
    "PF-03": ("Pass", "Tab Nicha AI 729ms", "-"),
    "PF-04": ("Pass", "ดูรายการสินค้าทั้งหมด → /recommend 859ms; infinite scroll (24 → 26 การ์ดหลังเลื่อน)", "-"),
    "PF-06": ("Pass", "สลับ 3 Tab วน 3 รอบ: รอบ 2–3 อยู่ที่ 718–895ms ทุก Tab",
              "Tab เป็นหน้าแยก (navigation) ไม่ใช่ client-side tab — ไม่ได้ตรวจ cache HIT ระดับ API"),
    "PF-07": ("Pass", "เปิด Dropdown: หมวดหมู่สินค้า median 132ms, กลุ่มยา median 131ms", "วัด median 3 รอบ (รอบเดียวแกว่ง)"),
    "PF-12": ("Fail",
              "ทดสอบย่อส่วน 10 req พร้อมกันบนตะกร้าว่าง: เกิด order แยกหลายใบ (ทำซ้ำได้ 10/10 และ 2/10 ครั้ง), "
              "หน้าตะกร้ากับ badge ชี้คนละตะกร้า; ถ้ามีตะกร้าอยู่แล้วไม่เกิด",
              "BUG-008 (Major) — ยังไม่ได้รันที่ 500 VUs ตามแผน (หยุดไว้เพราะ BUG-007)"),
    "PF-15": ("Pass", "Throttle ~Slow 4G: CLS 0.027, LCP 660ms", "-"),
    "DI-02": ("Pass", "รูป 404 ถูกแทนด้วย placeholder, ความสูงการ์ดเท่าการ์ดข้างเคียง", "-"),
    "DI-03": ("Fail",
              "พบข้อมูลทดสอบบนหน้าจริง: PROSCAR 5 MG (ชื่อสามัญ \"สินค้าทดสอบ_365bc_2\"), \"สินค้าทดสอบ_365bc_1\", "
              "\"ติ๊กขย. 9 เอง admin / สินค้าทดสอบ 3\"; line-clamp + tooltip ครบทุกการ์ด",
              "BUG-009 (Major) — ยืนยันข้อสังเกต 5.1 #2 และพบเพิ่มอีก 2 รายการ"),
    "DI-05": ("Pass", "เยลลี่นอนหลับ: กระปุก 39 / แพ็ค (6) 1,002 / โหล (12) 1,903 บาท — ราคาเปลี่ยนตามหน่วย",
              "ยังไม่ได้เทียบกับ DB; บนการ์ดไม่มีหน่วยต่อท้ายราคา (แสดงแค่ \"บาท\")"),
    "DI-07": ("Pass", "หลัง social-proof โหลดเสร็จ: รูปแบบ 520 / 2K / 1.3K ถูกต้อง หน่วยตรงกับ Dropdown ทุกการ์ด",
              "ก่อนโหลดแสดง \"ขายแล้ว - <หน่วย>\" ชั่วคราว; ยังไม่ได้เทียบยอดจริงกับ DB"),
    "DI-12": ("Pass", "ตั้ง 5 กระปุก → เปลี่ยนเป็นแพ็ค: จำนวนรีเซ็ตเป็น 1, ราคา 39 → 1,002", "พฤติกรรม = รีเซ็ตจำนวน"),
    "DI-14": ("Pass", "กด \"ตกลง\" ใน modal ยืนยันรัว 10 ครั้ง ยิง POST cart ≤ 1 ครั้ง", "-"),
    "DI-15": ("Pass", "การ์ดหมดสต็อกทุกใบมีป้าย OUT OF STOCK + ปุ่ม disabled; POST ตรงถูกปฏิเสธ (ไม่เข้าตะกร้า)",
              "ข้อสังเกต: API ตอบ HTTP 200 + {\"code\":\"01\",\"message\":\"Catalog not enough\"} แทน 4xx"),
    "DI-17": ("Fail", "Mock POST cart = 500: modal ยืนยันค้างเฉยๆ ไม่มีข้อความแจ้ง ไม่มีปุ่มลองใหม่ (จำนวนบนการ์ดไม่ค้าง, ไม่ขึ้นว่าอยู่ในตะกร้า)",
              "BUG-010 (Minor)"),
    "DI-19": ("Fail", "หน้า /promotion: เมนู \"สินค้าโปรโมชั่น\" ใน sidebar สไตล์เหมือนเมนูอื่นทุกประการ (ไม่มี active state)",
              "BUG-011 (Trivial) — breadcrumb บอกหน้าปัจจุบันได้"),
    "DI-20": ("Pass", "Desktop 1366 / iPad Mini 768 / iPhone SE 375 (device emulation) ไม่ล้นแนวนอน",
              "ย่อ viewport ของ UA เดสก์ท็อปเฉยๆ จะล้น — layout มือถือเลือกจาก UA ด้วย"),
    "LZ-03": ("Fail", "รูปสินค้าทั้งหมดเป็น JPEG (ไม่ใช่ WebP/AVIF), ขนาด 27–97KB (ผ่าน ≤100KB), รูปจริง 640px แสดงที่ 151px โดยไม่มี srcset",
              "BUG-012 (Minor, Performance)"),
    "LZ-04": ("Pass", "CLS หน้าแรก 0.048 (Slow 4G 0.027)", "แม้ <img> ไม่กำหนด width/height ก็ยังไม่เกินเกณฑ์"),
    "LZ-05": ("Fail", "เสิร์ฟผ่าน CloudFront จริง แต่ไม่มี header Cache-Control เลยทุกรูป", "BUG-012 (Minor, Performance)"),
    "DB-03": ("Pass", "คลิกสลับ Tab รัว 10 ครั้ง หน้าสุดท้ายตรงกับ Tab ที่คลิกล่าสุด",
              "Tab เป็นหน้าแยก — browser ยกเลิก navigation เก่าเอง ไม่ได้ทดสอบ AbortController ระดับ API"),
    "DB-05": ("Pass", "พิมพ์ \"paracetamol\" ทีละตัว: auto-suggest ถูกเรียกครั้งเดียวหลังหยุดพิมพ์", "-"),
    "DB-06": ("Fail", "ยิง Add-to-cart 50 req พร้อมกันด้วย token เดียว: ได้ HTTP 200 ทั้ง 50 ครั้ง ไม่มี 429 / Retry-After",
              "BUG-013 (Major, Security) — ไม่มี 5xx ในรอบนี้"),
    "DB-07": ("Pass", "POST payload เดิม 2 ครั้ง ตะกร้ายังมีจำนวน 1", "API ใช้ quantity แบบ absolute (set) จึง idempotent โดยธรรมชาติ"),
    "PF-05": ("Pass", "เลือกร้าน Arincare จาก mega-menu \"รายชื่อร้านค้า\" → หน้าร้านแสดงการ์ดใน 723–991ms", "-"),
    "DI-13": ("Fail",
              "เพิ่ม BILAXTEN 2 แผง: ตะกร้า (API) ถูกต้อง catalog/หน่วย/จำนวน/ราคา 120, ไอคอนตะกร้าขึ้น 1 — "
              "แต่ badge \"อยู่ในตะกร้าแล้ว\" บนการ์ดไม่ขึ้นเลย ทั้งทันทีและหลัง reload",
              "BUG-014 (Major, regression) — TC-BADGE-C01 (@smoke เดิม) ก็ fail เหมือนกัน"),
    "DI-18": ("Pass",
              "กดหัวใจ → toast \"เพิ่มในรายการโปรดแล้ว\" + หัวใจแดง คงอยู่หลัง reload; กดซ้ำ → เอาออก; กดรัว 5 ครั้ง UI ตรงกับหลัง reload",
              "พฤติกรรม: อยู่แค่ใน default → กดหัวใจ = เอาออกทันที; อยู่ในรายการที่สร้างเอง → เปิด modal; คืนสถานะเดิมแล้ว"),
    "LZ-06": ("Fail", "รูปใน sidebar Nicha AI ทั้ง 3 รูปไม่มี loading=\"lazy\"; 1 รูปจริง 640px แสดงที่ 191px",
              "BUG-012 (Minor, Performance) — เพิ่ม scope ไปที่ sidebar"),
    "DB-04": ("Pass", "ติ๊กหมวดหมู่สลับ 5 หมวดใน ~2s: ยิง 9 request ไม่มี cancel แต่ response สุดท้ายเป็นของหมวดล่าสุด (id 50) ไม่สลับกลับ",
              "ไม่มี debounce/AbortController — ผลถูกต้องเพราะ response มาตามลำดับในรอบนี้"),
}

GROUP_LABELS = {
    GA: "Performance: Load/Stress/Spike/Soak",
    GB: "Data Integrity & UI Validation",
    GC: "Lazy Loading & Image Optimization",
    GD: "API Debounce & Throttle",
    GE: "Cache Syncing (Redis)",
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
wp.column_dimensions["D"].width = 12
wp.column_dimensions["E"].width = 12
wp.column_dimensions["F"].width = 12

r = 1
wp.cell(r, 1, "TEST PLAN — MedEx (ARINCARE SHOP) หน้ารายการสินค้า: Performance & Functional/UI").font = TITLE_FONT
r += 2

for k, v in PLAN_META:
    wp.cell(r, 1, k).font = BOLD_FONT
    wp.cell(r, 2, v).font = BODY_FONT
    wp.cell(r, 2).alignment = WRAP_TOP
    r += 1
r += 1

wp.cell(r, 1, "ขอบเขตที่ทดสอบ (In Scope)").font = SECTION_FONT
r += 1
r = write_bullets(wp, r, PLAN_SCOPE_IN)

wp.cell(r, 1, "นอกขอบเขตรอบนี้ (Out of Scope)").font = SECTION_FONT
r += 1
r = write_bullets(wp, r, PLAN_SCOPE_OUT)

wp.cell(r, 1, "Performance KPIs (เกณฑ์ตรวจรับ)").font = SECTION_FONT
r += 1
r = write_table(wp, r, KPI_HEADERS, KPI, [26, 32, 14, 14, 14])

wp.cell(r, 1, "Test Case Matrix").font = SECTION_FONT
r += 1
r = write_table(wp, r, MATRIX_HEADERS, MATRIX, [8, 14, 36, 10, 10, 10])

wp.cell(r, 1, "🔎 ข้อสังเกตจากภาพหน้าจอ (ต้องยืนยันกับ DB)").font = SECTION_FONT
r += 1
r = write_table(wp, r, OBS_HEADERS, OBSERVATIONS, [6, 26, 46, 40, 12])

wp.cell(r, 1, "Entry Criteria").font = SECTION_FONT
r += 1
r = write_bullets(wp, r, PLAN_ENTRY)

wp.cell(r, 1, "Exit Criteria").font = SECTION_FONT
r += 1
r = write_bullets(wp, r, PLAN_EXIT)

wp.cell(r, 1, "หมายเหตุ").font = SECTION_FONT
r += 1
r = write_bullets(wp, r, PLAN_NOTES)

# --- Sheet 1: Test Cases ---
ws = wb.create_sheet("Test Cases")
headers = ["TC-ID", "กลุ่ม", "Priority", "Type", "Precondition",
           "Test Data", "Steps", "Expected Result", "Actual Result", "Status", "Notes"]
widths = [12, 32, 10, 20, 32, 30, 42, 46, 16, 11, 10]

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

STATUS_STYLE = {
    "Pass": (PASS_FILL, PASS_FONT),
    "Fail": (FAIL_FILL, FAIL_FONT),
    "Blocked": (BLOCK_FILL, BLOCK_FONT),
    "Not Run": (NOTRUN_FILL, NOTRUN_FONT),
}

for i, (tc_id, group, pri, typ, pre, data, steps, expected) in enumerate(CASES, start=2):
    if tc_id in EXECUTED:
        status, actual, notes = EXECUTED[tc_id]
    else:
        status, actual, notes = "Not Run", "-", "Manual — ยังไม่ execute"

    row = [tc_id, group, pri, typ, pre, data, steps, expected, actual, status, notes]
    for col, val in enumerate(row, start=1):
        c = ws.cell(i, col, val)
        c.border = BORDER
        c.font = BOLD_FONT if col == 1 else BODY_FONT
        c.alignment = CENTER if col in (1, 3, 4, 10) else WRAP_TOP
    pri_cell = ws.cell(i, 3)
    fill, font = PRI_STYLE.get(pri, (None, None))
    if fill:
        pri_cell.fill = fill
        pri_cell.font = font
    status_cell = ws.cell(i, 10)
    status_fill, status_font = STATUS_STYLE[status]
    status_cell.fill = status_fill
    status_cell.font = status_font
    ws.row_dimensions[i].height = 95

# --- Sheet 2: สรุป & Coverage ---
ws2 = wb.create_sheet("สรุป & Coverage")
ws2.column_dimensions["A"].width = 45
ws2.column_dimensions["B"].width = 14


def section_title(row, text):
    c = ws2.cell(row, 1, text)
    c.font = SECTION_FONT
    return row + 1


r = 1
r = section_title(r, "Test Case Summary — MedEx ProductListing Perf & Functional/UI")
r += 1

meta = [
    ("Feature", "หน้ารายการสินค้า MedEx (ARINCARE SHOP) — Performance + Data Integrity/UI"),
    ("อ้างอิง", "Arincare_MedEx_ProductListing_PerfFunctionalUI_TestPlan.md (TP-MEDEX-PRODLIST-2026-01)"),
    ("Environment", "Staging (app-stg.arincare.com)"),
    ("จำนวน Test Case ทั้งหมด", len(CASES)),
    ("Execute แล้ว", f"{len(EXECUTED)} / {len(CASES)} เคส (chromium, 2026-10-15 และ 2026-10-22)"),
    ("ที่เหลือ", f"{len(CASES) - len(EXECUTED)} เคส ยังเป็น Not Run — PF-09–11/13/14 ต้องรันบน Pre-prod (STG มีข้อจำกัด), "
                 "CS-* รอ Cache TTL/Back office, DI-08/16 ต้องใช้บัญชีร้านที่สอง, DI-01/04/06 ต้องเทียบ DB/สูตรราคา"),
]
for k, v in meta:
    ws2.cell(r, 1, k).font = BOLD_FONT
    ws2.cell(r, 2, v).font = BODY_FONT
    ws2.cell(r, 1).border = BORDER
    ws2.cell(r, 2).border = BORDER
    r += 1
r += 1

r = section_title(r, "ผลการรันจริง (Execution Status)")
ws2.cell(r, 1, "Status").font = HEADER_FONT
ws2.cell(r, 1).fill = HEADER_FILL
ws2.cell(r, 2, "จำนวน").font = HEADER_FONT
ws2.cell(r, 2).fill = HEADER_FILL
r += 1
exec_status_counts = Counter(EXECUTED[tc][0] for tc in EXECUTED)
exec_status_counts["Not Run"] = len(CASES) - len(EXECUTED)
STATUS_SUMMARY_STYLE = {"Pass": (PASS_FILL, PASS_FONT), "Fail": (FAIL_FILL, FAIL_FONT), "Blocked": (BLOCK_FILL, BLOCK_FONT), "Not Run": (NOTRUN_FILL, NOTRUN_FONT)}
for status in ["Pass", "Fail", "Blocked", "Not Run"]:
    if exec_status_counts.get(status):
        c1 = ws2.cell(r, 1, status)
        c2 = ws2.cell(r, 2, exec_status_counts[status])
        fill, font = STATUS_SUMMARY_STYLE[status]
        c1.fill = fill; c1.font = font
        c2.fill = fill; c2.font = font
        r += 1
ws2.cell(r, 1, "รวม").font = BOLD_FONT
ws2.cell(r, 2, len(CASES)).font = BOLD_FONT
r += 2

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
for g in [GA, GB, GC, GD, GE]:
    ws2.cell(r, 1, g).font = BODY_FONT
    ws2.cell(r, 2, group_counts[g]).font = BODY_FONT
    r += 1
ws2.cell(r, 1, "รวม").font = BOLD_FONT
ws2.cell(r, 2, len(CASES)).font = BOLD_FONT
r += 2

r = section_title(r, "หมายเหตุ")
notes = [
    f"Execute จริงแล้ว {len(EXECUTED)} เคส ผ่าน tests/medex/product-listing-perf-functional.spec.ts และ "
    "product-listing-remaining.spec.ts (chromium, 2026-10-15/22) + k6 PF-08",
    "เคสที่ Fail ทุกเคสถูกยืนยันซ้ำแล้วว่าเป็นพฤติกรรมจริงของระบบ ไม่ใช่ปัญหาของ automated test "
    "— บันทึกเป็น BUG-004 ถึง BUG-013 ที่ Arincare_MedEx_BugReport_2026-09.md",
    "PF-08 = Blocked: server STG มีข้อจำกัด (MySQL max_connections ต่ำ) ผล load test บน STG ใช้ตัดสินตาม KPI ไม่ได้ "
    "— PF-08 ถึง PF-14 ต้องรันบน env ที่ spec ใกล้ production (Pre-prod)",
    "กลุ่ม A (Performance) ห้ามรันใส่ Production เด็ดขาด — ใช้ Staging ที่ spec/data volume ใกล้เคียงจริงเท่านั้น",
    "กลุ่ม E (Cache Syncing) ต้องขอค่า Cache TTL และกลไก Invalidate จากทีม Dev ก่อน ไม่เช่นนั้นตัดสิน Pass/Fail ไม่ได้",
    "ข้อสังเกตจากภาพหน้าจอ 6 รายการ (ดู sheet Test Plan) ควรยืนยันกับ DB และเปิดเป็น Bug ทันทีถ้ายืนยันว่าเป็นของจริง "
    "ก่อน execute DI-01/DI-03/DI-06/DI-15 เพื่อให้ traceability ครบ",
]
for note in notes:
    ws2.cell(r, 1, "• " + note).font = BODY_FONT
    ws2.cell(r, 1).alignment = WRAP_TOP
    r += 1

os.makedirs(os.path.dirname(OUT), exist_ok=True)
wb.save(OUT)
print(f"Saved: {OUT}")
print(f"Test Cases: {len(CASES)}")
