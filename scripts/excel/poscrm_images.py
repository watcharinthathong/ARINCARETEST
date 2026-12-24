"""แปะภาพหน้าจอผลเทส POS-CRM ลง Arincare_POSCRM_TestCases.xlsx

- ชีต Test Cases: คอลัมน์ P = path ไฟล์, Q+ = ภาพย่อ (เฉพาะเคสที่รันแล้ว)
- ชีต Bugs: คอลัมน์ L = path ไฟล์, M+ = ภาพ (TC ที่ Fail ก่อน); Open Issues: H / I+ (สูงสุด 3)

รูปอ่านจาก results/poscrm-batch*/ (ไม่อยู่ใน git) จับคู่จากชื่อไฟล์ <prefix>-<NNN>… → TC-<PREFIX>-<NNN>
build-testcases.py สร้างไฟล์ใหม่ทุกครั้ง (รูปหาย) → รันสคริปต์นี้ต่อท้ายทุกครั้งที่ build
ต้องมี Pillow:  python3 scripts/excel/poscrm_images.py
"""
import re
import sys
from pathlib import Path

import openpyxl

sys.path.insert(0, str(Path(__file__).parent))
import ocr_images  # noqa: E402
from ocr_images import embed  # noqa: E402

ROOT = Path(__file__).resolve().parents[2]
# OCR ของ macOS Vision (ocrbox.swift) — พิมพ์ "x y w h text" ต่อบรรทัด; compile ครั้งแรกเก็บใน tmp
OCRBOX = Path(__import__('tempfile').gettempdir()) / 'ocrbox'
PHONE = re.compile(r'(?<!\d)0\d{8,9}(?!\d)')
_thumb = ocr_images.thumb


def masked_thumb(src):
    """ภาพย่อที่ปิดเบอร์โทร (0xxxxxxxxx / 0xx-xxx-xxxx) ด้วยแถบดำ — ไม่แก้ไฟล์ต้นฉบับ"""
    import subprocess
    from PIL import Image, ImageDraw
    p = _thumb(src)
    if not p:
        return p
    out = p.with_name(p.stem + '_masked.jpg')
    if out.exists():
        return out
    if not OCRBOX.exists():
        subprocess.run(['swiftc', '-O', str(Path(__file__).with_name('ocrbox.swift')), '-o', str(OCRBOX)], check=True)
    lines = subprocess.run([str(OCRBOX), str(p)], capture_output=True, text=True, check=True).stdout.splitlines()
    im = Image.open(p).convert('RGB')
    d = ImageDraw.Draw(im)
    for ln in lines:
        x, y, w, h, text = ln.split(' ', 4)
        if PHONE.search(re.sub(r'[\s-]', '', text)):
            x, y, w, h = map(float, (x, y, w, h))
            d.rectangle([x - 3, y - 3, x + w + 3, y + h + 3], fill='black')
    im.save(out, 'JPEG', quality=85)
    return out


ocr_images.thumb = masked_thumb  # embed() เรียก thumb ผ่าน module global
XLSX = ROOT / 'docs/test-cases/Arincare_POSCRM_TestCases.xlsx'
MAX_PER_TC = 4

# ภาพที่ชื่อไฟล์ไม่มีเลข TC
EXTRA = {
    'TC-ERN-001': ['poscrm-batch6/sale1-3-cart.png', 'poscrm-batch6/sale1-5-finish.png'],
    'TC-ADM-013': ['poscrm-batch1/enable-1469.png'],
    'TC-CPT-002': ['poscrm-batch8/cpt-001-list.png'],
    'TC-RPT-001': ['poscrm-batch4/RPT-points-monthly.png'],
    'TC-RPT-009': ['poscrm-batch7/rpt-members.png'],
    'TC-SET-012': ['poscrm-batch7/set-012-cms.png', 'poscrm-batch7/set-012-liff.png'],
}


def collect():
    """{TC-ID: [path จาก root]} — batch ใหม่ก่อน"""
    dirs = sorted(ROOT.glob('results/poscrm-batch*'), key=lambda p: -int(re.sub(r'\D', '', p.name)))
    out = {}
    for d in dirs:
        for f in sorted(d.glob('*.png')):
            m = re.match(r'([A-Za-z]+)-(\d{3})', f.name)
            if m:
                out.setdefault(f'TC-{m[1].upper()}-{m[2]}', []).append(str(f.relative_to(ROOT)))
    for tc, fs in EXTRA.items():
        out.setdefault(tc, [])[:0] = [f'results/{x}' for x in fs if (ROOT / 'results' / x).exists()]
    return {k: v[:MAX_PER_TC] for k, v in out.items()}


def main():
    shots = collect()
    wb = openpyxl.load_workbook(XLSX)
    ws = wb['Test Cases']
    rows = [(r[0].row, [('res', p) for p in shots[r[0].value]]) for r in ws.iter_rows(min_row=2)
            if r[0].value in shots and r[10].value not in (None, 'Not Run')]
    embed(ws, rows, 16, 15, 'TC', titles=('ไฟล์ภาพหลักฐาน (results/)', 'ภาพหน้าจอ'))

    # ชีต, คอลัมน์ TC (0-based), คอลัมน์ไฟล์ภาพ, คอลัมน์หัวต้นแบบ — Bugs: TC ที่ Fail ก่อน แล้ว TC ที่เกี่ยวข้อง
    for name, tc_cols, file_col, hdr_col in (('Bugs', (7, 8), 12, 11), ('Open Issues', (4,), 8, 7)):
        if name not in wb.sheetnames:
            continue
        ws = wb[name]
        rows = []
        for r in ws.iter_rows(min_row=2):
            if not str(r[0].value or '').startswith(('BUG-', 'OI-')):
                continue
            fs = []
            for c in tc_cols:
                for tc in re.findall(r'TC-[A-Z]+-\d{3}', str(r[c].value or '')):
                    fs += [p for p in shots.get(tc, []) if p not in fs]
            if fs:
                rows.append((r[0].row, [('res', p) for p in fs[:3]]))
        embed(ws, rows, file_col, hdr_col, name, titles=('ไฟล์ภาพหลักฐาน (results/)', 'ภาพหน้าจอ'))
    wb.save(XLSX)


if __name__ == '__main__':
    main()
