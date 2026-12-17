"""แปะรูปเอกสารที่ใช้อัปโหลดลงชีต Test Cases (คอลัมน์ P = ชื่อไฟล์, Q+ = ภาพย่อ)

รูปจริงไม่เก็บใน git — อ่านจาก OCR_IMAGES_DIR (ค่าเริ่มต้น ~/Downloads/12-25) / OCR_PDF_DIR (~/Downloads)
ย่อด้วย macOS `sips` เก็บ cache ใน tmp; ต้องมี Pillow (openpyxl ใช้ฝังรูป) — ไม่มีจะข้าม
"""
import os
import re
import subprocess
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
IMAGES = Path(os.environ.get('OCR_IMAGES_DIR', Path.home() / 'Downloads/12-25'))
PDFS = Path(os.environ.get('OCR_PDF_DIR', Path.home() / 'Downloads'))
SYN = ROOT / 'test-data/ocr-gr/pdf'
RW = ROOT / 'results/ocr-gr/realworld'  # ภาพหน้าจอ ocr-gr-realworld.spec.ts
SHOTS = ROOT / 'results/ocr-gr/admin-shots'  # ภาพหน้าจอหลังบ้านจาก adminShot() — ไม่อยู่ใน git
CACHE = Path(tempfile.gettempdir()) / 'ocr-gr-thumbs'
FOLDER = {'DKSH': 'DKSH', 'PTN': 'PTN', 'ZUE': 'Zuellig', 'WTH': 'วุฒิ', 'SMS': 'สมศักดิ์'}
FILE = {'DKSH': 'IMG_5053.HEIC', 'PTN': 'IMG_5129.HEIC', 'ZUE': 'IMG_5239.HEIC', 'WTH': 'IMG_5171.HEIC', 'SMS': 'IMG_5159.HEIC'}
WTH_2P = ['IMG_5171.HEIC', 'IMG_5172.HEIC']
THUMB_H = 200  # px ที่แสดงในชีต

img = lambda sup, f=None: ('img', sup, f or FILE[sup])
DKSH = [img('DKSH')]
SPECIAL = {
    # วุฒิ 2 หน้า (upload.spec Multi-page)
    **{tc: [img('WTH', f) for f in WTH_2P] for tc in ('TC-WTH-009', 'TC-WTH-012', 'TC-OCR-019', 'TC-SUP-002')},
    'TC-UPL-010': [('pdf', 'DKSH')],                                   # PDF จาก Google Drive (multistore.spec)
    'TC-UPL-010b': [('syn', 'synthetic_text_with_js_bytes.pdf')],
    'TC-SEC-007': [('syn', 'synthetic_embedded_javascript.pdf')],
    'TC-OCR-014': [('white',)],
    'TC-OCR-022': [('rot', 90), ('rot', 180)],
}
# รูปที่ derive จาก DKSH IMG_5053 (อัปโหลดตรง / แปลง JPG / ขยายขนาดไฟล์)
DKSH_TCS = {'TC-UPL-005', 'TC-UPL-006', 'TC-UPL-007', 'TC-UPL-011', 'TC-UPL-012', 'TC-UPL-013', 'TC-UPL-014', 'TC-UPL-015',
            'TC-UPL-017', 'TC-UPL-018', 'TC-UPL-020', 'TC-UPL-025', 'TC-UPL-033', 'TC-UPL-034', 'TC-OCR-001', 'TC-OCR-002',
            'TC-OCR-003', 'TC-OCR-005', 'TC-OCR-006', 'TC-OCR-011', 'TC-OCR-012', 'TC-OCR-013', 'TC-LST-016', 'TC-PRF-001',
            'TC-USB-003', 'TC-E2E-001', 'TC-E2E-002', 'TC-SEC-008', *(f'TC-UPL-0{n}' for n in range(37, 45))}


def sources_for(tc):
    if tc in SPECIAL:
        return SPECIAL[tc]
    m = re.match(r'TC-(DKSH|PTN|ZUE|WTH|SMS)-', tc)
    if m:
        return [img(m.group(1))]
    return DKSH if tc in DKSH_TCS else []


def label(src):
    kind = src[0]
    if kind == 'img':
        return f'{FOLDER[src[1]]}/{src[2]}'
    if kind == 'pdf':
        return f'{FOLDER[src[1]]} - Google Drive.pdf'
    if kind == 'syn':
        return src[1]
    if kind == 'white':
        return 'white.png (สร้างตอนรัน 1200×1600 ขาวล้วน)'
    if kind == 'shot':
        return f'admin-shots/{src[1]}.png (ภาพหน้าจอ)'
    if kind == 'rw':
        return f'realworld/{src[1]}.png (ภาพหน้าจอ)'
    if kind == 'res':
        return src[1]
    return f'DKSH/IMG_5053 หมุน {src[1]}°'


def sips(args):
    subprocess.run(['sips', *args], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)


def thumb(src):
    """คืน path JPG/PNG ย่อแล้ว หรือ None ถ้าไม่มีไฟล์ต้นทาง"""
    CACHE.mkdir(exist_ok=True)
    kind = src[0]
    screen = kind in ('res', 'shot', 'rw')  # ภาพหน้าจอ: เก็บละเอียดพอให้ซูมอ่านตัวหนังสือได้ (ภาพเอกสารย่อเล็กได้)
    out = CACHE / (re.sub(r'[^\w.-]', '_', '_'.join(map(str, src))) + ('_hi' if screen else '') + '.jpg')
    if out.exists():
        return out
    if kind == 'white':
        from PIL import Image
        Image.new('RGB', (150, 200), 'white').save(out, 'JPEG')
        return out
    if kind in ('img', 'rot'):
        p = IMAGES / FOLDER['DKSH' if kind == 'rot' else src[1]] / ('IMG_5053.HEIC' if kind == 'rot' else src[2])
    elif kind == 'shot':
        p = SHOTS / f'{src[1]}.png'
    elif kind == 'rw':
        p = RW / f'{src[1]}.png'
    elif kind == 'res':
        p = ROOT / src[1]
    elif kind == 'pdf':
        p = PDFS / f'{FOLDER[src[1]]} - Google Drive.pdf'
    else:
        p = SYN / src[1]
    if not p.exists():
        return None
    sips(['-s', 'format', 'jpeg', '-s', 'formatOptions', '85' if screen else '55', *(['-r', str(src[1])] if kind == 'rot' else []), '-Z', '1440' if screen else str(round(THUMB_H * 1.5)), str(p), '--out', str(out)])
    return out


# บั๊กที่หลักฐานมาจากเอกสารที่อัปโหลด — ไม่ระบุจะใช้รูปตาม TC ในคอลัมน์ "TC ที่เกี่ยวข้อง"
VERIFY_DOC = DKSH  # บั๊กหน้าตรวจสอบ/สรุปยอด/GR ทดสอบบนเอกสาร DKSH IMG_5053
BUG_SRC = {
    **{f'BUG-OCR-{n}': VERIFY_DOC for n in (15, 16, 17, 18, 19, 20, 21, 24, 31, 32, 33, 34)},
    'BUG-OCR-11': VERIFY_DOC, 'BUG-OCR-12': VERIFY_DOC, 'BUG-OCR-30': VERIFY_DOC,
    'BUG-OCR-14': [('white',)],
    'BUG-OCR-22': [img('DKSH'), img('WTH', 'IMG_5171.HEIC'), img('WTH', 'IMG_5172.HEIC')],
    'BUG-OCR-25': [('pdf', 'DKSH'), ('syn', 'synthetic_text_with_js_bytes.pdf')],
    'BUG-OCR-26': [img('PTN'), img('WTH', 'IMG_5171.HEIC'), img('WTH', 'IMG_5172.HEIC')],
    'BUG-OCR-27': [('white',), ('rot', 180)],
    'BUG-OCR-28': [img('SMS')],
    'BUG-OCR-29': [img('SMS'), img('PTN'), img('WTH')],
    'BUG-OCR-33': [('rw', 'TC-RWU-022'), ('rw', 'TC-RWU-022a')],  # ร้าน watcharin pharmary ครบ Limit PCU
}


# ภาพหน้าจอผลรีเทสล่าสุด (20/11) — path จาก root โปรเจกต์ (ไม่อยู่ใน git)
_R = 'results/ocr-gr/retest-1120/'
_P, _B = 'results/ocr-gr/pkg-edge/', 'results/ocr-gr/bug-shots/'
res = lambda *ps: [('res', x if '/' in x else _R + x) for x in ps]
RETEST_SHOTS = {
    'BUG-OCR-07': res('screenshots/ocr-gr/purchase-pm-method-thai-qr-btn-confirm-purchase.png', 'screenshots/ocr-gr/purchase-pm-method-transfer-btn-confirm-purchase.png'),
    'BUG-OCR-15': res('verify.png'),
    'BUG-OCR-33': res('bug33-form.png', 'bug33-created.png'),
    'BUG-OCR-35': res('bug35-jpg-ready.png'),
    'BUG-OCR-36': res('bug36-redacted.png'),
    'BUG-OCR-37': res('results/ocr-gr/realworld/TC-RWU-007.png'),
    'BUG-OCR-38': res('results/ocr-gr/realworld/TC-RWU-010.png'),
    'BUG-OCR-39': res('results/ocr-gr/realworld/TC-RWU-012.png'),
    'BUG-OCR-40': res('bug40-cards.png'),
    'BUG-OCR-41': res('verify.png'),
    'BUG-OCR-42': res('bug42.png'),
    'BUG-OCR-43': res('list.png', 'bug42.png'),
    'BUG-OCR-44': res('list.png'),
    'BUG-OCR-45': res('list.png'),
    # พบรอบ 24/11 — ภาพหน้าจอจาก ocr-gr-credit-purchase-edge / credit-quota, การ์ดหลักฐาน API จาก results/ocr-gr/bug-shots
    **{f'BUG-OCR-{n}': res(f'{_B}{f}.png') for n, f in ((46, 'bug46-cors'), (47, 'bug47-payment-type'), (48, 'bug48-package-id'), (53, 'bug53-logout'), (54, 'bug54-slip'))},
    'BUG-OCR-49': res(f'{_B}bug49-duplicate.png', f'{_P}TC-PKG-013.png'),
    'BUG-OCR-50': res(f'{_P}TC-PKG-031.png'),
    'BUG-OCR-51': res(f'{_B}bug51-api.png', f'{_B}bug51-order.png'),
    'BUG-OCR-52': res(f'{_B}bug52-api.png', f'{_B}bug52-credits.png'),
    'BUG-OCR-55': res(f'{_P}TC-PKG-027.png', f'{_P}TC-PKG-032.png'),
    'BUG-OCR-56': res(f'{_P}qr-modal.png', f'{_P}TC-PKG-017.png'),
    'BUG-OCR-57': res('results/ocr-gr/crd/TC-CRD-003.png'),
    'BUG-OCR-59': res('results/ocr-gr/admin-write/TC-PKG-021.png'),
    # 25/11: หัวเอกสารจริง "(ผู้ใหญ่ม้วน)" + ชื่อผิดจับคู่ไม่ได้ (DOC-007) เทียบชื่อถูกจับคู่ได้ (DOC-008)
    'BUG-OCR-61': res('results/ocr-gr/bug61/original-header.jpg', 'results/ocr-gr/bug61/DOC-20261125-007-modal.png', 'results/ocr-gr/bug61/DOC-20261125-008-after.png', 'results/ocr-gr/bug61/retest1126-DOC-20261126-002.png'),
    'BUG-OCR-63': res('results/ocr-gr/bug63/5179-paren.png', 'results/ocr-gr/bug63/DOC-20261130-001.png'),
    'BUG-OCR-62': res('results/ocr-gr/remaining/BUG-upload-webp-422.png'),
}


def bug_sources(bug, tcs):
    if bug in BUG_SRC:
        return BUG_SRC[bug]
    out = []
    for tc in re.findall(r'TC-[A-Z0-9]+-\d+\w*', tcs or ''):
        out += [x for x in sources_for(tc) if x not in out]
    return out[:3]


def embed(ws, rows, file_col, hdr_col, what, hdr_row=1, h=THUMB_H, titles=None):
    """rows: [(row_idx, [sources])] → ชื่อไฟล์ที่ file_col, ภาพย่อตั้งแต่ file_col+1"""
    from openpyxl.drawing.image import Image as XLImage
    from openpyxl.utils import get_column_letter as L
    for c, v in zip((file_col, file_col + 1), titles or ('ไฟล์ที่ใช้ทดสอบ', 'ภาพเอกสาร' if what != 'เคสหลังบ้าน' else 'ภาพหน้าจอ')):
        ws.cell(hdr_row, c).value = v
        ws.cell(hdr_row, c)._style = ws.cell(hdr_row, hdr_col)._style
    ws.column_dimensions[L(file_col)].width = 30
    missing = set()
    for r, srcs in rows:
        ws.cell(r, file_col).value = '\n'.join(label(s) for s in srcs)
        ws.cell(r, file_col).alignment = ws.cell(r, hdr_col).alignment.copy(wrap_text=True, vertical='top')
        for i, s in enumerate(srcs):
            p = thumb(s)
            if not p:
                missing.add(label(s))
                continue
            im = XLImage(str(p))
            im.width, im.height = round(im.width * h / im.height), h
            col = L(file_col + 1 + i)
            ws.column_dimensions[col].width = max(ws.column_dimensions[col].width or 0, im.width / 7 + 2)
            ws.add_image(im, f'{col}{r}')
        ws.row_dimensions[r].height = max(ws.row_dimensions[r].height or 0, h * 0.75 + 6)
    print(f'แปะรูป {len(rows)} {what}' + (f' — ไม่พบไฟล์: {sorted(missing)}' if missing else ''))


def add_images(wb):
    try:
        import PIL  # noqa: F401 — openpyxl ใช้ฝังรูป
    except ImportError:
        return print('ข้ามการแปะรูป: ไม่มี Pillow')
    ws = wb['Test Cases']
    embed(ws, [(r[0].row, sources_for(r[0].value)) for r in ws.iter_rows(min_row=2)
               if r[0].value and r[10].value not in (None, 'Not Run') and sources_for(r[0].value)], 16, 15, 'TC')
    wb_ = wb['Bugs']
    embed(wb_, [(r[0].row, bug_sources(r[0].value, r[4].value)) for r in wb_.iter_rows(min_row=2)
                if r[0].value and bug_sources(r[0].value, r[4].value)], 9, 8, 'บั๊ก')
    # ภาพเอกสารใช้ได้สูงสุด 3 คอลัมน์ (J–L) → ภาพผลรีเทสเริ่มที่ M
    embed(wb_, [(r[0].row, RETEST_SHOTS[r[0].value]) for r in wb_.iter_rows(min_row=2) if r[0].value in RETEST_SHOTS],
          13, 8, 'ภาพผลรีเทส', h=360, titles=('ไฟล์ภาพผลรีเทส / หลักฐาน', 'ภาพหน้าจอผลรีเทส / หลักฐาน'))
    if 'Admin OCR GR' in wb.sheetnames:  # หัวตารางอยู่แถว 2; เคสที่ยังไม่รันไม่มีภาพ
        wa = wb['Admin OCR GR']
        embed(wa, [(r[0].row, [('shot', r[0].value)]) for r in wa.iter_rows(min_row=3)
                   if r[0].value and r[6].value not in ('Not Run', 'Blocked', None) and (SHOTS / f'{r[0].value}.png').exists()], 11, 10, 'เคสหลังบ้าน', hdr_row=2, h=240)
    if 'Real-world Usage' in wb.sheetnames:
        wr = wb['Real-world Usage']
        # ภาพหลัก <TC>.png + ภาพประกอบ <TC>a.png, <TC>b.png …
        shots = lambda tc: [('rw', p.stem) for p in sorted(RW.glob(f'{tc}*.png')) if re.fullmatch(re.escape(tc) + '[a-z]?', p.stem)]
        embed(wr, [(r[0].row, shots(r[0].value)) for r in wr.iter_rows(min_row=3)
                   if r[0].value and shots(r[0].value)], 11, 10, 'เคส', hdr_row=2, h=240)


if __name__ == '__main__':
    for tc in ('TC-DKSH-002', 'TC-WTH-012', 'TC-OCR-022', 'TC-UPL-010b', 'TC-ITM-001'):
        print(tc, [label(s) for s in sources_for(tc)])
    assert sources_for('TC-ITM-001') == [] and len(sources_for('TC-SUP-002')) == 2
    assert bug_sources('BUG-OCR-10', 'TC-DSH-008') == [] and bug_sources('BUG-OCR-13', 'TC-SMS-002, TC-WTH-012') == [img('SMS'), img('WTH', 'IMG_5171.HEIC'), img('WTH', 'IMG_5172.HEIC')]
