"""เทียบผล OCR (results/ocr-gr/<SUP>.json จาก ocr-gr-upload.spec.ts) กับ golden ในชีต 'OCR Accuracy Log'

ใช้เป็น module ใน update-ocr-gr-results.py (fill_accuracy) หรือรันเดี่ยวเพื่อดูรายการที่ไม่ตรง:
    python3 scripts/excel/ocr_accuracy.py [xlsx]
"""
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
RESULTS = ROOT / 'results/ocr-gr'
SUP_KEY = {'DKSH': 'DKSH', 'PTN': 'PTN', 'Zuellig': 'ZUE', 'วุฒิ': 'WTH', 'สมศักดิ์': 'SMS'}
HEADER = {'ชื่อผู้จำหน่าย': 'supplier_name_ocr', 'Tax ID ผู้จำหน่าย': 'supplier_tax_id_ocr', 'เลขที่เอกสาร': 'doc_no_ocr',
          'เลขที่ PO': 'po_no_ocr', 'เลขที่อ้างอิง': 'po_no_ocr', 'เลขที่ใบสั่งซื้อ': 'po_no_ocr', 'วันที่เอกสาร': 'doc_date_ocr',
          'ที่อยู่': 'supplier_address_ocr'}
ITEM = {'รหัสสินค้า': 'sku_ocr', 'ชื่อสินค้า': 'name_ocr', 'จำนวน (QTY)': 'quantity_ocr', 'หน่วย': 'unit_ocr',
        'ราคาต่อหน่วย': 'price_ocr', 'Lot No.': 'lot_no_ocr', 'EXP': 'exp_date_ocr', 'ของแถม (FREE)': 'free_quantity_ocr',
        'ส่วนลดบรรทัด': 'discount_ocr'}  # discount_ocr มีตั้งแต่ release 2026-11-11 (BUG-OCR-28)
NO_FIELD = '(API ไม่มีฟิลด์นี้)'


def load(sup):
    p = RESULTS / f'{sup}.json'
    return json.loads(p.read_text()) if p.exists() else None


def line_amount(it):
    return round(float(it.get('quantity_ocr') or 0) * float(it.get('price_ocr') or 0) - float(it.get('discount_ocr') or 0), 2)


def match(golden, got):
    """ตรรกะเดียวกับสูตรคอลัมน์ Match ในชีต"""
    if got in (None, ''):
        return 'N'
    try:
        return 'Y' if abs(float(str(got)) - float(golden)) < 0.005 else 'N'
    except (TypeError, ValueError):
        return 'Y' if str(got).strip().upper() == str(golden).strip().upper() else 'N'


def ocr_value(doc, rows, row):
    """ค่าที่ OCR อ่านได้สำหรับแถว log หนึ่งแถว"""
    part, field, item_no = row['part'], row['field'], row['item']
    if part == 'Header':
        return doc.get(HEADER.get(field, ''), None)
    items = doc.get('items') or []
    if part == 'Summary':
        return {'รวมเงิน': round(sum(line_amount(i) for i in items), 2), 'ยอดก่อน VAT': doc.get('net_amount_ocr'),
                'VAT': doc.get('tax_amount_ocr'), 'ยอดสุทธิ': doc.get('total_amount_ocr'),
                'ส่วนลดท้ายบิล': doc.get('discount_amount_ocr')}.get(field)
    # Item: จับคู่ด้วยรหัสสินค้า golden ก่อน ไม่พบใช้ลำดับ
    code = next((r['golden'] for r in rows if r['item'] == item_no and r['field'] == 'รหัสสินค้า'), None)
    it = next((i for i in items if code and str(i.get('sku_ocr') or '').strip() == str(code).strip()), None)
    if it is None:
        idx = int(item_no) - 1
        it = items[idx] if 0 <= idx < len(items) else None
    if it is None:
        return None
    if field == 'ยอดบรรทัด':
        return line_amount(it)
    if field == 'ส่วนลดบรรทัด' and 'discount_ocr' not in it:
        return NO_FIELD
    return it.get(ITEM.get(field, ''), None)


def read_log(ws):
    rows = []
    for r in ws.iter_rows(min_row=5):
        if not r[0].value:
            continue
        rows.append({'cell': r, 'sup': r[0].value, 'item': str(r[2].value) if r[2].value is not None else None, 'id': r[3].value,
                     'part': r[4].value, 'field': r[6].value, 'golden': r[8].value})
    return rows


def fill_accuracy(wb, note_prefix='auto'):
    """กรอกคอลัมน์ J (ค่า OCR) + L (หมายเหตุ) — คอลัมน์ K เป็นสูตรเดิมในชีต; คืนสรุปราย supplier"""
    ws = wb['OCR Accuracy Log']
    rows = read_log(ws)
    summary = {}
    for sup in {r['sup'] for r in rows}:
        doc = load(SUP_KEY.get(sup, sup))
        if not doc:
            continue
        mine = [r for r in rows if r['sup'] == sup]
        ok = 0
        for r in mine:
            v = ocr_value(doc, mine, r)
            m = match(r['golden'], v) if r['golden'] is not None else ''
            r['cell'][9].value = '' if v is None else v
            note = f"{note_prefix}: {doc.get('document_code')} ({doc.get('updated_at', '')[:10]})"
            if r['field'] in ('ยอดบรรทัด', 'รวมเงิน'):
                note += ' — คำนวณจาก qty × ราคา − ส่วนลดบรรทัด (API ไม่เก็บยอดบรรทัด)'
            r['cell'][11].value = note
            ok += m == 'Y'
            r['match'], r['ocr'] = m, v
        summary[sup] = {'doc': doc.get('document_code'), 'fields': len(mine), 'match': ok,
                        'by_part': {p: (sum(1 for r in mine if r['part'] == p and r['match'] == 'Y'), sum(1 for r in mine if r['part'] == p))
                                    for p in ('Header', 'Item', 'Summary')},
                        'mismatch': [(r['id'], r['item'], r['field'], r['golden'], r['ocr']) for r in mine if r['match'] == 'N']}
    return summary


if __name__ == '__main__':
    import openpyxl
    wb = openpyxl.load_workbook(sys.argv[1] if len(sys.argv) > 1 else ROOT / 'docs/test-cases/Arincare_OCR_GR_TestCases_v0.3.xlsx')
    for sup, s in fill_accuracy(wb).items():
        print(f"== {sup} {s['doc']}: {s['match']}/{s['fields']} = {s['match'] / s['fields']:.1%}  {s['by_part']}")
        for m in s['mismatch']:
            print('   ', m)
