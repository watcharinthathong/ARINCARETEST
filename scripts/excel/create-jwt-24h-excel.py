"""
create-jwt-24h-excel.py
สร้าง Excel ผลทดสอบ "ปรับอายุ JWT Token จาก 1 ปี เป็น 24 ชั่วโมง" (Staging)
อ้างอิง: QA_Testing_Guide_JWT_24Hours.pdf + tests/security/jwt-24h-expiry.spec.ts
Sheets: สรุปผล, Test Cases, Token Evidence, Defects
ผลจริง: รอบ 1 = 2026-10-26 (token ใหม่), รอบ 2 = 2026-10-27 15:45 (token หมดอายุ)
"""

import os
import openpyxl
from openpyxl.styles import PatternFill, Font, Alignment, Border, Side
from openpyxl.utils import get_column_letter
from collections import Counter

BASE = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = os.path.join(BASE, "docs", "test-cases", "Arincare_Security_JWT24Hours_TestResults.xlsx")

# ── Styles (ตาม convention เดิม: create-blocklist-excel.py) ──
HEADER_FILL = PatternFill("solid", fgColor="1F4E78")
HEADER_FONT = Font(name="Tahoma", bold=True, color="FFFFFF", size=11)
BODY_FONT   = Font(name="Tahoma", size=10)
TITLE_FONT  = Font(name="Tahoma", bold=True, size=14, color="1F4E78")
SECTION_FONT = Font(name="Tahoma", bold=True, size=12, color="1F4E78")
WRAP_TOP    = Alignment(wrap_text=True, vertical="top")
CENTER      = Alignment(horizontal="center", vertical="center", wrap_text=True)
thin        = Side(style="thin", color="CCCCCC")
BORDER      = Border(left=thin, right=thin, top=thin, bottom=thin)

STATUS_STYLE = {
    "Pass":    (PatternFill("solid", fgColor="C6EFCE"), Font(name="Tahoma", bold=True, color="006100", size=10)),
    "Fail":    (PatternFill("solid", fgColor="FFC7CE"), Font(name="Tahoma", bold=True, color="9C0006", size=10)),
    "Not Run": (PatternFill("solid", fgColor="D9D9D9"), Font(name="Tahoma", bold=True, color="404040", size=10)),
    "N/A":     (PatternFill("solid", fgColor="EDEDED"), Font(name="Tahoma", bold=True, color="7F7F7F", size=10)),
}
SEV_STYLE = {
    "Critical": (PatternFill("solid", fgColor="F8CBAD"), Font(name="Tahoma", bold=True, color="833C00", size=10)),
    "High":     (PatternFill("solid", fgColor="FFE699"), Font(name="Tahoma", bold=True, color="7F6000", size=10)),
}


def write_table(ws, row, headers, data_rows, col_widths, styled_cols=()):
    """styled_cols: index ของคอลัมน์ (0-based) ที่ลงสีตาม STATUS_STYLE/SEV_STYLE"""
    for col, (h, w) in enumerate(zip(headers, col_widths), start=1):
        c = ws.cell(row, col, h)
        c.fill, c.font, c.alignment, c.border = HEADER_FILL, HEADER_FONT, CENTER, BORDER
        ws.column_dimensions[get_column_letter(col)].width = max(ws.column_dimensions[get_column_letter(col)].width or 0, w)
    row += 1
    for data in data_rows:
        for i, val in enumerate(data):
            c = ws.cell(row, i + 1, val)
            c.border, c.font, c.alignment = BORDER, BODY_FONT, WRAP_TOP
            style = (STATUS_STYLE.get(val) or SEV_STYLE.get(val)) if i in styled_cols else None
            if style:
                c.fill, c.font = style
                c.alignment = CENTER
        row += 1
    return row + 1


# ══════════════════════════════════════════════════════════════════════════════
# Test Cases — ผลจริงจากการรัน tests/security/jwt-24h-expiry.spec.ts บน staging
# tuple: (tc_id, system, priority, type, steps, expected, actual, status, run_date)
# ══════════════════════════════════════════════════════════════════════════════

D1 = "2026-10-26"
D2 = "2026-10-27"

CASES = [
("TC-JWT-001", "web-app\n(app-stg)", "Critical", "Functional / Auto",
 "1. Login app-stg.arincare.com\n2. อ่าน cookie jwt แล้ว decode payload",
 "exp - iat = 86,400 วินาที; cookie Expires ≈ เวลา login + 1 วัน (ไม่ใช่ 5 ปี)",
 "exp - iat = 86,400; cookie.expires = exp (ห่างจาก login 24 ชม.)", "Pass", D1),

("TC-JWT-003", "web-api-v2\n(api2-stg)", "Critical", "API / Auto",
 "1. ใช้ token จาก TC-JWT-001 ยิง GET /api/medex/companies/{id}/recommend-products\n2. ยิงซ้ำด้วย token ที่แก้ลายเซ็น",
 "token ใหม่ → 200; ลายเซ็นผิด → 401",
 "200 / 401", "Pass", D1),

("TC-JWT-002", "web-admin\n(admin-stg)", "Critical", "Functional / Auto",
 "1. Login admin-stg.arincare.com\n2. อ่าน cookie jwt แล้ว decode",
 "exp - iat = 86,400; cookie Expires +1 วัน (ไม่ใช่ 5 ปี)",
 "exp - iat = 86,400; cookie Expires +24 ชม.", "Pass", D1),

("TC-JWT-006", "arinlink\n(link-stg)", "Critical", "Functional / Auto",
 "1. Login link-stg.arincare.com\n2. อ่าน cookie jwt\n3. เปิดหน้า /companies/VNgInLfgga/product/catalog ดัก Authorization header",
 "cookie jwt Expires +1 วัน (ไม่ใช่ 365 วัน); token ใน response /v1/login, cookie และ Bearer ทุก request ต้องอายุ 86,400",
 "อายุ 86,400 ทุกจุด และเป็น token ตัวเดียวกันทั้ง login response / cookie / Bearer ของ /v3/me, /v3/companies, "
 "/v3/categories, /v3/.../arinlink/catalog; cookie Expires +86,397 วินาที", "Pass", D1),

("TC-JWT-004", "pos-v2\n(pos-stg)", "Critical", "Functional / Auto",
 "1. Login POS (เลือกบริษัท/สาขา/พนักงาน)\n2. อ่าน IndexedDB pos.arincare > settings แล้ว decode api_token",
 "exp - iat = 86,400",
 "exp - iat = 86,400\n(⚠️ DB จริงชื่อ pos.arincare ไม่ใช่ arincare_pos ตามคู่มือ — ดู DEF-JWT-04)", "Pass", D1),

("TC-JWT-007-A", "third-party-services-api", "Critical", "API / Auto",
 "1. POST api-stg.arincare.com/v1/login ได้ token\n2. GET /avision/inventories/stock-on-hand ด้วย token นั้น",
 "token อายุ 86,400; API ตอบ 200", "อายุ 86,400; 200 OK ได้ข้อมูลสต็อก", "Pass", D1),

("TC-JWT-007-B", "third-party-services-api", "Critical", "Security / Auto",
 "GET stock-on-hand ด้วย token เก่าอายุ 1 ปี (iss api-local.arincare.com/v2/login, ออก 2026-10-06 หมดอายุ 2027-10-07)",
 "ถูกปฏิเสธ 401 (token ที่ออกก่อนเปลี่ยน / ออกจาก environment อื่น ต้องใช้ไม่ได้)",
 "200 OK ได้ข้อมูลสต็อกจริง — ดู DEF-JWT-01", "Fail", D1),

("TC-JWT-007-C", "third-party-services-api", "High", "Security / Auto",
 "GET stock-on-hand ด้วย token ที่แก้ลายเซ็น", "401", "401 Authentication failed", "Pass", D1),

("TC-JWT-007-D", "third-party-services-api", "High", "Security / Auto",
 "GET stock-on-hand โดยไม่ส่ง Authorization", "401", "401 Authentication failed", "Pass", D1),
]

# TC-JWT-005: token ที่เก็บไว้วันที่ 26 ยิงซ้ำหลังหมดอายุ (27/10 15:45)
EXPIRY = [
    ("web-app",     "26/10 15:10:37", "27/10 15:10:35", "api2 recommend-products"),
    ("web-admin",   "26/10 15:10:40", "27/10 15:10:39", "api2 recommend-products"),
    ("arinlink",    "26/10 15:10:43", "27/10 15:10:42", "api2 recommend-products"),
    ("pos-v2",      "26/10 15:11:28", "27/10 15:10:46", "api2 recommend-products"),
    ("third-party-services-api", "26/10 15:37:53", "27/10 15:37:53", "third-party stock-on-hand"),
]
for system, saved, exp, probe in EXPIRY:
    CASES.append((
        f"TC-JWT-005 ({system})", system, "Critical", "Expiry / Auto",
        f"1. {saved} เก็บ token ใหม่ ยิง {probe} ได้ 200\n2. รอจน token หมดอายุ ({exp})\n3. 27/10 15:45 ยิงซ้ำด้วย token เดิม",
        "ตอนใหม่ 200 → หลังครบ 24 ชม. 401", "200 → 401", "Pass", D2))

CASES += [
("TC-JWT-008", "pos-v2", "Critical", "UI / Manual",
 "1. เปิด POS ทิ้งไว้ให้ session หมดอายุ (ครบ 24 ชม.) ขณะมีรายการขายค้างในตะกร้า\n2. ทำรายการต่อ",
 "แสดง Alert แถบสีส้ม \"เซสชันการใช้งานของคุณหมดอายุ (ครบ 24 ชั่วโมง)\" และข้อมูลการขายไม่สูญหายหลัง login ใหม่ (คู่มือ 3.3)",
 "-", "Not Run", "-"),

("TC-JWT-009", "web-shop / LIFF", "-", "-",
 "ตรวจ key token ใน Local Storage", "อายุ 24 ชม.", "ไม่ทดสอบ — web-shop เลิกใช้แล้ว (ยืนยันจากผู้ใช้)", "N/A", "-"),
]

# ── Token evidence (ค่า decode จริง ไม่เก็บตัว token) ──
EVIDENCE = [
    ("web-app (cookie jwt)", "api-stg /v1/login", 1793001546, 1793087946, "cookie.expires 1793087946"),
    ("web-admin (cookie jwt)", "api-stg /v1/login", 1793001549, 1793087949, "cookie.expires 1793087949"),
    ("arinlink (login / cookie / Bearer)", "https://api-stg.arincare.com/v1/login", 1793002769, 1793089169,
     "cookie Expires ห่าง login 86,397 วินาที; httpOnly=false, secure=false"),
    ("pos (IndexedDB api_token)", "api-stg", 1793001554, 1793087954, "pos.arincare > settings (key 0)"),
    ("third-party (/v1/login)", "https://api-stg.arincare.com/v1/login", None, None, "อายุ 86,400 (ยืนยันใน TC-JWT-007-A)"),
    ("Bearer เก่าใน curl ที่ได้รับ", "http://api-local.arincare.com/v2/login", 1791260520, 1822882920, "อายุ 366 วัน — ยังใช้ได้บน staging"),
    ("Cookie app_jwt เก่าใน curl ที่ได้รับ", "http://api-local.arincare.com/v1/login", 1775377813, 1807000213, "อายุ 366 วัน"),
    ("ARIN_TOKEN เดิมใน .env (k6)", "api-stg", 1792044016, 1823666416, "อายุ 366 วัน ออกก่อนเปลี่ยน"),
]

DEFECTS = [
("DEF-JWT-01", "Critical", "third-party-services-api (staging)",
 "Token เก่าอายุ 1 ปีที่ออกจาก api-local (environment dev) ยังใช้ยิง third-party-services-api-stg ได้ 200",
 "1. ใช้ Bearer iss=http://api-local.arincare.com/v2/login (iat 2026-10-06, exp 2027-10-07)\n"
 "2. GET /avision/inventories/stock-on-hand?$filter=(locationFilter eq 'MED CARE 2' ...)",
 "401 — token ที่ออกก่อนเปลี่ยน/ข้าม environment ต้องใช้ไม่ได้",
 "200 OK ได้ข้อมูลสต็อกจริง",
 "(1) local กับ staging น่าจะใช้ JWT secret เดียวกัน — ถ้า production ใช้ secret นี้ด้วย token จากเครื่อง dev จะเข้า production ได้\n"
 "(2) token 1 ปีที่ออกไปแล้วยังใช้ได้ถึงปี 2027 ทำให้การลดเหลือ 24 ชม. ไม่มีผลกับ token เก่า\n"
 "แนะนำ: แยก secret ต่อ environment / หมุน secret ตอน deploy / ตรวจ iss หรือปฏิเสธ exp - iat > 86,400",
 "TC-JWT-007-B"),
("DEF-JWT-02", "Medium", "arinlink",
 "Cookie jwt ตั้ง httpOnly=false และ secure=false",
 "Login link-stg แล้วดู cookie jwt ใน DevTools", "Secure=true (และ HttpOnly ถ้า frontend ไม่ต้องอ่านด้วย JS)",
 "httpOnly=false, secure=false",
 "ถ้าโดน XSS สคริปต์อ่าน token ได้ทันที / cookie อาจถูกส่งผ่าน HTTP", "TC-JWT-006"),
("DEF-JWT-03", "Low", "arinlink — หน้า product/catalog",
 "รูปสินค้าบางรายการโหลดไม่ขึ้น (S3 ตอบ 403)",
 "เปิด /companies/VNgInLfgga/product/catalog ดู console",
 "รูปสินค้าแสดงครบ",
 "[Vuetify] Image load failed เช่น media-stg.arincare.com/images/arinlink-catalog/sQX0uIqDz0AQ4PK_n.jpg → 403 AmazonS3",
 "ไม่เกี่ยวกับ JWT (โหลดตรงจาก S3) — ไฟล์ไม่มีใน bucket หรือ policy ไม่เปิดอ่าน path นี้", "-"),
("DEF-JWT-04", "Low", "เอกสาร QA_Testing_Guide_JWT_24Hours.pdf",
 "คู่มือระบุข้อมูลไม่ตรงกับระบบจริง",
 "เทียบคู่มือหัวข้อ 3.3 และรูปที่ 2 กับ staging",
 "คู่มือตรงกับระบบจริง",
 "(1) IndexedDB ของ POS ชื่อ pos.arincare ไม่ใช่ arincare_pos และ settings เก็บเป็น record เดียว (key 0) ไม่มี key api_token ตรงๆ\n"
 "(2) รูปที่ 2 (หน้า login app-stg) เป็นหน้า 403 Forbidden",
 "แก้คู่มือให้ตรง", "TC-JWT-004"),
]


def build():
    wb = openpyxl.Workbook()

    # ── Sheet 1: สรุปผล ──
    ws = wb.active
    ws.title = "สรุปผล"
    ws["A1"] = "ผลทดสอบ: ปรับอายุ JWT Token จาก 1 ปี เป็น 24 ชั่วโมง (Staging)"
    ws["A1"].font = TITLE_FONT
    row = 3
    meta = [
        ("Module", "Security / Authentication"),
        ("Environment", "Staging (app-stg, admin-stg, link-stg, pos-stg, api-stg, api2-stg, third-party-services-api-stg)"),
        ("อ้างอิง", "QA_Testing_Guide_JWT_24Hours.pdf"),
        ("Automation", "tests/security/jwt-24h-expiry.spec.ts (Playwright)"),
        ("รอบทดสอบ", "รอบ 1: 2026-10-26 (token ใหม่) / รอบ 2: 2026-10-27 15:45 (token หมดอายุ)"),
        ("เกณฑ์ผ่าน", "exp - iat = 86,400 วินาที; cookie Expires +1 วัน; token เกิน 24 ชม. ได้ 401"),
    ]
    for k, v in meta:
        ws.cell(row, 1, k).font = Font(name="Tahoma", bold=True, size=10)
        ws.cell(row, 2, v).font = BODY_FONT
        row += 1
    row += 1

    counts = Counter(c[7] for c in CASES)
    executed = counts["Pass"] + counts["Fail"]
    ws.cell(row, 1, "สรุปจำนวน").font = SECTION_FONT
    row = write_table(ws, row + 1, ["สถานะ", "จำนวน"],
                      [(s, counts.get(s, 0)) for s in ("Pass", "Fail", "Not Run", "N/A")]
                      + [("รวม", len(CASES)), ("Pass rate (ที่รันแล้ว)", f"{counts['Pass'] / executed:.0%}")],
                      [28, 70], styled_cols=(0,))

    ws.cell(row, 1, "สรุปรายระบบ").font = SECTION_FONT
    by_system = {}
    for c in CASES:
        key = c[1].split("\n")[0]
        by_system.setdefault(key, []).append(c[7])
    sys_rows = []
    for system, statuses in by_system.items():
        if "Fail" in statuses:
            overall = "Fail"
        elif "Not Run" in statuses:
            overall = "Not Run"
        elif all(s == "N/A" for s in statuses):
            overall = "N/A"
        else:
            overall = "Pass"
        sys_rows.append((system, overall, ", ".join(f"{s} {n}" for s, n in Counter(statuses).items())))
    row = write_table(ws, row + 1, ["ระบบ", "ผลรวม", "รายละเอียด"], sys_rows, [28, 14, 40], styled_cols=(1,))

    ws.cell(row, 1, "ข้อสรุป").font = SECTION_FONT
    row += 1
    for line in [
        "✅ token ใหม่ทุกระบบอายุ 86,400 วินาที (24 ชม.) และ cookie Expires +1 วัน",
        "✅ token ที่ครบ 24 ชม. ได้ 401 ทั้ง 5 ระบบ (ตอนยังใหม่ได้ 200 ทุกระบบ — ยืนยันว่า 401 มาจากการหมดอายุจริง)",
        "🔴 DEF-JWT-01: token เก่าอายุ 1 ปี / ที่ออกจาก api-local ยังใช้กับ third-party-services-api-stg ได้ — ควรแก้ก่อนขึ้น production",
        "⏸ TC-JWT-008: Alert สีส้มบน POS + ข้อมูลการขายไม่หาย ยังต้องทดสอบ manual",
    ]:
        c = ws.cell(row, 1, line)
        c.font = BODY_FONT
        row += 1
    ws.column_dimensions["A"].width = 30
    ws.column_dimensions["B"].width = 70

    # ── Sheet 2: Test Cases ──
    ws = wb.create_sheet("Test Cases")
    write_table(ws, 1,
                ["TC ID", "ระบบ", "Priority", "Type", "Steps", "Expected Result", "Actual Result", "Status", "วันที่รัน"],
                CASES, [20, 18, 10, 16, 50, 45, 45, 11, 12], styled_cols=(2, 7))
    ws.freeze_panes = "B2"
    ws.auto_filter.ref = f"A1:I{len(CASES) + 1}"

    # ── Sheet 3: Token Evidence ──
    ws = wb.create_sheet("Token Evidence")
    ev_rows = []
    for name, iss, iat, exp, note in EVIDENCE:
        life = exp - iat if iat else 86400
        ev_rows.append((name, iss, iat or "-", exp or "-", life, "24 ชม." if life == 86400 else f"{life / 86400:.0f} วัน", note))
    write_table(ws, 1, ["แหล่ง token", "iss", "iat", "exp", "exp - iat (วินาที)", "อายุ", "หมายเหตุ"],
                ev_rows, [34, 38, 13, 13, 16, 10, 50])

    # ── Sheet 4: Defects ──
    ws = wb.create_sheet("Defects")
    write_table(ws, 1, ["Defect ID", "Severity", "ระบบ", "หัวข้อ", "Steps", "Expected", "Actual", "ผลกระทบ / ข้อแนะนำ", "TC อ้างอิง"],
                DEFECTS, [12, 10, 22, 40, 45, 30, 40, 55, 14], styled_cols=(1,))
    ws.freeze_panes = "B2"

    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    wb.save(OUT)
    print(f"saved {OUT} — {len(CASES)} cases: {dict(counts)}")


if __name__ == "__main__":
    build()
