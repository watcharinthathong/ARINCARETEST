"""ดึง golden data จากชีต SUP-* ใน TestCases_OCR_GR_*.xlsx → test-data/ocr-gr/golden.json
รัน: python3 scripts/excel/extract-ocr-gr-golden.py ~/Downloads/TestCases_OCR_GR_v0.2.xlsx
"""
import json, sys, datetime
import openpyxl

PREFIX = {'SUP-DKSH': 'DKSH', 'SUP-PTN': 'PTN', 'SUP-Zuellig': 'ZUE', 'SUP-วุฒิ': 'WTH', 'SUP-สมศักดิ์': 'SMS'}
HEADER_KEYS = {'ชื่อผู้จำหน่าย': 'supplierName', 'Tax ID ผู้จำหน่าย': 'supplierTaxId', 'เลขที่เอกสาร': 'docNo',
               'เลขที่ PO': 'poNo', 'วันที่เอกสาร': 'docDate', 'ที่อยู่': 'address'}
SUMMARY_KEYS = {'รวมเงิน': 'total', 'ส่วนลดท้ายบิล': 'discount', 'ยอดก่อน VAT': 'beforeVat', 'VAT': 'vat', 'ยอดสุทธิ': 'net'}


def val(v):
    if isinstance(v, (datetime.date, datetime.datetime)):
        return v.strftime('%Y-%m-%d')
    return v


def parse(ws):
    rows = [[val(c) for c in r] for r in ws.iter_rows(values_only=True)]
    out = {'file': str(rows[1][0]).split(' ')[1], 'header': {}, 'items': [], 'summary': {}}
    section = None
    for r in rows:
        a = str(r[0] or '').strip()
        if a[:2] in ('A.', 'B.', 'C.', 'D.'):
            section = a[0]
            continue
        if section == 'B' and a in HEADER_KEYS:
            out['header'][HEADER_KEYS[a]] = r[1]
        elif section == 'C' and isinstance(r[0], (int, float)):
            out['items'].append({'no': r[0], 'code': r[1], 'name': r[2], 'unit': r[3], 'qty': r[4], 'free': r[5] or 0,
                                 'price': r[6], 'lineDiscount': r[7] or 0, 'amount': r[8], 'lot': r[9], 'exp': r[10]})
        elif section == 'D':
            if a == 'โหมด VAT':
                out['vatType'] = r[1]
            elif a == 'อัตรา VAT':
                out['vatRate'] = r[1]
            else:
                key = next((v for k, v in SUMMARY_KEYS.items() if a.startswith(k)), None)
                if key and isinstance(r[1], (int, float)):
                    out['summary'][key] = r[1]
    return out


wb = openpyxl.load_workbook(sys.argv[1], data_only=True)
golden = {p: parse(wb[s]) for s, p in PREFIX.items()}
json.dump(golden, open('test-data/ocr-gr/golden.json', 'w'), ensure_ascii=False, indent=2)
for p, g in golden.items():
    print(p, g['file'], len(g['header']), 'header', len(g['items']), 'items', g['summary'], g.get('vatType'))
