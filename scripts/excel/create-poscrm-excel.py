"""Generate docs/test-cases/Arincare_POSCRM_TestCases.xlsx (layout follows OCR GR v0.2).

UI labels come from the LIVE system (screens 04/12/2026); business rules come from the
baseline SRS/SDS in docs/poscrm-baseline/. Steps marked (ยืนยัน label) are refined after
selector discovery on the live system.
"""
import os
import re
from openpyxl import Workbook
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.formatting.rule import CellIsRule
from openpyxl.worksheet.datavalidation import DataValidation

OUT = os.path.join(os.path.dirname(__file__), "../../docs/test-cases/Arincare_POSCRM_TestCases.xlsx")

import sys
sys.path.insert(0, os.path.dirname(__file__))
from poscrm_testcases import TC, REQS, OPEN_ISSUES, MODULES, MODULE_P, PERSPECTIVES  # noqa: E402


def perspectives(t):
    """มุมมองของ TC = default ของโมดูล + ตัวที่ 11 ของ tuple"""
    tags = MODULE_P[t[1]].split(",") + (t[10].split(",") if len(t) > 10 else [])
    return sorted({x.strip() for x in tags if x.strip()}, key=lambda p: int(p[1:]))


# ---------------------------------------------------------------- styles
HDR_FILL = PatternFill("solid", fgColor="1F4E79")
HDR_FONT = Font(name="Tahoma", size=10, bold=True, color="FFFFFF")
BODY = Font(name="Tahoma", size=10)
TITLE = Font(name="Tahoma", size=12, bold=True, color="1F4E79")
BOLD = Font(name="Tahoma", size=10, bold=True)
YELLOW = PatternFill("solid", fgColor="FFF2CC")
THIN = Side(style="thin", color="BFBFBF")
BORDER = Border(left=THIN, right=THIN, top=THIN, bottom=THIN)
WRAP = Alignment(wrap_text=True, vertical="top")


def header(ws, row, values):
    for i, v in enumerate(values, 1):
        c = ws.cell(row=row, column=i, value=v)
        c.fill, c.font, c.border, c.alignment = HDR_FILL, HDR_FONT, BORDER, Alignment(wrap_text=True, vertical="center")


def body(ws, row, values, yellow_cols=()):
    for i, v in enumerate(values, 1):
        c = ws.cell(row=row, column=i, value=v)
        c.font, c.border, c.alignment = BODY, BORDER, WRAP
        if i in yellow_cols:
            c.fill = YELLOW


def widths(ws, w):
    for col, width in w.items():
        ws.column_dimensions[col].width = width


def status_cf(ws, rng):
    for val, bg, fg in (("Pass", "C6EFCE", "006100"), ("Fail", "FFC7CE", "9C0006"),
                        ("Blocked", "FFEB9C", "9C5700"), ("Skip", "D9D9D9", "404040")):
        ws.conditional_formatting.add(rng, CellIsRule(operator="equal", formula=[f'"{val}"'],
                                                      fill=PatternFill("solid", bgColor=bg), font=Font(color=fg)))


def build():
    ids = [t[0] for t in TC]
    assert len(ids) == len(set(ids)), "duplicate TC-ID"
    assert all(t[1] in MODULES for t in TC)
    known = {r[0] for r in REQS}
    for t in TC:
        for r in filter(None, (x.strip() for x in t[2].split(","))):
            assert r in known, f"{t[0]} unknown req {r}"
    import re
    for oi in OPEN_ISSUES:
        for ref in re.findall(r"TC-[A-Z]+-\d{3}", oi[4]):
            assert ref in ids, f"{oi[0]} refers to missing {ref}"
    oi_ids = {o[0] for o in OPEN_ISSUES}
    pids = {p[0] for p in PERSPECTIVES}
    for t in TC:
        for ref in re.findall(r"\b(OI-[A-Z0-9]+|BUG-B\d+)\b", t[9]):
            assert ref in oi_ids, f"{t[0]} notes refer to missing {ref}"
        assert set(perspectives(t)) <= pids, f"{t[0]} unknown perspective"
    n = len(TC)
    last = n + 1

    wb = Workbook()
    # README
    ws = wb.active
    ws.title = "README"
    rows = [
        ("Test Cases — Arincare POS-CRM ระบบใหม่ฝั่ง POS (สมาชิก / สะสมพอยท์ / คูปอง / LINE LIFF)", None, "title"),
        ("อ้างอิง", "Baseline ISO/IEC 29110: PPD v01, SRS v01, SDS v01 (docs/poscrm-baseline/) + ระบบจริง 04/12/2026", None),
        ("จัดทำ", f"QA — Draft v0.2 (11 ธ.ค. 2026) — {n} TC, ละเอียดทุกมุมมองการใช้งาน (ดูชีต Perspective)", None),
        ("หลักการ", "UI/label/selector ยึดตามระบบจริง (เอกสาร SDS ยังไม่ตรง) — กติกาธุรกิจยึด SRS/SDS; จุดที่ต่างกันอยู่ในชีต Open Issues", None),
        ("ขอบเขต", "Phase 1: Tenant setup (crm-admin), สมัคร/ผูก LINE (LIFF), POS สมาชิก/ให้พอยท์/ใช้คูปอง/void, ตั้งค่า+คูปอง+รายงาน (crm-cms), หมดอายุ+FIFO, LINE, Security/NFR", None),
        ("นอก Baseline แต่มีในระบบจริง", "Tier (โมดูล 17), แคมเปญแลกพอยท์, ปรับแต้มเอง, ใช้คูปองใน LIFF → มีเคสเต็ม (req live-01..08); Segment/Broadcast/RFM → Exploratory (โมดูล 18)", None),
        ("ระบบ", "crm-admin: https://crm-admin-production-de149867.up.railway.app\ncrm-liff: https://crm-liff-production.up.railway.app (เปิดผ่าน https://liff.line.me/{LIFF ID}?provider_code={รหัสร้าน})\ncrm-cms: https://crm-cms-production.up.railway.app/companies/loyalty-settings\nPOS: pos-stg (DB ของ crm-* ต่อ staging — ใช้ account staging เดิม)", None),
        (None, None, None),
        ("ชีตในไฟล์", None, "title"),
        ("Test Cases", "เทสเคสทั้งหมด — กรอกผลในคอลัมน์สีเหลือง", None),
        ("Traceability", "Requirement → จำนวน TC / ผล Pass-Fail (สูตรจากชีต Test Cases)", None),
        ("Summary", "สรุปจำนวน TC ตาม Module × Priority, Type และความคืบหน้า", None),
        ("Perspective", "มุมมองการใช้งาน 15 มุม (ลูกค้า/พนักงาน/เจ้าของร้าน/Admin/บัญชี/เวลา/พร้อมกัน/ความปลอดภัย/อุปกรณ์/PDPA …) → TC ที่ครอบคลุม", None),
        ("Open Issues", "ระบบจริง vs Baseline + ข้อขัดแย้งในเอกสาร + คำถามที่ต้องให้ Dev/PO ตอบ", None),
        (None, None, None),
        ("วิธีกรอกผล", None, "title"),
        ("Status", "Pass / Fail / Blocked / Skip / Not Run (dropdown) — Blocked ต้องระบุ OI ใน Notes", None),
        ("Priority", "High = P0, Medium = P1, Low = P2 ตาม SRS", None),
        ("Type", "Positive, Negative, Boundary, E2E, Performance, Load, Reliability, Security, Usability, Compatibility, Review, Exploratory", None),
        ("ช่องสีเหลือง", "Actual Result, Status, Bug ID, Tester, Test Date", None),
        (None, None, None),
        ("Test data ที่ต้องเตรียม", None, "title"),
        ("Day 0", "1) LINE Developers: สร้าง Provider + LINE Login channel → Channel ID\n2) แท็บ LIFF → Add, Endpoint = crm-liff, Size Full → LIFF ID\n3) crm-admin ▸ ตั้งค่าสะสมแต้ม: เปิดใช้งาน + ใส่ Channel ID, LIFF ID → บันทึก → คัดลอกลิงก์บัตรสมาชิก\n4) ใส่ลิงก์ใน Rich menu OA ทดสอบ\n5) crm-cms ▸ ตั้งค่าสะสมแต้ม ▸ ตั้งค่า: การสะสมแต้ม 25 บาท = 1 แต้ม ปัดลง ยอดสุทธิ ขั้นต่ำ 0 อายุ 12 เดือน; LINE Official Account ใส่ token OA ทดสอบ\n6) สร้างคูปอง 3 ประเภท (บาท / % / ของแถม) + แคมเปญแลกพอยท์ผูกคูปอง + ระดับสมาชิกตามค่าปัจจุบัน", None),
        ("ร้านทดสอบ", "ร้าน A = Watcharin TestTest (company 1469, รหัสร้าน Rms1aiDKlL) มี 2 สาขา; ร้าน B = ร้าน QA ที่ 2 (tenant isolation, รอกำหนด) — ห้ามแก้ company 4 / Arincare Pharmacy", None),
        ("สมาชิก", "M1 ใหม่ · M2 ลูกค้าเดิมใน POS มีแต้ม ยังไม่ผูก LINE · M3 ผูก LINE (L1) ระดับ Silver · M4 Gold · M5 แต้มติดลบ · M6 ไม่มี LINE ใช้หน้าร้าน · M7 สมาชิกทั้งร้าน A และ B\nLINE: L1 (ของ M3), L2, L3 (ยังไม่เป็นสมาชิก)\nผู้ใช้: crm-cms เจ้าของร้าน + พนักงานสิทธิ์จำกัด; POS พนักงานขายสาขา 1 และ 2", None),
        ("Environment", "สิทธิ์อ่าน DB staging + วิธี backdate earned_at/expires_at; ตั้งชื่อข้อมูลเทส prefix QA-CRM-* แล้ว cleanup", None),
    ]
    for r, (a, b, kind) in enumerate(rows, 1):
        if a is None:
            continue
        ca = ws.cell(row=r, column=1, value=a)
        ca.font = TITLE if kind == "title" else BOLD
        ca.alignment = Alignment(vertical="top")
        if b:
            cb = ws.cell(row=r, column=2, value=b)
            cb.font, cb.alignment = BODY, WRAP
    widths(ws, {"A": 26, "B": 95})

    # Test Cases
    ws = wb.create_sheet("Test Cases")
    header(ws, 1, ["TC-ID", "Module", "Req ID", "Priority", "Type", "Prerequisites", "Test Data", "Steps",
                   "Expected Result", "Actual Result", "Status", "Bug ID", "Tester", "Test Date", "Notes"])
    for r, t in enumerate(TC, 2):
        tc_id, mod, req, pri, typ, pre, data, steps, exp, note = t[:10]
        body(ws, r, [tc_id, mod, req, pri, typ, pre, data, steps, exp, None, "Not Run", None, None, None, note],
             yellow_cols=(10, 11, 12, 13, 14))
    widths(ws, {"A": 14, "B": 22, "C": 16, "D": 9, "E": 12, "F": 30, "G": 26, "H": 42, "I": 45,
                "J": 30, "K": 11, "L": 10, "M": 10, "N": 12, "O": 30})
    ws.freeze_panes = "B2"
    ws.auto_filter.ref = f"A1:O{last}"
    dv = DataValidation(type="list", formula1='"Not Run,Pass,Fail,Blocked,Skip"', allow_blank=True)
    ws.add_data_validation(dv)
    dv.add(f"K2:K{last}")
    status_cf(ws, f"K2:K{last}")
    ws.conditional_formatting.add(f"D2:D{last}", CellIsRule(operator="equal", formula=['"High"'], font=Font(color="C00000", bold=True)))

    # Traceability
    ws = wb.create_sheet("Traceability")
    header(ws, 1, ["Req ID", "Requirement (ย่อ)", "SRS Priority", "# TC", "Pass", "Fail", "Not Run/Blocked", "Coverage", "TC-IDs"])
    C, K = f"'Test Cases'!$C$2:$C${last}", f"'Test Cases'!$K$2:$K${last}"
    for r, (rid, desc, pri) in enumerate(REQS, 2):
        hit = f'--ISNUMBER(SEARCH(", "&$A{r}&",",", "&{C}&","))'
        tcs = ", ".join(t[0] for t in TC if rid in [x.strip() for x in t[2].split(",")])
        body(ws, r, [rid, desc, pri,
                     f"=SUMPRODUCT({hit})",
                     f'=SUMPRODUCT({hit},--({K}="Pass"))',
                     f'=SUMPRODUCT({hit},--({K}="Fail"))',
                     f"=D{r}-E{r}-F{r}",
                     f'=IF(D{r}=0,"ไม่มี TC",IF(F{r}>0,"มี Fail",IF(E{r}=D{r},"ผ่านครบ",IF(G{r}=D{r},"ยังไม่ทดสอบ","กำลังทดสอบ"))))',
                     tcs])
    tl = len(REQS) + 1
    widths(ws, {"A": 11, "B": 48, "C": 11, "D": 8, "E": 8, "F": 8, "G": 14, "H": 13, "I": 60})
    ws.freeze_panes = "C2"
    ws.auto_filter.ref = f"A1:I{tl}"
    for val, bg in (("ไม่มี TC", "FFC7CE"), ("มี Fail", "FFC7CE"), ("ผ่านครบ", "C6EFCE"), ("กำลังทดสอบ", "FFEB9C"), ("ยังไม่ทดสอบ", "D9D9D9")):
        ws.conditional_formatting.add(f"H2:H{tl}", CellIsRule(operator="equal", formula=[f'"{val}"'], fill=PatternFill("solid", bgColor=bg)))

    # Summary
    ws = wb.create_sheet("Summary")
    ws.cell(row=1, column=1, value="สรุปเทสเคส").font = TITLE
    header_vals = ["Module", "High", "Medium", "Low", "Total", "Pass", "Fail", "Blocked", "Not Run", "% Pass"]
    for i, v in enumerate(header_vals, 1):
        c = ws.cell(row=3, column=i, value=v)
        c.fill, c.font, c.border = HDR_FILL, HDR_FONT, BORDER
    B, D = f"'Test Cases'!$B$2:$B${last}", f"'Test Cases'!$D$2:$D${last}"
    for r, mod in enumerate(MODULES, 4):
        body(ws, r, [mod,
                     f'=COUNTIFS({B},$A{r},{D},"High")', f'=COUNTIFS({B},$A{r},{D},"Medium")', f'=COUNTIFS({B},$A{r},{D},"Low")',
                     f"=SUM(B{r}:D{r})",
                     f'=COUNTIFS({B},$A{r},{K},"Pass")', f'=COUNTIFS({B},$A{r},{K},"Fail")', f'=COUNTIFS({B},$A{r},{K},"Blocked")',
                     f'=COUNTIFS({B},$A{r},{K},"Not Run")',
                     f'=IF(E{r}-I{r}=0,"-",F{r}/(E{r}-I{r}))'])
    tot = 4 + len(MODULES)
    body(ws, tot, ["รวม"] + [f"=SUM({col}4:{col}{tot-1})" for col in "BCDEFGHI"] + [f'=IF(E{tot}-I{tot}=0,"-",F{tot}/(E{tot}-I{tot}))'])
    for col in "ABCDEFGHIJ":
        ws[f"{col}{tot}"].font = BOLD
    for r in range(4, tot + 1):
        ws[f"J{r}"].number_format = "0%"
    ws.cell(row=tot + 1, column=1, value="% Pass คิดจาก TC ที่รันแล้ว (ไม่รวม Not Run)").font = Font(name="Tahoma", size=9, italic=True)
    r0 = tot + 3
    for i, v in enumerate(["Type", "# TC"], 1):
        c = ws.cell(row=r0, column=i, value=v)
        c.fill, c.font, c.border = HDR_FILL, HDR_FONT, BORDER
    E = f"'Test Cases'!$E$2:$E${last}"
    for j, typ in enumerate(sorted({t[4] for t in TC}), r0 + 1):
        body(ws, j, [typ, f"=COUNTIF({E},A{j})"])
    r1 = j + 2
    for i, v in enumerate(["Coverage", "# Requirement"], 1):
        c = ws.cell(row=r1, column=i, value=v)
        c.fill, c.font, c.border = HDR_FILL, HDR_FONT, BORDER
    body(ws, r1 + 1, ["Requirement ทั้งหมดในชีต Traceability", f"=COUNTA(Traceability!A2:A{tl})"])
    body(ws, r1 + 2, ["Requirement ที่ยังไม่มี TC", f'=COUNTIF(Traceability!H2:H{tl},"ไม่มี TC")'])
    widths(ws, {"A": 34, "B": 11, "C": 10, "D": 8, "E": 8, "F": 8, "G": 8, "H": 10, "I": 10, "J": 9})

    # Perspective
    ws = wb.create_sheet("Perspective")
    header(ws, 1, ["รหัส", "มุมมองการใช้งาน", "สิ่งที่ต้องไม่พัง", "# TC", "High", "TC-IDs"])
    for r, (pid, name, focus) in enumerate(PERSPECTIVES, 2):
        hits = [t for t in TC if pid in perspectives(t)]
        body(ws, r, [pid, name, focus, len(hits), sum(t[3] == "High" for t in hits), ", ".join(t[0] for t in hits)])
    widths(ws, {"A": 7, "B": 38, "C": 34, "D": 7, "E": 7, "F": 90})
    ws.freeze_panes = "B2"

    # Open Issues
    ws = wb.create_sheet("Open Issues")
    header(ws, 1, ["รหัส", "ประเด็น", "Req ที่กระทบ", "ผลต่อการทดสอบ", "TC ที่เกี่ยวข้อง / Blocked", "Action", "สถานะ"])
    for r, oi in enumerate(OPEN_ISSUES, 2):
        body(ws, r, list(oi) + ["Open"], yellow_cols=(7,))
    widths(ws, {"A": 8, "B": 55, "C": 22, "D": 30, "E": 40, "F": 30, "G": 12})
    ws.freeze_panes = "B2"

    wb.save(OUT)
    print(f"saved {os.path.normpath(OUT)}: {n} TC, {len(REQS)} req, {len(OPEN_ISSUES)} OI")


if __name__ == "__main__":
    build()
