"""สร้าง Excel เทสเคส (layout OCR GR v0.2) จากไฟล์ TOML ไฟล์เดียว — ใช้ได้ทุกฟีเจอร์

  python3 scripts/excel/build-testcases.py docs/test-cases/src/poscrm.toml
  python3 scripts/excel/build-testcases.py docs/test-cases/src/poscrm.toml --results playwright-report.json

- regenerate ทับไฟล์หลักไฟล์เดียว แต่ "คงผลเดิม" (ช่องเหลือง + สถานะ Open Issue) ตาม TC-ID
- --results: อ่าน Playwright JSON reporter (npx playwright test --reporter=json > r.json)
  แล้วลง Status/Actual/Tester/Test Date ให้เทสที่ชื่อมี TC-ID
- รูปผลเทส: --results คัดลอก screenshot ของแต่ละเทส (config screenshot: 'on') ไป
  docs/test-cases/evidence/<ชื่อ toml>/<TC-ID>_<n>.png (ย่อด้วย sips) และทุกครั้งที่ build
  จะฝังรูปในโฟลเดอร์นั้นต่อท้ายชีต Test Cases — วางรูปเองชื่อเดียวกันก็ได้ (ต้องเป็น PNG)
- โครง TOML: ดู docs/test-cases/src/TEMPLATE.toml
"""
import argparse
import datetime as dt
import glob
import json
import os
import re
import shutil
import struct
import subprocess
import sys
import tomllib

from openpyxl import Workbook, load_workbook
from openpyxl.formatting.rule import CellIsRule
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.worksheet.datavalidation import DataValidation
from openpyxl.drawing.image import Image as XLImage
from openpyxl.utils import get_column_letter

ROOT = os.path.normpath(os.path.join(os.path.dirname(__file__), "../.."))
HDR_FILL = PatternFill("solid", fgColor="1F4E79")
HDR_FONT = Font(name="Tahoma", size=10, bold=True, color="FFFFFF")
BODY = Font(name="Tahoma", size=10)
TITLE = Font(name="Tahoma", size=12, bold=True, color="1F4E79")
BOLD = Font(name="Tahoma", size=10, bold=True)
YELLOW = PatternFill("solid", fgColor="FFF2CC")
THIN = Side(style="thin", color="BFBFBF")
BORDER = Border(left=THIN, right=THIN, top=THIN, bottom=THIN)
WRAP = Alignment(wrap_text=True, vertical="top")
TC_COLS = ["TC-ID", "Module", "Req ID", "Priority", "Type", "Prerequisites", "Test Data", "Steps",
           "Expected Result", "Actual Result", "Status", "Bug ID", "Tester", "Test Date", "Notes"]
RESULT_COLS = (10, 11, 12, 13, 14)  # Actual, Status, Bug, Tester, Date — ช่องเหลือง
STATUSES = ("Not Run", "Pass", "Fail", "Blocked", "Skip")


def text(v, numbered):
    """list → "1. a\\n2. b" (steps) หรือ "• a\\n• b" (expected); string ใช้ตามเดิม"""
    if isinstance(v, str):
        return v
    if numbered:
        return "\n".join(f"{i}. {x}" for i, x in enumerate(v, 1))
    return v[0] if len(v) == 1 else "\n".join(f"• {x}" for x in v)


def csv(v):
    return ", ".join(v) if isinstance(v, list) else (v or "")


def split(v):
    return [x.strip() for x in csv(v).split(",") if x.strip()]


def id_re(i):
    return re.compile(rf"(?<![\w-]){re.escape(i)}(?![\w-])")


# ---------------------------------------------------------------- load + validate
def load(path):
    with open(path, "rb") as f:
        d = tomllib.load(f)
    # [vars] ใช้ซ้ำได้ด้วย {{NAME}} (เช่น ขั้นตอนนำทาง) — var อ้าง var อื่นได้
    vs = d.get("vars", {})
    sub = lambda s: re.sub(r"\{\{(\w+)\}\}", lambda m: vs[m[1]] if m[1] in vs else sys.exit(f"❌ ไม่มี vars.{m[1]}"), s)
    for _ in range(5):
        vs = {k: sub(v) for k, v in vs.items()}
    expand = lambda v: sub(v) if isinstance(v, str) else [expand(x) for x in v] if isinstance(v, list) else v
    d["tc"] = [{k: expand(v) for k, v in t.items()} for t in d.get("tc", [])]
    d["issue"] = [{k: expand(v) for k, v in o.items()} for o in d.get("issue", [])]
    meta, tcs = d["meta"], d["tc"]
    reqs, issues, tags = d.get("req", []), d.get("issue", []), d.get("tag", [])
    modules = meta.get("modules") or list(dict.fromkeys(t["module"] for t in tcs))
    ids = [t["id"] for t in tcs]
    errs = [f"TC-ID ซ้ำ: {i}" for i in sorted({i for i in ids if ids.count(i) > 1})]
    known_req, known_oi, known_tag = {r["id"] for r in reqs}, {o["id"] for o in issues}, {g["id"] for g in tags}
    for t in tcs:
        if t["module"] not in modules:
            errs.append(f"{t['id']}: module ไม่อยู่ใน meta.modules: {t['module']}")
        if reqs:
            errs += [f"{t['id']}: ไม่รู้จัก req {r}" for r in split(t.get("req")) if r not in known_req]
        errs += [f"{t['id']}: notes อ้าง {r} ที่ไม่มีใน [[issue]]" for r in re.findall(r"\b(?:OI|BUG)-[A-Z0-9]+\b", t.get("notes", ""))
                 if r not in known_oi]
        errs += [f"{t['id']}: ไม่รู้จัก tag {g}" for g in t.get("tags", []) if g not in known_tag]
        if t.get("priority") not in ("High", "Medium", "Low"):
            errs.append(f"{t['id']}: priority ต้องเป็น High/Medium/Low")
    prefixes = {i.rsplit("-", 1)[0] for i in ids}
    for o in issues:
        for ref in re.findall(r"\bTC-[A-Z0-9-]*\d+\b", o.get("tcs", "")):
            if ref.rsplit("-", 1)[0] in prefixes and ref not in ids:
                errs.append(f"{o['id']}: อ้าง {ref} ที่ไม่มี")
    if errs:
        sys.exit("❌ TOML ไม่ผ่าน:\n  " + "\n  ".join(errs))
    return meta, tcs, reqs, issues, tags, modules


# ---------------------------------------------------------------- results
def old_results(out):
    """อ่านผลเดิมจากไฟล์หลัก (ถ้ามี) → {tc_id: [actual, status, bug, tester, date]}, {oi_id: status}"""
    if not os.path.exists(out):
        return {}, {}
    wb = load_workbook(out)
    tc = {}
    if "Test Cases" in wb.sheetnames:
        for row in wb["Test Cases"].iter_rows(min_row=2, values_only=True):
            if row[0]:
                tc[row[0]] = [row[c - 1] for c in RESULT_COLS]
    oi = {}
    for name in ("Open Issues", "Bugs"):
        if name in wb.sheetnames:
            ws = wb[name]
            st = [c.value for c in ws[1]].index("สถานะ")
            oi.update({r[0]: r[st] for r in ws.iter_rows(min_row=2, values_only=True)
                       if r[0] and str(r[0]).startswith(("BUG-", "OI-"))})
    return tc, oi


class PngImage(XLImage):
    """ฝัง PNG โดยไม่ต้องติดตั้ง Pillow (แบบเดียวกับ create-drug-label-v2-excel.py)"""

    def __init__(self, path):
        with open(path, "rb") as f:
            self.bytes = f.read()
        assert self.bytes[:8] == b"\x89PNG\r\n\x1a\n", path
        self.ref, self.format, self.anchor = path, "png", "A1"
        self.width, self.height = struct.unpack(">II", self.bytes[16:24])

    def _data(self):
        return self.bytes


def evidence_of(ev_dir, tc):
    return sorted(glob.glob(os.path.join(ev_dir, f"{tc}_*.png")), key=lambda f: int(f.rsplit("_", 1)[1][:-4]))


def harvest(shots, ev_dir):
    """คัดลอก screenshot จากผลรันล่าสุดทับรูปเดิมของ TC นั้น (ย่อด้านยาวเหลือ 1280px ด้วย sips ถ้ามี)"""
    os.makedirs(ev_dir, exist_ok=True)
    for tc, files in shots.items():
        for old in evidence_of(ev_dir, tc):
            os.remove(old)
        for i, src in enumerate(files, 1):
            dst = os.path.join(ev_dir, f"{tc}_{i}.png")
            if shutil.which("sips"):
                subprocess.run(["sips", "-Z", "1280", src, "--out", dst], check=True, capture_output=True)
            else:
                shutil.copy(src, dst)


def playwright_results(path, ids):
    """Playwright JSON reporter → {tc_id: (status, actual)}; TC ที่มีหลายเทส (หลาย project) Fail ตัวเดียว = Fail"""
    with open(path, encoding="utf-8") as f:
        rep = json.load(f)
    pats = [(i, id_re(i)) for i in ids]
    found, shots = {}, {}

    def walk(suite):
        for spec in suite.get("specs", []):
            hit = [i for i, p in pats if p.search(spec["title"])]
            for t in spec.get("tests", []):
                last = (t.get("results") or [{}])[-1]
                st = {"passed": "Pass", "failed": "Fail", "timedOut": "Fail", "interrupted": "Fail",
                      "skipped": "Skip"}.get(last.get("status"), "Not Run")
                msg = re.sub(r"\x1b\[[0-9;]*m", "", (last.get("error") or {}).get("message", "")).strip()
                actual = f"[{t.get('projectName', '')}] {msg.splitlines()[0][:300]}" if msg else ""
                pngs = [a["path"] for a in last.get("attachments", [])
                        if a.get("name") == "screenshot" and a.get("contentType") == "image/png" and a.get("path") and os.path.exists(a["path"])]
                for i in hit:
                    found.setdefault(i, []).append((st, actual))
                    if st != "Not Run" and pngs:
                        shots.setdefault(i, []).extend(pngs)
        for s in suite.get("suites", []):
            walk(s)

    for s in rep.get("suites", []):
        walk(s)
    out = {}
    for i, rs in found.items():
        sts = {s for s, _ in rs}
        st = "Fail" if "Fail" in sts else "Pass" if "Pass" in sts else rs[0][0]
        out[i] = (st, "\n".join(a for s, a in rs if s == "Fail" and a) or ("ผ่านตาม Expected (automation)" if st == "Pass" else ""))
    return out, shots


# ---------------------------------------------------------------- sheets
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


def build(path, results_json=None):
    meta, tcs, reqs, issues, tags, modules = load(path)
    out = os.path.join(ROOT, meta["out"])
    n, last = len(tcs), len(tcs) + 1
    prev, prev_oi = old_results(out)
    auto, shots = playwright_results(results_json, [t["id"] for t in tcs]) if results_json else ({}, {})
    ev_dir = os.path.join(ROOT, "docs/test-cases/evidence", os.path.splitext(os.path.basename(path))[0])
    if shots:
        harvest(shots, ev_dir)
    today = dt.date.today().strftime("%d/%m/%Y")

    wb = Workbook()
    # README — แถว [หัวข้อ] = title, [key, value] = ข้อมูล, [] = เว้นบรรทัด; {n} = จำนวน TC
    ws = wb.active
    ws.title = "README"
    ws.cell(row=1, column=1, value=meta["title"]).font = TITLE
    for r, row in enumerate(meta.get("readme", []), 2):
        if not row:
            continue
        a = ws.cell(row=r, column=1, value=row[0].replace("{n}", str(n)))
        a.font, a.alignment = (TITLE if len(row) == 1 else BOLD), Alignment(vertical="top")
        if len(row) > 1:
            b = ws.cell(row=r, column=2, value=row[1].replace("{n}", str(n)))
            b.font, b.alignment = BODY, WRAP
    widths(ws, {"A": 26, "B": 95})

    # Test Cases
    ws = wb.create_sheet("Test Cases")
    header(ws, 1, TC_COLS)
    for r, t in enumerate(tcs, 2):
        res = list(prev.get(t["id"]) or [None, "Not Run", None, None, None])
        if t["id"] in auto:
            st, actual = auto[t["id"]]
            if st != "Not Run":
                res[0] = actual or res[0]
                res[1], res[3], res[4] = st, "Automation", today
        body(ws, r, [t["id"], t["module"], csv(t.get("req")), t["priority"], t.get("type", ""),
                     t.get("pre", ""), t.get("data", ""), text(t.get("steps", ""), True),
                     text(t.get("expected", ""), False), *res, t.get("notes", "")],
             yellow_cols=RESULT_COLS)
    widths(ws, {"A": 14, "B": 22, "C": 16, "D": 9, "E": 12, "F": 30, "G": 26, "H": 42, "I": 45,
                "J": 30, "K": 11, "L": 10, "M": 10, "N": 12, "O": 30})
    # รูปผลเทสต่อท้าย (คอลัมน์ P เป็นต้นไป) — ไม่กระทบคอลัมน์ผลเดิม A–O
    evidence = {t["id"]: evidence_of(ev_dir, t["id"]) for t in tcs}
    n_img = max(map(len, evidence.values()), default=0)
    for k in range(n_img):
        col = len(TC_COLS) + 1 + k
        c = ws.cell(row=1, column=col, value=f"รูปผลเทส {k + 1}")
        c.fill, c.font, c.border = HDR_FILL, HDR_FONT, BORDER
        ws.column_dimensions[get_column_letter(col)].width = 46
    for r, t in enumerate(tcs, 2):
        for k, f in enumerate(evidence[t["id"]]):
            img = PngImage(f)
            ratio = min(320 / img.width, 200 / img.height, 1)
            img.width, img.height = int(img.width * ratio), int(img.height * ratio)
            ws.add_image(img, f"{get_column_letter(len(TC_COLS) + 1 + k)}{r}")
        if evidence[t["id"]]:
            ws.row_dimensions[r].height = 155
    ws.freeze_panes = "B2"
    ws.auto_filter.ref = f"A1:O{last}"
    dv = DataValidation(type="list", formula1='"' + ",".join(STATUSES) + '"', allow_blank=True)
    ws.add_data_validation(dv)
    dv.add(f"K2:K{last}")
    status_cf(ws, f"K2:K{last}")
    ws.conditional_formatting.add(f"D2:D{last}", CellIsRule(operator="equal", formula=['"High"'],
                                                            font=Font(color="C00000", bold=True)))
    C, K = f"'Test Cases'!$C$2:$C${last}", f"'Test Cases'!$K$2:$K${last}"

    # Traceability (เฉพาะเมื่อมี [[req]])
    tl = len(reqs) + 1
    if reqs:
        ws = wb.create_sheet("Traceability")
        header(ws, 1, ["Req ID", "Requirement (ย่อ)", "Priority", "# TC", "Pass", "Fail", "Not Run/Blocked", "Coverage", "TC-IDs"])
        for r, q in enumerate(reqs, 2):
            hit = f'--ISNUMBER(SEARCH(", "&$A{r}&",",", "&{C}&","))'
            body(ws, r, [q["id"], q.get("desc", ""), q.get("priority", ""),
                         f"=SUMPRODUCT({hit})", f'=SUMPRODUCT({hit},--({K}="Pass"))', f'=SUMPRODUCT({hit},--({K}="Fail"))',
                         f"=D{r}-E{r}-F{r}",
                         f'=IF(D{r}=0,"ไม่มี TC",IF(F{r}>0,"มี Fail",IF(E{r}=D{r},"ผ่านครบ",IF(G{r}=D{r},"ยังไม่ทดสอบ","กำลังทดสอบ"))))',
                         ", ".join(t["id"] for t in tcs if q["id"] in split(t.get("req")))])
        widths(ws, {"A": 11, "B": 48, "C": 11, "D": 8, "E": 8, "F": 8, "G": 14, "H": 13, "I": 60})
        ws.freeze_panes = "C2"
        ws.auto_filter.ref = f"A1:I{tl}"
        for val, bg in (("ไม่มี TC", "FFC7CE"), ("มี Fail", "FFC7CE"), ("ผ่านครบ", "C6EFCE"),
                        ("กำลังทดสอบ", "FFEB9C"), ("ยังไม่ทดสอบ", "D9D9D9")):
            ws.conditional_formatting.add(f"H2:H{tl}", CellIsRule(operator="equal", formula=[f'"{val}"'],
                                                                  fill=PatternFill("solid", bgColor=bg)))

    # Summary
    ws = wb.create_sheet("Summary")
    ws.cell(row=1, column=1, value="สรุปเทสเคส").font = TITLE
    header(ws, 3, ["Module", "High", "Medium", "Low", "Total", "Pass", "Fail", "Blocked", "Not Run", "% Pass"])
    B, D, E = (f"'Test Cases'!${c}$2:${c}${last}" for c in "BDE")
    for r, mod in enumerate(modules, 4):
        body(ws, r, [mod, *(f'=COUNTIFS({B},$A{r},{D},"{p}")' for p in ("High", "Medium", "Low")),
                     f"=SUM(B{r}:D{r})", *(f'=COUNTIFS({B},$A{r},{K},"{s}")' for s in ("Pass", "Fail", "Blocked", "Not Run")),
                     f'=IF(E{r}-I{r}=0,"-",F{r}/(E{r}-I{r}))'])
    tot = 4 + len(modules)
    body(ws, tot, ["รวม", *(f"=SUM({c}4:{c}{tot-1})" for c in "BCDEFGHI"), f'=IF(E{tot}-I{tot}=0,"-",F{tot}/(E{tot}-I{tot}))'])
    for c in "ABCDEFGHIJ":
        ws[f"{c}{tot}"].font = BOLD
    for r in range(4, tot + 1):
        ws[f"J{r}"].number_format = "0%"
    ws.cell(row=tot + 1, column=1, value="% Pass คิดจาก TC ที่รันแล้ว (ไม่รวม Not Run)").font = Font(name="Tahoma", size=9, italic=True)
    r0 = tot + 3
    header(ws, r0, ["Type", "# TC"])
    j = r0
    for j, typ in enumerate(sorted({t.get("type", "") for t in tcs}), r0 + 1):
        body(ws, j, [typ, f"=COUNTIF({E},A{j})"])
    if reqs:
        header(ws, j + 2, ["Coverage", "# Requirement"])
        body(ws, j + 3, ["Requirement ทั้งหมดในชีต Traceability", f"=COUNTA(Traceability!A2:A{tl})"])
        body(ws, j + 4, ["Requirement ที่ยังไม่มี TC", f'=COUNTIF(Traceability!H2:H{tl},"ไม่มี TC")'])
    widths(ws, {"A": 34, "B": 11, "C": 10, "D": 8, "E": 8, "F": 8, "G": 8, "H": 10, "I": 10, "J": 9})

    # Tags (เช่น Perspective ของ POS-CRM) — เฉพาะเมื่อมี [[tag]]
    if tags:
        ws = wb.create_sheet(meta.get("tag_sheet", "Perspective"))
        header(ws, 1, ["รหัส", "มุมมองการใช้งาน", "สิ่งที่ต้องไม่พัง", "# TC", "High", "TC-IDs"])
        for r, g in enumerate(tags, 2):
            hits = [t for t in tcs if g["id"] in t.get("tags", [])]
            body(ws, r, [g["id"], g.get("name", ""), g.get("focus", ""), len(hits),
                         sum(t["priority"] == "High" for t in hits), ", ".join(t["id"] for t in hits)])
        widths(ws, {"A": 7, "B": 38, "C": 34, "D": 7, "E": 7, "F": 90})
        ws.freeze_panes = "B2"

    # Bugs — แยก [[issue]] ที่ id ขึ้นต้น BUG- ออกจาก Open Issues + ผูกกับ TC ที่ Fail (คอลัมน์ Bug ID ในชีต Test Cases)
    bugs = [o for o in issues if o["id"].startswith("BUG-")]
    if bugs:
        issues = [o for o in issues if not o["id"].startswith("BUG-")]
        res_of = {t["id"]: (prev.get(t["id"]) or [None, "Not Run", None])[:3] for t in tcs}
        for i, (st, actual) in auto.items():
            if st != "Not Run":
                res_of[i][1] = st
        fails = {i: re.findall(r"BUG-[\w-]+", str(r[2] or "")) for i, r in res_of.items() if r[1] == "Fail"}
        sev = lambda o: (re.match(r"\[(\w+)\]", o.get("title", "")) or [None, ""])[1]
        rank = {"Critical": 0, "High": 1, "Medium": 2, "Low": 3}
        bugs.sort(key=lambda o: (rank.get(sev(o), 9), [int(x) if x.isdigit() else x for x in re.split(r"(\d+)", o["id"])]))
        tc_by = {t["id"]: t for t in tcs}

        def repro(o, failed):
            """Steps / Expected / Actual — [[issue]] ใส่ steps/expected/actual เองได้; ไม่ใส่ = ดึงจาก TC หลัก (Fail ก่อน)"""
            main = next((tc_by[i] for i in failed + re.findall(r"TC-[A-Z0-9]+-\d+\w*", o.get("tcs", "")) if i in tc_by), None)
            if not main:
                return text(o.get("steps", ""), True), text(o.get("expected", ""), False), text(o.get("actual", ""), False)
            pre = main.get("pre", "")
            steps = text(o["steps"], True) if "steps" in o else \
                f"[{main['id']}]" + (f"\nก่อนเริ่ม: {pre}" if pre else "") + (f"\nข้อมูล: {main['data']}" if main.get("data") else "") \
                + "\n" + text(main.get("steps", ""), True)
            return (steps, text(o.get("expected") or main.get("expected", ""), False),
                    text(o.get("actual", ""), False) or res_of[main["id"]][0] or "")

        ws = wb.create_sheet("Bugs")
        header(ws, 1, ["Bug ID", "Severity", "บั๊ก", "Steps to reproduce", "Expected", "Actual", "ผลกระทบ",
                       "TC ที่ Fail", "TC ที่เกี่ยวข้อง", "Action", "สถานะ"])
        for r, o in enumerate(bugs, 2):
            failed = [i for i, bs in fails.items() if o["id"] in bs]
            body(ws, r, [o["id"], sev(o), re.sub(r"^\[\w+\]\s*", "", o.get("title", "")), *repro(o, failed),
                         o.get("impact", ""), ", ".join(failed), o.get("tcs", ""),
                         o.get("action", ""), prev_oi.get(o["id"]) or o.get("status", "Open")], yellow_cols=(11,))
        last_b = len(bugs) + 1
        for val, fg in (("Critical", "C00000"), ("High", "C00000"), ("Medium", "C55A11")):
            ws.conditional_formatting.add(f"B2:B{last_b}", CellIsRule(operator="equal", formula=[f'"{val}"'],
                                                                      font=Font(color=fg, bold=True)))
        orphan = [i for i, bs in fails.items() if not bs]
        if orphan:  # Fail ที่ยังไม่ผูก BUG (เช่น ผูกแค่ OI หรือรอ PO ตัดสิน)
            r0 = last_b + 2
            header(ws, r0, ["TC ที่ Fail แต่ยังไม่มี Bug ID", "", "", "Steps", "Expected", "Actual Result", "", "อ้างอิง"])
            for k, i in enumerate(orphan, r0 + 1):
                t = tc_by[i]
                body(ws, k, [i, "", "", text(t.get("steps", ""), True), text(t.get("expected", ""), False),
                             res_of[i][0] or "", "", res_of[i][2] or ""])
        # รูปผลเทส: <BUG-ID>_n.png ก่อน → รูปของ TC ที่ Fail → TC ที่เกี่ยวข้อง (สูงสุด 3 รูป) คอลัมน์ L บอกที่มา
        MAX_BUG_IMG = 3
        pics = {}
        for o in bugs:
            failed = [i for i, bs in fails.items() if o["id"] in bs]
            refs = [o["id"]] + failed + re.findall(r"TC-[A-Z0-9]+-\d+\w*", o.get("tcs", ""))
            seen, got = set(), []
            for ref in refs:
                for f in evidence_of(ev_dir, ref):
                    if f not in seen and len(got) < MAX_BUG_IMG:
                        seen.add(f)
                        got.append((ref, f))
            pics[o["id"]] = got
        if any(pics.values()):
            for k, name in enumerate(["รูปจาก"] + [f"รูปผลเทส {n}" for n in range(1, MAX_BUG_IMG + 1)]):
                c = ws.cell(row=1, column=12 + k, value=name)
                c.fill, c.font, c.border = HDR_FILL, HDR_FONT, BORDER
                ws.column_dimensions[get_column_letter(12 + k)].width = 14 if k == 0 else 46
            for r, o in enumerate(bugs, 2):
                got = pics[o["id"]]
                if not got:
                    continue
                c = ws.cell(row=r, column=12, value="\n".join(os.path.basename(f)[:-4] for _, f in got))
                c.alignment, c.border = Alignment(wrap_text=True, vertical="top"), BORDER
                for k, (_, f) in enumerate(got):
                    img = PngImage(f)
                    ratio = min(320 / img.width, 200 / img.height, 1)
                    img.width, img.height = int(img.width * ratio), int(img.height * ratio)
                    ws.add_image(img, f"{get_column_letter(13 + k)}{r}")
                ws.row_dimensions[r].height = 155
        widths(ws, {"A": 11, "B": 10, "C": 42, "D": 55, "E": 38, "F": 42, "G": 28, "H": 22, "I": 22, "J": 28, "K": 11})
        ws.freeze_panes = "D2"
        ws.auto_filter.ref = f"A1:K{last_b}"

    # Open Issues
    ws = wb.create_sheet("Open Issues")
    header(ws, 1, ["รหัส", "ประเด็น", "Req ที่กระทบ", "ผลต่อการทดสอบ", "TC ที่เกี่ยวข้อง / Blocked", "Action", "สถานะ"])
    for r, o in enumerate(issues, 2):
        body(ws, r, [o["id"], o.get("title", ""), o.get("req", ""), o.get("impact", ""), o.get("tcs", ""),
                     o.get("action", ""), prev_oi.get(o["id"]) or o.get("status", "Open")], yellow_cols=(7,))
    widths(ws, {"A": 8, "B": 55, "C": 22, "D": 30, "E": 40, "F": 30, "G": 12})
    ws.freeze_panes = "B2"

    os.makedirs(os.path.dirname(out), exist_ok=True)
    wb.save(out)
    kept = sum(1 for t in tcs if t["id"] in prev)
    gone = sorted(set(prev) - {t["id"] for t in tcs})
    print(f"saved {os.path.relpath(out, ROOT)}: {n} TC, {len(reqs)} req, {len(issues)} issue" + (f", {len(bugs)} bug" if bugs else "") + f" · คงผลเดิม {kept} TC"
          + (f" · ลงผล automation {len(auto)} TC" if results_json else "")
          + (f" · รูปผลเทส {sum(1 for v in evidence.values() if v)} TC" if any(evidence.values()) else ""))
    if gone:
        print(f"⚠️ TC ที่ถูกลบออกจาก TOML (ผลเดิมหายไป): {', '.join(gone)}")


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("toml")
    ap.add_argument("--results", help="Playwright JSON reporter output")
    a = ap.parse_args()
    build(a.toml, a.results)
