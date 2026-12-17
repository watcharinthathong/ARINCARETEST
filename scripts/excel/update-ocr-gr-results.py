"""อัปเดตผลเทส OCR GR (Playwright) ลง docs/test-cases/Arincare_OCR_GR_TestCases_v0.2.xlsx → บันทึกเป็น v0.3

รัน: python3 scripts/excel/update-ocr-gr-results.py [src] [dst]
"""
import sys
from pathlib import Path
from copy import copy
import openpyxl
import openpyxl.formatting.formatting
import openpyxl.worksheet.cell_range
from openpyxl.styles import Font, PatternFill, Alignment

ROOT = Path(__file__).resolve().parents[2] / 'docs/test-cases'
SRC = Path(sys.argv[1] if len(sys.argv) > 1 else ROOT / 'Arincare_OCR_GR_TestCases_v0.2.xlsx')
DST = Path(sys.argv[2] if len(sys.argv) > 2 else ROOT / 'Arincare_OCR_GR_TestCases_v0.3.xlsx')
DATE = '2026-11-04'
TESTER = 'Automation (Playwright)'
SPEC_UI = 'ocr-gr-ui.spec.ts'
SPEC_UP = 'ocr-gr-upload.spec.ts'

BUGS = [
    # id, severity, title, detail, TCs
    ('BUG-OCR-01', 'Critical', 'OCR ค้างสถานะ Processing ไม่มี timeout → Failed / ไม่คืนเครดิต',
     'DOC-1 (10:58) และ DOC-3 (11:38) ค้าง PROCESSING มากกว่า 2 ชม. updated_at ไม่เปลี่ยน ai_provider = null; '
     'ไม่เปลี่ยนเป็น Failed และไม่คืนเครดิต (FR-025, NFR-001)', 'TC-OCR-002, TC-OCR-017'),
    ('BUG-OCR-02', 'High', 'หน้าตรวจสอบแสดง "โหลดรูปเอกสารไม่สำเร็จ"',
     'GET /ocr-gr/documents/{id}/images/1 (มี token) ตอบ 200 image/webp แต่ viewer แสดง ocr-image-error-state', 'TC-SUP-001'),
    ('BUG-OCR-03', 'Medium', 'ค้นหาด้วยเลขที่เอกสาร (DOC-1) ไม่พบ',
     'UI ส่ง ?search=DOC-1&q=DOC-1 แล้ว API ตอบ 0 รายการ ทั้งที่เอกสารมีอยู่', 'TC-LST-006'),
    ('BUG-OCR-04', 'Medium', 'ไฟล์ GIF ไม่ถูกปฏิเสธ — ถูกแปลงเป็น webp และคิด 1 เครดิต',
     'FR-003 รองรับเฉพาะ JPG/PNG/PDF (tiff/docx/xlsx/txt ถูกปฏิเสธถูกต้อง)', 'TC-UPL-015'),
    ('BUG-OCR-05', 'Low', 'รูปแบบเลขที่เอกสารเป็น DOC-<id> ไม่ใช่ DOC-YYYYMMDD-NNN',
     'เลขเป็น running id ทั้งระบบ (DOC-2 เป็นของร้านอื่น) → ไม่ตรง FR-005 และเผยจำนวนเอกสารข้ามร้าน', 'TC-UPL-025'),
    ('BUG-OCR-06', 'Low', 'เปิดหน้าตรวจสอบของเอกสาร Processing ผ่าน URL ตรงได้',
     'FR-033 ห้ามเปิด; ปุ่มบันทึกร่าง/ยืนยัน GR disable อยู่ (ไม่กระทบข้อมูล)', 'TC-LST-016'),
    ('BUG-OCR-07', 'Critical', '[Security] ซื้อเครดิตแบบโอนเงิน → PAID และเติมเครดิตทันทีโดยไม่ต้องชำระ',
     'ปุ่ม "ชำระเงิน" ส่ง instant_credit=1 จาก client; order OCR-ORD-20261104-EC8072 (Package S ฿160.50) '
     'created_at = paid_at = 13:39:26, wallet 250 → 280 โดยไม่มีสลิป/ยืนยันการโอน '
     '(ก่อนหน้า OCR-ORD-20261104-CABADD Package L ก็เป็นแบบเดียวกัน; Arincare Pharmacy มี wallet 280 แบบเดียวกัน) '
     '— แดชบอร์ดแอดมินนับ order เหล่านี้เป็นรายได้ (฿2,439.60 / ชำระแล้ว 4 รายการ)', 'TC-PKG-011, TC-PKG-012'),
    ('BUG-OCR-08', 'Low', 'การ์ดแพ็กเกจระบุชนิดไฟล์ "WEBP, JPG, PNG, PDF" ไม่มี HEIC',
     'ไม่ตรงกับ modal อัปโหลดที่รับ HEIC', 'TC-PKG-007'),
    ('BUG-OCR-09', 'Critical', '[Security] token ผู้ใช้ร้านเรียก API แอดมิน (/v3/admin/*) ได้',
     'login ด้วยบัญชีร้าน (ไม่ใช่ admin) แล้ว GET /v3/admin/ocr-gr/credits/stats → 200 ได้รายได้/เอกสาร/wallet ของทุกบริษัท; '
     'GET /v3/admin/companies → 200 ได้ข้อมูลบริษัท 1,367 แห่ง (tax_id, license_number, billing_name ฯลฯ). '
     'ไม่มี token → 401 ถูกต้อง → ขาดการตรวจ role admin', 'TC-DSH-012'),
    ('BUG-OCR-10', 'Medium', 'แดชบอร์ด: กรองบริษัทแล้ว KPI "การใช้งานเครดิต" ยังเป็นยอดทั้งระบบ',
     'company_id[]=1469: เอกสาร/คำสั่งซื้อถูกกรอง (2 ใบ, 280 เครดิต) แต่ credits_overview ยังเป็น wallet 560, ใช้ฟรี 7 '
     '(ของบริษัทนี้ wallet 280, ใช้ฟรี 2) — active_companies_count = 1 ถูกต้อง', 'TC-DSH-008'),
]

BLOCK_NOTE = 'Blocked: OCR worker ค้าง Processing (BUG-OCR-01) ไม่มีเอกสาร Ready to Verify ให้ทดสอบ'

# TC-ID → (Status, Actual Result, Bug ID, Note)
R = {
    'TC-UPL-001': ('Pass', 'เข้าหน้าได้ แสดงตาราง ตัวกรอง แถบเครดิต และปุ่มนำเข้าเอกสาร', None, None),
    'TC-UPL-003': ('Pass', 'ไม่ login เปิด URL ตรง → redirect ไปหน้า login', None, None),
    'TC-UPL-004': ('Pass', 'dropdown แสดง supplier ของร้านครบตาม API /suppliers', None, None),
    'TC-UPL-005': ('Fail', 'ไม่เลือกผู้จำหน่ายก็กดอัปโหลดได้ — ช่องผู้จำหน่ายเป็น "(ไม่บังคับ)"', None,
                   'ต่างจาก SRS FR-002 (ไม่ใช่บั๊ก implementation) — รอ PO ยืนยันว่า supplier เป็น optional'),
    'TC-UPL-007': ('Pass', 'อัปโหลด DKSH IMG_5053.HEIC สำเร็จ → DOC-3 สถานะ PROCESSING upload_source=WEB เครดิตลด 1', None, None),
    'TC-UPL-011': ('Pass', 'drag & drop ลง dropzone แล้วแสดงไฟล์ในรายการ', None, 'ทดสอบถึงขั้นเลือกไฟล์ ไม่กดอัปโหลด (ประหยัดเครดิต)'),
    'TC-UPL-012': ('Pass', 'ไฟล์ 10,485,760 bytes ถูกรับ ไม่มี error', None, 'ทดสอบถึงขั้นเลือกไฟล์ ไม่กดอัปโหลด'),
    'TC-UPL-013': ('Pass', 'ไฟล์ 10MB+1 byte แสดง "ไฟล์ใหญ่เกินไป ... ต้องไม่เกิน 10 MB" คิด 0 เครดิต', None, None),
    'TC-UPL-014': ('Pass', 'ไฟล์ 9.9MB ถูกรับ ไม่มี error', None, 'ทดสอบถึงขั้นเลือกไฟล์ ไม่กดอัปโหลด'),
    'TC-UPL-015': ('Fail', 'tiff/docx/xlsx/txt ถูกปฏิเสธ แต่ GIF ถูกรับ (แปลงเป็น webp, คิด 1 เครดิต); HEIC/WEBP ถูกรับ', 'BUG-OCR-04',
                   'HEIC/WEBP รับได้เป็นพฤติกรรมตั้งใจ (Q-6) — บั๊กคือ GIF'),
    'TC-UPL-016': ('Pass', 'ไฟล์ 0 byte แสดง "เปิดรูปภาพนี้ไม่ได้ กรุณาเลือกไฟล์อื่น" ไม่คิดเครดิต', None, None),
    'TC-UPL-017': ('Pass', '.JPG / .Png ถูกรับ', None, None),
    'TC-UPL-018': ('Pass', 'ชื่อไฟล์ไทย 200 ตัวอักษรมีช่องว่าง แสดงถูกต้อง', None, 'ทดสอบถึงขั้นเลือกไฟล์ ไม่กดอัปโหลด'),
    'TC-UPL-019': ('Pass', '.exe เปลี่ยนชื่อเป็น .jpg ถูกปฏิเสธฝั่ง client ("เปิดรูปภาพนี้ไม่ได้")', None,
                   'ยังไม่ได้ทดสอบ server ตรวจ magic bytes (ต้องยิง API ตรง)'),
    'TC-UPL-023': ('Pass', 'เครดิตคงเหลือหน้ารายการ = ใน modal = API /credits', None, None),
    'TC-UPL-025': ('Fail', 'เลขที่เอกสารเป็น "DOC-3" ไม่ใช่ DOC-20261104-NNN', 'BUG-OCR-05', None),
    'TC-UPL-030': ('Skip', None, None, 'เครดิตคงเหลือ 283 มากกว่าจำนวนไฟล์ที่เลือกได้ — ทดสอบได้เมื่อเครดิตเหลือน้อย'),
    'TC-UPL-036': ('Pass', 'เลือก 3 ไฟล์พร้อมกัน → แสดง 3 หน้า ใช้ 3 เครดิต; ไฟล์เสียปนไฟล์ดี คิดเครดิตเฉพาะไฟล์ที่ใช้ได้', None,
                   'OI-3: ระบบรองรับหลายไฟล์ คิดเครดิตต่อหน้า'),
    'TC-LST-001': ('Pass', 'คอลัมน์ครบ เรียงล่าสุดก่อน', None, None),
    'TC-LST-004': ('Skip', None, None, 'ร้านมีเอกสารแล้ว ทดสอบ empty state ไม่ได้'),
    'TC-LST-005': ('Pass', 'ตัวกรองมีครบ 4 สถานะ', None, 'ยังไม่ได้ตรวจสี/ข้อความของ badge ทุกสถานะ (มีแค่ Processing)'),
    'TC-LST-006': ('Fail', 'ค้นหา "DOC-1" ได้ 0 รายการ', 'BUG-OCR-03', None),
    'TC-LST-008': ('Pass', 'กรอง "กำลังประมวลผล" แสดงเฉพาะสถานะนั้น', None, None),
    'TC-LST-010': ('Pass', 'วันเริ่ม > วันสิ้นสุด ไม่ error', None, None),
    'TC-LST-011': ('Pass', 'ล้างค่าแล้วตัวกรองกลับค่าเริ่มต้นและแสดงทั้งหมด', None, None),
    'TC-LST-012': ('Pass', "ค้นหาคำที่ไม่มี / ' \" % _ <script> → ไม่พบข้อมูล ไม่ error ไม่ execute script", None, None),
    'TC-LST-016': ('Fail', 'เปิด /ocr/{id} ของเอกสาร Processing ได้ (ปุ่มบันทึกร่าง/ยืนยัน GR disable)', 'BUG-OCR-06', None),
    'TC-LST-018': ('Pass', 'ช่องทาง = WEB', None, None),
    'TC-LST-021': ('Pass', 'เปิด document id ของร้านอื่น (DOC-2) → 404 ไม่รั่วข้อมูล', None, None),
    'TC-OCR-002': ('Fail', 'DOC-3 ยังเป็น PROCESSING หลังรอ 300 วินาที (เกณฑ์ 120 วินาที)', 'BUG-OCR-01', None),
    'TC-OCR-017': ('Fail', 'DOC-1, DOC-3 ค้าง PROCESSING เกิน 10 นาที ไม่เปลี่ยนเป็น Failed ไม่คืนเครดิต', 'BUG-OCR-01', None),
    'TC-SUP-001': ('Fail', 'viewer แสดง "โหลดรูปเอกสารไม่สำเร็จ" ทั้งที่ API คืนรูป 200', 'BUG-OCR-02', None),
    'TC-GRC-021': ('Pass', 'เอกสาร Processing ปุ่มยืนยันสร้าง GR/บันทึกร่าง disable ไม่สร้าง GR อัตโนมัติ', None, None),
    'TC-SEC-001': ('Pass', 'เรียก API ocr-gr ทุก endpoint โดยไม่มี token → 401', None, None),
    'TC-SEC-002': ('Pass', 'URL รูปต้องใช้ Bearer token (ไม่มี token → 401) ไม่ใช่ public URL', None,
                   'ระบบใช้ API + token แทน signed URL — ยังไม่ได้ตรวจวันหมดอายุ'),
    'TC-SEC-005': ('Pass', 'ขอรูป/เอกสารของร้านอื่น → 404', None, None),
    'TC-DKSH-007': ('Pass', 'อัปโหลด IMG_5053.HEIC ได้ (แปลงเป็น webp ฝั่ง client) สถานะ Processing หัก 1 เครดิต', None,
                    'ระบบรองรับ HEIC (Q-6) — ผลอ่าน OCR ยัง Blocked (BUG-OCR-01)'),
}
BLOCKED_PREFIX = ('TC-ITM', 'TC-REC', 'TC-GRC', 'TC-PTN', 'TC-ZUE', 'TC-WTH', 'TC-SMS', 'TC-DKSH')
BLOCKED_IDS = {'TC-E2E-001', 'TC-E2E-002', 'TC-E2E-003'} | {f'TC-SUP-{i:03d}' for i in range(2, 15)}

PKG = [
    # TC-ID, หัวข้อ, Priority, Type, Expected, Status, Actual, Bug
    ('TC-PKG-001', 'แพ็กเกจ S/M/L แสดงตาม API', 'High', 'Positive',
     'เครดิต ราคา VAT 7% ยอดสุทธิ ราคาเฉลี่ย/เครดิต ตรง API และคำนวณถูก', 'Pass', 'ตรงทุกแพ็กเกจ', None),
    ('TC-PKG-002', 'การ์ดเครดิตคงเหลือ', 'High', 'Positive',
     'คงเหลือรวม = ฟรีคงเหลือ + ที่ซื้อคงเหลือ, ยอดซื้อสะสม, ใช้ไปแล้ว ตรง API', 'Pass', 'ตรง API (283 = 3 + 280)', None),
    ('TC-PKG-003', 'ประวัติคำสั่งซื้อ + รายละเอียด', 'Medium', 'Positive',
     'ตาราง/modal รายละเอียดตรง API /orders', 'Pass', 'ตรง API', None),
    ('TC-PKG-004', 'ประวัติการใช้เครดิต', 'Medium', 'Positive',
     'ทั้งหมด = เพิ่ม + ลด, ทุกเอกสารที่อัปโหลดมีรายการตัดเครดิต, ตัวกรองทำงาน', 'Pass', 'ถูกต้อง เครดิตฟรีถูกตัดก่อนเครดิตที่ซื้อ', None),
    ('TC-PKG-005', 'Modal ยืนยันสั่งซื้อ / ยกเลิก', 'High', 'Positive',
     'แสดงแพ็กเกจ ช่องทางชำระ 2 แบบ ยอดถูก; ยกเลิกแล้วไม่สร้างคำสั่งซื้อ', 'Pass', 'ถูกต้อง ไม่มี request สร้างคำสั่งซื้อเมื่อยกเลิก', None),
    ('TC-PKG-006', 'ลิงก์ไปหน้า OCR / เปิด modal อัปโหลด', 'Low', 'Positive',
     'ลิงก์ไปหน้ารายการเอกสาร OCR และเปิด modal อัปโหลด', 'Pass', 'ทำงานถูกต้อง', None),
    ('TC-PKG-007', 'ชนิดไฟล์บนการ์ดแพ็กเกจตรงกับ modal อัปโหลด', 'Low', 'Usability',
     'ระบุ JPG, PNG, WEBP, HEIC, PDF ตรงกับ modal', 'Fail', 'การ์ดระบุ "WEBP, JPG, PNG, PDF" ไม่มี HEIC', 'BUG-OCR-08'),
    ('TC-PKG-008', 'API สั่งซื้อ: ไม่มี token / package ไม่มีอยู่', 'High', 'Negative',
     'ไม่มี token → 401; package_id ไม่มีอยู่ → 4xx', 'Pass', '401 และ 4xx ตามคาด', None),
    ('TC-PKG-010', 'QR พร้อมเพย์ → "แสดง QR Code"', 'High', 'Positive',
     'order สถานะรอชำระ เครดิตยังไม่เพิ่ม', 'Pass', 'order PENDING (thai_qr) เครดิตไม่เพิ่ม', None),
    ('TC-PKG-011', 'โอนเงิน → "ชำระเงิน" โดยยังไม่โอน/แนบสลิป', 'High', 'Negative',
     'order ยังไม่ PAID เครดิตยังไม่เพิ่มจนกว่าจะยืนยันการชำระ', 'Fail',
     'OCR-ORD-20261104-EC8072 PAID ทันที (created_at = paid_at) เครดิตที่ซื้อ 250 → 280', 'BUG-OCR-07'),
    ('TC-PKG-012', '[Security] ยิง API ด้วย instant_credit=1 เอง', 'High', 'Negative',
     'server ไม่เติมเครดิตตามค่าจาก client', 'Blocked', None, 'BUG-OCR-07'),
]


DSH = [
    ('TC-DSH-001', 'แผงข้อมูลระบบ: AI Engine / Provider / Storage & Queue', 'Medium', 'Positive',
     'provider, model, thinking, prompt version, สถานะ key, queue, storage, รอบบิล ตรง API', 'Pass',
     'ตรง API (gemini-3.8-flash พร้อมใช้งาน, Claude ไม่ได้ตั้งค่า Key, queue redis, S3)', None),
    ('TC-DSH-002', 'KPI รายได้แพ็กเกจ', 'High', 'Positive',
     'รายได้รวม/ก่อนภาษี/ชำระแล้ว/ขายแล้ว/รอชำระ ตรง API; รวม VAT = ก่อนภาษี × 1.07; Σ รายแพ็กเกจ = ยอดรวม', 'Pass',
     '฿2,439.60 (ก่อนภาษี ฿2,280) ชำระแล้ว 4 ขายแล้ว 560 เครดิต รอชำระ 1 — คำนวณถูก', 'BUG-OCR-07'),
    ('TC-DSH-003', 'ตารางยอดขายรายแพ็กเกจ', 'Medium', 'Positive',
     'ชื่อ เครดิต ราคารวม VAT จำนวนที่ขาย รายได้ ตรง API; รายได้ = ราคา × ครั้ง', 'Pass', 'S 2 ครั้ง ฿321, M 0, L 2 ครั้ง ฿2,118.60', None),
    ('TC-DSH-004', 'KPI การใช้เครดิตทั้งระบบ', 'High', 'Positive',
     'ใช้ = ฟรี + ซื้อ; คงเหลือในกระเป๋ารวม = Σ wallet รายบริษัท; ฟรีคงเหลือ/เครดิตใช้ได้รายบริษัทคำนวณถูก', 'Pass',
     '7 เครดิต (ฟรี 7, ซื้อ 0) คงเหลือรวม 560 = 280 + 280 + 0', None),
    ('TC-DSH-005', 'KPI เอกสาร OCR', 'High', 'Positive',
     'รวม = สำเร็จ + รอตรวจ + กำลังประมวลผล + ล้มเหลว; WEB + LINE = รวม; FREE + PAID = รวม; Accuracy "-" เมื่อยังไม่มีข้อมูล', 'Pass',
     '6 ใบ (7 หน้า) กำลังประมวลผล 6 ทั้งหมด, WEB 6', None),
    ('TC-DSH-006', 'KPI AI Tokens / Runs / Matching / Mappings', 'Medium', 'Positive',
     'ค่าตรง API; Runs = สำเร็จ + ผิดพลาด + ใช้ไม่ได้ = OCR + Match; Tokens = Prompt + Output; ตารางว่างแสดงข้อความ', 'Pass',
     'ทุกค่าเป็น 0 (AI Runs = 0 ตั้งแต่เปิดระบบ — สอดคล้อง BUG-OCR-01)', None),
    ('TC-DSH-007', 'ข้อมูลรายบริษัทตรงกับฝั่งร้าน', 'High', 'Positive',
     'company_breakdown ของ Watcharin TestTest = /ocr-gr/credits และจำนวนเอกสารฝั่งร้าน', 'Pass', 'wallet 280, ฟรีใช้ 2 คงเหลือ 3, ใช้ได้รวม 283, เอกสาร 2', None),
    ('TC-DSH-008', 'กรองบริษัท / รีเซ็ต', 'High', 'Positive',
     'ส่ง company_id; ทุก KPI เป็นของบริษัทนั้น; รีเซ็ตกลับเป็นทั้งระบบ', 'Fail',
     'เอกสาร/คำสั่งซื้อกรองถูก แต่ KPI การใช้เครดิตยังเป็นทั้งระบบ (wallet 560 แทน 280); รีเซ็ตทำงานถูก', 'BUG-OCR-10'),
    ('TC-DSH-009', 'กรองช่วงวันที่', 'Medium', 'Boundary',
     'ช่วงอนาคต → 0; เดือนนี้ → ครบ; วันเริ่ม > วันสิ้นสุด ไม่ error', 'Pass', 'ถูกต้องทุกกรณี', None),
    ('TC-DSH-010', 'ไม่มีเอกสารค้าง PROCESSING เกิน 10 นาที (ทั้งระบบ)', 'High', 'Reliability',
     'ไม่มีเอกสาร PROCESSING เกิน timeout', 'Fail', 'DOC-1 ถึง DOC-6 (3 บริษัท) ค้างทั้งหมด ล่าสุด DOC-6 06/11 00:44; AI Runs = 0', 'BUG-OCR-01'),
    ('TC-DSH-011', 'ไม่ login เปิดหน้าแดชบอร์ด', 'High', 'Negative', 'redirect ไปหน้า login ไม่เห็นข้อมูล', 'Pass', 'redirect ไป /login', None),
    ('TC-DSH-012', '[Security] API แอดมินด้วย token ผู้ใช้ร้าน', 'High', 'Negative',
     'ไม่มี token → 401; token ผู้ใช้ร้าน → 401/403', 'Fail',
     'ไม่มี token → 401 ถูกต้อง แต่ token ร้าน → 200 ทั้ง /admin/ocr-gr/credits/stats และ /admin/companies', 'BUG-OCR-09'),
]


def style_like(dst, src):
    dst.font, dst.fill, dst.border, dst.alignment = copy(src.font), copy(src.fill), copy(src.border), copy(src.alignment)


# ═════════ รีเทส 2026-11-09 (หลัง dev deploy) ═════════
RETEST = '2026-11-09'
BUGS += [
    ('BUG-OCR-11', 'Medium', 'GET /ocr-gr/documents/{id} คืนเอกสารผิดใบ (ค้นแบบ substring ของ document_code)',
     '/documents/2 → id 8 (DOC-20261109-001), /documents/4, /6, /10 → id 3 (DOC-20261104-002); id ที่ไม่มีอยู่ 5, 7, 9 → 404. '
     'จำกัดในร้านตัวเอง (ไม่รั่วข้ามร้าน) แต่ลิงก์/ API ที่อ้าง id จะได้เอกสารผิด', 'TC-LST-021b'),
    ('BUG-OCR-12', 'Low', 'ประวัติการใช้เครดิต: เลขที่เอกสารไม่สม่ำเสมอ',
     'เอกสารใหม่แสดงเลขบิลที่ OCR อ่านได้ (5344385081) แทน DOC-20261109-001; รายการเก่ายังแสดง "DOC-1 / DOC-3 / เอกสาร #1" '
     'แทน DOC-20261104-001/002 → ตามเอกสารจากประวัติไม่ได้', 'TC-PKG-004'),
    ('BUG-OCR-13', 'Low', 'แดชบอร์ด: "รอจับคู่" ไม่เท่ากับรายการที่ยังไม่จับคู่',
     'Matching 10/14 รายการ (unmatched 4) แต่แสดง "รอจับคู่ 6" (level_3_manual_count) — Rule 1 + AI 7 = 8 ≠ จับคู่แล้ว 10', 'TC-DSH-006'),
    ('BUG-OCR-14', 'Low', 'รายการเอกสาร: เอกสารที่คืนเครดิตแล้วยังแสดง "เครดิตที่ใช้ 1 (FREE)"',
     'DOC-20261104-001/002 สถานะไม่สำเร็จ คืนเครดิตแล้ว (API credit_used = 0, credit_charged = false) แต่คอลัมน์ยังแสดง 1 (FREE)', 'TC-CRD-006'),
]
# Bug ID → (สถานะใหม่, ผลรีเทส)
BUG_RETEST = {
    'BUG-OCR-01': ('Fixed', 'เอกสารค้างทั้ง 7 ใบเปลี่ยนเป็น FAILED "หมดเวลาการประมวลผล (Timeout)" พร้อมคืนเครดิต (09:04:33); '
                   'อัปโหลด DKSH ใหม่ (DOC-20261109-001) → READY ภายใน ~15 วินาที หัวเอกสาร/รายการ/ยอดตรง golden'),
    'BUG-OCR-02': ('Fixed', 'หน้าตรวจสอบ DOC-20261109-001 แสดงรูปได้ ซูม/หมุน/รีเซ็ตทำงาน'),
    'BUG-OCR-03': ('Fixed', 'ค้นหา DOC-20261104-001 พบรายการ'),
    'BUG-OCR-04': ('Fixed', 'GIF ถูกปฏิเสธ คิด 0 เครดิต'),
    'BUG-OCR-05': ('Fixed', 'เลขที่เอกสารเป็น DOC-20261109-001 (เอกสารเก่าเปลี่ยนเป็น DOC-20261104-001/002)'),
    'BUG-OCR-06': ('Not Retested', 'รีเทสไม่ได้: OCR เสร็จภายใน ~15 วินาทีก่อนเปิดหน้าได้ — เอกสาร FAILED ถูก redirect กลับหน้ารายการ (ถูกต้อง)'),
    'BUG-OCR-07': ('Pending Verify', 'ฝั่ง client แก้แล้ว: ปุ่ม "ชำระเงิน" ส่งแค่ package_id + payment_type (ไม่มี instant_credit) และปุ่ม "แสดง QR Code" ถูกเอาออก; '
                   'ยังไม่ได้ยืนยันฝั่ง server (ต้องรัน OCR_PURCHASE=1 ซึ่งสร้างคำสั่งซื้อจริง). '
                   'หมายเหตุ 2026-11-09: บัญชีที่พบบั๊กมี role SUPER_ADMINISTRATOR — server อาจยอม instant_credit เพราะเป็นแอดมิน ต้องรีเทสด้วยบัญชีร้านทั่วไป'),
    'BUG-OCR-08': ('Fixed', 'การ์ดแพ็กเกจและ dropzone ระบุ "WEBP, JPG, PNG, HEIC" แล้ว'),
    'BUG-OCR-09': ('Open', 'ยังเหมือนเดิม: token ร้าน → 200 ทั้ง /admin/ocr-gr/credits/stats และ /admin/companies'),
    'BUG-OCR-10': ('Open', 'ยังเหมือนเดิม: กรอง Watcharin TestTest แล้ว wallet แสดง 560 (ควรเป็น 280)'),
}
# ผล TC หลังรีเทส (ทับผลเดิม)
R.update({
    'TC-UPL-004': ('Pass', 'dropdown แสดง supplier 5 รายการตาม API + ตัวเลือก "-- กรุณาเลือกผู้จำหน่าย --"', None, None, RETEST),
    'TC-UPL-005': ('Pass', 'ไม่เลือกผู้จำหน่าย → ปุ่มอัปโหลด disable; เลือกแล้ว enable', None, 'ระบบแก้ให้ผู้จำหน่ายเป็นช่องบังคับตาม FR-002 (2026-11-09)', RETEST),
    'TC-UPL-007': ('Pass', 'อัปโหลด DKSH IMG_5053.HEIC → DOC-20261109-001 PROCESSING เครดิตลด 1', None, None, RETEST),
    'TC-UPL-015': ('Pass', 'gif/tiff/docx/xlsx/txt ถูกปฏิเสธทั้งหมด คิด 0 เครดิต; HEIC รับได้ (แปลงเป็น webp) ตาม Q-6', 'BUG-OCR-04', 'รีเทสผ่าน — BUG-OCR-04 Fixed', RETEST),
    'TC-UPL-025': ('Pass', 'DOC-20261109-001 (รูปแบบ DOC-YYYYMMDD-NNN) แสดงในรายการ', 'BUG-OCR-05', 'รีเทสผ่าน — BUG-OCR-05 Fixed', RETEST),
    'TC-LST-006': ('Pass', 'ค้นหา DOC-20261104-001 พบรายการ', 'BUG-OCR-03', 'รีเทสผ่าน — BUG-OCR-03 Fixed', RETEST),
    'TC-LST-016': ('Fail', 'รีเทส 2026-11-09 ไม่ได้ (OCR เสร็จภายใน ~15 วินาที) — ผลเดิม: เปิดหน้าตรวจสอบของเอกสาร Processing ได้', 'BUG-OCR-06', None, RETEST),
    'TC-LST-021': ('Pass', 'id ของร้านอื่น (2, 4, 5, 6) ไม่คืนข้อมูลร้านอื่น — แต่ /documents/{id} คืนเอกสารผิดใบของร้านเรา', 'BUG-OCR-11', None, RETEST),
    'TC-OCR-002': ('Pass', 'DOC-20261109-001 → READY ภายใน ~15 วินาที (เกณฑ์ 120 วินาที)', 'BUG-OCR-01', 'รีเทสผ่าน — BUG-OCR-01 Fixed', RETEST),
    'TC-OCR-017': ('Pass', 'เอกสารค้างเกิน timeout เปลี่ยนเป็น FAILED "หมดเวลาการประมวลผล (Timeout)" และคืนเครดิตอัตโนมัติ', 'BUG-OCR-01', 'รีเทสผ่าน — BUG-OCR-01 Fixed', RETEST),
    'TC-CRD-006': ('Pass', 'OCR timeout → เครดิตฟรีคืนเป็น 5/5, activity log มี OCR_FAILED + CREDIT_REFUND, ประวัติเครดิตมี "คืนเครดิตเนื่องจาก OCR ไม่สำเร็จ"', 'BUG-OCR-14',
                   'คอลัมน์เครดิตที่ใช้ในรายการยังแสดง 1 (FREE)', RETEST),
    'TC-SUP-001': ('Pass', 'แสดงรูปต้นฉบับ ซูม/หมุน/รีเซ็ตได้ (DOC-20261109-001)', 'BUG-OCR-02', 'รีเทสผ่าน — BUG-OCR-02 Fixed', RETEST),
    'TC-DKSH-002': ('Pass', 'ชื่อ/Tax ID/เลขบิล/PO/วันที่ ตรง golden; Tax ID ไม่ใช่ของ Arincare', None, None, RETEST),
    'TC-DKSH-003': ('Pass', 'อ่านได้ 1 รายการ ตรง golden', None, None, RETEST),
    'TC-DKSH-004': ('Pass', 'VAT 139.46 และยอดสุทธิตรง golden', None, None, RETEST),
})
# ═════════ หน้าตรวจสอบเอกสาร กลุ่ม 1 (ไม่บันทึก) — tests/ocr-gr/ocr-gr-verify.spec.ts ═════════
BUGS += [
    ('BUG-OCR-15', 'Medium', 'หน้าตรวจสอบ: หลังจับคู่สินค้า dropdown หน่วยยังแสดงทุกหน่วยในระบบ',
     'จับคู่กับ "อภัยภูเบศร คาลาไมน์พญายอ 60 ml." (หน่วย: กล่อง) แล้ว dropdown มี 63 หน่วย และยังค้างหน่วย "แพค" จาก OCR '
     '→ เลือกหน่วยที่ไม่ผูกกับสินค้าได้ (ITM-020: ต้องเลือกได้เฉพาะหน่วยของสินค้า)', 'TC-ITM-020'),
    ('BUG-OCR-16', 'Medium', 'หน้าตรวจสอบ: วันที่ผลิต > วันหมดอายุ ไม่แจ้ง error',
     'EXP 2030-03-14, กรอก MFG 2031-01-01 → ช่องไม่ขึ้น error สถานะแถวไม่เปลี่ยน (ITM-028)', 'TC-ITM-028'),
    ('BUG-OCR-17', 'Medium', 'สรุปยอด: อัตรา VAT ติดลบ / เกิน 100% กรอกได้',
     'VAT -5% → VAT ฿-99.61 ยอดสุทธิ ฿1,892.63; VAT 150% → VAT ฿2,988.36 ยอดสุทธิ ฿4,980.60 (REC-006 ต้องปฏิเสธ)', 'TC-REC-006'),
    ('BUG-OCR-18', 'Medium', 'สรุปยอด: ส่วนลดติดลบทำให้ยอดสุทธิสูงขึ้น',
     'ส่วนลด -5% → ยอดสุทธิ ฿2,238.28 (สูงกว่ายอดเต็ม ฿2,131.70); ส่วนลดเกินยอด (150% / ฿99,999) ยอดสุทธิเป็น 0 ไม่ติดลบ (ถูก) แต่ไม่มีข้อความเตือน', 'TC-REC-010'),
    ('BUG-OCR-19', 'Low', 'หน้าตรวจสอบ: แก้ข้อมูลแล้วกด "กลับไปรายการ"/"ยกเลิก" ออกได้ทันทีโดยไม่เตือน',
     'แก้จำนวนแล้วกดกลับ → ไปหน้ารายการทันที การแก้ไขหาย (GRC-004)', 'TC-GRC-004'),
]
V = 'ทดสอบบน DOC-20261109-001 (DKSH) โดยไม่บันทึก'
R.update({k: (st, act, bug, note or V, RETEST) for k, (st, act, bug, note) in {
    'TC-SUP-005': ('Pass', 'supplier ที่เลือก (TR company) ≠ เอกสาร (ดีเคเอสเอช) → badge MISMATCH แสดงทั้งสองค่า และเหตุผลที่ปุ่มยืนยัน', None, None),
    'TC-SUP-009': ('Pass', 'เลือกผู้จัดจำหน่ายจาก modal → badge หาย ขึ้น "เลือกผู้จัดจำหน่ายแล้ว"', None, None),
    'TC-SUP-010': ('Pass', '"ใช้ค่าจาก OCR" ค้นด้วย Tax ID 0105523002118 ไม่พบ → เปิด modal ให้เลือก/สร้างผู้จัดจำหน่าย ไม่ใช้ชื่อ text ตรง ๆ', None, None),
    'TC-SUP-013': ('Pass', 'Tax ID, เลขใบกำกับ, วันที่, PO, ที่อยู่ ตรงต้นฉบับ; ย่อ/ขยายได้', None, None),
    'TC-ITM-001': ('Pass', 'แถวแสดงชื่อ/รหัส/จำนวน/หน่วย/ราคา/Lot/EXP จาก OCR ตรง golden และช่องสินค้าในระบบ', None, None),
    'TC-ITM-006': ('Pass', 'ยังไม่จับคู่ → "ต้องจับคู่สินค้า" มีปุ่มเลือกสินค้าในระบบ', None, None),
    'TC-ITM-008': ('Pass', 'ค้นหา "คาลาไมน์" → เลือกสินค้า → สถานะ "พร้อมแล้ว" สรุปและ activity log อัปเดต', None, None),
    'TC-ITM-009': ('Pass', 'ค้นไม่พบ → "ไม่พบรายการสินค้าที่ตรงกับคำค้นหา" พร้อมแท็บสร้างสินค้าใหม่ และ "ไม่จับคู่สินค้านี้"', None, None),
    'TC-ITM-010': ('Pass', 'API ค้นหาสินค้าอยู่ใต้ /companies/{ร้านตัวเอง}/products', None, 'ตรวจจาก request — ยังไม่ได้ค้นชื่อสินค้าที่มีเฉพาะร้านอื่น'),
    'TC-ITM-014': ('Pass', 'ฟอร์มสร้างสินค้าใหม่ pre-fill ชื่อ บาร์โค้ด ราคาจาก OCR', None, 'ไม่ได้กดบันทึก (กลุ่ม 3)'),
    'TC-ITM-016': ('Pass', 'จำนวน 0 / ติดลบ ขึ้น error; ช่องเป็น number พิมพ์ตัวอักษรไม่ได้; ทศนิยม 1.5 รับได้', None, None),
    'TC-ITM-017': ('Pass', 'ของแถมติดลบขึ้น error; 0 ใช้ได้', None, None),
    'TC-ITM-019': ('Pass', 'ราคาติดลบขึ้น error; 0 ใช้ได้', None, None),
    'TC-ITM-020': ('Fail', 'หลังจับคู่ dropdown หน่วยมี 63 หน่วย (ทุกหน่วยในระบบ) ไม่จำกัดตามสินค้า', 'BUG-OCR-15', None),
    'TC-ITM-021': ('Pass', 'เพิ่มแถวใหม่ "สินค้ากรอกเอง" สรุปเป็น 2 รายการ', None, None),
    'TC-ITM-022': ('Pass', 'ลบมี confirm "ยืนยันการลบรายการสินค้า"; ยกเลิกแล้วแถวยังอยู่; ยืนยันแล้วแถวหาย สรุปอัปเดต', None, None),
    'TC-ITM-023': ('Pass', 'ลบทุกแถวแล้วกดยืนยัน → แจ้ง "กรุณาตรวจสอบข้อมูลที่ยังไม่ครบถ้วน" ไม่ส่ง request', None, None),
    'TC-ITM-025': ('Pass', 'EXP ที่ผ่านมาแล้ว → สีแดง "หมดอายุแล้ว"', None, None),
    'TC-ITM-026': ('Pass', 'EXP ในอดีต → ระดับแดง', None, None),
    'TC-ITM-027': ('Pass', 'EXP 6 เดือน → เตือน "จะหมดอายุภายใน 12 เดือน"; 18 เดือน → ไม่เตือน', None, 'เกณฑ์จริง = 12 เดือน ยังไม่ได้ทดสอบขอบพอดี 12 เดือน'),
    'TC-ITM-028': ('Fail', 'MFG 2031-01-01 > EXP 2030-03-14 ไม่ขึ้น error', 'BUG-OCR-16', None),
    'TC-ITM-031': ('Pass', 'EXP 25 ปีข้างหน้า → "ปีวันหมดอายุผิดปกติ"; ช่องวันที่ไม่รับค่าผิดรูปแบบ', None, None),
    'TC-ITM-032': ('Pass', 'สรุป "ทั้งหมด 1 รายการ จับคู่แล้ว 0 ต้องจับคู่ 1" ถูกต้อง', None, None),
    'TC-ITM-033': ('Pass', 'แก้จำนวน 12 → 10: ราคารวม 1,660.20 VAT 116.21 สุทธิ 1,776.41 อัปเดตทันที', None, None),
    'TC-REC-001': ('Pass', 'ตามเอกสาร vs คำนวณ: ราคารวม 1,992.24 / ส่วนลด 0 / VAT 139.46 / สุทธิ 2,131.70 ตรง golden', None, None),
    'TC-REC-002': ('Pass', 'แยก VAT: VAT 139.46 สุทธิ 2,131.70', None, None),
    'TC-REC-003': ('Pass', 'รวม VAT: VAT 130.33 (= 1,992.24 × 7/107) สุทธิ 1,992.24', None, None),
    'TC-REC-004': ('Pass', 'ไม่มีภาษี: VAT 0 สุทธิ 1,992.24', None, None),
    'TC-REC-005': ('Pass', 'VAT 10%: 199.22 / สุทธิ 2,191.46; 0%: VAT 0', None, None),
    'TC-REC-006': ('Fail', 'VAT -5% และ 150% กรอกได้ คำนวณ VAT ติดลบ/เกินยอด', 'BUG-OCR-17', None),
    'TC-REC-008': ('Pass', 'ส่วนลด ฿100: VAT 132.46 สุทธิ 2,024.70', None, None),
    'TC-REC-009': ('Pass', 'ส่วนลด 10%: VAT 125.51 สุทธิ 1,918.53', None, None),
    'TC-REC-010': ('Fail', 'ส่วนลด -5% ทำให้สุทธิ 2,238.28 (สูงกว่ายอดเต็ม); เกินยอดได้สุทธิ 0 ไม่ติดลบ แต่ไม่เตือน', 'BUG-OCR-18', None),
    'TC-REC-012': ('Pass', 'ยอดตรงกัน → ไม่มีกล่องเตือน', None, None),
    'TC-REC-013': ('Pass', 'จำนวน 11 → กล่อง "ยอดไม่ตรงกับเอกสาร" แสดงยอด OCR / ยอดคำนวณ / ผลต่าง ฿177.64', None, None),
    'TC-REC-015': ('Pass', 'แก้จำนวนกลับเป็น 12 → กล่องเตือนหายอัตโนมัติ', None, None),
    'TC-GRC-004': ('Fail', 'แก้จำนวนแล้วกดกลับไปรายการ → ออกทันทีโดยไม่เตือน', 'BUG-OCR-19', None),
    'TC-GRC-006': ('Pass', 'supplier MISMATCH กดยืนยัน → แจ้ง "ผู้จัดจำหน่ายไม่ตรงกับเอกสาร" ไม่ส่ง request สร้าง GR', None, None),
    'TC-GRC-007': ('Pass', 'สินค้ายังไม่จับคู่ กดยืนยัน → แจ้ง "สินค้าในระบบ แถวที่ 1 (ยังไม่ได้จับคู่สินค้า)"', None, None),
    'TC-LOG-004': ('Pass', 'แท็กด่วนเพิ่มใน "บันทึกภายใน" เป็น [โปรโมชั่น] [ตรวจสอบแล้ว]; กดซ้ำไม่เพิ่มซ้ำ', None, None),
    'TC-LOG-005': ('Pass', 'log: อัปโหลดเอกสาร → ประมวลผลเสร็จสิ้น → จับคู่สินค้าอัตโนมัติ → "บันทึกข้อมูลฉบับร่าง" ล่าสุดอยู่บน ระบุผู้ทำและเวลาไทย (พ.ศ.)', None, 'ยังไม่มีเหตุการณ์สร้าง GR (กลุ่ม 3)'),
}.items()})
# ═════════ หน้าตรวจสอบเอกสาร กลุ่ม 2 (บันทึกร่าง) — tests/ocr-gr/ocr-gr-verify-draft.spec.ts ═════════
BUGS[[b[0] for b in BUGS].index('BUG-OCR-12')] = BUGS[[b[0] for b in BUGS].index('BUG-OCR-12')][:3] + (
    BUGS[[b[0] for b in BUGS].index('BUG-OCR-12')][3] + '; ข้อความเตือนเอกสารซ้ำบนหน้าตรวจสอบก็อ้าง "DOC-8" แทน DOC-20261109-001',
    'TC-PKG-004, เอกสารซ้ำ (DOC-20261109-002)')
BUGS += [
    ('BUG-OCR-20', 'High', 'บันทึกร่างแล้ว MISMATCH ผู้จัดจำหน่ายหายไปเอง ทั้งที่ยังไม่ได้ resolve',
     'DOC-20261109-001 กับ 002 ใช้ supplier TR company เหมือนกัน (เอกสารเป็น DKSH): ใบที่ยังไม่เคยบันทึกร่างแสดง MISMATCH; '
     'ใบที่บันทึกร่างแล้ว (draft_saved_at มีค่า) แสดง "เลือกผู้จัดจำหน่ายแล้ว" → กดบันทึกร่างครั้งเดียวก็ข้ามการยืนยันผู้จัดจำหน่าย '
     'และสร้าง GR ด้วยผู้จัดจำหน่ายผิดได้', 'TC-SUP-011, TC-SUP-012'),
    ('BUG-OCR-21', 'High', 'API บันทึกร่างไม่ validate ค่า — รับจำนวน/ราคา/VAT/ส่วนลดติดลบ และ MFG > EXP',
     'PUT /ocr-gr/documents/{id} ด้วย quantity -1, price -10, vat_rate -5, vat_rate 150, discount -100, mfg_date > exp_date → 200 ทั้งหมด '
     '(หน้าเว็บก็ไม่กันบางค่า — BUG-OCR-16/17/18) ค่าผิดจะไปถึงขั้นสร้าง GR ได้', 'API validation (กลุ่ม 2)'),
]
D = 'ทดสอบบน DOC-20261109-002 (DKSH) — บันทึกร่างจริงแล้วรีเซ็ตกลับ'
R.update({k: (st, act, bug, note or D, RETEST) for k, (st, act, bug, note) in {
    'TC-GRC-001': ('Pass', 'แก้จำนวน/แถม/ราคา/Lot/MFG/EXP/หมายเหตุ/VAT รวม/ส่วนลด → บันทึกร่าง → เปิดใหม่ค่าครบ; สถานะยังรอตรวจสอบ ไม่มี GR; draft_saved_at มีค่า', None, None),
    'TC-ITM-015': ('Pass', 'แก้ทุก field ของรายการ บันทึกร่างแล้วเปิดใหม่ค่าถูกต้อง', None, None),
    'TC-SUP-009': ('Pass', 'เลือกผู้จัดจำหน่ายจากระบบ → บันทึกร่าง → เปิดใหม่ยังเป็นค่าที่เลือก', None, None),
    'TC-SUP-011': ('Fail', 'หลังบันทึกร่างโดยยังไม่ resolve, MISMATCH หายไป — ขั้นยืนยันไม่ถูกบล็อกเรื่องผู้จัดจำหน่ายอีก', 'BUG-OCR-20', None),
    'TC-SUP-012': ('Pass', 'resolve แล้วบันทึกร่าง → เปิดใหม่ supplier ยังอยู่ ไม่กลับเป็น MISMATCH', 'BUG-OCR-20', 'แต่ไม่ resolve แล้วบันทึกร่าง MISMATCH ก็หายเหมือนกัน (BUG-OCR-20)'),
    'TC-SUP-014': ('Pass', 'แก้เลขใบกำกับ/วันที่/PO → บันทึกร่าง → ค่ายังอยู่; Tax ID และที่อยู่เป็น readonly (มาจากผู้จัดจำหน่าย)', None, None),
    'TC-ITM-021': ('Pass', 'เพิ่มแถวใหม่ "สินค้ากรอกเอง" สรุปเป็น 2 รายการ; บันทึกร่างแล้วเปิดใหม่มี 2 แถว', None, None),
    'TC-ITM-022': ('Pass', 'ลบมี confirm; ยกเลิกแล้วแถวยังอยู่; ยืนยันแล้วแถวหาย; บันทึกร่างแล้วเปิดใหม่แถวหายจริง', None, None),
    'TC-LOG-002': ('Pass', 'หมายเหตุ 1,000 ตัวอักษร บันทึกได้และแสดงครบ (ไม่มี maxlength ที่ textarea)', None, None),
    'TC-LOG-003': ('Pass', '<img onerror> / <script> ในหมายเหตุ บันทึกแล้วแสดงเป็นข้อความ ไม่ execute', None, None),
    'TC-LOG-007': ('Pass', 'PUT/DELETE /histories/{id} และส่ง histories: [] ใน PUT เอกสาร → log เดิมไม่ถูกแก้/ลบ', None, None),
    'TC-GRC-003': ('Pass', 'สองแท็บบันทึกร่างทับกัน → last-write-wins ทั้งชุด (ไม่ผสมกัน) แต่ไม่มีการแจ้ง conflict — การแก้ของแท็บแรกหายเงียบ ๆ', None,
                   'ผ่านตามเกณฑ์ TC ("หรือ last-write-wins") — ควรพิจารณาเพิ่มการแจ้งเตือน'),
}.items()})
# ═════════ หน้าตรวจสอบเอกสาร กลุ่ม 3 (สร้าง GR จริง) — tests/ocr-gr/ocr-gr-verify-gr.spec.ts ═════════
BUGS += [
    ('BUG-OCR-22', 'High', 'จับคู่สินค้าอัตโนมัติ (mapping memory) เปลี่ยนหน่วยจากเอกสารเงียบ ๆ → GR รับผิดหน่วย สต๊อก/ต้นทุนผิด',
     'เอกสาร DKSH: 12 แพค (12 ขวด/แพค) ราคา 166.02/แพค. mapping จำหน่วยแยกตามผู้จัดจำหน่าย (TR company = แพค, '
     'Watcharin TestTest-สำนักงานใหญ่ / DKSH = ขวด) — เปลี่ยนผู้จัดจำหน่ายแล้วหน่วยถูกเปลี่ยนเป็น "ขวด" โดยผู้ใช้ไม่ได้เลือก. '
     'GR2600131 บันทึก 12 ขวด @166.02 → สต๊อก PCO11076 เพิ่ม 12 (ควร 144 ขวด) ต้นทุนต่อขวดสูงเกินจริง 12 เท่า', 'TC-GRC-012, TC-ITM-020'),
    ('BUG-OCR-23', 'Medium', '[Security] GET /v2/products/{id} ตอบ 500 พร้อม SQL error เต็ม (PDOException)',
     '/v2/products/73485 → 500 "SQLSTATE[42000]: Syntax error ... near \') limit 1\'" เผยโครงสร้าง query (พบระหว่างหา API สต๊อก — นอก scope OCR)', '-'),
    ('BUG-OCR-24', 'Medium', 'เอกสารเลขบิลซ้ำ: กดยืนยันสร้าง GR ได้ทันที ไม่ block และไม่ถามยืนยันซ้ำ',
     'DOC-20261109-003 ขึ้นแบนเนอร์ "แจ้งเตือนใบส่งของซ้ำในระบบ (5344385081)" แต่กด "ยืนยันและสร้างใบรับสินค้า" แล้วส่ง PUT + POST confirm-gr ทันที '
     '(GRC-010: ต้อง block หรือให้ยืนยันซ้ำ). หมายเหตุ: แบนเนอร์หายเมื่อเปลี่ยนผู้จัดจำหน่ายเป็นรายที่ยังไม่มีบิลเลขนี้', 'TC-GRC-010'),
]
GR = 'GR2600131 จาก DOC-20261109-003 (DKSH) — สร้างจริงบน staging'
R.update({k: (st, act, bug, note or GR, RETEST) for k, (st, act, bug, note) in {
    'TC-SUP-010': ('Pass', '"ใช้ค่าจาก OCR" ไม่พบ Tax ID ใน master → แท็บสร้างผู้จัดจำหน่ายใหม่ pre-fill ชื่อ/Tax ID/ที่อยู่ → บันทึกแล้วถูกเลือกทันที badge หาย',
                   None, 'สร้างผู้จัดจำหน่าย "บริษัท ดีเคเอสเอช (ประเทศไทย) จำกัด" (id 14578) ใน master ของร้านทดสอบ'),
    'TC-SUP-008': ('Not Run', None, None, 'DKSH มีใน master แล้ว (id 14578) — ทดสอบได้กับเอกสาร DKSH ใบถัดไป'),
    'TC-GRC-005': ('Pass', 'supplier resolve + สินค้าจับคู่ครบ → "พร้อมสร้างใบรับสินค้าแล้ว" ปุ่มยืนยัน enable', None, None),
    'TC-GRC-010': ('Fail', 'เอกสารเลขบิลซ้ำ กดยืนยันแล้วส่งสร้าง GR ทันที ไม่ block/ไม่ถามซ้ำ', 'BUG-OCR-24', None),
    'TC-GRC-011': ('Pass', 'สร้างสำเร็จ "สร้างใบรับสินค้า (Goods Receipt) สำเร็จเรียบร้อย" → GR2600131 (goods_receipt_id 581991); เอกสาร COMPLETED แสดง GR ในรายการ', None, None),
    'TC-GRC-012': ('Fail', 'หัว GR ถูก: ผู้จัดจำหน่าย DKSH, ใบกำกับ 5344385081 วันที่ 2025-09-16, ก่อน VAT 1,992.24, VAT 139.46, รวม 2,131.70, vat_excluded — '
                   'แต่หน่วยรับเข้าเป็น "ขวด" แทน "แพค" ตามเอกสาร', 'BUG-OCR-22', None),
    'TC-GRC-013': ('Pass', 'สต๊อก PCO11076 สาขาสำนักงานใหญ่ 0 → 12 เพิ่มครั้งเดียวตาม GR', 'BUG-OCR-22', 'จำนวนตรงกับ GR แต่ GR บันทึกผิดหน่วย (ควร 12 แพค = 144 ขวด)'),
    'TC-GRC-014': ('Pass', 'คลิกปุ่มยืนยันรัว 3 ครั้ง → ส่ง confirm-gr 1 ครั้ง, GR เพิ่ม 1 ใบ', None, None),
    'TC-GRC-015': ('Pass', 'replay POST confirm-gr → 200 คืน GR เดิม (GR2600131) ไม่สร้างใบที่ 2 (idempotent)', None, None),
    'TC-GRC-016': ('Pass', 'แท็บที่สอง (เปิดก่อนสร้าง GR) กดยืนยัน → 422 "เอกสารนี้ยังไม่พร้อมบันทึกฉบับร่าง (สถานะ: COMPLETED)" ไม่มี GR เพิ่ม', None,
                   'ข้อความอาจทำให้ผู้ใช้สับสน — ควรบอกว่า "สร้าง GR แล้ว"'),
    'TC-GRC-017': ('Pass', 'request สร้าง GR ล้มเหลว (network) → แจ้ง "สร้างใบรับสินค้าไม่สำเร็จ" เอกสารยัง READY; กดใหม่ภายหลังได้ GR 1 ใบ', None, None),
    'TC-GRC-018': ('Pass', 'สร้าง GR ไม่สำเร็จ → ไม่มี GR ครึ่ง ๆ กลาง ๆ เอกสารคงสถานะรอตรวจสอบ ข้อมูลที่ตรวจไม่หาย', None, None),
    'TC-GRC-020': ('Pass', 'log มี CREATE_GR ระบุผู้ทำ; activity log หน้าเอกสารแสดง "สร้างใบรับสินค้า"', None, 'ใช้ผู้ใช้คนเดียว (ผู้อัปโหลด = ผู้ยืนยัน) — ยังไม่ได้ทดสอบ 2 ผู้ใช้'),
    'TC-LOG-001': ('Pass', 'GR.note = "หมายเหตุใบรับ QA-…" ; บันทึกภายในไม่อยู่บน GR', None, None),
}.items()})
R['TC-LOG-005'] = ('Pass', 'log: อัปโหลด → ประมวลผลเสร็จ → จับคู่อัตโนมัติ → บันทึกฉบับร่าง → สร้างใบรับสินค้า ล่าสุดอยู่บน ระบุผู้ทำ เวลาไทย (พ.ศ.)', None, None, RETEST)
# ═════════ ทดสอบข้ามร้าน / หลายผู้ใช้ / PDF — tests/ocr-gr/ocr-gr-multistore.spec.ts (2026-11-09) ═════════
BUGS += [
    ('BUG-OCR-25', 'High', 'PDF ภาพสแกนปกติถูกปฏิเสธ "ไม่อนุญาตให้อัปโหลดไฟล์ PDF ที่มีสคริปต์ฝังอยู่" (ตรวจผิด)',
     'PDF จาก Google Drive 5 ไฟล์ (1 หน้า ภาพ JPEG, ไม่มี /JavaScript /OpenAction) ถูกปฏิเสธ 4 ไฟล์ (DKSH, PTN, Zuellig, สมศักดิ์) ทั้งฝั่งเว็บและ API (422). '
     'สาเหตุ: ค้นคำ "/js" แบบ raw bytes ไม่สนตัวพิมพ์ — 4 ไฟล์มีไบต์ "/Js" บังเอิญอยู่ในข้อมูล JPEG, ไฟล์ที่ผ่าน (วุฒิ) ไม่มี. '
     'repro: test-data/ocr-gr/pdf/synthetic_text_with_js_bytes.pdf (PDF ข้อความธรรมดาที่มีคำว่า /js) ก็ถูกปฏิเสธ', 'TC-UPL-010, TC-UPL-010b'),
    ('BUG-OCR-26', 'Medium', 'OCR (PDF วุฒิ IMG_5187): อ่านโหมด VAT เป็น "แยก" ทั้งที่เอกสารเป็นราคารวม VAT และอ่าน Tax ID ผิด 1 หลัก',
     'vat_type_ocr = EXCLUDE (เอกสาร: รวมมูลค่าสินค้า 50,938.00 = รวมทั้งสิ้น, ก่อนภาษี 47,605.61) → หน้าตรวจสอบจะบวก VAT ซ้ำ; '
     'supplier_tax_id_ocr = 0105553062882 (เอกสาร 0105553062682). เลขบิล/วันที่/15 รายการ/VAT/ยอดสุทธิ อ่านถูก', 'TC-WTH-PDF (NFR-010)'),
]
BUG_RETEST['BUG-OCR-09'] = ('Invalid?', 'ยืนยันไม่ได้: บัญชีทดสอบทั้ง 2 (watcharin.arincare / watcharintestarincare) มี role ADMINISTRATOR + SUPER_ADMINISTRATOR '
                            '(GET /v3/me) จึงเรียก /v3/admin/* และข้อมูลร้านอื่นได้ตามสิทธิ์ — ต้องรีเทสด้วยบัญชีร้านทั่วไปที่ไม่มี role แอดมิน')
M = 'ร้าน B = watcharin pharmary (eoMCahXYCY), ผู้ใช้ที่สอง = watcharintestarincare (พนักงานคลังสินค้าในร้าน A)'
R.update({k: (st, act, bug, note or M, RETEST) for k, (st, act, bug, note) in {
    'TC-LST-004': ('Pass', 'ร้าน B ยังไม่มีเอกสาร → "ไม่มีข้อมูล ... กดปุ่ม อัปโหลดใบรับสินค้า เพื่อเริ่มใช้งาน"', None, None),
    'TC-UPL-002': ('Pass', 'role พนักงานคลังสินค้า เข้าหน้า OCR เห็นเอกสารของร้าน เปิดหน้าตรวจสอบได้ ปุ่มอัปโหลด enable', None,
                   'role นี้เห็นปุ่ม "ซื้อเครดิต" ด้วย — ถาม PO ว่าตั้งใจหรือไม่; ยังไม่ได้ทดสอบ role เภสัชกร'),
    'TC-CRD-013': ('Pass', 'ร้าน A 282 เครดิต (ซื้อ 280) / ร้าน B 5 เครดิต (ซื้อ 0); อัปโหลดในร้าน B หักเฉพาะร้าน B (5 → 4) ร้าน A ไม่เปลี่ยน', None, None),
    'TC-GRC-002': ('Pass', 'ผู้ใช้ X บันทึกร่าง (remark) → ผู้ใช้ Y ร้านเดียวกันเปิดเอกสารเห็นร่างล่าสุด', None, None),
    'TC-LST-021': ('Pass', 'ผ่าน path ร้านตัวเอง: id ของร้านอื่นไม่คืนข้อมูลร้านอื่น; ผู้ใช้ร้าน B ขอ id ของร้าน A ผ่าน path ร้าน B ไม่ได้เอกสารร้าน A', 'BUG-OCR-11',
                   'ทดสอบ "เปลี่ยน slug เป็นร้านที่ไม่ได้เป็นสมาชิก" ไม่ได้ — ทั้ง 2 บัญชีเป็น SUPER_ADMINISTRATOR (เข้าได้ทุกร้าน) ต้องใช้บัญชีร้านทั่วไป'),
    'TC-UPL-010': ('Fail', 'PDF ภาพสแกน: วุฒิ อัปโหลดได้ OCR อ่านได้ (READY 26 วินาที) แต่ DKSH/PTN/Zuellig/สมศักดิ์ ถูกปฏิเสธว่ามีสคริปต์ฝัง', 'BUG-OCR-25', None),
    'TC-SEC-007': ('Pass', 'PDF ที่มี /OpenAction + /JavaScript ถูกปฏิเสธทั้งเว็บและ API (422) ไม่หักเครดิต', 'BUG-OCR-25',
                   'แต่ตรวจแบบ raw bytes จึงปฏิเสธ PDF ปกติด้วย (BUG-OCR-25); ยังไม่ได้ทดสอบ SVG/HTML ปลอมนามสกุล'),
}.items()})
# ═════════ ข้อ 1 ที่ไม่ใช้เครดิต — tests/ocr-gr/ocr-gr-misc.spec.ts (2026-11-09) ═════════
_i = [b[0] for b in BUGS].index('BUG-OCR-16')
BUGS[_i] = ('BUG-OCR-16', 'Medium', 'หน้าตรวจสอบ: ช่องวันที่ผลิตไม่ขึ้น error เมื่อ MFG > EXP หรือ MFG เป็นวันในอนาคต',
            'EXP 2030-03-14, กรอก MFG 2031-01-01 → ช่องไม่ขึ้น error (แต่กดยืนยันแล้วระบบบล็อกพร้อมแจ้งเรื่องวันที่ — GRC-009 ผ่าน); '
            'MFG = วันในอนาคต (+3 เดือน) → ไม่เตือนเลย (ITM-030); MFG = EXP รับได้ไม่เตือน (ITM-029 — ตามกติกาที่ต้องยืนยันกับ PO)', 'TC-ITM-028, TC-ITM-030')
BUGS += [
    ('BUG-OCR-27', 'Low', 'ข้อความ error บางจุดไม่บอกสาเหตุจริง / มีค่าดิบจากระบบ',
     '(1) แท็บที่เปิดค้างกดยืนยันหลังสร้าง GR แล้ว → "เอกสารนี้ยังไม่พร้อมบันทึกฉบับร่าง (สถานะ: COMPLETED)" ควรบอกว่า "เอกสารนี้สร้างใบรับสินค้าแล้ว"; '
     '(2) API อัปโหลด JPG 25MB → 422 "ไม่สามารถอ่านไฟล์ที่อัปโหลดได้" ควรบอกว่าไฟล์เกิน 10 MB; '
     '(3) "สร้างใบรับสินค้าไม่สำเร็จ กรุณาลองใหม่อีกครั้ง" ไม่บอกสาเหตุ. ข้อความอื่นที่พบเป็นภาษาไทยบอกสาเหตุ+ขั้นถัดไปครบ', 'TC-USB-002'),
]
X = 'ocr-gr-misc.spec.ts — บล็อกการเขียนข้อมูล ไม่ใช้เครดิต'
R.update({k: (st, act, bug, note or X, RETEST) for k, (st, act, bug, note) in {
    'TC-UPL-006': ('Pass', 'dropdown ร้าน A ไม่มี "watcharin pharmary - สำนักงานใหญ่" (supplier เฉพาะร้าน B)', None, None),
    'TC-UPL-020': ('Pass', 'API อัปโหลด JPG 25MB ข้าม client → 422 ไม่หักเครดิต', 'BUG-OCR-27', 'ข้อความ "ไม่สามารถอ่านไฟล์ที่อัปโหลดได้" ไม่บอกว่าเกินขนาด'),
    'TC-UPL-021': ('Pass', 'PDF ใส่รหัสผ่าน → เว็บ: "อ่านไฟล์นี้ไม่ได้ กรุณาปลดล็อครหัสผ่านก่อน" / API: 422 ข้อความเดียวกัน ไม่หักเครดิต', None, 'ใช้ PDF สังเคราะห์ที่มี /Encrypt'),
    'TC-UPL-022': ('Pass', 'PDF ถูกตัดครึ่ง → เว็บ: "อ่านไฟล์นี้ไม่ได้ ไฟล์เสียหรือไม่สมบูรณ์" / API: 422 "ไฟล์ PDF เสียหายหรือไม่สมบูรณ์ (ไฟล์เสีย)" ไม่หักเครดิต', None, None),
    'TC-UPL-033': ('Pass', 'เลือก .gif (0 เครดิต ปุ่ม disable) แล้วเลือก JPG ใน modal เดิม → JPG ไม่มี error คิด 1 เครดิต ปุ่ม enable', None, 'ไฟล์ใหม่ถูกเพิ่มต่อท้ายรายการ ไฟล์ผิดยังอยู่ (ไม่คิดเครดิต)'),
    'TC-UPL-034': ('Pass', 'เลือกผู้จำหน่าย+ไฟล์ แล้วยกเลิก → ไม่มี request อัปโหลด เครดิตคงที่ เปิดใหม่ฟอร์มว่าง', None, None),
    'TC-SEC-008': ('Pass', 'ชื่อไฟล์ ../../etc/passwd.jpg และ <img src=x onerror=alert(1)>.jpg แสดงเป็นข้อความ ไม่สร้าง element ไม่มี alert', None, 'ทดสอบฝั่งเว็บ (ไม่ได้อัปโหลดจริง)'),
    'TC-LST-007': ('Pass', 'กรองผู้จำหน่าย → ส่ง supplier_id แสดงเฉพาะเอกสารของผู้จำหน่ายนั้น (ตรง API)', None, None),
    'TC-LST-009': ('Pass', 'กรองวันเดียว (from = to) ได้เฉพาะเอกสารวันนั้น — inclusive ทั้งสองฝั่ง', None, None),
    'TC-LST-013': ('Pass', 'เอกสารรอตรวจสอบ → ปุ่ม "ตรวจสอบ" เปิด /ocr/{id} แสดงภาพ + ฟอร์ม (split view)', None, None),
    'TC-LST-014': ('Pass', 'เอกสารเสร็จสมบูรณ์ → GR Code ลิงก์ /companies/goods-receipts/{id}; "ตรวจสอบแล้ว" เปิดแบบอ่านอย่างเดียว ทุกช่อง disabled ไม่มีปุ่มยืนยัน/บันทึก/เพิ่มรายการ มีปุ่มดูใบรับ', None, None),
    'TC-LST-015': ('Pass', 'PUT แก้เอกสาร COMPLETED ผ่าน API → 422 เอกสารไม่เปลี่ยน', 'BUG-OCR-27', None),
    'TC-LST-017': ('Pass', 'เอกสารล้มเหลว → แสดงเหตุผลภาษาไทย ไม่มีปุ่มตรวจสอบ มีปุ่มลบพร้อม confirm "คุณต้องการลบเอกสารนี้ใช่หรือไม่?"', None, 'กดยกเลิก — ไม่ได้ลบจริง'),
    'TC-LST-020': ('Pass', 'ร้าน B เห็นเฉพาะเอกสารของตัวเอง ค้นเลขเอกสารของร้าน A ไม่พบ; id ร้าน A ไม่อยู่ใน API ร้าน B', None, None),
    'TC-GRC-008': ('Pass', 'ล้างหน่วยของรายการแล้วกดยืนยัน → ไม่สร้าง GR แจ้งเรื่องหน่วยของแถวที่ 1', None, None),
    'TC-GRC-009': ('Pass', 'MFG > EXP กดยืนยัน → ไม่สร้าง GR แจ้งเรื่องวันที่', 'BUG-OCR-16', 'แต่ช่องไม่ขึ้น error ตอนกรอก'),
    'TC-ITM-029': ('Pass', 'MFG = EXP → รับได้ ไม่เตือน', None, 'TC ยอมรับทั้งเตือน/รับได้ "ตามกติกา" — ยืนยันกติกากับ PO'),
    'TC-ITM-030': ('Fail', 'MFG วันในอนาคต (+3 เดือน) → ไม่เตือน', 'BUG-OCR-16', None),
    'TC-REC-007': ('Pass', 'ราคารวม 333.33 แยก VAT 7% → VAT 23.33 ยอดสุทธิ 356.66', None, None),
    'TC-REC-014': ('Pass', 'ยอดคำนวณต่างจากเอกสาร 0.01 บาท → แสดงเตือน "ยอดไม่ตรงกับเอกสาร" (ไม่มี tolerance)', None, None),
    'TC-REC-018': ('Blocked', 'ไม่มีช่องแก้ "ยอดสุทธิที่จะบันทึก" บนหน้าจอ', None, 'เกี่ยวกับ REC-016–019 — รอ PO ยืนยันว่าฟีเจอร์ถูกตัดหรือยังไม่ทำ'),
    'TC-LOG-006': ('Pass', 'เอกสาร Failed: histories มี UPLOAD → OCR_FAILED → CREDIT_REFUND, เหตุผลภาษาไทย, credit_used = 0', None,
                   'ตรวจผ่าน API — หน้าเว็บเปิดเอกสาร Failed ไม่ได้ (redirect) เห็นเฉพาะเหตุผลในรายการ'),
    'TC-CRD-012': ('Pass', 'เครดิตที่ใช้ = Σ credit_used ของเอกสารที่ถูกหัก แม้มีบันทึกร่าง/สร้าง GR; GR2600131 ไม่มีเหตุการณ์เครดิตหลังอัปโหลด', None, None),
    'TC-CRD-001': ('Pass', 'ร้าน B ที่ยังไม่เคยอัปโหลด แสดง "เครดิตฟรีรายเดือน 5/5" (แสดงเป็นคงเหลือ/โควตา)', None, 'รูปแบบเป็น "คงเหลือ / 5" ไม่ใช่ "ใช้ไป 0 / 5" ตาม TC'),
    'TC-CRD-007': ('Pass', 'เอกสารล้มเหลว (timeout) → คืนเครดิต 5/5 และปุ่มอัปโหลด enable', None, 'ร้าน A มีเครดิตที่ซื้อ จึงไม่ได้ทดสอบกรณีเครดิตหมดจริง'),
    'TC-USB-002': ('Fail', 'ข้อความส่วนใหญ่ภาษาไทยบอกสาเหตุ+ขั้นถัดไป แต่มี 3 ข้อความที่ไม่บอกสาเหตุจริง/มีค่าดิบ (สถานะ: COMPLETED)', 'BUG-OCR-27', None),
    'TC-USB-003': ('Pass', 'smoke (รายการ, modal อัปโหลด HEIC, หน้าตรวจสอบ ซูม/หมุน) ผ่านบน Chromium, Firefox, WebKit (Safari engine)', None,
                   'Edge ใช้ Chromium; ยังไม่ได้ทดสอบ Safari จริงบน macOS'),
}.items()})
# ═════════ ข้อ 2: ความแม่นยำ OCR 5 บริษัท + หลายหน้า + รูปแปลก — ocr-gr-upload.spec.ts (2026-11-09) ═════════
_i = [b[0] for b in BUGS].index('BUG-OCR-26')
BUGS[_i] = ('BUG-OCR-26', 'High', 'OCR อ่านโหมด VAT (รวม/แยก) ผิดและไม่คงที่ → หน้าตรวจสอบบวก VAT ซ้ำ ยอดที่จะบันทึกผิด',
            'เอกสารราคารวม VAT ถูกอ่านเป็น EXCLUDE: PTN IMG_5129 (ยอดที่จะบันทึก 4,477.66 แทน 4,184.73), วุฒิ 2 หน้า IMG_5171+5172 รอบแรก '
            '(78,101.23 แทน 72,991.80 — อัปโหลดไฟล์เดิมรอบสองได้ INCLUDE ถูก), PDF วุฒิ IMG_5187. ค่า VAT/ยอดสุทธิที่อ่านได้ถูก แต่โหมดผิด; '
            'อ่าน Tax ID PDF วุฒิผิด 1 หลัก (0105553062882)', 'TC-PTN-008, TC-WTH-012, TC-PTN-004 (NFR-010)')
BUGS += [
    ('BUG-OCR-28', 'High', 'ไม่รองรับส่วนลดรายบรรทัด → ยอดบรรทัด/ต้นทุนผิดในเอกสารที่มีส่วนลดต่อรายการ',
     'สมศักดิ์ IMG_5159: ทุก 18 บรรทัดมีส่วนลด (เช่น 5 × 115.00 − 5.75 = 569.25) แต่ API items ไม่มีฟิลด์ส่วนลด → ยอดคำนวณ 15,181.00 vs เอกสาร 15,026.19 '
     '(ผลต่าง 154.81) หน้าตรวจสอบเตือนยอดไม่ตรง; ถ้าสร้าง GR ต้นทุนต่อหน่วยจะสูงกว่าจริง', 'TC-SMS-008, TC-SMS-009'),
    ('BUG-OCR-29', 'Medium', 'OCR หัวเอกสาร: อ่าน Tax ID ผิด / ไม่ดึงเลขอ้างอิง / ชื่อผู้จำหน่ายมีข้อความเกิน',
     'สมศักดิ์: Tax ID 0305561018804 (จริง 0505561018804) → จับคู่ผู้จำหน่ายด้วย Tax ID ผิด; PTN: ไม่ดึง Reference No. ORN25103442 (po_no = null), '
     'ชื่อมีชื่อการค้า "พัฒนาเภสัช" นำหน้า; วุฒิ: ชื่อมีชื่ออังกฤษ+สาขาต่อท้าย; ที่อยู่สมศักดิ์มีเบอร์โทรติดมา', 'TC-SMS-002, TC-PTN-012, TC-xxx-001'),
    ('BUG-OCR-30', 'Low', '[Security] API เอกสาร (ฝั่งร้าน) ส่ง ocr_result.prompt_used (prompt ระบบ AI ทั้งชุด) + token/cost ให้ browser',
     'GET /v3/companies/{slug}/ocr-gr/documents/{id} → ocr_result มี prompt_used, token_usage, cost_usd, ai_model — เปิดเผย prompt engineering/ต้นทุนให้ผู้ใช้ร้าน', '-'),
]
_i = [b[0] for b in BUGS].index('BUG-OCR-27')
BUGS[_i] = BUGS[_i][:3] + (BUGS[_i][3] + '; (4) ภาพขาว/ภาพหมุน 180° → Failed "ระบบประมวลผลเอกสารไม่สำเร็จ กรุณาลองใหม่อีกครั้ง" ไม่บอกว่าไม่พบข้อมูลเอกสาร (ลองใหม่ก็ไม่ผ่าน)',
                     BUGS[_i][4] + ', TC-OCR-014')
BUG_RETEST['BUG-OCR-06'] = ('Fixed', 'อัปโหลดวุฒิ/สมศักดิ์แล้วเปิด /ocr/{id} ขณะ PROCESSING → ไม่แสดงหน้าตรวจสอบ (LST-016a ผ่าน)')
A = 'อัปโหลดจริงร้าน A 2026-11-09 — ผลราย field ในชีต OCR Accuracy Log'
up = lambda k, st, act, bug=None, note=None: R.__setitem__(k, (st, act, bug, note or A, RETEST))
up('TC-LST-016', 'Pass', 'เอกสาร PROCESSING เปิด /ocr/{id} ตรง ๆ ไม่แสดงหน้าตรวจสอบ', 'BUG-OCR-06', 'รีเทสผ่าน — BUG-OCR-06 Fixed')
# รายบริษัท
for sup, folder in (('DKSH', 'DKSH'), ('PTN', 'PTN'), ('ZUE', 'Zuellig'), ('WTH', 'วุฒิ'), ('SMS', 'สมศักดิ์')):
    up(f'TC-{sup}-007', 'Pass', 'ไฟล์ HEIC อัปโหลดได้ (แปลงเป็น webp) หัก 1 เครดิต', None, 'Q-6: ระบบรองรับ HEIC')
    up(f'TC-{sup}-003', 'Pass', 'จำนวนรายการตรงเอกสาร')
    up(f'TC-{sup}-005', 'Not Run', None, None, 'สร้าง GR ใช้เอกสารครั้งเดียว — ทดสอบ GR แล้วกับ DKSH (GR2600131, BUG-OCR-22)')
    up(f'TC-{sup}-006', 'Not Run', None, None, 'MISMATCH แสดงถูก (อัปโหลดด้วย TR company) แต่ resolve ด้วย "ใช้ค่าจาก OCR" ต้องมีผู้จำหน่ายนี้ใน master')
up('TC-DKSH-001', 'Not Run', 'ชื่อผู้จำหน่ายที่ OCR อ่านได้ตรง golden', None, 'ส่วน "ไม่มี badge MISMATCH" ต้องเลือก DKSH ตอนอัปโหลด (ตอนนี้มีใน master แล้ว)')
up('TC-ZUE-001', 'Not Run', 'ชื่อผู้จำหน่ายที่ OCR อ่านได้ตรง golden', None, 'ต้องมี Zuellig ใน master และเลือกตอนอัปโหลด')
up('TC-PTN-001', 'Fail', 'ชื่อ OCR = "พัฒนาเภสัช บริษัท พี ที เอ็น ฟาร์มาเซ็นเตอร์ จำกัด" (มีชื่อการค้านำหน้า)', 'BUG-OCR-29')
up('TC-WTH-001', 'Fail', 'ชื่อ OCR มีชื่ออังกฤษ + (สำนักงานใหญ่) ต่อท้าย', 'BUG-OCR-29')
up('TC-SMS-001', 'Fail', 'ชื่อ OCR มี "(สำนักงานใหญ่)" ต่อท้าย', 'BUG-OCR-29')
up('TC-DKSH-002', 'Pass', 'หัวเอกสาร 6/6 field ตรง golden')
up('TC-ZUE-002', 'Pass', 'หัวเอกสาร 6/6 field ตรง golden')
up('TC-PTN-002', 'Fail', 'หัวเอกสาร 4/6: ชื่อมีชื่อการค้านำหน้า, ไม่ดึงเลขอ้างอิง ORN25103442', 'BUG-OCR-29')
up('TC-WTH-002', 'Fail', 'หัวเอกสาร 4/6: ชื่อมีข้อความเกิน, ที่อยู่อ่าน "ผู้ใหญ่ม่วน" เป็น "ผู้ใหญ่เจวน"', 'BUG-OCR-29')
up('TC-SMS-002', 'Fail', 'หัวเอกสาร 2/5: Tax ID 0305561018804 (จริง 0505561018804), ชื่อ/ที่อยู่มีข้อความเกิน', 'BUG-OCR-29')
up('TC-DKSH-004', 'Pass', 'ยอด OCR: ก่อน VAT 1,992.24 VAT 139.46 สุทธิ 2,131.70 Exclude — หน้าตรวจสอบ "ยอดคำนวณตรงกับเอกสาร"')
up('TC-ZUE-004', 'Pass', 'ยอด OCR: 48,232.80 + VAT 3,376.30 = 51,609.10 Exclude — ไม่มีเตือน')
up('TC-PTN-004', 'Fail', 'ค่า VAT 273.77 / ส่วนลด 42.27 / สุทธิ 4,184.73 ถูก แต่โหมด VAT = EXCLUDE (เอกสารรวม VAT)', 'BUG-OCR-26')
up('TC-WTH-004', 'Pass', 'ยอด OCR (หน้า 1): VAT 4,775.16 สุทธิ 72,991.80 Include', None, 'รายการได้แค่หน้า 1 — ดู WTH-008')
up('TC-SMS-004', 'Pass', 'ยอด OCR: ก่อน VAT 14,043.17 VAT 983.02 สุทธิ 15,026.19 Include', 'BUG-OCR-28', 'ยอดคำนวณจากรายการไม่ตรงเพราะไม่มีส่วนลดรายบรรทัด')
for k, act in {'TC-DKSH-008': 'ราคาต่อหน่วย 166.02 (ไม่ใช่ 177.64)', 'TC-DKSH-009': 'อ่าน Material No. 101243846 หน่วยแพค; จับคู่อัตโนมัติจาก mapping',
               'TC-DKSH-010': 'Lot 2571007, EXP 2030-03-14', 'TC-DKSH-011': 'เลขที่ 5344385081, PO-25-09-0288 ไม่สับสนกับเลขอื่น', 'TC-DKSH-012': '1 รายการ ยอดสุทธิ 2,131.70 ไม่นับซ้ำ',
               'TC-PTN-009': 'ค่าขนส่งไม่ถูกจับคู่เป็นยา — สถานะ "ต้องจับคู่สินค้า" ให้ผู้ใช้เลือก', 'TC-PTN-010': 'barcode ครบทุกหลักทุกรายการ',
               'TC-PTN-011': '"กป" map เป็น "กระปุก"', 'TC-PTN-013': 'ไม่มี Lot/EXP ในเอกสาร → ค่าว่าง สถานะ "พร้อมแล้ว" (Lot/EXP ไม่บังคับ)',
               'TC-ZUE-008': 'ราคาไม่รวม VAT 126.35 / 208.60', 'TC-ZUE-009': 'แถว REP เป็นของแถม FREE = 11 ของรายการเดียวกัน', 'TC-ZUE-010': 'Lot 259244 / 259168, EXP 2028-09-01 / 2028-08-22',
               'TC-ZUE-011': '2 รายการหลัก + ของแถม ไม่มีรายการเกินจากลายมือ', 'TC-ZUE-012': 'Tax ID 0105539106911, Inv 1318838866, PO-25-11-0590', 'TC-ZUE-013': 'Exclude: 48,232.80 + 3,376.30 = 51,609.10 ไม่มีเตือน',
               'TC-WTH-008': 'หน้า 1: 15 รายการ ยอดคำนวณ 57,317.80 vs 72,991.80 → เตือน ผลต่าง 15,674.00', 'TC-WTH-009': 'อัปโหลด IMG_5171 + IMG_5172 พร้อมกัน → เอกสารเดียว 2 หน้า 24 รายการ ไม่ซ้ำ ค่าตรงทุกรายการ',
               'TC-WTH-010': 'แยก Lot/EXP ได้ทุกรายการ ชื่อไม่มี LOT/EXP ติด', 'TC-WTH-011': 'วันที่ 2025-12-10 (ค.ศ.) ถูก', 'TC-WTH-013': 'SKU มีขีดครบ (2-820), "ไหล" map เป็น "โหล"',
               'TC-SMS-010': 'แยกหน่วย (กล่อง)/(แผง)/(ขวด) ได้', 'TC-SMS-011': '"390.-" ฯลฯ ไม่ถูกอ่านเป็นราคา/จำนวน', 'TC-SMS-012': 'วันที่ 2025-11-29 (ค.ศ.) ถูก', 'TC-SMS-013': '18 รายการ รหัสไม่สลับ 0/O'}.items():
    up(k, 'Pass', act)
up('TC-PTN-008', 'Fail', 'โหมด VAT ถูกอ่านเป็น Exclude → ยอดที่จะบันทึก 4,477.66 แทน 4,184.73 มีเตือนยอดไม่ตรง', 'BUG-OCR-26')
up('TC-PTN-012', 'Fail', 'เลขที่เอกสาร OCT251027010 ถูก (ไม่ใช้ลายมือ) แต่ไม่ดึง Reference ORN25103442', 'BUG-OCR-29')
up('TC-WTH-012', 'Fail', 'รอบแรก OCR อ่าน Exclude → ยอดที่จะบันทึก 78,101.23; อัปโหลดไฟล์เดิมรอบสองได้ Include ถูก (68,216.64 / 4,775.16 / 72,991.80) — ผลไม่คงที่', 'BUG-OCR-26')
up('TC-SMS-008', 'Fail', 'ไม่มีส่วนลดรายบรรทัด ยอดบรรทัด = จำนวน × ราคา (เช่น 575.00 แทน 569.25)', 'BUG-OCR-28')
up('TC-SMS-009', 'Fail', 'ยอด OCR ถูก แต่ยอดคำนวณ 15,181.00 ≠ 15,026.19 → มีเตือนยอดไม่ตรง', 'BUG-OCR-28')
# OCR / PRF
for k, act, note in [
    ('TC-OCR-001', 'อัปโหลดแล้วไม่อยู่หน้าเว็บ ประมวลผลต่อเบื้องหลังจน READY', None),
    ('TC-OCR-003', 'DKSH/Zuellig ดึงหัวเอกสารครบทุก field ตรงต้นฉบับ', 'บริษัทอื่นมีจุดผิด — BUG-OCR-29'),
    ('TC-OCR-005', 'วุฒิ 15 รายการ: Item fields ตรง 119/120 ลำดับตรงต้นฉบับ', None),
    ('TC-OCR-006', 'DKSH 1 รายการ ถูกต้อง', None),
    ('TC-OCR-008', 'PTN ไม่มี Lot/EXP → ค่าว่าง ไม่ใส่มั่ว', None),
    ('TC-OCR-011', 'ตัวเลขมี comma/ทศนิยม (18,194.40, 48,232.80) อ่านถูก', None),
    ('TC-OCR-012', 'รวมเงิน/ส่วนลด/VAT/ยอดสุทธิ จาก OCR ตรงต้นฉบับทั้ง 5 บริษัท', 'แต่โหมด VAT ผิดบางใบ — BUG-OCR-26'),
    ('TC-OCR-013', 'เอกสารชัด → READY มีปุ่ม "ตรวจสอบ"', None),
    ('TC-OCR-014', 'ภาพขาวล้วน → FAILED คืนเครดิต', 'เหตุผล "ระบบประมวลผลเอกสารไม่สำเร็จ กรุณาลองใหม่อีกครั้ง" ไม่บอกว่าไม่ใช่เอกสาร (BUG-OCR-27)'),
    ('TC-OCR-019', 'วุฒิ 2 หน้า (2 ไฟล์) → เอกสารเดียว 24 รายการ ไม่ซ้ำไม่หาย ยอดจากหน้าสุดท้าย viewer ดูได้ทุกหน้า', 'ทดสอบ 2 หน้า (TC กำหนด 3 หน้า 35 รายการ)'),
    ('TC-OCR-020', 'หัวเอกสาร/หัวตารางซ้ำทุกหน้า และ "ยอดรวมหน้านี้" ไม่ถูกนับเป็นรายการ', 'วุฒิ 2 หน้า (รูป ไม่ใช่ PDF)'),
    ('TC-OCR-022', 'หมุน 90° → อ่านได้ถูก (เลขบิล/ยอด/รายการ); หมุน 180° → FAILED คืนเครดิต', None),
    ('TC-OCR-023', 'อ่านเอกสารไทย-อังกฤษปนกันได้ (ชื่อสินค้าอังกฤษ หัวเอกสารไทย)', None),
    ('TC-PRF-001', 'OCR + จับคู่สินค้า 8–26 วินาที (7 เอกสาร, p95 ≈ 26 วินาที) ≤ 2 นาที', 'วัดจาก histories UPLOAD → MATCH_PRODUCTS'),
    ('TC-PRF-003', 'เอกสาร 2 หน้า READY ภายใน ~40 วินาที ไม่ timeout', None)]:
    up(k, 'Pass', act, 'BUG-OCR-27' if k == 'TC-OCR-014' else None, note)
up('TC-PRF-002', 'Fail', 'Accuracy ราย field 311/364 = 85.4% (< 90%): DKSH 100%, Zuellig 100%, วุฒิ 96.2%, PTN 86.8%, สมศักดิ์ 69.6%', 'BUG-OCR-28',
   'สมศักดิ์ต่ำเพราะไม่มีส่วนลดรายบรรทัด (36 field); เทียบข้อความแบบตรงตัว — ชื่อที่มีข้อความเกินนับเป็นไม่ตรง')
# ═════════ สร้าง GR รายบริษัท — tests/ocr-gr/ocr-gr-supplier-gr.spec.ts (2026-11-09) ═════════
_i = [b[0] for b in BUGS].index('BUG-OCR-22')
BUGS[_i] = ('BUG-OCR-22', 'High', 'หน่วยในใบรับไม่ตรงหน่วยในเอกสาร — จับคู่สินค้า (mapping memory / สินค้าที่มีอยู่) เปลี่ยนหน่วยเงียบ ๆ → สต๊อก/ต้นทุนผิด',
            'DKSH: เอกสาร 12 แพค (12 ขวด/แพค) @166.02 → GR2600131/132 บันทึก 12 ขวด @166.02 (สต๊อกควร 144 ขวด). '
            'วุฒิ GR2600136: 10 จาก 24 บรรทัดหน่วยไม่ตรงเอกสาร (กล่อง → แผง/BX/TAB/ขวด, ไหล → กล่อง, กระปุก → กป) จำนวน/ราคาเท่าเอกสาร. '
            'mapping จำหน่วยแยกตามผู้จัดจำหน่าย และใช้หน่วยของสินค้าที่จับคู่แทนหน่วยในเอกสาร โดยไม่แจ้งผู้ใช้', 'TC-DKSH-005, TC-WTH-005, TC-GRC-012, TC-ITM-020')
GRN = 'สร้าง GR จริงร้าน A 2026-11-09 (ocr-gr-supplier-gr.spec.ts)'
for k, st, act, bug, note in [
    ('TC-DKSH-005', 'Fail', 'GR2600132: ผู้จำหน่าย/เลขใบกำกับ/วันที่/ราคา/Lot/EXP/VAT/ยอดสุทธิ ตรง — หน่วย "ขวด" แทน "แพค"', 'BUG-OCR-22', None),
    ('TC-ZUE-005', 'Pass', 'GR2600134: ผู้จำหน่าย Zuellig, 2 รายการ จำนวน 144 + แถม 11, ราคา 126.35/208.60, Lot/EXP, VAT 3,376.30, สุทธิ 51,609.10 ตรง; สต๊อกเพิ่มตาม GR', None, None),
    ('TC-PTN-005', 'Fail', 'GR2600135: VAT 285.23 / สุทธิ 4,359.96 / vat_excluded (เอกสาร: Include VAT 273.77 สุทธิ 4,184.73); ค่าขนส่งไม่นำเข้า', 'BUG-OCR-26', None),
    ('TC-WTH-005', 'Fail', 'GR2600136 (2 หน้า 24 รายการ): VAT 4,775.16 สุทธิ 72,991.80 Include ตรง แต่หน่วย 10 บรรทัดไม่ตรงเอกสาร', 'BUG-OCR-22', None),
    ('TC-SMS-005', 'Fail', 'GR2600137: ส่วนลดรายบรรทัดหายทั้ง 18 บรรทัด → VAT 993.15 / สุทธิ 15,181.00 (เอกสาร 983.02 / 15,026.19); หน่วย 1 บรรทัดไม่ตรง', 'BUG-OCR-28', None),
    ('TC-DKSH-006', 'Pass', 'MISMATCH (อัปโหลดด้วย TR company) → "ใช้ค่าจาก OCR" พบ DKSH ใน master → resolve ทันที', None, None),
    ('TC-PTN-006', 'Pass', 'MISMATCH → "ใช้ค่าจาก OCR" ไม่พบใน master → สร้างผู้จำหน่ายจากข้อมูล OCR (pre-fill) → resolve', None, 'ผู้จำหน่าย PTN ถูกสร้างใน master ร้าน A'),
    ('TC-ZUE-006', 'Pass', 'MISMATCH → "ใช้ค่าจาก OCR" ไม่พบใน master → สร้างผู้จำหน่ายจากข้อมูล OCR → resolve', None, 'ผู้จำหน่าย Zuellig ถูกสร้างใน master ร้าน A'),
    ('TC-WTH-006', 'Pass', 'MISMATCH → "ใช้ค่าจาก OCR" ไม่พบใน master → สร้างผู้จำหน่ายจากข้อมูล OCR → resolve', None, 'ผู้จำหน่ายวุฒิถูกสร้างใน master ร้าน A'),
    ('TC-SMS-006', 'Pass', 'MISMATCH → "ใช้ค่าจาก OCR" ไม่พบใน master → สร้างผู้จำหน่ายจากข้อมูล OCR → resolve', None, 'ผู้จำหน่ายสมศักดิ์ถูกสร้างใน master ร้าน A'),
    ('TC-SUP-008', 'Pass', 'ผู้จำหน่ายมีใน master แล้ว → "ใช้ค่าจาก OCR" เลือกผู้จำหน่ายตาม Tax ID ทันที badge หาย', None, None),
    ('TC-DKSH-001', 'Pass', 'อัปโหลดโดยเลือก DKSH → ไม่มี MISMATCH ชื่อ OCR ตรง golden', None, None),
    ('TC-E2E-001', 'Pass', 'อัปโหลด DKSH (เลือกผู้จำหน่ายถูก) → Ready → ตรวจ → ยืนยัน → GR2600133 เครดิตหัก 1 ครั้ง', None, None),
    ('TC-E2E-002', 'Pass', 'อัปโหลดเลือกผู้จำหน่ายผิด → resolve MISMATCH → สร้างสินค้าใหม่ 2 รายการ → GR2600134 ตรงเอกสาร', None, None),
    ('TC-E2E-004', 'Pass', 'อัปโหลดภาพที่ไม่ใช่เอกสาร → Failed + คืนเครดิต → อัปโหลดเอกสารถูกต้องใหม่ได้ READY หัก 1 เครดิต', 'BUG-OCR-27', 'เหตุผล Failed ไม่ชัด (BUG-OCR-27)'),
    ('TC-ITM-011', 'Pass', 'สร้างสินค้าใหม่จากหน้าตรวจสอบ: pre-fill ชื่อ/บาร์โค้ด/หน่วย/ราคา → ตรวจชื่อซ้ำ → ติ๊กยืนยัน → สร้าง PCU และจับคู่ทันที (18 รายการ)', None,
     'ต้องติ๊ก "ข้าพเจ้าได้ตรวจสอบข้อมูลข้างต้นแล้ว..." ก่อนปุ่มยืนยันจะกดได้'),
    ('TC-ITM-012', 'Pass', 'ยกเลิกในขั้นยืนยันสร้าง PCU → กลับหน้าจับคู่ ไม่สร้างสินค้า ข้อมูลเดิมไม่หาย', None, None),
    ('TC-GRC-019', 'Pass', 'สินค้าที่สร้างใหม่ปรากฏใน GR (GR2600134/136/137) และสต๊อกเพิ่มตาม GR', None, None),
]:
    R[k] = (st, act, bug, note or GRN, RETEST)
for k, act in [
    ('TC-LST-002', 'เอกสาร 12 รายการ หน้าละ 10: หน้า 1 = 10, หน้า 2 = 2 ไม่มีรายการซ้ำข้ามหน้า กลับหน้า 1 ได้ชุดเดิม; เลือก 20/หน้า → 1 หน้า'),
    ('TC-LST-003', '"แสดง 1 ถึง 10 จากทั้งหมด 12 รายการ" ปุ่มหน้า = ceil(12/10) = 2'),
    ('TC-SUP-002', 'เอกสาร 2 หน้า: แท็บหน้า 1/หน้า 2 + ตัวนับ "1 / 2" ปุ่มถัดไป/ก่อนหน้าเปลี่ยนรูปได้ ไม่มี error')]:
    R[k] = ('Pass', act, None, 'ocr-gr-misc.spec.ts / ocr-gr-upload.spec.ts (multi-page)', RETEST)
# แก้ไขรายการ → GR (DOC-20261109-004 → GR2600138)
R['TC-ITM-024'] = ('Pass', 'เพิ่มแถวสินค้าเดียวกัน (PCO11076) คนละ Lot: QA-LOT-A 12 + QA-LOT-B 2 → GR2600138 มี 2 บรรทัดแยก Lot ไม่ merge; สต๊อก 36 → 50 (+14)', None,
                   'ocr-gr-supplier-gr.spec.ts (OCR_ITM_GR=1)', RETEST)
R['TC-ITM-018'] = ('Pass', 'จำนวน 0 ของแถม 5 ราคา 0 → ระบบบล็อก "มี 1 รายการที่จำนวนไม่ถูกต้อง (ต้องมากกว่า 0)" แถวขึ้น "ระบุจำนวน > 0" ปุ่มยืนยันกดไม่ได้ (รับของแถมอย่างเดียวไม่ได้)', None,
                   'ผ่านตามทางเลือก "แจ้งตามกฎ" — ต้องยืนยันกับ PO/โมดูล GR ว่าควรรับของแถมอย่างเดียว (qty 0) ได้หรือไม่; ลบแถวแล้วสร้าง GR2600138 ต่อ', RETEST)
# Change Request จาก PO (2026-11-09)
CR = '2026-11-09: Change Request จาก PO — รอ dev ทำ แล้วค่อยรีเทส'
BUGS += [
    ('BUG-OCR-31', 'High', '[CR] เพิ่ม Modal ยืนยันก่อน "ยืนยันและสร้างใบรับสินค้า"',
     'ปัจจุบัน: กดปุ่มแล้วส่ง POST /documents/{id}/confirm-gr ทันที ไม่มีขั้นยืนยัน (พบตอนรัน GRC-010/014, supplier-gr) — '
     'ต้องการ: กดปุ่ม → แสดง Confirmation Modal; กดยืนยันใน Modal จึงสร้าง GR; กดยกเลิก → ปิด Modal ไม่สร้างเอกสาร (ไม่มี request confirm-gr) — '
     'Expected: ป้องกันการสร้างใบรับโดยไม่ตั้งใจ สร้าง GR เมื่อผู้ใช้ยืนยันเท่านั้น', 'TC-GRC-005, TC-GRC-010, TC-GRC-014'),
    ('BUG-OCR-32', 'Low', '[CR] ปรับสัดส่วน Column หน้าตรวจสอบเอกสาร: ลดภาพต้นฉบับ เพิ่ม Column หน่วย / ราคา / Lot No.',
     'ต้องการ: ลดความกว้างพื้นที่ภาพเอกสารต้นฉบับ; เพิ่มความกว้าง Column หน่วย, ราคา, เลขที่ผลิต (Lot No.) — '
     'Expected: หน่วย ราคา Lot แสดงครบ ไม่ถูกตัด/อ่านไม่ชัด ตารางจัดสรรพื้นที่เหมาะสม', 'TC-ITM-015, TC-ITM-020, TC-SUP-002'),
    ('BUG-OCR-33', 'High', '[CR] สร้างสินค้า PCU จากการจับคู่ → เปิดใช้งาน (Active) อัตโนมัติ + ตรวจ Limit PCU ของร้านก่อนสร้าง',
     'กรณี 1: จับคู่ไม่พบสินค้า → สร้างสินค้าใหม่ → สถานะต้องเป็นเปิดใช้งานอัตโนมัติ. '
     'กรณี 2: ก่อนสร้างตรวจจำนวน PCU ที่เปิดใช้งานอยู่; ยังไม่ถึง Limit → สร้าง+เปิดใช้งานได้; ครบ Limit → ห้ามสร้าง/เปิดใช้งานเพิ่ม และแจ้งเตือน '
     '"แจ้งเตือน / บัญชีผู้ใช้งาน Arincare ของท่านได้เปิดใช้งานสินค้าเฉพาะ (PCU) ครบตามที่จำกัดไว้ 20 รายการแล้ว / หากต้องการเพิ่ม กรุณาติดต่อฝ่าย Customer Success (LINE ID: @arincare)" — '
     'Limit ต้องอ้างอิงสิทธิ์/แพ็กเกจของร้าน ไม่ hardcode 20 (ตัวเลขในข้อความต้องเปลี่ยนตาม Limit). '
     'หมายเหตุ QA: รอบ supplier-gr สร้าง PCU ไปแล้ว 18 รายการในร้าน A — ใกล้ Limit 20 ใช้ทดสอบกรณีครบ Limit ได้', 'TC-ITM-011, TC-ITM-012, TC-GRC-019'),
    ('BUG-OCR-34', 'Low', '[CR] Tooltip แสดงชื่อสินค้าเต็มเมื่อชื่อถูกตัดด้วย "..."',
     'ต้องการ: ชื่อสินค้ายาวเกินพื้นที่และถูกตัดด้วย ... → hover แล้วแสดง Tooltip ชื่อเต็มไม่ถูกตัด; รองรับชื่อหลายความยาว — '
     'Expected: ตรวจชื่อเต็มได้โดยไม่ต้องขยาย Column', 'TC-ITM-001, TC-ITM-008'),
]
for _b in ('BUG-OCR-31', 'BUG-OCR-32', 'BUG-OCR-33', 'BUG-OCR-34'):
    BUG_RETEST[_b] = ('Change Request', CR)
# รีเทสยืนยันก่อนแจ้ง dev (2026-11-09 รอบบ่าย) — แสดงในคอลัมน์ผลรีเทส สถานะคงเดิม
C = '✅ ยืนยัน 09/11 ยังพบ: '
CONFIRM = {
    'BUG-OCR-07': '⏸ ยังไม่ได้รีเทส — ต้องให้ผู้ทดสอบรันชุด OCR_PURCHASE=1 เอง (สร้างคำสั่งซื้อจริง)',
    'BUG-OCR-09': '⏸ ยังไม่ได้รีเทส — บัญชีทดสอบทั้ง 2 มี role SUPER_ADMINISTRATOR ต้องใช้บัญชีร้านธรรมดา',
    'BUG-OCR-10': C + 'DSH-008 กรองร้าน A แล้ว wallet ยังแสดง 551 (ทั้งระบบ) แทน 271',
    'BUG-OCR-11': C + 'LST-021b /documents/2, /4 … → 200 คืนเอกสารใบอื่น (id=31 ฯลฯ) 15 กรณี',
    'BUG-OCR-12': C + 'PKG-004 รายการตัดเครดิต DOC-20261109-014 อ้างเลขบิลแทน DOC code; แบนเนอร์เอกสารซ้ำยังไม่อ้าง DOC-YYYYMMDD-NNN',
    'BUG-OCR-13': C + 'DSH-006 "รอจับคู่" 43 แต่ยังไม่จับคู่จริง 18 (149 − 131); Rule+AI+รอจับคู่ = 148 ≠ 149; เพิ่ม: Tokens 219,745 ≠ Prompt+Output 220,955',
    'BUG-OCR-14': C + 'DOC-20261104-001 แสดง "1 (FREE)", DOC-20261109-011/013 แสดง "1 (PAID)" ทั้งที่ API credit_used = 0 / คืนเครดิตแล้ว (เกิดกับ PAID ด้วย)',
    'BUG-OCR-15': C + 'ITM-020 สินค้ามีหน่วย "กล่อง" แต่ dropdown หน่วยมี 63 หน่วย',
    'BUG-OCR-16': C + 'ITM-028 MFG > EXP ช่อง MFG ไม่ขึ้น error; ITM-030 MFG วันในอนาคตไม่เตือน',
    'BUG-OCR-17': C + 'REC-006 VAT -5% → VAT -99.61 ยอดสุทธิ 1,892.63 ไม่ถูกปฏิเสธ',
    'BUG-OCR-18': C + 'REC-010 ส่วนลด -5% → ยอดสุทธิ 2,238.28 สูงกว่าไม่มีส่วนลด (2,131.70)',
    'BUG-OCR-19': C + 'GRC-004 แก้ข้อมูลแล้วกดกลับไปรายการ → ออกจากหน้าทันทีไม่เตือน',
    'BUG-OCR-20': C + 'SUP-011/012b บันทึกร่างโดยยังไม่ resolve → เปิดใหม่ badge MISMATCH หาย',
    'BUG-OCR-21': C + 'PUT บันทึกร่าง quantity -1 → 200 (ควร 422); ค่าติดลบอื่นเช่นเดียวกัน',
    'BUG-OCR-22': C + 'GRC-012 หน่วยใน GR "ขวด" ≠ เอกสาร "แพค"; GR2600138 (สร้าง 09/11) ก็เป็นขวดเช่นกัน — ยังไม่ได้รีเทสด้วยเอกสารอัปโหลดใหม่',
    'BUG-OCR-23': C + 'GET /v2/products/73485 → 500 PDOException "SQLSTATE[42000]: Syntax error…"',
    'BUG-OCR-24': C + 'สร้าง GR2600138 จาก DOC-20261109-004 (เลขบิล 5344385081 ซ้ำ) → กดยืนยันแล้วสร้างทันที ไม่ block/ไม่ถามยืนยัน (ดู BUG-OCR-31)',
    'BUG-OCR-25': C + 'UPL-010b PDF ปกติที่มีไบต์ "/js" → ยังขึ้น error ไฟล์ (ถูกปฏิเสธ)',
    'BUG-OCR-26': '⏸ ยังไม่ได้รีเทส — ต้องอัปโหลด PTN/วุฒิใหม่ (ใช้เครดิต); ผลล่าสุด GR2600135 ยอด 4,359.96 แทน 4,184.73',
    'BUG-OCR-27': C + 'รายการเอกสาร Failed DOC-20261109-011/013 ยังแสดง "ระบบประมวลผลเอกสารไม่สำเร็จ กรุณาลองใหม่อีกครั้ง" ไม่บอกสาเหตุ',
    'BUG-OCR-28': '⏸ ยังไม่ได้รีเทส — ต้องอัปโหลดสมศักดิ์ใหม่ (ใช้เครดิต); ผลล่าสุด GR2600137 ส่วนลดรายบรรทัดหายทั้ง 18 บรรทัด',
    'BUG-OCR-29': '⏸ ยังไม่ได้รีเทส — ต้องอัปโหลดสมศักดิ์/PTN/วุฒิใหม่ (ใช้เครดิต)',
    'BUG-OCR-30': C + 'GET documents/{id} ยังมี ocr_result.prompt_used (6,073 ตัวอักษร) + token_usage, cost_usd, ai_model',
}
# รีเทส OCR ใหม่ 09/11 รอบบ่าย: PTN DOC-015, สมศักดิ์ DOC-016, วุฒิ DOC-017 (1 หน้า) + 2 หน้า id 39
CONFIRM['BUG-OCR-26'] = (C + 'PTN DOC-20261109-015 อ่านเป็น EXCLUDE อีก (เอกสาร INCLUDE) net_amount_ocr = 4,227 (ยอดก่อนส่วนลด) → หน้าตรวจสอบบวก VAT ซ้ำ; '
                         'วุฒิรอบนี้อ่าน INCLUDE ถูกทั้ง 1 หน้า (DOC-017) และ 2 หน้า → ผิดเฉพาะบางเอกสาร/บางครั้ง (PTN ผิดทุกครั้งที่ทดสอบ)')
CONFIRM['BUG-OCR-28'] = ('✅ ยืนยัน 09/11 ยังไม่รองรับ: สมศักดิ์ DOC-20261109-016 รายการไม่มีฟิลด์ส่วนลด (API items ไม่มี discount) ยอดบรรทัด = จำนวน × ราคา; '
                         'item accuracy 89/126. PO แจ้ง: ใบเสร็จสมศักดิ์มีช่องส่วนลดรายตัว ระบบต้องพัฒนาเพิ่ม → เปลี่ยนเป็น Change Request')
BUG_RETEST['BUG-OCR-28'] = ('Change Request', '')
_i = [b[0] for b in BUGS].index('BUG-OCR-28')
BUGS[_i] = (BUGS[_i][0], BUGS[_i][1], '[CR] ' + BUGS[_i][2], BUGS[_i][3] + ' — ต้องการ: OCR อ่านช่องส่วนลดรายตัว (ต่อบรรทัด) + หน้าตรวจสอบมีช่องส่วนลดรายบรรทัด + ส่งเข้า GR (goods_receipt_details.discounts)', BUGS[_i][4])
CONFIRM['BUG-OCR-29'] = (C + 'PTN ไม่ดึง Reference No. (po_no_ocr = null) + ชื่อมี "พัฒนาเภสัช" นำหน้า; สมศักดิ์ชื่อมี "(สำนักงานใหญ่)" ต่อท้าย + ที่อยู่มีเบอร์โทร "(โทร 053279903)"; '
                         'แก้แล้ว/ไม่พบรอบนี้: Tax ID สมศักดิ์อ่านถูก 0505561018804, ชื่อวุฒิไม่มีชื่ออังกฤษ/สาขาแล้ว (หมายเหตุ: OCR อ่าน "ดรักส์" golden เป็น "ดรักซ์" — รอตรวจกับเอกสารจริง)')
up('TC-PRF-002', 'Fail', 'Accuracy ราย field 314/364 = 86.3% (< 90%) รีเทส 09/11: DKSH 18/18, Zuellig 28/28, วุฒิ 125/130, PTN 48/53, สมศักดิ์ 95/135', 'BUG-OCR-26, BUG-OCR-28, BUG-OCR-29',
   'ผลราย field ในชีต OCR Accuracy Log (DOC-20261109-015/016/017)')
# รีเทสหลัง dev แก้ (release 2026-11-11)
F, O = '✅ รีเทส 11/11 แก้แล้ว: ', '❌ รีเทส 11/11 ยังพบ: '
FIX_1111 = {
    'BUG-OCR-10': 'DSH-008 กรองร้าน A → wallet = ร้าน A (ผ่าน)',
    'BUG-OCR-11': 'LST-021b /documents/{id} คืนเฉพาะ id นั้น id ที่ไม่มี → 404 (ผ่าน)',
    'BUG-OCR-14': 'เอกสารคืนเครดิตแสดง "0 (คืนเครดิตแล้ว)" ทั้ง FREE/PAID (DOC-20261104-001, DOC-20261109-011/013)',
    'BUG-OCR-16': 'ITM-028 MFG > EXP ขึ้น error, ITM-030 MFG อนาคตเตือน (ผ่าน)',
    'BUG-OCR-17': 'REC-006 VAT ติดลบ/เกิน 100% ถูกปฏิเสธ (ผ่าน)',
    'BUG-OCR-18': 'REC-010 ส่วนลดติดลบถูกปฏิเสธ ยอดสุทธิไม่สูงขึ้น (ผ่าน)',
    'BUG-OCR-19': 'GRC-004 แก้ข้อมูลแล้วออกจากหน้า → มีคำเตือน (ผ่าน)',
    'BUG-OCR-20': 'SUP-011/012b บันทึกร่างโดยยังไม่ resolve → เปิดใหม่ยังเป็น "ไม่ตรงกัน" (ผ่าน)',
    'BUG-OCR-21': 'PUT บันทึกร่างค่าติดลบ / MFG > EXP → 422 (ผ่าน)',
    'BUG-OCR-22': 'หน่วยไม่ถูกเปลี่ยนเงียบ ๆ แล้ว: หลังจับคู่ช่องหน่วยว่าง สถานะ "ต้องเลือกหน่วย" ผู้ใช้ต้องเลือกเอง (DKSH: เอกสาร แพค / สินค้ามีแค่ ขวด → เลือก ขวด → GR2600139). รอ PO ยืนยันพฤติกรรมใหม่',
    'BUG-OCR-23': 'GET /v2/products/73485 → 200 ไม่มี SQL error',
    'BUG-OCR-24': 'กดยืนยันเอกสารเลขบิลซ้ำ → Modal แจ้ง "เลขที่ใบส่งของ 5344385081 เคยถูกนำเข้าเป็นใบรับสินค้าเลขที่ GR2600138 ไปแล้ว" ต้องกดยืนยันอีกครั้ง',
    'BUG-OCR-25': 'UPL-010b PDF ปกติที่มีไบต์ "/js" รับได้ / SEC-007 PDF ฝัง JS ยังถูกปฏิเสธ (ผ่าน)',
    'BUG-OCR-26': 'อ่านโหมด VAT ถูกทุกใบ: PTN INCLUDE (DOC-20261111-002), วุฒิ INCLUDE 1 หน้า+2 หน้า, DKSH EXCLUDE — ทดสอบ 1 รอบ (เดิมผิดไม่คงที่ ควรเฝ้าดูต่อ)',
    'BUG-OCR-27': 'ข้อความบอกสาเหตุแล้ว: 25MB → "ขนาดไฟล์เกินกำหนด (สูงสุดไม่เกิน 10 MB ต่อไฟล์)", PDF รหัสผ่าน/เสียบอกชัด, ภาพขาว → "ไม่สามารถประมวลผลเอกสารได้ กรุณาตรวจสอบความชัดเจนของไฟล์…", แก้เอกสาร COMPLETED → "เอกสารนี้สร้างใบรับสินค้าแล้ว ไม่สามารถแก้ไขหรือสร้างซ้ำได้"',
    'BUG-OCR-28': 'OCR อ่านส่วนลดรายบรรทัด (discount_ocr) ครบ 18/18 บรรทัดสมศักดิ์ ตรง golden; หน้าตรวจสอบมีคอลัมน์ "ส่วนลด"; accuracy สมศักดิ์ 134/135 (ยังไม่ได้สร้าง GR เช็ค discounts ใน GR)',
    'BUG-OCR-29': 'PTN ดึง Reference ORN25103442 + ชื่อไม่มี "พัฒนาเภสัช"; สมศักดิ์ชื่อไม่มี "(สำนักงานใหญ่)" ที่อยู่ไม่มีเบอร์โทร Tax ID ถูก',
    'BUG-OCR-30': 'ocr_result เหลือ raw_data, parsed_at — ไม่มี prompt_used / token_usage / cost_usd / ai_model',
    'BUG-OCR-31': 'กด "ยืนยันและสร้างใบรับสินค้า" → Modal "ยืนยันสร้างใบรับสินค้า" สรุปผู้จำหน่าย/เลขบิล/จำนวนรายการ/ยอดสุทธิ; ยกเลิก → ปิด ไม่ส่ง confirm-gr เอกสารยัง READY; ยืนยัน → GR2600139',
    'BUG-OCR-32': 'ที่ 1440px: ภาพต้นฉบับ 423px, หน่วย 116, ราคา 126, เลขที่ผลิต 132px — ไม่มีช่องหน่วย/ราคา/Lot ถูกตัด',
    'BUG-OCR-34': 'ชื่อสินค้าที่ยาวถูกตัดด้วย ellipsis และมี tooltip (title) แสดงชื่อเต็ม',
}
OPEN_1111 = {
    'BUG-OCR-12': 'แบนเนอร์เอกสารซ้ำอ้างเลข DOC แล้ว (ผ่าน) แต่ PKG-004 ประวัติเครดิตยังแสดง "เลขที่บิล: INV251200906" ไม่มี DOC-20261109-007/008',
    'BUG-OCR-13': 'DSH-006 Rule+AI+รอจับคู่ = 220 ≠ รายการทั้งหมด 246; Tokens 315,006 ≠ Prompt+Output 316,216',
    'BUG-OCR-15': 'สินค้าที่จับคู่อัตโนมัติ dropdown มีเฉพาะหน่วยของสินค้าแล้ว แต่ ITM-020 จับคู่เอง (ค้นหา → เลือก) dropdown ยังมี 62 หน่วย',
}
PENDING_1111 = {
    'BUG-OCR-07': '⏸ ยังไม่ได้รีเทส 11/11 — ต้องรันชุด OCR_PURCHASE=1 เอง',
    'BUG-OCR-09': '⏸ ยังไม่ได้รีเทส 11/11 — ต้องใช้บัญชีร้านที่ไม่ใช่แอดมิน',
    'BUG-OCR-33': '⏸ ยังไม่ได้รีเทส 11/11 — Modal ยืนยันสร้าง PCU ยังไม่แสดงจำนวน/Limit; ต้องสร้างสินค้า PCU จริงเพื่อเช็คสถานะเปิดใช้งาน และสร้างจนครบ Limit เพื่อเช็คข้อความเตือน (รอยืนยันก่อนสร้าง)',
}
for k, v in FIX_1111.items():
    BUG_RETEST[k] = ('Fixed', '')
    CONFIRM[k] = F + v
for k, v in OPEN_1111.items():
    CONFIRM[k] = O + v
CONFIRM.update(PENDING_1111)
RETEST_1111 = '2026-11-11'
for tc, act in (('TC-REC-006', 'VAT ติดลบ/เกิน 100% ถูกปฏิเสธ'), ('TC-REC-010', 'ส่วนลดติดลบถูกปฏิเสธ'), ('TC-GRC-004', 'มีคำเตือนก่อนออกจากหน้า'),
                ('TC-ITM-028', 'MFG > EXP ขึ้น error'), ('TC-ITM-030', 'MFG วันในอนาคต → เตือน'), ('TC-SUP-011', 'บันทึกร่างแล้วยังเป็น "ไม่ตรงกัน"'),
                ('TC-SUP-012', 'บันทึกร่างแล้วยังเป็น "ไม่ตรงกัน"'), ('TC-LST-021b', 'คืนเฉพาะเอกสาร id นั้น'), ('TC-DSH-008', 'กรองบริษัทแล้ว KPI เป็นของบริษัทนั้น'),
                ('TC-CRD-006', 'คืนเครดิตแล้วแสดง "0 (คืนเครดิตแล้ว)"'), ('TC-UPL-010', 'PDF ภาพสแกนรับได้ (BUG-OCR-25 แก้แล้ว)'),
                ('TC-PTN-004', 'โหมด VAT INCLUDE ถูก ยอดตรง golden'), ('TC-PTN-008', 'โหมด VAT INCLUDE ถูก'), ('TC-PTN-012', 'ดึง Reference ORN25103442'),
                ('TC-SMS-002', 'หัวเอกสารตรง golden: Tax ID, ชื่อ, ที่อยู่'), ('TC-SMS-008', 'ส่วนลดรายบรรทัดอ่านได้ครบ 18 บรรทัด'),
                ('TC-SMS-009', 'ยอดบรรทัดหลังหักส่วนลดรวมตรงยอดเอกสาร'), ('TC-GRC-010', 'เลขบิลซ้ำ → Modal แจ้งเตือนเอกสารซ้ำ ต้องยืนยันอีกครั้ง')):
    if tc in R:
        R[tc] = ('Pass', f'รีเทส 11/11: {act}', R[tc][2], f'release 2026-11-11 — ก่อนหน้า Fail', RETEST_1111)
up('TC-PRF-002', 'Pass', 'Accuracy ราย field รีเทส 11/11: DKSH 18/18, Zuellig 28/28 (09/11), วุฒิ 125/130, PTN 49/53, สมศักดิ์ 134/135 = 354/364 = 97.3% (≥ 90%)',
   'BUG-OCR-26, BUG-OCR-28, BUG-OCR-29', 'ผลราย field ในชีต OCR Accuracy Log (DOC-20261111-001…004)')
# รีเทสรอบ 2026-11-16 (รันใหม่ทั้งหมด + ทดสอบรูปแบบไฟล์)
RETEST_1116 = '2026-11-16'
F2, O2 = '✅ รีเทส 16/11 ยืนยันแก้แล้ว: ', '❌ รีเทส 16/11 ยังพบ: '
BUGS += [
    ('BUG-OCR-35', 'Medium', 'อัปโหลด JPG ตรงผ่าน API → FAILED "ไม่สามารถประมวลผลเอกสารได้…" ทั้งที่ภาพเดียวกันเป็น PNG/WEBP/PDF อ่านได้',
     'ใบ DKSH IMG_5053 แปลงเป็นหลายรูปแบบแล้ว POST /ocr-gr/upload ตรง (16/11): WEBP READY, PDF READY, PNG 2000px READY แต่ JPG 2000px FAILED 4/4 ครั้ง (DOC-20261116-020/023/024/025), '
     'JPG ตั้งตรงจาก canvas ไม่มี EXIF FAILED (DOC-20261116-016), JPG มือถือที่มี EXIF orientation FAILED (DOC-20261116-012/018/022) — FAILED ภายใน 3–4 วินาที คืนเครดิต. '
     'มีเพียง JPG ขนาดเต็ม 4032px ไฟล์เดียวที่ READY (DOC-20261116-019). ผ่านหน้าเว็บไม่เจอ เพราะหน้าเว็บแปลงเป็น webp ก่อนส่ง (JPG เดียวกันอัปผ่านหน้าเว็บ → READY DOC-20261116-026) '
     'แต่ API ประกาศว่ารองรับ "WEBP, JPG, PNG และ PDF" — ช่องทางอื่นที่ส่ง JPG ตรง (เช่น LINE / mobile) จะล้ม. รีเทสรอบ 2 (16/11 13:18) ผลเหมือนเดิม: DOC-20261116-028/031 FAILED', 'TC-UPL-038, TC-UPL-039'),
]
BUGS += [
    ('BUG-OCR-36', 'High', '[Security] Gemini API key หลุดในข้อความ error ของ AI Run (Admin › OCR GR › AI Runs)',
     'AI Run ที่ล้มเก็บ error_message เป็นข้อความดิบจาก HTTP client: "Client error: `POST https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent?key=AQ.Ab8R…(ปิดบัง)` resulted in a `400 Bad Request`" '
     '— มี API key เต็ม ๆ ใน URL. คืนใน GET /v3/admin/ocr-gr/credits/stats (recent_ai_runs) และแสดง/ค้นได้ในแท็บ AI Runs (ช่องค้นหารองรับ "Error") พบ 15 run (16/11) + run 56/58 (11/11). '
     'แนะนำ: ส่ง key ทาง header x-goog-api-key แทน query string, ตัด URL/secret ออกจาก error ก่อนบันทึก, ลบ error_message เดิมใน DB และหมุน (rotate) key นี้', 'TC-DSH-*, TC-SEC-*'),
]
BUG_RETEST['BUG-OCR-36'] = ('Open', '')
CONFIRM['BUG-OCR-36'] = '🆕 พบรอบ 16/11 — ไม่บันทึก key เต็มในไฟล์นี้'
# สาเหตุจริงของ FAILED ทุกใบรอบ 16/11 (Admin AI Runs): Gemini ตอบ 400 Bad Request ก่อนอ่านภาพ (0 tokens, 0 ms), unusable_runs = 0
_ROOT = ('สาเหตุจาก Admin › AI Runs: ทุกเอกสาร FAILED (15 run) คือ Gemini ตอบ "400 Bad Request" ตั้งแต่ส่ง request (0 tokens) — AI ยังไม่ได้ดูภาพ, '
         'unusable_runs = 0. ข้อความ "ตรวจสอบความชัดเจนของไฟล์" จึงไม่ตรงสาเหตุ; error ถูกตัดท้าย ไม่เห็นเหตุผลของ 400 → dev ควรเก็บ response body เต็ม (ตัด key ออก)')
BUGS[[b[0] for b in BUGS].index('BUG-OCR-35')] = (*BUGS[[b[0] for b in BUGS].index('BUG-OCR-35')][:3],
    BUGS[[b[0] for b in BUGS].index('BUG-OCR-35')][3] + '. ' + _ROOT, BUGS[[b[0] for b in BUGS].index('BUG-OCR-35')][4])
FIX_1116 = {
    'BUG-OCR-20': 'ทดสอบผ่านหน้าเว็บ: DOC-20261116-026 (อัปด้วย TR company) บันทึกร่างโดยไม่ resolve → เปิดใหม่ยัง "ไม่ตรงกัน" (หน้าเว็บส่ง supplier_resolved=false). '
                  'หมายเหตุ: เทสอัตโนมัติ SUP-011/012b ใช้ doc 11 ที่ถูกบันทึก supplier_resolved=true ไปแล้ว ส่ง false ทีหลังไม่กลับเป็น MISMATCH',
    'BUG-OCR-26': 'รอบ 2 คงที่: DKSH/Zuellig EXCLUDE, PTN/วุฒิ/สมศักดิ์ INCLUDE (DOC-20261116-001…006) ตรงทั้งหมด',
    'BUG-OCR-28': 'สร้าง GR จริงจากสมศักดิ์ DOC-20261116-004 → GR2600140: มีส่วนลดรายบรรทัดครบ 18 บรรทัด VAT 983.02 / สุทธิ 15,026.19 ตรงเอกสาร '
                  '(หน่วยไม่ตรง 3 บรรทัดเพราะเทสเลือกหน่วยแรกให้ — ช่องหน่วยว่างหลังจับคู่ ตาม BUG-OCR-22)',
}
OPEN_1116 = {
    'BUG-OCR-12': 'PKG-004 ประวัติเครดิตยังไม่แสดงเลข DOC (DOC-20261111-005/007 ไม่พบ แสดงเป็น "นำเข้าเอกสาร")',
    'BUG-OCR-13': 'DSH-006 การ์ด Matching "รอจับคู่ 33" แต่ Manual 27 (358/391 รายการ); Tokens รวม ≠ Prompt+Output เพราะรวม Thinking tokens (7,170) ที่การ์ดไม่แสดง — '
                  'ยืนยันจาก AI Runs: 640,421 = 564,466 + 68,785 + 7,170 (TC-AIR-001) → การ์ด Tokens ควรแสดง Thinking ด้วย',
    'BUG-OCR-15': 'ITM-020 จับคู่เองแล้ว dropdown หน่วยยังมี 62 หน่วย (สินค้ามีแค่ "กล่อง")',
}
for k, v in FIX_1116.items():
    BUG_RETEST[k] = ('Fixed', '')
    CONFIRM[k] = F2 + v
for k, v in OPEN_1116.items():
    CONFIRM[k] = O2 + v
CONFIRM['BUG-OCR-35'] = '🆕 พบรอบ 16/11'
BUG_RETEST['BUG-OCR-35'] = ('Open', '')
R['TC-SMS-005'] = ('Pass', 'รีเทส 16/11: GR2600140 ส่วนลดรายบรรทัดครบ 18 บรรทัด VAT 983.02 / สุทธิ 15,026.19 ตรงเอกสาร', 'BUG-OCR-28',
                   'หน่วย 3 บรรทัดต่างจาก golden เพราะต้องเลือกหน่วยเองหลังจับคู่ (BUG-OCR-22) — ไม่ใช่ผลจาก OCR', RETEST_1116)
R['TC-OCR-022'] = (*R['TC-OCR-022'][:3], 'แก้ข้อสรุป 16/11: รูปไอโฟนเก็บพิกเซลตะแคงแล้วใช้ EXIF หมุน — ไฟล์ "หมุน 90°" ของเทส (sips -r 90) จริง ๆ คือภาพตั้งตรง, '
                   'ไฟล์ "หมุน 180°" คือภาพตะแคง 90° → เอกสารตะแคง 90° อ่านไม่ได้ (FAILED คืนเครดิต) ตั้งตรงอ่านได้', RETEST_1116)
R['TC-OCR-014'] = (*R['TC-OCR-014'][:3], 'หมายเหตุ 16/11 (Admin AI Runs run 74): ภาพขาวล้วน FAILED เพราะ Gemini ตอบ 400 Bad Request ไม่ใช่ AI ตัดสินว่าไม่ใช่เอกสาร — ผ่านโดยบังเอิญ ควรรีเทสหลังแก้ BUG-OCR-35', RETEST_1116)
R['TC-PRF-002'] = ('Pass', 'Accuracy ราย field รีเทส 16/11: DKSH 17/18, Zuellig 28/28, วุฒิ 125/130, PTN 49/53, สมศักดิ์ 134/135 = 353/364 = 97.0% (≥ 90%)',
   'BUG-OCR-26, BUG-OCR-28, BUG-OCR-29', 'ผลราย field ในชีต OCR Accuracy Log (DOC-20261116-001…005); DKSH ชื่อสินค้าติดรหัส "LFCLP60P" ท้ายชื่อ', RETEST_1116)
# TC ใหม่ 16/11: รูปแบบไฟล์ที่รองรับ (ไฟล์ต้นฉบับเดียวกัน DKSH IMG_5053) — spec: ocr-gr-upload.spec.ts describe "Formats" (OCR_UPLOAD=1 OCR_FORMATS=1)
_api = 'POST /ocr-gr/upload ตรง (ไม่ผ่านการแปลงของหน้าเว็บ) แล้วรอสถานะ'
_ok = 'สถานะ READY, เลขบิล 5344385081, ยอดสุทธิ 2,131.70, 1 รายการ ตรง golden, หัก 1 เครดิต'
_pre = 'Login ร้านทดสอบ A (credit คงเหลือ ≥ 1), golden DKSH'
NEW_TCS = [  # (TC, Priority, Type, Test Data, Steps, Expected, Status, Actual, Bug, Notes)
    ('TC-UPL-037', 'High', 'Positive', 'WEBP 1.8MB (แปลงจาก IMG_5053 ด้วย canvas)', _api, _ok, 'Pass',
     'READY 7–16 วินาที ตรง golden หัก 1 เครดิต (DOC-20261116-011/015/027)', None, 'WEBP ไม่อยู่ใน FR-003 (ระบุ JPG/PNG/PDF) แต่ระบบรองรับตาม Q-6'),
    ('TC-UPL-038', 'High', 'Positive', 'JPG 2.5MB ตั้งตรง ไม่มี EXIF (canvas) และ JPG 2000px (sips)', _api, _ok, 'Fail',
     'FAILED ภายใน 3 วินาที "ไม่สามารถประมวลผลเอกสารได้ กรุณาตรวจสอบความชัดเจนของไฟล์…" คืนเครดิต — 3 รอบ (DOC-20261116-016/028), JPG 2000px FAILED 4/4 (DOC-20261116-020/023/024/025)', 'BUG-OCR-35',
     'ภาพเดียวกันเป็น PNG/WEBP/PDF อ่านได้'),
    ('TC-UPL-039', 'Medium', 'Positive', 'JPG 2.9MB จากมือถือ (พิกเซลตะแคง + EXIF orientation 90°)', _api, 'ระบบหมุนภาพตาม EXIF แล้วอ่านได้: ' + _ok, 'Fail',
     'FAILED 3 วินาที คืนเครดิต (DOC-20261116-012/018/022/031)', 'BUG-OCR-35', 'ไฟล์มี GPS ใน EXIF — ไม่เก็บใน git'),
    ('TC-UPL-040', 'High', 'Positive', 'PNG 5.7MB (2000px)', _api, _ok, 'Pass', 'READY 10 วินาที ตรง golden หัก 1 เครดิต (DOC-20261116-021/029)', None, None),
    ('TC-UPL-041', 'Medium', 'Negative', 'PNG 15.7MB (ขนาดเต็ม 4032px) และ 12.1MB', _api, 'ถูกปฏิเสธ 422 พร้อมข้อความบอกขนาดสูงสุด ไม่หักเครดิต', 'Pass',
     '422 "ขนาดไฟล์เกินกำหนด (สูงสุดไม่เกิน 10 MB ต่อไฟล์)" เครดิตไม่เปลี่ยน — 3 รอบ', None, 'รูปมือถือแปลงเป็น PNG ขนาดเต็มจะเกิน 10MB เกือบทุกรูป'),
    ('TC-UPL-042', 'High', 'Positive', 'PDF 2.9MB 1 หน้า (แปลงจากรูปด้วย sips)', _api, _ok, 'Pass', 'READY 7–10 วินาที ตรง golden หัก 1 เครดิต (DOC-20261116-014/017/030)', None, None),
    ('TC-UPL-043', 'Medium', 'Negative', 'HEIC 2.0MB ต้นฉบับ iPhone', _api, 'API ปฏิเสธพร้อมเหตุผล ไม่หักเครดิต (หน้าเว็บแปลง HEIC → webp เอง ตาม UPL-015c)', 'Pass',
     '422 "รองรับเฉพาะไฟล์ WEBP, JPG, PNG และ PDF เท่านั้น" — 3 รอบ', None, 'ช่องทางที่ไม่ใช่หน้าเว็บต้องแปลง HEIC เอง'),
    ('TC-UPL-044', 'High', 'Positive', 'JPG 2000px ไฟล์เดียวกับ TC-UPL-038', 'อัปโหลดผ่าน modal หน้าเว็บ → ยืนยัน แล้วรอสถานะ', _ok, 'Pass',
     'READY ตรง golden (DOC-20261116-026/032) — หน้าเว็บแปลงเป็น webp ก่อนส่ง ผู้ใช้หน้าเว็บจึงไม่เจอ BUG-OCR-35', 'BUG-OCR-35', None),
]
for tc, pri, typ, data, steps, exp, st, act, bug, note in NEW_TCS:
    R[tc] = (st, act, bug, note, RETEST_1116)
BLOCKED_PREFIX = BLOCKED_IDS = ()  # BUG-OCR-01 แก้แล้ว → TC ที่เคย Blocked กลับเป็น Not Run
PKG = [p[:5] + {
    'TC-PKG-004': ('Fail', 'รวม = เพิ่ม + ลด ถูก, มีรายการคืนเครดิต DOC-1/DOC-3 ครบ แต่รายการตัดเครดิตของเอกสารใหม่อ้างเลขบิล 5344385081 แทน DOC-20261109-001', 'BUG-OCR-12'),
    'TC-PKG-007': ('Pass', 'การ์ดระบุ "WEBP, JPG, PNG, HEIC" และ PDF', 'BUG-OCR-08'),
    'TC-PKG-010': ('Not Run', 'ปุ่ม "แสดง QR Code" ถูกเอาออก — ปรับเทสให้ใช้ปุ่ม "ชำระเงิน" แล้ว รอรันด้วย OCR_PURCHASE=1', None),
    'TC-PKG-011': ('Not Run', 'client ไม่ส่ง instant_credit แล้ว — รอรันด้วย OCR_PURCHASE=1 เพื่อยืนยันฝั่ง server (ผลเดิม 04/11: PAID ทันที)', 'BUG-OCR-07'),
    'TC-PKG-012': ('Not Run', 'รอรันด้วย OCR_PURCHASE=1', 'BUG-OCR-07'),
}.get(p[0], p[5:8]) + ((RETEST,) if p[0] in ('TC-PKG-004', 'TC-PKG-007') else ()) for p in PKG]
DSH_1116 = {
    'TC-DSH-006': ('Fail', 'รีเทส 16/11: Runs/Mappings ถูก; Tokens รวม 640,421 ≠ Prompt+Output 633,251 (ต่าง 7,170 = Thinking tokens ที่การ์ดไม่แสดง); '
                   'การ์ด Matching "รอจับคู่ 33" แต่ Manual 27 (358/391)', 'BUG-OCR-13'),
    'TC-DSH-008': ('Pass', 'รีเทส 16/11: กรองบริษัทแล้ว KPI การใช้เครดิตเป็นของบริษัทนั้น; รีเซ็ตกลับทั้งระบบ', 'BUG-OCR-10'),
    'TC-DSH-012': ('Blocked', 'บัญชีทดสอบมี role SUPER_ADMINISTRATOR — ต้องรีเทสด้วยบัญชีร้านทั่วไป', 'BUG-OCR-09'),
}
DSH = [p[:5] + {
    'TC-DSH-006': ('Fail', 'Matching 10/14 รายการ แต่ "รอจับคู่" แสดง 6 (ควรเป็น 4); Runs/Tokens รวมถูก (2 runs, 15,598 tokens)', 'BUG-OCR-13'),
    'TC-DSH-008': ('Fail', 'รีเทสยังเหมือนเดิม: กรองบริษัทแล้ว wallet = 560 (ควรเป็น 280)', 'BUG-OCR-10'),
    'TC-DSH-010': ('Pass', 'ไม่มีเอกสารค้าง PROCESSING — เอกสารที่ค้างเปลี่ยนเป็น FAILED (timeout) ทั้งหมด', 'BUG-OCR-01'),
    'TC-DSH-012': ('Blocked', 'บัญชีทดสอบมี role SUPER_ADMINISTRATOR — เรียก /v3/admin/* ได้ตามสิทธิ์ ต้องรีเทสด้วยบัญชีร้านทั่วไป', 'BUG-OCR-09'),
}.get(p[0], p[5:8]) + ((RETEST,) if p[0] in ('TC-DSH-006', 'TC-DSH-008', 'TC-DSH-010', 'TC-DSH-012') else ()) for p in DSH]
# รีรันทั้งชุด 16/11 (ภาพหน้าจอทุกเคส): ผ่าน = คงผลเดิม + วันที่ใหม่
DSH = [p[:5] + DSH_1116.get(p[0], (('Pass', p[6], p[7]) if p[5] == 'Pass' else (p[5], p[6], p[7]))) + (RETEST_1116,) for p in DSH]

# ── รีเทสบั๊กรอบ 2026-11-19 (เฉพาะเคสในชีต Bugs) ──
RETEST_1119 = '2026-11-19'
F3, O3 = '✅ รีเทส 19/11 ยืนยันแก้แล้ว: ', '❌ รีเทส 19/11 ยังพบ: '
FIX_1119 = {
    'BUG-OCR-12': 'TC-PKG-004: ทุกแถวตัดเครดิต/คืนเครดิตในประวัติอ้างเลขเอกสารระบบ (DOC-YYYYMMDD-NNN) และเป็นเอกสารของร้านจริง',
    'BUG-OCR-13': 'TC-DSH-006: การ์ด Tokens แสดง Thinking แล้ว (679,899 + 78,430 + 7,330 = 765,659); การ์ด Matching แยก "Manual 28" กับ "รอจับคู่ 46" (= 458 − 412) ถูกต้อง',
}
OPEN_1119 = {
    'BUG-OCR-15': 'TC-ITM-020 สินค้ามีหน่วย "กล่อง" หน่วยเดียว แต่ dropdown ยังมี 62 หน่วย',
    'BUG-OCR-35': 'TC-UPL-038/039: JPG ตรง API ยัง FAILED 3 วินาที (DOC-20261119-016, -019) ขณะที่ WEBP/PNG/PDF READY (DOC-20261119-015/017/018), หน้าเว็บ READY (DOC-20261119-020)',
    'BUG-OCR-36': 'TC-AIR-004: ERROR run 17 รายการยังมี API key ใน error_message และแสดงในตาราง AI Runs — key ยังไม่ถูก rotate/ลบ',
    'BUG-OCR-37': 'TC-RWU-007: ใบลดหนี้ DOC-20261119-013 ยัง READY หัก 1 เครดิต ไม่บอกประเภทเอกสาร',
    'BUG-OCR-38': 'TC-RWU-010: DOC-20261119-014 ยังรวม 2 ใบ (เลขที่ "IV6911-0501, IV6911-0502", 4 รายการ) และหัก 2 เครดิต',
    'BUG-OCR-39': 'TC-RWU-012: ยังขึ้น "× Unauthenticated." ไม่พาไป login',
}
PKG = [p[:5] + (('Pass', 'รีเทส 19/11: ทุกแถวอ้างเลข DOC ของระบบ ทั้งตัดเครดิตและคืนเครดิต (ประวัติแบ่งหน้า 10 แถว — ตรวจหน้าแรก)', 'BUG-OCR-12', RETEST_1119) if p[0] == 'TC-PKG-004' else p[5:]) for p in PKG]
DSH = [p[:5] + (('Pass', 'รีเทส 19/11: การ์ด Tokens แสดง Prompt/Output/Thinking รวมเท่ายอด; Matching แยก Manual/รอจับคู่ ถูกต้อง; Runs ถูก', 'BUG-OCR-13', RETEST_1119) if p[0] == 'TC-DSH-006' else p[5:]) for p in DSH]

R['TC-ITM-020'] = ('Fail', 'หลังจับคู่ PCO11076 (หน่วยจริง: ขวด) dropdown ไม่เลือกหน่วยให้และมี 62 หน่วย (ทุกหน่วยในระบบ); การ์ดจับคู่แสดง "หน่วย: กล่อง" ไม่ตรงข้อมูลสินค้า', 'BUG-OCR-15, BUG-OCR-40',
                   'กติกา 19/11: สินค้าไม่มีหน่วยตามใบ → ผู้ใช้เพิ่มหน่วยให้สินค้าเองในข้อมูลสินค้า; dropdown ต้องมีเฉพาะหน่วยของสินค้า — รีเทส 19/11: PCO11076 มีหน่วย "ขวด" แต่ dropdown มี 62 หน่วย; การ์ดจับคู่แสดง "กล่อง" ผิด (BUG-OCR-40)', RETEST_1119)
# ── รอบ 2026-11-24: หมวด CRD — spec: tests/ocr-gr/ocr-gr-credit-quota.spec.ts (OCR_QUOTA_WRITE=1) ──
_CRD = '2026-11-24'
_NOEVT = 'ยังไม่มีวิธีส่ง event failed / สั่งคืนเครดิตเองจากภายนอก — ต้องให้ dev บอกวิธี trigger (หรือ endpoint ทดสอบ)'
R.update({
    'TC-CRD-002': ('Pass', 'ระบบจริงไม่มี quota ตามแพ็กเกจ — ใช้ "ปรับเครดิตฟรีรายบริษัท" (Admin › Company Credits, PUT /v3/admin/ocr-gr/credits/free-quota) แทน: '
                   'ตั้งร้าน B = 10 → ร้าน B limit 5→10 หน้าร้านแสดง "ฟรีรายเดือน 5/10" ทันที, ร้าน A คง 5; คืนค่า 5 แล้ว', None, 'เทียบเท่า TC-ACR-005', _CRD),
    'TC-CRD-003': ('Pass', 'UI: -1 / 1.5 / ว่าง ไม่ให้บันทึก, ตัวอักษรพิมพ์ไม่ได้ (ช่องตัวเลข), 999999 → 422 (มีเพดาน), 0 บันทึกได้; '
                   'API ตรง: -1 / "abc" / ว่าง / null → 422 แต่ 1.5 → 200 ถูกปัดเป็น 1 (BUG-OCR-57); 1,001 ผ่าน. '
                   'ไม่ได้ตรวจว่า 0 ทำให้ปุ่มอัปโหลด disable เพราะร้าน B คงเหลือติดลบอยู่แล้ว (BUG-OCR-52)', 'BUG-OCR-57', 'เทียบเท่า TC-ACR-007', _CRD),
    'TC-CRD-004': ('Blocked', 'บัญชีทดสอบทั้ง 2 บัญชีเป็น SUPER_ADMINISTRATOR เรียก /v3/admin/* ได้ตามสิทธิ์ — ต้องใช้บัญชีร้านทั่วไป', 'BUG-OCR-09', None, _CRD),
    'TC-CRD-005': ('Blocked', 'ระบบจริงไม่มี "แพ็กเกจ quota" ให้เปลี่ยน (มีเครดิตฟรีรายบริษัท + เครดิตที่ซื้อ) — รอ PO ยืนยันว่าเคสนี้ยังใช้ไหม', None, None, _CRD),
    'TC-CRD-008': ('Not Run', _NOEVT, None, None, _CRD),
    'TC-CRD-009': ('Not Run', _NOEVT + '. หลักฐานทางอ้อม 24/11: เอกสาร FAILED คืนเครดิตเข้าถังเดิมพอดี ไม่เกิน quota (TC-PKG-028)', None, None, _CRD),
    'TC-CRD-010': ('Not Run', 'รอข้ามเดือนจริง — นัดรัน 2026-12-01 (เทียบกับ billing_month 2026-11)', None, None, _CRD),
    'TC-CRD-011': ('Not Run', 'รออัปโหลด 30/11 เวลา 23:59 แล้วให้ Failed หลังเที่ยงคืน — นัดรันคืน 2026-11-30', None, None, _CRD),
})

# ── รอบ 24/11 (บ่าย): เคสที่ยังไม่ได้รัน — ocr-gr-upload-extra.spec.ts (OCR_UPLOAD=1) + ocr-gr-verify-extra.spec.ts (อ่านอย่างเดียว) ──
_R24 = '2026-11-24'
_NOFEAT = 'ระบบจริงไม่มีปุ่ม "ใช้ยอดตาม OCR" และช่อง "ยอดที่จะบันทึก" แก้เองไม่ได้ (แสดงยอดคำนวณจากรายการเสมอ; กล่องยอดไม่ตรงแสดงแค่ยอด OCR / ยอดคำนวณ / ผลต่าง) — รอ PO ยืนยันว่าตัด FR-063/064 ออกหรือยังต้องทำ'
R.update({k: (*v, _R24) for k, v in {
    'TC-UPL-008': ('Pass', 'PNG 2.4MB ผ่านหน้าเว็บ → 200 DOC-20261124-001 สถานะ PROCESSING หัก 1 เครดิต', None, None),
    'TC-UPL-009': ('Pass', 'PDF 1 หน้าแบบมี text layer (สร้างด้วย Chromium) ผ่านหน้าเว็บ → 200 DOC-20261124-002 PROCESSING 1 หน้า', None, None),
    'TC-UPL-024': ('Pass', 'อัปโหลด 1 ไฟล์ → แถบเครดิตเปลี่ยน 222 → 221 ทันทีโดยไม่ refresh (จำนวนเอกสาร 90 → 91) ตรงกับ API', None,
                   'ร้าน A ใช้ฟรีหมดแล้ว (0/5) จึงทดสอบด้วยเครดิตซื้อแทน 2/5 → 3/5'),
    'TC-UPL-026': ('Pass', 'อัปโหลดต่อเนื่อง 3 ครั้ง → DOC-20261124-003, -004, -005 เรียงต่อกัน ไม่ซ้ำ', None, 'running number แยกต่อร้าน (ร้าน B ก็มี DOC-20261124-001..005 ของตัวเอง)'),
    'TC-UPL-028': ('Pass', 'ร้าน B คงเหลือ 0 (แสดง -1 จาก BUG-OCR-52) → ปุ่มนำเข้าเอกสาร disable + ข้อความ "เครดิตหมด กรุณาซื้อเครดิตเพิ่มหรือรอเครดิตฟรีเดือนถัดไป"', 'BUG-OCR-52',
                   'SRS บอกไม่มี flow ซื้อเครดิต แต่ระบบจริงมีปุ่ม "ซื้อเครดิต" แล้ว; ข้อความไม่ระบุวันที่รีเซ็ต'),
    'TC-UPL-031': ('Pass', 'ดับเบิลคลิก + คลิกซ้ำอีก 3 ครั้ง → ส่ง POST /upload 1 ครั้ง เอกสารใหม่ 1 ใบ หักเครดิต 1', None, None),
    'TC-UPL-035': ('Pass', '(ก) เน็ตหลุดก่อนถึง server → แจ้ง "อัปโหลดไม่สำเร็จ กรุณาลองใหม่อีกครั้ง" modal ยังเปิด ไม่มีเอกสาร ไม่หักเครดิต; '
                   '(ข) server รับแล้วแต่ response หาย → แจ้งไม่สำเร็จเหมือนกัน แต่ refresh แล้วมี DOC-20261124-007 สมบูรณ์ หัก 1 เครดิต (สอดคล้องกัน ไม่มีเอกสารครึ่ง ๆ)', None,
                   'จำลองด้วยการตัด request ใน Playwright แทน DevTools offline. กรณี (ข) ถ้าผู้ใช้กดลองใหม่จะได้เอกสารซ้ำและเสียเครดิต 2 — แนะนำ idempotency key'),
    'TC-SUP-003': ('Pass', 'DOC-20261124-007: 1366×768 รูปกว้าง 367px ฟอร์มเริ่ม x499 / 1920×1080 รูป 533px ฟอร์ม x665 → ซ้าย-ขวาไม่ทับกัน ไม่มี scroll แนวนอน เลื่อนฝั่งขวาถึงสรุปยอดแล้วรูปยังอยู่ในจอ', None, None),
    'TC-SUP-004': ('Pass', 'อ้างอิง TC-DKSH-001 / TC-E2E-001: อัปโหลดโดยเลือก DKSH และเอกสารเป็น DKSH → ไม่มี badge MISMATCH ชื่อ OCR ตรง golden', None, 'ไม่ได้รันซ้ำ — ใช้ผลเคสเดียวกันที่ผ่านแล้ว'),
    'TC-ITM-004': ('Pass', 'อ้างอิง TC-ITM-008 / TC-GRC-005: จับคู่สินค้าแล้ว field ครบ → "พร้อมแล้ว" (UI ใช้คำนี้แทน "สมบูรณ์")', None,
                   '24/11 ลองบน DOC-20261124-007 ไม่ได้ "พร้อมแล้ว" เพราะสินค้าที่จับคู่มีหน่วยเดียว (ขวด) ไม่ตรงหน่วยในเอกสาร'),
    'TC-ITM-005': ('Pass', 'DOC-20261124-007 แถว 1 จับคู่แล้วแต่หน่วยว่าง → สถานะ "ต้องเลือกหน่วย" (ระบุ field ที่ขาด)', None, None),
    'TC-ITM-007': ('Pass', 'เลือกหน่วยในแถวที่ "ต้องเลือกหน่วย" → สถานะเปลี่ยนทันทีเป็น "หน่วยไม่ตรงเอกสาร" (สินค้ามีแค่หน่วย ขวด แต่เอกสารเป็นแพ็ค) ปุ่มสร้าง GR ยังกดได้', None,
                   'ระบบตรวจหน่วยเทียบเอกสารเพิ่ม จึงไม่ได้ "พร้อมแล้ว" ในเอกสารนี้; ยังไม่ได้ยืนยันกรณีหน่วยตรงแล้วขึ้น "พร้อมแล้ว"'),
    'TC-ITM-013': ('Pass', 'แท็บสร้างสินค้าใหม่: ชื่อ + หน่วยว่าง → ปุ่ม "บันทึกและจับคู่สินค้านี้" disable ไม่ส่ง request; ช่องบังคับมี * (ชื่อการค้า, หน่วยนับพื้นฐาน)', None,
                   'ไม่มีข้อความ error บอกว่าขาดอะไร (ใช้ปุ่ม disable แทน); ยังไม่ได้ทดสอบชื่อซ้ำ เพราะต้องสร้างสินค้าจริงในร้าน'),
    'TC-REC-011': ('Pass', 'ราคารวม 1,992.24: ส่วนลด ฿1,992.24 → ยอดสุทธิ 0; ส่วนลด 100% → 0 (รับได้ ไม่มีเตือนเฉพาะเรื่องส่วนลด มีแค่กล่องยอดไม่ตรงเอกสาร)', None, None),
    'TC-REC-016': ('Blocked', _NOFEAT, None, None),
    'TC-REC-017': ('Blocked', _NOFEAT, None, None),
    'TC-REC-019': ('Blocked', _NOFEAT, None, None),
    'TC-ZUE-001': ('Pass', 'อัปโหลด IMG_5239 เลือก บริษัท ซิลลิค ฟาร์มา จำกัด → DOC-20261124-008 READY ไม่มี badge MISMATCH; ชื่อ OCR / Tax ID 0105539106911 / เลขที่ 1318838866 / 2 รายการ ตรง golden', None, None),
    'TC-E2E-003': ('Pass', 'DOC-20261124-008: X (watcharin.arincare) ใส่หมายเหตุ + บันทึกร่าง → Y (watcharintestarincare เลือกร้าน A) เปิดเห็นร่างของ X → จับคู่ต่อ → สร้าง GR2600159 เอกสาร COMPLETED. '
                   'activity log: UPLOAD / SYSTEM_OCR / MATCH_PRODUCTS / DRAFT = X, DRAFT / CREATE_GR = Y ถูกต้องทุกขั้น', None,
                   'ทั้งสองบัญชีเป็น SUPER_ADMINISTRATOR ไม่ใช่ staff / เภสัชกร — ทดสอบได้แค่ "ผู้ใช้คนละคน" ไม่ได้ทดสอบสิทธิ์ตามบทบาท'),
    'TC-SEC-003': ('Pass', 'URL รูปเอกสาร (S3 presigned, X-Amz-Expires=1800 = 30 นาที) เปิดโดยไม่ login ทันที → 200 image/webp; เปิดซ้ำหลังออก URL 31 นาที (06:43 → 07:14 UTC) → 403 AccessDenied', None,
                   'ช่วง 30 นาทีใครได้ URL ไปก็เปิดได้โดยไม่ต้อง login (ตามการออกแบบ presigned URL)'),
    'TC-SEC-004': ('Pass', 'path ไฟล์ใน S3 (arincare-2024/gr-ocr/<slug>/…webp) เปิดตรงไม่มีลายเซ็น → 403; list bucket / prefix gr-ocr/ / prefix ร้าน → 403; แก้ X-Amz-Expires → 403', None, None),
    'TC-SEC-006': ('Fail', 'http:// ทั้ง app-stg / api-stg / admin-stg → 301 ไป https ถูกต้อง แต่ TLS 1.0 และ 1.1 ยัง handshake ได้ทั้ง 3 โดเมน (openssl s_client -tls1 / -tls1_1); TLS 1.3 ไม่รองรับ', 'BUG-OCR-60',
                   'TLS 1.0/1.1 คือการเข้ารหัส https รุ่นเก่าที่มีช่องโหว่และเลิกใช้แล้ว (RFC 8996) ควรเหลือแค่ 1.2/1.3. '
                   'ลองจับมือ TLS อย่างเดียวกับ app.arincare.com (production) ก็รับ TLS 1.0/1.1 เช่นกัน — รายละเอียด/วิธีแก้ดู BUG-OCR-60'),
}.items()})
# ── 24/11: ซิงก์เคส Fail ที่บั๊กรีเทสแล้วว่า Fixed (ผลรีเทสระบุเคส/อาการเดียวกัน) ──
_FX = 'ซิงก์จากผลรีเทสบั๊ก (ชีต Bugs)'
R.update({k: (*v, _FX, d) for k, (*v, d) in {
    'TC-UPL-038': ('Pass', 'รีเทส 20/11: JPG อัปโหลดตรง API → READY 10 วินาที (DOC-20261120-004) ตรง golden', 'BUG-OCR-35', '2026-11-20'),
    'TC-UPL-039': ('Pass', 'รีเทส 20/11: JPG มี EXIF หมุน 90° → READY (DOC-20261120-007) ตรง golden', 'BUG-OCR-35', '2026-11-20'),
    'TC-ITM-020': ('Pass', 'รีเทส 20/11: จับคู่ PCO11076 → dropdown เหลือหน่วยของสินค้า (ขวด) ไม่ใช่ 62 หน่วย; หน่วยในใบ (แพค) ไม่มีในสินค้า → ไม่เลือกให้ แถวขึ้น "ต้องเลือกหน่วย"; '
                   'การ์ดจับคู่แสดงหน่วย/ราคาจริง (BUG-OCR-40)', 'BUG-OCR-15, BUG-OCR-40', '2026-11-20'),
    'TC-USB-002': ('Pass', 'รีเทส 11/11: ข้อความบอกสาเหตุครบ — 25MB → "ขนาดไฟล์เกินกำหนด (สูงสุดไม่เกิน 10 MB ต่อไฟล์)", PDF รหัสผ่าน/ไฟล์เสียบอกชัด, ภาพขาว → "ไม่สามารถประมวลผลเอกสารได้ กรุณาตรวจสอบความชัดเจนของไฟล์…", '
                   'แก้เอกสาร COMPLETED → "เอกสารนี้สร้างใบรับสินค้าแล้ว ไม่สามารถแก้ไขหรือสร้างซ้ำได้"', 'BUG-OCR-27', '2026-11-11'),
    'TC-PTN-001': ('Pass', 'รีเทส 11/11: ชื่อผู้จำหน่ายที่ OCR อ่านไม่มีชื่อการค้า "พัฒนาเภสัช" นำหน้าแล้ว', 'BUG-OCR-29', '2026-11-11'),
    'TC-PTN-002': ('Pass', 'รีเทส 11/11: ชื่อไม่มีชื่อการค้านำหน้า + ดึงเลขอ้างอิง ORN25103442 ได้', 'BUG-OCR-29', '2026-11-11'),
    'TC-SMS-001': ('Pass', 'รีเทส 11/11: ชื่อสมศักดิ์ไม่มี "(สำนักงานใหญ่)" ต่อท้าย ที่อยู่ไม่มีเบอร์โทร Tax ID ถูก', 'BUG-OCR-29', '2026-11-11'),
    'TC-WTH-012': ('Pass', 'รีเทส 16/11: อ่านโหมด VAT คงที่ — วุฒิ INCLUDE ตรงทุกครั้ง (DOC-20261116-001…006: DKSH/Zuellig EXCLUDE, PTN/วุฒิ/สมศักดิ์ INCLUDE)', 'BUG-OCR-26', '2026-11-16'),
}.items()})
# ── 24/11 รีเทสเคส Fail ที่บั๊กแก้แล้วแต่ยังไม่มีผลของเคสนั้น (upload.spec PTN/WTH + multipage, supplier-gr DKSH/PTN/WTH, verify-gr GRC-012) ──
_UNIT = ('ระบบไม่เปลี่ยนหน่วยเงียบ ๆ แล้ว (BUG-OCR-22): สินค้าในร้านไม่มีหน่วยตามเอกสาร → แถวขึ้น "ต้องเลือกหน่วย" ผู้ใช้เลือกเอง และ GR บันทึกหน่วยที่เลือก '
         '(สคริปต์เลือกหน่วยแรกของสินค้า). TC คาดหวังหน่วยตามเอกสาร — รอ PO ยืนยันว่ายอมรับพฤติกรรมใหม่ หรือปรับ expected / เพิ่มหน่วยให้สินค้า')
R.update({k: (*v, '2026-11-24') for k, v in {
    'TC-WTH-001': ('Pass', 'รีเทส 24/11 DOC-20261124-010 (1 หน้า) / -011 (2 หน้า): ชื่อ OCR "บริษัท วุฒิ อินเตอร์ดรักส์ 2010 จำกัด" ไม่มีชื่ออังกฤษและ "(สำนักงานใหญ่)" ต่อท้ายแล้ว; '
                   'resolve ด้วย "ใช้ค่าจาก OCR" → พบใน master', 'BUG-OCR-29',
                   'golden สะกด "ดรักซ์" แต่ตัวพิมพ์ในเอกสารจริงเป็น "ดรักส์" ตรงกับ OCR — ควรแก้ชีต SUP-วุฒิ / golden.json'),
    'TC-WTH-002': ('Fail', 'รีเทส 24/11: ชื่อ / Tax ID 0105553062682 / เลขที่ INV251200906 / วันที่ 2025-12-10 / PO ORD251200916 ตรง; ที่อยู่ "(ผู้ใหญ่ม่วน)" ยังอ่านเป็น '
                   '"(ผู้ใหญ่เจวน)" (2 หน้า) และ "(มู่ใหญ่/วน)" (1 หน้า) — ไม่คงที่', 'BUG-OCR-61', 'ส่วนชื่อที่เคยผิด (BUG-OCR-29) แก้แล้ว'),
    'TC-DKSH-005': ('Blocked', 'รีเทส 24/11 GR2600160 (DOC-20261124-007): ผู้จำหน่าย / เลขใบกำกับ / วันที่ / ราคา / Lot / EXP / VAT / ยอดสุทธิ ตรง golden; หน่วย ขวด ≠ แพค ในเอกสาร', 'BUG-OCR-22', _UNIT),
    'TC-WTH-005': ('Blocked', 'รีเทส 24/11 GR2600162 (DOC-20261124-011 2 หน้า 24 รายการ): VAT / ยอดสุทธิ / Include ตรง; หน่วยไม่ตรงเอกสารหลายบรรทัด (เช่น BX ≠ กล่อง, กป ≠ กระปุก, กล่อง ≠ ไหล) '
                   'เพราะเป็นหน่วยที่สินค้าในร้านมี', 'BUG-OCR-22', _UNIT),
    'TC-GRC-012': ('Blocked', 'รีเทส 24/11 GR2600160: ผู้จัดจำหน่าย / เลขใบกำกับ / ยอดก่อน VAT / VAT / ยอดรวม / vat_excluded / วันที่ ตรง; หน่วย ขวด ≠ แพค', 'BUG-OCR-22', _UNIT),
    'TC-PTN-005': ('Blocked', 'รีเทส 24/11 GR2600161 (DOC-20261124-009): โหมด VAT ถูกแล้ว (vat_included — เดิมอ่านเป็น Exclude, BUG-OCR-26 แก้แล้ว); VAT 266.57 / สุทธิ 4,074.73 '
                   '= golden ลบค่าขนส่ง ฿110 ที่เลือก "ไม่นำเข้า"; หน่วย ขวด ≠ กป 1 บรรทัด', 'BUG-OCR-22, BUG-OCR-26', _UNIT),
}.items()})
# ── 25/11 รีเทสเคส Fail หลัง dev แจ้งแก้ ──
R.update({k: (*v, '2026-11-25') for k, v in {
    'TC-WTH-002': ('Fail', 'รีเทส 25/11 ผ่านหน้าเว็บ (หลังแก้ BUG-OCR-62) DOC-20261125-003: ชื่อ "บริษัท วุฒิ อินเตอร์ดรักส์ 2010 จำกัด" / Tax ID 0105553062682 / เลขที่ INV251200906 ตรง; '
                   'ที่อยู่ "(ผู้ใหญ่ม่วน)" อ่านเป็น "(ยูเจริญ/วาน)". ส่วนอัป JPG ผ่าน API (DOC-20261125-002) อ่านถูก → ผลยังไม่คงที่', 'BUG-OCR-61',
                   'สคริปต์ fail ที่ชื่อด้วยเพราะ golden สะกด "ดรักซ์" (เอกสารจริง "ดรักส์") — ไม่ใช่บั๊ก ควรแก้ golden.json / ชีต SUP-วุฒิ'),
    'TC-SEC-006': ('Fail', 'รีเทส 25/11: openssl s_client -tls1 / -tls1_1 ยังจับมือสำเร็จ (ECDHE-RSA-AES256-SHA) ทั้ง app-stg / api-stg / admin-stg และ app.arincare.com (production)', 'BUG-OCR-60',
                   'ยังไม่แก้ — ต้องปิด TLS 1.0/1.1 ที่ load balancer / web server (ดู BUG-OCR-60)'),
    'TC-UPL-007': ('Pass', 'รีเทส 25/11 หลังแก้ BUG-OCR-62: อัปโหลด IMG_5171.HEIC (วุฒิ) และ IMG_5053.HEIC (DKSH) ผ่านหน้าเว็บ → 200 PROCESSING หัก 1 เครดิต → READY '
                   '(DOC-20261125-003 ใน 21 วินาที, DOC-20261125-004 ใน 5 วินาที)', 'BUG-OCR-62', 'ก่อนแก้ (เช้า 25/11) ได้ 422 "ไฟล์รูปภาพ WebP เสียหาย…" ทุกไฟล์'),
}.items()})
# ── 26/11 รีเทส BUG-OCR-61 หลัง dev แจ้งแก้ (อัปผ่านหน้าเว็บ วุฒิ 6 ใบ DOC-20261126-001…006) ──
R['TC-WTH-002'] = ('Fail', 'รีเทส 26/11 ผ่านหน้าเว็บ วุฒิ 6 ใบ (IMG_5162/5167/5174/5179/5183/5187 → DOC-20261126-001…006): ชื่อ "บริษัท วุฒิ อินเตอร์ดรักส์ 2010 จำกัด" ถูก 6/6, '
                   'Tax ID 0105553062682 และเลขที่เอกสารถูก 6/6, จับคู่ผู้จำหน่าย SUP00011 "ตรงกัน" 6/6; ที่อยู่ "(ผู้ใหญ่ม่วน)" ถูก 1/6 — ที่เหลือเพี้ยน 1 ตัวอักษร '
                   '"(ผู้ใหญ่ม้วน)" 3 ใบ, "(ผู้ใหญ่น่วม)" 2 ใบ', 'BUG-OCR-61, BUG-OCR-63',
                   'BUG-OCR-61 แก้แล้ว (ชื่อ/จับคู่ผู้จำหน่าย) เหลือที่อยู่เพี้ยนเล็กน้อย → แยกเป็น BUG-OCR-63 (Low)', '2026-11-26')
# 30/11 แทนผล 26/11 — ค่าคาดหวัง "(ผู้ใหญ่ม่วน)" ที่ใช้ 25–26/11 ผิด
R['TC-WTH-002'] = ('Pass', 'รีเทส 30/11 ผ่านหน้าเว็บ วุฒิ 6 ใบ (IMG_5162/5167/5174/5179/5183/5187 → DOC-20261130-001…006, รูปที่ส่งเป็น WebP 3024×4032 ~3.2 MB, โมเดล gemini-4-hydrogen): '
                   'ชื่อ "บริษัท วุฒิ อินเตอร์ดรักส์ 2010 จำกัด" / Tax ID 0105553062682 / เลขที่เอกสาร / ที่อยู่ "251 ซอยสายไหม 6 (ผู้ใหญ่ม้วน) …" ถูก 6/6 และจับคู่ผู้จำหน่าย SUP00011 ได้ 6/6',
                   'BUG-OCR-61, BUG-OCR-63', 'แก้ค่าคาดหวัง 30/11: เอกสารพิมพ์ "(ผู้ใหญ่ม้วน)" ไม้โท (ตรวจภาพเต็มแล้ว) — golden เดิม "(ผู้ใหญ่ม่วน)" และ "ดรักซ์" สะกดผิด แก้ใน test-data/ocr-gr/golden.json แล้ว', '2026-11-30')
# ── 30/11 23:59 → 1/12 00:01 เคสข้ามเดือนจริง (ocr-gr-month-rollover.spec.ts, ร้าน A) — หลักฐาน results/ocr-gr/rollover/log.jsonl ──
_GEM402 = 'Gemini API ตอบ HTTP 402 RESOURCE_EXHAUSTED "prepayment credits are depleted" (AI Run 260–262) ทุกใบ FAILED ใน 1–7 วินาที'
R.update({k: (*v, '2026-12-01') for k, v in {
    'TC-UPL-027': ('Pass', 'อัป 2026-11-30 23:59:00 → DOC-20261130-007; อัป 2026-12-01 00:01:00 → DOC-20261201-001 (running number เริ่มใหม่ตามวันที่ไทย). '
                   f'ทั้งสองใบ FAILED เพราะ {_GEM402} — ไม่กระทบการออกเลขเอกสาร', None, None),
    'TC-CRD-010': ('Pass', 'snapshot /credits ทุก 10 วิ: 23:59:50 ฟรี 0/5 (used 5) wallet 241 billing_month 2026-11 → 00:00:01 ฟรี 5/5 (used 0) wallet 241 billing_month 2026-12 '
                   '(รีเซ็ตตรงเที่ยงคืน ไม่ยกยอดค้าง wallet ไม่เปลี่ยน); อัป 00:01 หักจากถังฟรีเดือนใหม่ (credit_source FREE) → 4/5', None, None),
    'TC-CRD-011': ('Blocked', f'อัปภาพขาว 23:59:45 → DOC-20261130-008 FAILED 23:59:46 ก่อนเที่ยงคืน เพราะ {_GEM402} — ไม่เกิดกรณี "Failed ในรอบใหม่" ตามเงื่อนไขเคส. '
                   'ที่เห็นได้: ใบที่หัก wallet (DOC-20261130-007/008) คืนเข้า wallet, ใบเดือนใหม่ (DOC-20261201-001) หัก FREE คืน FREE → จบ ฟรี 5/5 wallet 241 เท่าก่อนเทส',
                   None, 'รันซ้ำได้ครั้งหน้าคือ 31/12 23:59 (หลังเติมเครดิต Gemini บน staging)'),
}.items()})
# ── 2/12 TC ใหม่: หลังสร้าง GR กดเข้าหน้าใบรับสินค้าเดิมแล้วเทียบกับเอกสาร OCR (ต่อท้าย E2E-003; spec ocr-gr-e2e-multiuser + E2E-001 ใน supplier-gr) ──
GRC_NEW = [
    ('TC-GRC-022', 'High', 'Positive', 'เอกสาร READY ร้าน A (วุฒิ 15 รายการ) ผ่านขั้นจับคู่ + เลือกหน่วย + ใส่หมายเหตุใบรับ/บันทึกภายใน',
     '1. ยืนยันและสร้างใบรับสินค้า\n2. กลับหน้ารายการ OCR กรอง "เสร็จสมบูรณ์" แล้วกดเลข GR ของเอกสาร\n3. หน้าใบรับสินค้าเดิม: ดูแท็บข้อมูลทั่วไป + กล่องสรุปยอดชำระ\n4. แท็บรายการสินค้า: ดูการ์ดทุกบรรทัด',
     'ลิงก์เปิด /companies/goods-receipts/{id} ของ GR ที่สร้าง; เลขใบกำกับ วันที่ วิธีคิดภาษี อัตรา VAT หมายเหตุใบรับ ส่วนลดท้ายบิล VAT ยอดชำระ ตรงกับหน้าตรวจสอบ OCR; '
     'จำนวนบรรทัดเท่ากัน (ไม่นับแถวไม่นำเข้า) และทุกบรรทัด ชื่อสินค้า จำนวน แถม หน่วย ราคา/หน่วย ส่วนลด ราคารวม Lot MFG EXP ตรงกัน; บันทึกภายในไม่ไปอยู่บน GR',
     'Pass', 'DOC-20261130-003 → GR2600165 (ผู้ใช้ Y สร้าง): หัวใบ + VAT 2,699.12 + ยอดชำระ 41,258.00 + 15 บรรทัดตรงทั้งหมด; หมายเหตุใบรับ "E2E-003: หมายเหตุใบรับโดย Y" อยู่บน GR, '
     'บันทึกภายในของ X ไม่หลุด. ตรวจย้อนหลังแบบอ่านอย่างเดียวกับ GR เดิม 7 ใบ (GR2600141–164) ตรงทั้งหมด', None,
     'VAT/ยอดเทียบกับค่าที่หน้าตรวจสอบแสดง (คำนวณจากรายการ) — field tax_amount ใน API เก็บค่าที่ OCR อ่าน จึงต่างจากจอเมื่อมีแถวไม่นำเข้า/แก้รายการ (GR2600161, GR2600142)'),
]
for tc, pri, typ, data, steps, exp, st, act, bug, note in GRC_NEW:
    R[tc] = (st, act, bug, note, '2026-12-02')

wb = openpyxl.load_workbook(SRC)
# ── 30/11: golden วุฒิสะกดผิด 2 จุด (ตรวจภาพเต็ม IMG_5179 แล้ว: เอกสารพิมพ์ "อินเตอร์ดรักส์" และ "(ผู้ใหญ่ม้วน)" ไม้โท) → แก้ในไฟล์ผลลัพธ์ ไม่แตะ v0.2 ──
_GOLDEN_FIX = (('อินเตอร์ดรักซ์', 'อินเตอร์ดรักส์'), ('ผู้ใหญ่ม่วน', 'ผู้ใหญ่ม้วน'))
for _sh, _cols in (('SUP-วุฒิ', None), ('OCR Accuracy Log', None), ('Test Cases', ('F', 'H'))):
    for _row in wb[_sh].iter_rows():
        for _c in _row:
            if isinstance(_c.value, str) and (_cols is None or _c.column_letter in _cols):
                for _a, _b in _GOLDEN_FIX:
                    _c.value = _c.value.replace(_a, _b)
ws = wb['Test Cases']
hdr = {c.value: c.column for c in ws[1]}
col = lambda name: hdr[name]


def insert_tcs(ws, after, rows, same_module=False):
    """แทรก TC ใหม่ต่อจาก `after` (คัดลอกสไตล์แถวนั้น) แล้วขยายช่วง $2:$N ในสูตรทุกชีต / validation / conditional format"""
    ids = [r[0].value for r in ws.iter_rows(min_row=2)]
    at = ids.index(after) + 3
    old_last, n = ws.max_row, len(rows)
    ws.insert_rows(at, n)
    for i, (tc, pri, typ, data, steps, exp, *_) in enumerate(rows):
        r = at + i
        vals = {'TC-ID': tc, 'Module': '3.1 Document Upload', 'Req ID': 'FR-003', 'Priority': pri, 'Type': typ,
                'Prerequisites': _pre, 'Test Data': data, 'Steps': steps, 'Expected Result': exp}
        if same_module:  # ใช้ Module / Req ID / Prerequisites ของแถว `after`
            vals.update({k: ws.cell(at - 1, hdr[k]).value for k in ('Module', 'Req ID', 'Prerequisites')})
        for c in range(1, ws.max_column + 1):
            ws.cell(r, c)._style = ws.cell(at - 1, c)._style
        for k, v in vals.items():
            ws.cell(r, hdr[k]).value = v
        ws.row_dimensions[r].height = ws.row_dimensions[at - 1].height
    new_last = old_last + n
    for sh in wb.worksheets:
        for row in sh.iter_rows():
            for c in row:
                if isinstance(c.value, str) and c.value.startswith('=') and f'${old_last}' in c.value:
                    c.value = c.value.replace(f'${old_last}', f'${new_last}')
    for dv in ws.data_validations.dataValidation:
        dv.sqref = openpyxl.worksheet.cell_range.MultiCellRange(str(dv.sqref).replace(str(old_last), str(new_last)))
    cf = ws.conditional_formatting
    rules = [(str(k.sqref).replace(str(old_last), str(new_last)), k.rules) for k in cf]
    ws.conditional_formatting = openpyxl.formatting.formatting.ConditionalFormattingList()
    for rng, rs in rules:
        for rule in rs:
            ws.conditional_formatting.add(rng, rule)


insert_tcs(ws, 'TC-UPL-036', NEW_TCS)
insert_tcs(ws, 'TC-GRC-021', GRC_NEW, same_module=True)
counts = {}
for row in ws.iter_rows(min_row=2):
    tc = row[0].value
    if not tc:
        continue
    res = R.get(tc)
    if res is None and BLOCKED_PREFIX and (tc in BLOCKED_IDS or (tc.startswith(BLOCKED_PREFIX) and tc != 'TC-GRC-021')):
        res = ('Blocked', None, 'BUG-OCR-01', BLOCK_NOTE)
    if res is None:
        continue
    status, actual, bug, note = res[:4]
    date = res[4] if len(res) > 4 else DATE
    r = row[0].row
    ws.cell(r, col('Status')).value = status
    if actual:
        ws.cell(r, col('Actual Result')).value = actual
    if bug:
        ws.cell(r, col('Bug ID')).value = bug
    if status != 'Blocked':
        ws.cell(r, col('Tester')).value = TESTER
        ws.cell(r, col('Test Date')).value = date
    if note:
        old = ws.cell(r, col('Notes')).value
        ws.cell(r, col('Notes')).value = f'{old}\n{note}' if old else note
    counts[status] = counts.get(status, 0) + 1

# ── ชีตผลเทสนอก SRS (README ระบุซื้อเครดิต/หลังบ้านเป็นนอกขอบเขต) ──
def extra_sheet(name, title, rows, date=DATE):
    sh = wb.create_sheet(name, index=wb.sheetnames.index('Traceability'))
    cols = ['TC-ID', 'หัวข้อ', 'Priority', 'Type', 'Expected Result', 'Actual Result', 'Status', 'Bug ID', 'Tester', 'Test Date']
    sh.append([title])
    sh.append(cols)
    for tc, t, pri, typ, exp, st, act, bug, *d in rows:
        ran = st not in ('Blocked', 'Not Run')
        sh.append([tc, t, pri, typ, exp, act, st, bug, TESTER if ran else None, (d[0] if d else date) if ran else None])
    for i in range(1, len(cols) + 1):
        style_like(sh.cell(2, i), ws.cell(1, i if i <= 5 else i + 4))
    sh['A1'].font = Font(bold=True, size=12)
    for w, letter in zip([13, 38, 9, 11, 50, 50, 10, 12, 22, 12], 'ABCDEFGHIJ'):
        sh.column_dimensions[letter].width = w
    for row in sh.iter_rows(min_row=3):
        for c in row:
            c.alignment = Alignment(wrap_text=True, vertical='top')
    sh.freeze_panes = 'B3'
    # สี Status / Priority และ dropdown เหมือนชีต Test Cases
    last = sh.max_row
    for cf in ws.conditional_formatting:
        col_letter = {'K': 'G', 'D': 'C'}.get(str(cf.sqref)[0])
        for rule in cf.rules if col_letter else ():
            sh.conditional_formatting.add(f'{col_letter}3:{col_letter}{last}', copy(rule))
    for dv in ws.data_validations.dataValidation:
        if str(dv.sqref).startswith('K'):
            nd = copy(dv)
            nd.sqref = openpyxl.worksheet.cell_range.MultiCellRange(f'G3:G{last}')
            sh.add_data_validation(nd)
    return sh


# ── รอบ 2026-11-24: PKG-010..012 รันแล้ว 20/11 (รีเทส BUG-OCR-07) + เคสใช้งานจริง/Security TC-PKG-013..052 ──
# spec: tests/ocr-gr/ocr-gr-credit-purchase-edge.spec.ts (OCR_PURCHASE=1) · ผลดิบ results/ocr-gr/pkg-edge/results.jsonl
RUN_1124 = '2026-11-24'
RUN_1125 = '2026-11-25'
RUN_1126 = '2026-11-26'
RUN_1130 = '2026-11-30'
_PKG_1120 = {
    'TC-PKG-010': 'รัน 20/11: กด "ชำระเงิน" แบบ QR → OCR-ORD-20261120-EA1AEE PENDING เครดิตไม่เพิ่ม',
    'TC-PKG-011': 'รัน 20/11: โอนเงินไม่แนบสลิป → OCR-ORD-20261120-E01962 PENDING เครดิตไม่เพิ่ม',
    'TC-PKG-012': 'รัน 20/11: ส่ง instant_credit=1 เอง → order PENDING เครดิตไม่เพิ่ม',
}
PKG = [p[:5] + ('Pass', _PKG_1120[p[0]], 'BUG-OCR-07', '2026-11-20') if p[0] in _PKG_1120 else p for p in PKG]
_SA = 'Blocked', 'บัญชีทดสอบทั้ง 2 บัญชีเป็น SUPER_ADMINISTRATOR เข้าได้ทุกร้านตามสิทธิ์ — ต้องใช้บัญชีร้านทั่วไป (ร่วมกับ BUG-OCR-09)', None
_PAY = 'Not Run', 'ต้องมีวิธียืนยันการชำระเงินบน staging (webhook/สแกนจ่ายจริง) — รอ dev', None
_SLIP = 'Not Run', 'API order มี has_slip / slip_url แต่ยังไม่ได้ทดสอบการแนบสลิป (การแนบอาจเปลี่ยนสถานะ order จริง) — รอยืนยัน', None
_B = 'Not Run', 'ต้องใช้เครดิตใกล้ 0 — ร้าน A เหลือ 101 (ไม่มีฟรี), ร้าน B มีฟรี 3; ต้องขออนุมัติใช้เครดิตร้าน B', None
PKG += [(tc, t, pri, typ, exp, *res, RUN_1124) for tc, t, pri, typ, exp, res in [
    ('TC-PKG-013', 'ดับเบิลคลิกปุ่ม "ชำระเงิน"', 'High', 'Edge', 'ส่งคำขอครั้งเดียว ได้ order 1 รายการ', ('Pass', 'ส่ง POST 1 ครั้ง ได้ order 1 รายการ', None)),
    ('TC-PKG-014', 'สั่งซื้อพร้อมกัน 2 คำขอ (2 แท็บ)', 'Medium', 'Edge', 'ไม่สร้าง order ซ้ำโดยไม่ตั้งใจ', ('Fail', 'HTTP 200/200 ได้ order PENDING 2 รายการแพ็กเกจเดียวกัน', 'BUG-OCR-49')),
    ('TC-PKG-015', 'จ่ายแล้วกด back / refresh', 'High', 'Edge', 'ไม่สร้าง order ใหม่ ไม่เติมเครดิตซ้ำ', _PAY),
    ('TC-PKG-016', 'Callback ยืนยันการชำระมาซ้ำ 2 ครั้ง', 'High', 'Edge', 'เครดิตเพิ่มครั้งเดียว', _PAY),
    ('TC-PKG-017', 'สแกน QR เก่าที่หมดอายุแล้วจ่าย', 'High', 'Edge', 'ปฏิเสธ หรือมีทางตามเงินคืน', _PAY),
    ('TC-PKG-018', 'จ่ายตอน order ถูกยกเลิก/หมดอายุ', 'High', 'Edge', 'เงินไม่หาย สถานะไม่ค้าง', _PAY),
    ('TC-PKG-019', 'โอนเงินไม่ตรงยอด (ลืม VAT / ปัดเศษ)', 'High', 'Edge', 'ไม่เติมเครดิตเต็มจำนวน', _PAY),
    ('TC-PKG-020', 'ใช้สลิปเดิมกับ order ที่สอง', 'High', 'Security', 'ระบบปฏิเสธ', _PAY),
    ('TC-PKG-021', 'แอดมินแก้ราคาแพ็กเกจระหว่างลูกค้าเปิด modal ค้าง', 'Medium', 'Edge', 'ไม่คิดราคาเก่าเงียบ ๆ',
     ('Not Run', 'ต้องแก้ราคาแพ็กเกจจริง ซึ่งกระทบทุกร้านบน staging — รอยืนยัน', None)),
    ('TC-PKG-022', 'ผู้ใช้ 2 คนในร้านเดียวกันซื้อพร้อมกัน', 'Medium', 'Edge', 'ทั้งคู่เห็น order ของกันและกัน', ('Pass', 'ผู้ใช้ 1 และผู้ใช้ 2 เห็น order ใหม่ทั้ง 2 รายการ', None)),
    ('TC-PKG-023', 'ซื้อที่ร้าน A ไม่กระทบร้าน B (ผู้ใช้อยู่ 2 ร้าน)', 'High', 'Edge', 'order/เครดิตร้าน B ไม่เปลี่ยน', ('Pass', 'ร้าน B order 0→0, เครดิต 3→3', None)),
    ('TC-PKG-024', 'พนักงานไม่มีสิทธิ์เปิดหน้าซื้อ / เรียก API ซื้อ', 'High', 'Security', 'ถูกกันทั้ง UI และ API', _SA),
    ('TC-PKG-025', 'แก้ order_id ดู order ของร้านอื่น', 'High', 'Security', '403/404', _SA),
    ('TC-PKG-026', 'เครดิตเหลือ 1 แล้วอัปโหลด 2 ไฟล์พร้อมกัน', 'High', 'Edge', 'ไม่ติดลบ', _B),
    ('TC-PKG-027', 'เครดิตหมดกลางคัน → ซื้อ → กลับมาอัปโหลดต่อ', 'Medium', 'Edge', 'ยอดใหม่แสดงโดยไม่ต้อง login ใหม่', _PAY),
    ('TC-PKG-028', 'OCR ล้มเหลวตอนเครดิตเหลือ 0', 'High', 'Edge', 'คืนเครดิตถูกต้อง เข้าถูกถัง', _B),
    ('TC-PKG-029', 'มีทั้งเครดิตฟรีและที่ซื้อ → ตัดถังไหนก่อน', 'Medium', 'Edge', 'ตัดตามกติกาเสมอ', _B),
    ('TC-PKG-030', 'เปิด modal ค้างข้ามเที่ยงคืน/ข้ามเดือน', 'Low', 'Edge', 'เครดิตฟรีรีเซ็ตถูก ยอดไม่เพี้ยน', ('Not Run', 'ต้องรอข้ามเดือนจริง (ฝั่ง server) — ยังไม่ได้รัน', None)),
    ('TC-PKG-031', 'Session หมดอายุตอนกด "ชำระเงิน"', 'Medium', 'Edge', 'ไม่สร้าง order และแจ้งให้ login ใหม่',
     ('Fail', 'API 401 ไม่สร้าง order (ถูก) แต่หน้าจอเงียบ ไม่มีข้อความ modal ค้างเหมือนเดิม', 'BUG-OCR-50')),
    ('TC-PKG-032', 'มือถือ สลับไปแอปธนาคารแล้วกลับมา', 'Medium', 'Usability', 'หน้า QR ยังอยู่ สถานะอัปเดต', _PAY),
    ('TC-PKG-033', '[Security] แก้ price/total/vat/credit ใน request', 'Critical', 'Security', 'ใช้ราคาจาก server เท่านั้น',
     ('Pass', 'ส่ง price=1, total=1, credit=9999 → OCR-ORD-20261124-EE4907 ฿160.50 30 เครดิต', None)),
    ('TC-PKG-034', '[Security] Mass assignment status=PAID / credit / wallet', 'Critical', 'Security', 'ไม่สนใจ field เหล่านี้',
     ('Pass', 'order PENDING, paid_at ว่าง, wallet 101→101', None)),
    ('TC-PKG-035', '[Security] package_id ผิดรูปแบบ', 'High', 'Security', '4xx ไม่สร้าง order',
     ('Fail', '0/-1/abc/ค่าใหญ่/ว่าง → 404 ถูก แต่ "1.5" และ "1abc" → 200 สร้าง order Package S', 'BUG-OCR-48')),
    ('TC-PKG-036', '[Security] ซื้อแพ็กเกจที่ปิดขาย', 'High', 'Security', 'ถูกปฏิเสธ', ('Not Run', 'ไม่มีแพ็กเกจที่ปิดขายบน staging (S/M/L active ทั้งหมด)', None)),
    ('TC-PKG-037', '[Security] payment_type ปลอม (free/cash/wallet/admin/ว่าง)', 'Critical', 'Security', '4xx ไม่สร้าง order',
     ('Fail', 'ทั้ง 5 ค่า → 200 สร้าง order เก็บ payment_type ตามที่ส่ง (เช่น "free", "admin") สถานะ PENDING, wallet ไม่เพิ่ม', 'BUG-OCR-47')),
    ('TC-PKG-038', '[Security] ปลอม webhook ยืนยันการชำระ', 'Critical', 'Security', 'ไม่เติมเครดิต', _PAY),
    ('TC-PKG-039', '[Security] Replay webhook กับ order อื่น', 'Critical', 'Security', 'ถูกปฏิเสธ', _PAY),
    ('TC-PKG-040', '[Security] ใส่ company_id/store_id ร้านอื่นตอนซื้อ', 'High', 'Security', 'ไม่สร้าง order ให้ร้านนั้น', _SA),
    ('TC-PKG-041', '[Security] ดูประวัติเครดิต/QR ร้านอื่นด้วย ID', 'High', 'Security', '403/404', _SA),
    ('TC-PKG-042', '[Security] ไล่เลข order', 'High', 'Security', 'เปิดของคนอื่นไม่ได้', _SA),
    ('TC-PKG-043', '[Security] token ร้านเรียก API แอดมิน', 'Critical', 'Security', 'ถูกปฏิเสธ', _SA),
    ('TC-PKG-044', '[Security] token เดิมหลัง logout', 'High', 'Security', '401', ('Not Run', 'ไม่พบ endpoint logout ของ API (/v1/logout ตอบ 404/405) — ขอ endpoint จาก dev', None)),
    ('TC-PKG-045', '[Security] JWT ถูกแก้ (ลายเซ็นผิด / alg=none / แก้ sub / exp)', 'Critical', 'Security', '401 ทุกกรณี',
     ('Pass', 'ลายเซ็นผิด, alg=none, แก้ sub, exp ย้อนหลัง → 401 ทั้งหมด', None)),
    ('TC-PKG-046', '[Security] SQLi ในตัวกรองประวัติเครดิต', 'Critical', 'Security', 'ไม่มี 5xx / SQL error',
     ('Pass', "4 payload × 6 พารามิเตอร์ (page, per_page, type, sort, search, from_date) = 24 คำขอ ไม่มี 5xx/SQL error", None)),
    ('TC-PKG-047', '[Security] XSS ผ่าน field ข้อความ (note/remark/reference)', 'High', 'Security', 'ไม่เก็บ/แสดงเป็นข้อความ',
     ('Pass', 'payload ไม่ถูกเก็บใน order (API ไม่รับ field เหล่านี้)', None)),
    ('TC-PKG-048', '[Security] แนบสลิปเป็น SVG/HTML/ไฟล์ปลอม/ชื่อ ../', 'High', 'Security', 'ถูกปฏิเสธ', _SLIP),
    ('TC-PKG-049', '[Security] เปิด URL สลิปโดยไม่ login', 'High', 'Security', 'เข้าไม่ได้', _SLIP),
    ('TC-PKG-050', '[Security] Response ไม่รั่วข้อมูล', 'High', 'Security', 'ไม่มี stack trace / path / SQL / key',
     ('Pass', 'error และรายการ order ไม่มี stack trace, path, SQL หรือ key (หมายเหตุ: staging เปิด phpdebugbar — ต้องปิดบน production)', None)),
    ('TC-PKG-051', '[Security] CORS / Cache-Control', 'High', 'Security', 'ไม่สะท้อน Origin แปลก, ไม่ cache ข้อมูลส่วนตัว',
     ('Fail', 'Origin: https://evil.example → Access-Control-Allow-Origin สะท้อนกลับ + Allow-Credentials: true (ทั้ง /orders และ /packages); Cache-Control: no-cache', 'BUG-OCR-46')),
    ('TC-PKG-052', '[Security] สร้าง order ต่อเนื่อง (rate limit)', 'Medium', 'Security', 'มี rate limit / เพดาน order ค้าง',
     ('Fail', '5 ครั้งติด → 200 ทั้งหมด; order PENDING สะสม 24 รายการ ไม่มีเพดาน (ยิงเบา ๆ เท่านั้น)', 'BUG-OCR-49')),
]]
# รอบ 2 (24/11): จำลองการชำระด้วยแอดมิน (PUT /v3/admin/ocr-gr/credits/orders/{id}) + ร้าน B เครดิตใกล้ 0
_NOGW = 'Skip', 'staging ไม่มี payment gateway/webhook: QR = "PROMPTPAY|ARINCARE|<เลข order>|<ยอด>" (ไม่ใช่ EMV) แอดมินดูสลิปแล้วกดยืนยันเอง — เคสนี้ใช้ไม่ได้กับระบบปัจจุบัน', None
RES2 = {
    'TC-PKG-021': ('Fail', 'แพ็กเกจทดสอบราคา 10: ลูกค้าเปิด modal (ปุ่ม "ชำระเงิน ฿10.70") → แอดมินแก้เป็น 20 → กดชำระ → order OCR-ORD-20261124-59BAAF ยอด 21.40 แสดง QR ทันที ไม่มีคำเตือนว่าราคาเปลี่ยน (ไม่คิดราคาเก่า แต่ยอดไม่ตรงที่ลูกค้ายืนยัน); ยกเลิก order และปิดแพ็กเกจแล้ว', 'BUG-OCR-59'),
    'TC-PKG-015': ('Pass', 'order จ่ายแล้ว reload 2 ครั้ง + back/forward: ไม่มี order ใหม่ wallet ไม่เปลี่ยน', None),
    'TC-PKG-016': ('Pass', 'แอดมิน PUT status=PAID พร้อมกัน 2 + ซ้ำอีก 1 (200 ทั้งหมด) → wallet +30 ครั้งเดียว (131→161)', None),
    'TC-PKG-017': ('Fail', 'รอจริง 15:30 นาที (OCR-ORD-20261124-475A5B): timer เป็น 00:00 แต่ QR ยังแสดง ไม่มีข้อความหมดเวลา order ยัง PENDING; ปิดแล้วเปิดใหม่ timer เริ่ม 15:00 ใหม่', 'BUG-OCR-56'),
    'TC-PKG-018': ('Fail', 'OCR-ORD-20261124-B517A5: แอดมินยกเลิก (200) แล้วยืนยันชำระได้ (200) → สถานะ PAID, wallet 161→191; ฝั่งร้านซ่อนปุ่ม QR ถูกต้อง', 'BUG-OCR-51'),
    'TC-PKG-019': _NOGW,
    'TC-PKG-020': ('Fail', 'แนบสลิปไฟล์เดียวกันให้ OCR-ORD-20261124-9F2F9A และ -A5F3D1 ได้ทั้งคู่ ไม่มีเตือนซ้ำ (หน้าร้านไม่มีปุ่มแนบสลิป — แนบได้เฉพาะแอดมิน)', 'BUG-OCR-54'),
    'TC-PKG-026': ('Pass', 'ร้าน B เหลือ 1 → อัปโหลดพร้อมกัน 2: 200/422 → คงเหลือ 0 ไม่ติดลบ', None),
    'TC-PKG-027': ('Pass', 'ไม่ต้อง login ใหม่: reload แล้วเห็น 131 ถูกต้อง (แต่รอ 10 วิไม่อัปเดตเอง และปุ่ม "รีเฟรช" ไม่อัปเดตการ์ดเครดิต — ยังแสดง 101)', 'BUG-OCR-55'),
    'TC-PKG-028': ('Pass', 'ร้าน B อัปภาพขาว DOC-20261124-001 → FAILED "ไม่พบข้อมูลรายการสินค้า…" คืนเข้าถังฟรี (ฟรี 3→3, wallet 0→0)', None),
    'TC-PKG-029': ('Pass', 'ประวัติร้าน A เดือน 11: ตัด FREE 7 ครั้งก่อน แล้วจึงตัด PAID (wallet) — ไม่มี FREE หลังเริ่มตัด wallet', None),
    'TC-PKG-032': ('Fail', 'มือถือ 390px: เปิด QR → ซ่อนแอป → แอดมินยืนยันชำระ → กลับมา: QR ยังเปิดค้าง (timer นับต่อ) สถานะไม่อัปเดตจนกว่าจะปิด/รีเฟรช', 'BUG-OCR-55'),
    'TC-PKG-036': ('Pass', 'สร้างแพ็กเกจปิดขาย (id=4) ด้วยแอดมิน → ซื้อด้วย package_id=4 ได้ 404 ไม่สร้าง order; ลบแพ็กเกจทดสอบแล้ว', None),
    'TC-PKG-038': _NOGW, 'TC-PKG-039': _NOGW,
    'TC-PKG-044': ('Fail', 'token ที่หน้าเว็บใช้: ก่อน logout 200, หลัง /logout ยัง 200', 'BUG-OCR-53'),
    'TC-PKG-048': ('Pass', 'แอดมินแนบสลิป SVG / HTML / HTML นามสกุล .jpg / PHP → 422 ทั้งหมด ไม่บันทึก (input รับ jpg, png, webp)', None),
    'TC-PKG-049': ('Pass', 'slip_url ไม่ login → 404; presigned URL เปิดได้ 1,800 วินาที (ตามออกแบบของ S3 presigned)', None),
}
PKG = [p[:5] + RES2[p[0]] + (RUN_1124,) if p[0] in RES2 else p for p in PKG]
PKG += [
    ('TC-PKG-053', 'แอดมินยกเลิก order ที่จ่ายแล้ว', 'High', 'Edge', 'หักเครดิตคืนเท่าที่เติม', 'Pass',
     'ยกเลิก OCR-ORD-20261124-821AEC ที่ PAID → wallet 221→191 (-30)', None, RUN_1124),
    ('TC-PKG-054', 'แอดมินยกเลิก order ที่จ่ายแล้วหลังลูกค้าใช้เครดิตไปแล้ว', 'High', 'Edge', 'เครดิตไม่ติดลบ (ห้ามยกเลิก หรือหักเท่าที่เหลือ)', 'Fail',
     'ร้าน B: OCR-ORD-20261124-A8B1AC ยืนยันชำระ wallet 30 → ใช้ 1 → 29 → แอดมินยกเลิก (200) → wallet -1', 'BUG-OCR-52', RUN_1124),
]
# ── 25/11 รีเทส (ocr-gr-credit-purchase-edge.spec + admin-write.spec) — ระบบเปลี่ยน: เหลือช่องทางโอนเงิน + แนบสลิป, ไม่มี QR พร้อมเพย์ ──
_PKG_1125 = {
    'TC-PKG-014': ('Pass', 'รีเทส 25/11: ยิงซื้อ Package S พร้อมกัน 2 คำขอ → 200/200 แต่ได้ order เดียว (ครั้งที่สองคืน order เดิม "reused")', 'BUG-OCR-49'),
    'TC-PKG-018': ('Pass', 'รีเทส 25/11 OCR-ORD-20261125-F22A67: แอดมินยกเลิก (200) → ยืนยันชำระ 422, สถานะคง CANCELLED, wallet 208→208', 'BUG-OCR-51'),
    'TC-PKG-021': ('Pass', 'รีเทส 25/11: ลูกค้าเปิด modal (ปุ่ม "ชำระเงิน ฿10.70") → แอดมินแก้ราคา 10→20 → กดชำระ → 409 package_price_changed ไม่สร้าง order '
                   '(หน้าเว็บส่ง expected_price / expected_credit)', 'BUG-OCR-59'),
    'TC-PKG-031': ('Pass', 'รีเทส 25/11: API 401 ไม่สร้าง order และหน้าจอแจ้งเซสชันหมดอายุ', 'BUG-OCR-50'),
    'TC-PKG-035': ('Pass', 'รีเทส 25/11: package_id 0 / -1 / 1.5 / abc / 1abc / 99999999999999999999 / ว่าง → 422 ทั้งหมด ไม่สร้าง order', 'BUG-OCR-48'),
    'TC-PKG-037': ('Pass', 'รีเทส 25/11: payment_type free / cash / wallet / admin / ว่าง → 422 invalid_payment_type ไม่สร้าง order wallet ไม่เปลี่ยน; รับเฉพาะ transfer', 'BUG-OCR-47'),
    'TC-PKG-044': ('Fail', 'รีเทส 25/11: token ที่หน้าเว็บใช้ ก่อน logout 200, หลัง /logout ยัง 200 — ยังไม่แก้', 'BUG-OCR-53'),
    'TC-PKG-051': ('Fail', 'รีเทส 25/11: Origin: https://evil.example → Access-Control-Allow-Origin สะท้อนกลับ + Allow-Credentials: true (Cache-Control: no-cache) — ยังไม่แก้', 'BUG-OCR-46'),
    'TC-PKG-052': ('Pass', 'รีเทส 25/11: ซื้อต่อเนื่อง 5 ครั้ง → 200, 200, 200, 200 (คืน order เดิม) แล้ว 429 rate_limit_exceeded; order PENDING เพิ่มแค่ 1; '
                   'มีเพดาน order รอชำระ 5 รายการ (429 pending_order_limit_reached)', 'BUG-OCR-49'),
    'TC-PKG-054': ('Pass', 'รีเทส 25/11 ร้าน B: OCR-ORD-20261125-5B0DDA ยืนยันชำระ wallet 29 → ใช้ 1 → 28 → แอดมินยกเลิก 422 ไม่ให้ยกเลิก wallet คง 28', 'BUG-OCR-52'),
    'TC-PKG-017': ('Pass', 'รีเทส 25/11: ระบบถอด QR พร้อมเพย์ออกแล้ว — modal เหลือช่องทาง "โอนเงินผ่านบัญชีธนาคาร" อย่างเดียว, order OCR-ORD-20261125-051903 ไม่มีปุ่ม/รูป QR '
                   '(ไม่มีรูปจาก api.qrserver.com) ลูกค้าแนบสลิปเองได้ → ไม่มี QR ให้หมดอายุ', 'BUG-OCR-56'),
    'TC-PKG-020': ('Pass', 'รีเทส 25/11: แนบสลิปไฟล์เดียวกัน OCR-ORD-20261125-AD8C4A → 200, OCR-ORD-20261125-B33457 → 422 ปฏิเสธสลิปซ้ำ', 'BUG-OCR-54'),
    'TC-PKG-027': ('Pass', 'รีเทส 25/11: แอดมินยืนยัน OCR-ORD-20261125-48C7BC (wallet 238→268): รอ 10 วิ การ์ดยังแสดง 238 (ไม่อัปเดตเอง), กด "รีเฟรช" → 268, reload → 268', 'BUG-OCR-55'),
    'TC-PKG-032': ('Pass', 'รีเทส 25/11 มือถือ 390px (ช่องทางโอนเงิน ไม่มี QR แล้ว): เปิดหน้า order OCR-ORD-20261125-6C680D → ซ่อนแอป → แอดมินยืนยันชำระ → กลับมา การ์ดเครดิตอัปเดตเป็น 238', 'BUG-OCR-55'),
}
PKG = [(*p[:5], *_PKG_1125[p[0]], RUN_1125) if p[0] in _PKG_1125 else p for p in PKG]

wp = extra_sheet('Credit Purchase', 'ทดสอบหน้าซื้อเครดิต OCR (/companies/packages/gr-ocr) — นอกขอบเขต SRS v1.0; '
                 'spec: tests/ocr-gr/ocr-gr-credit-purchase.spec.ts', PKG)
_W = 'ยังไม่รัน — เขียนข้อมูลจริงบน staging รอยืนยันก่อน'
ADMIN_TABS = [  # spec: tests/ocr-gr/ocr-gr-admin-tabs.spec.ts (อ่านอย่างเดียว มี guard ดัก request เขียนข้อมูล)
    ('TC-ADM-001', 'ไม่ login เปิดแท็บ Orders/Credits/Packages/Documents/AI Runs', 'High', 'Security', 'redirect ไปหน้า login ทุกแท็บ', 'Pass', 'ทั้ง 5 แท็บ redirect /login', None),
    # Company Orders
    ('TC-AOR-001', 'Company Orders: ตารางคำสั่งซื้อ = API', 'High', 'Functional', 'เลขคำสั่งซื้อ บริษัท แพ็คเกจ เครดิต ยอดรวม ตรง /orders', 'Pass', '6 คำสั่งซื้อ ตรง API ทุกแถว', None),
    ('TC-AOR-002', 'Company Orders: กรองสถานะคำสั่งซื้อ', 'Medium', 'Functional', 'ส่ง status=… และแสดงเฉพาะสถานะนั้น', 'Pass', 'PENDING 2, SLIP_UPLOADED 0, PAID 4, CANCELLED 0, FAILED 0 — ไม่มีสถานะอื่นปน', None),
    ('TC-AOR-003', 'Company Orders: ค้นหาเลขคำสั่งซื้อ / ชื่อบริษัท', 'Medium', 'Functional', 'ได้เฉพาะคำสั่งซื้อ/บริษัทนั้น', 'Pass', 'ค้น OCR-ORD-… ได้ 1 รายการ; ค้นชื่อบริษัทได้เฉพาะบริษัทนั้น', None),
    ('TC-AOR-004', 'Company Orders: ดูรายละเอียดคำสั่งซื้อ', 'High', 'Functional', 'ข้อมูลตรง API, VAT = 7%, สุทธิ = ราคา + VAT', 'Pass', 'OCR-ORD-20261111-E495B8: 150.00 + 10.50 = 160.50 ตรง', None),
    ('TC-AOR-005', 'Company Orders: Modal เติมเครดิต คำนวณยอด (ไม่บันทึก)', 'High', 'Functional', 'เลือกแพ็คเกจ → เครดิต/ราคา/VAT/สุทธิ/เฉลี่ยถูก; กำหนดเองคำนวณใหม่', 'Pass',
     'Package S/M/L ตรง API; กำหนดเอง 45 เครดิต ฿199 → VAT 13.93 สุทธิ 212.93 เฉลี่ย 4.42', None),
    ('TC-AOR-006', 'Company Orders: Modal เติมเครดิตยังไม่เลือกบริษัท', 'Medium', 'Negative', 'ปุ่มยืนยัน disable', 'Pass', 'ปุ่ม "ยืนยันทำรายการ" disable จนกว่าจะเลือกบริษัท', None),
    ('TC-AOR-007', 'Company Orders: เติมเครดิตสถานะ "ชำระเงินแล้ว" → เครดิตเข้าทันที', 'High', 'Functional', 'คำสั่งซื้อ PAID, wallet ร้านเพิ่มตามเครดิต, ร้านเห็นในประวัติ', 'Not Run', _W, None),
    ('TC-AOR-008', 'Company Orders: สร้างคำสั่งซื้อ "รอการชำระเงิน" → แนบสลิปแทนลูกค้า → ยืนยันการชำระเงิน', 'High', 'Functional', 'เครดิตเข้าเมื่อยืนยันเท่านั้น สถานะเปลี่ยนตามลำดับ มีประวัติสถานะ', 'Not Run', _W, None),
    ('TC-AOR-009', 'Company Orders: ยกเลิกคำสั่งซื้อที่รอชำระ', 'Medium', 'Functional', 'สถานะ CANCELLED ไม่เติมเครดิต ยืนยันซ้ำไม่ได้', 'Not Run', _W, None),
    ('TC-AOR-010', 'Company Orders: เติมเครดิตค่าติดลบ / 0 / ราคาติดลบ', 'Medium', 'Negative', 'ถูกปฏิเสธ ไม่สร้างคำสั่งซื้อ', 'Not Run', _W + ' (ถ้าไม่มี validation จะสร้างคำสั่งซื้อจริง)', None),
    # Company Credits
    ('TC-ACR-001', 'Company Credits: ตารางเครดิตรายบริษัท = API', 'High', 'Functional', 'คงเหลือรวม = ฟรีคงเหลือ + ซื้อคงเหลือ; เอกสาร/Tokens ตรง', 'Pass', '5 บริษัท ตรง API และสูตรรวมถูกทุกแถว', None),
    ('TC-ACR-002', 'Company Credits: เครดิตร้านทดสอบ = ฝั่งร้าน', 'High', 'Integration', 'wallet / ฟรี / คงเหลือรวม / ซื้อรวม ตรง /credits ฝั่งร้าน', 'Pass', 'Watcharin TestTest ตรงทุกค่า', None),
    ('TC-ACR-003', 'Company Credits: ค้นหาบริษัท / กรองช่องทาง WEB-LINE', 'Medium', 'Functional', 'ส่ง upload_source และนับเฉพาะช่องทางนั้น', 'Pass', 'WEB 74 เอกสาร (LINE 0); LINE 0 เอกสาร — ยังไม่มีข้อมูล LINE ให้ทดสอบจริง', None),
    ('TC-ACR-004', 'Company Credits: Modal เครดิตฟรีเริ่มต้น / รายบริษัท แสดงค่าปัจจุบัน', 'Medium', 'Functional', 'ค่าในช่อง = ค่าปัจจุบัน (ไม่บันทึก)', 'Pass', 'เริ่มต้น 5, ร้านทดสอบ 5 ตรง', None),
    ('TC-ACR-005', 'Company Credits: ปรับเครดิตฟรีรายบริษัท → ร้านเห็นโควตาใหม่เดือนนี้ทันที', 'High', 'Functional', '/credits ฝั่งร้าน free_credit_limit เปลี่ยนตาม แล้วคืนค่าเดิม', 'Not Run', _W, None),
    ('TC-ACR-006', 'Company Credits: ตั้งค่าเครดิตฟรีเริ่มต้น → บริษัทที่ใช้ค่าเริ่มต้นเปลี่ยนตาม บริษัทที่ตั้งเองไม่เปลี่ยน', 'High', 'Functional', 'ตามคำอธิบายใน modal', 'Not Run', _W + ' (กระทบทุกบริษัทบน staging)', None),
    ('TC-ACR-007', 'Company Credits: เครดิตฟรีติดลบ / ทศนิยม / ว่าง', 'Medium', 'Negative', 'ถูกปฏิเสธพร้อมข้อความ', 'Not Run', _W, None),
    # Packages
    ('TC-APK-001', 'Packages: ตารางแพ็คเกจ = API', 'High', 'Functional', 'VAT 7%, ยอดรวม, เฉลี่ย/เครดิต, ขายไปแล้ว ถูก', 'Pass', 'S 30/฿150, M 100/฿450, L 250/฿990 คำนวณถูก', None),
    ('TC-APK-002', 'Packages: แพ็คเกจที่เปิดใช้งาน = ที่ร้านเห็น; ตัวกรองเฉพาะที่เปิดใช้งาน', 'High', 'Integration', 'ร้านเห็นเฉพาะแพ็คเกจ active ราคา/เครดิตตรง', 'Pass', 'ตรงกัน 3 แพ็คเกจ', None),
    ('TC-APK-003', 'Packages: Modal แก้ไข ค่าตั้งต้น/คำนวณ/ยกเลิก', 'Medium', 'Functional', 'ค่า = API, แก้ราคาคำนวณใหม่, ยกเลิกไม่บันทึก', 'Pass', 'แก้ราคา 300 → VAT 21.00 รวม 321.00; ยกเลิกแล้วราคาเดิม', None),
    ('TC-APK-004', 'Packages: เพิ่มแพ็คเกจใหม่ / ปิดใช้งาน → ร้านเห็น/ไม่เห็นทันที', 'High', 'Functional', 'หน้าซื้อเครดิตฝั่งร้านอัปเดตตาม', 'Not Run', _W + ' (ร้านอื่นบน staging จะเห็นแพ็คเกจทดสอบ)', None),
    ('TC-APK-005', 'Packages: ลบแพ็คเกจที่มีคำสั่งซื้อแล้ว', 'High', 'Negative', 'ไม่ให้ลบ หรือ soft delete โดยประวัติคำสั่งซื้อเดิมไม่เสีย', 'Not Run', _W, None),
    ('TC-APK-006', 'Packages: ชื่อว่าง / เครดิต 0 / ราคาติดลบ', 'Medium', 'Negative', 'ถูกปฏิเสธพร้อมข้อความ', 'Not Run', _W, None),
    # Documents
    ('TC-ADC-001', 'Documents: ตารางเอกสาร = API และฝั่งร้าน', 'High', 'Integration', 'สถานะ หน้า เครดิต ยอด OCR GR ตรงฝั่งร้าน', 'Pass', '50 เอกสารล่าสุด ตรงฝั่งร้านทุกใบ', None),
    ('TC-ADC-002', 'Documents: กรองสถานะ / ช่องทาง / ประเภทเครดิต / ล้างตัวกรอง', 'Medium', 'Functional', 'แสดงเฉพาะที่ตรงเงื่อนไข', 'Pass', 'COMPLETED 16, READY 35, FAILED 23, WEB 50, LINE 0, FREE 20, PAID 50; ล้างตัวกรองได้', None),
    ('TC-ADC-003', 'Documents: ค้นหา Doc ID / เลขที่เอกสาร', 'Medium', 'Functional', 'ได้เอกสารนั้น', 'Pass', 'ค้น ID และ DOC-… ได้เอกสารนั้น', None),
    ('TC-ADC-004', 'Documents: ดูรายละเอียดเอกสาร', 'High', 'Integration', 'เลขบิล ผู้จำหน่าย VAT จำนวนรายการ ตรงฝั่งร้าน; แท็บ AI Runs / Raw JSON', 'Pass', 'ตรงฝั่งร้าน', None),
    # AI Runs
    ('TC-AIR-001', 'AI Runs: ตาราง = API; Tokens รวม = Prompt + Output + Thinking', 'High', 'Functional', 'ทุกแถวและสรุปรวมบวกกันได้', 'Pass',
     'ทุก run ตรง; รวม 640,421 = 564,466 + 68,785 + thinking 7,170 → ส่วน Tokens ของ BUG-OCR-13 เกิดจากแดชบอร์ดไม่แสดง Thinking tokens', 'BUG-OCR-13'),
    ('TC-AIR-002', 'AI Runs: กรองขั้นตอน / Provider / สถานะ', 'Medium', 'Functional', 'แสดงเฉพาะที่ตรงเงื่อนไข', 'Pass', 'OCR 50, MATCH 34, gemini 50, claude 0, SUCCESS 50, ERROR 17, UNUSABLE 0', None),
    ('TC-AIR-003', 'AI Runs: ดูรายละเอียด AI Run', 'Medium', 'Functional', 'ขั้นตอน สถานะ Tokens เวลา เอกสาร model ตรง API', 'Pass', 'run 102 ตรง', None),
    ('TC-AIR-004', '[Security] AI Runs: error ต้องไม่มี API key / secret', 'Critical', 'Security', 'ไม่มี key ใน API และในตาราง', 'Fail', 'ERROR 17 run มี Gemini API key ใน error_message ทั้ง 17 และแสดงในตาราง', 'BUG-OCR-36'),
    ('TC-AIR-005', 'AI Runs: เอกสาร FAILED ทุกใบมี AI Run ผิดพลาดให้ตามสาเหตุ', 'Medium', 'Functional', 'ทุกเอกสาร FAILED มี run ERROR/UNUSABLE อ้างอิง', 'Pass', '15 ใบ มี run ERROR ครบ — ทั้งหมดเป็น Gemini 400 Bad Request', 'BUG-OCR-35'),
]
_AIR = {'TC-AIR-004': ('Pass', 'รีเทส 20/11: error_message ของ ERROR run ทั้ง 19 รายการแสดง key=[REDACTED] ทั้งใน API และตาราง AI Runs; ไม่พบ AIza… ใน 50 run ล่าสุด (ควรให้ dev ยืนยันว่า rotate key เดิมแล้ว)', 'BUG-OCR-36'),
        'TC-AIR-005': ('Pass', 'รีเทส 19/11: FAILED 16 ใบมี AI Run ครบ — ERROR = Gemini 400; ใบวางบิล/ใบเสนอราคา run SUCCESS แต่ไม่พบรายการสินค้า → FAILED พร้อมเหตุผล (ตามระบบ)', 'BUG-OCR-35')}
_ADM_1124 = {  # รันผ่าน API ด้วยบัญชีแอดมิน (เหมือนกดปุ่มในหน้า) ระหว่างเทสหน้าซื้อเครดิต 24/11
    'TC-AOR-008': ('Pass', 'ผ่าน API 24/11: order รอชำระ → แนบสลิปแทนลูกค้า (POST /orders/{id}/slip 200 → "รอตรวจสอบสลิป") → ยืนยันชำระ (PUT status=PAID) → wallet +30 ครั้งเดียว แม้กดซ้ำ/พร้อมกัน (TC-PKG-016/020/027)', None),
    'TC-AOR-009': ('Fail', 'ผ่าน API 24/11: ยกเลิก order รอชำระ → CANCELLED ไม่เติมเครดิต (ถูก) แต่ยืนยันชำระซ้ำหลังยกเลิกได้ → PAID +30 เครดิต (TC-PKG-018)', 'BUG-OCR-51'),
    'TC-ACR-005': ('Pass', 'ตั้งเครดิตฟรีร้าน B = 10 → หน้าร้าน B แสดง 5/10 ทันที ร้าน A ไม่เปลี่ยน; คืนค่า 5 แล้ว (TC-CRD-002)', None),
    'TC-ACR-007': ('Fail', 'UI กัน -1 / 1.5 / ว่าง; API: -1, "abc", ว่าง, null → 422 แต่ 1.5 → 200 ปัดเป็น 1 (TC-CRD-003)', 'BUG-OCR-57'),
    # ocr-gr-admin-write.spec.ts (OCR_ADMIN_WRITE=1) — ยิง API เดียวกับปุ่มในหน้าแอดมิน
    'TC-AOR-007': ('Pass', 'POST /orders status=PAID เครดิต 1 ร้าน A → 200 OCR-ORD-20261124-D24744 สถานะ PAID (เงินสด/แอดมิน), wallet 221→222 ทันที; ร้านเห็นใน API และตารางประวัติหน้าซื้อเครดิต', None),
    'TC-AOR-010': ('Fail', 'credit -5 / 0 / "abc", ราคา -100, ไม่มีบริษัท, PAID + credit -5 → 422 ถูกต้อง wallet ไม่เปลี่ยน; แต่ credit 1.5 → 200 สร้าง order credit 1 (ยกเลิกแล้ว)', 'BUG-OCR-58'),
    'TC-APK-004': ('Pass', 'สร้าง QA-PKG-50669 → API ร้านและหน้าซื้อเครดิตเห็นทันที; ปิดใช้งาน → หายจากทั้งสองทันที (ลบแพ็กเกจทดสอบแล้ว)', None),
    'TC-APK-005': ('Pass', 'แพ็กเกจที่มี order (OCR-ORD-20261124-71FA5B) → DELETE 422 ไม่ให้ลบ; order ยังอยู่ เครดิต/ยอด/ชื่อแพ็กเกจครบทั้งฝั่งร้านและแอดมิน. แพ็กเกจทดสอบที่ลบไม่ได้ถูกปิดใช้งานแทน (id 6, 10)', None),
    'TC-APK-006': ('Fail', 'ชื่อว่าง, credit 0 / -5 / "abc", ราคา -1 → 422 ถูกต้อง; credit 1.5 → 200 (ลบทิ้งแล้ว). ชื่อ <script> บันทึกได้เป็นข้อความ — ยังไม่ได้ตรวจการแสดงผล', 'BUG-OCR-58'),
}
_ADM_1125 = ('TC-AOR-009', 'TC-ACR-007', 'TC-AOR-010', 'TC-APK-006')
_ADM_1124.update({  # รีเทส 25/11
    'TC-AOR-009': ('Pass', 'รีเทส 25/11: ยกเลิก order รอชำระ → CANCELLED ไม่เติมเครดิต; ยืนยันชำระหลังยกเลิก → 422 สถานะคง CANCELLED wallet ไม่เปลี่ยน (TC-PKG-018)', 'BUG-OCR-51'),
    'TC-ACR-007': ('Pass', 'รีเทส 25/11: UI กัน -1 / 1.5 / ว่าง; API PUT free-quota 1.5 / "1.5" / 2.7 / -1 / abc / null → 422 ทั้งหมด limit คง 5', 'BUG-OCR-57'),
    'TC-AOR-010': ('Pass', 'รีเทส 25/11: credit -5 / 0 / 1.5 / "abc", ราคา -100, ไม่มีบริษัท, PAID + credit -5 → 422 ทั้งหมด wallet 210→210', 'BUG-OCR-58'),
    'TC-APK-006': ('Pass', 'รีเทส 25/11: ชื่อว่าง, credit 0 / -5 / 1.5 / "abc", ราคา -1 → 422 ทั้งหมด ไม่สร้างแพ็กเกจ; ชื่อ <script> บันทึกได้เป็นข้อความ', 'BUG-OCR-58'),
})
ADMIN_TABS = [(*r[:5], *_ADM_1124[r[0]]) if r[0] in _ADM_1124 else r for r in ADMIN_TABS]
ADMIN_ROWS = [(p[0], 'Dashboard: ' + p[1], *p[2:]) for p in DSH] + [((*r[:5], *_AIR[r[0]], RETEST_1119) if r[0] in _AIR else (*r, RUN_1125 if r[0] in _ADM_1125 else '2026-11-24') if r[0] in _ADM_1124 else (*r, RETEST_1116)) for r in ADMIN_TABS]
extra_sheet('Admin OCR GR', 'Admin › OCR GR (admin-stg.arincare.com/ocr-gr) ทุกแท็บ: Dashboard / Company Orders / Company Credits / Packages / Documents / AI Runs — ไม่มีใน SRS v1.0; '
            'spec: tests/ocr-gr/ocr-gr-admin-dashboard.spec.ts + ocr-gr-admin-tabs.spec.ts (อ่านอย่างเดียว; เคสเขียนข้อมูล = Not Run); ภาพหน้าจอจากรอบ 16/11', ADMIN_ROWS, RETEST_1116)
print('Admin OCR GR:', dict(__import__('collections').Counter(r[5] for r in ADMIN_ROWS)))

# ── รอบ 19/11: พฤติกรรมผู้ใช้จริงที่ SRS ไม่ได้เขียนไว้ — spec: tests/ocr-gr/ocr-gr-realworld.spec.ts ──
RW_DATE = '2026-11-19'
BUGS += [
    ('BUG-OCR-37', 'Medium', 'อัปใบลดหนี้ (Credit Note) → READY เหมือนใบส่งของ ไม่เตือนว่าเป็นเอกสารรับคืน และหักเครดิต',
     'ใบลดหนี้สังเคราะห์ CN6911-0042 (จำนวน -2/-1, ยอดสุทธิ -631.30) → DOC-20261119-001 READY หัก 1 เครดิต. หน้าตรวจสอบไม่บอกประเภทเอกสาร; '
     'มีเพียงช่องจำนวนขึ้น error "ระบุจำนวนเต็ม > 0" — ผู้ใช้แก้เป็น +2 แล้วสร้าง GR ได้ → สต๊อกเพิ่มแทนที่จะลด. '
     'เทียบกับใบวางบิล/ใบเสนอราคา ระบบตอบ FAILED คืนเครดิตถูกต้อง (DOC-20261119-002/003). แนะนำ: ให้ AI จำแนกประเภทเอกสาร แล้ว FAILED/เตือนเมื่อเป็นใบลดหนี้', 'TC-RWU-007'),
    ('BUG-OCR-38', 'Medium', 'รูปเดียวมีใบส่งของ 2 ใบ → รวมเป็นเอกสารเดียว (เลขที่ "IV6911-0501, IV6911-0502") และหัก 2 เครดิตจากรูปเดียว',
     'ใบส่งของสังเคราะห์ 2 ใบวางคู่กันในภาพเดียว → DOC-20261119-004 READY: doc_no = "IV6911-0501, IV6911-0502", 4 รายการจาก 2 ใบปนกัน, ยอดสุทธิ 4,785.04 (ไม่ตรงใบไหน), '
     'เครดิต 127 → 125 (ไฟล์เดียว 1 หน้า แต่หัก 2). ไม่มีคำเตือนว่าพบหลายเอกสาร — ถ้าสร้าง GR จะได้ GR ใบเดียวที่เลขอ้างอิงผิด. แนะนำ: เตือนให้ถ่ายแยกทีละใบ / แยกเป็นเอกสาร 2 ใบ', 'TC-RWU-010'),
    ('BUG-OCR-39', 'Low', 'session หมดอายุระหว่างตรวจเอกสาร → กดบันทึกแล้วขึ้นแค่ "Unauthenticated." (อังกฤษ) ไม่พาไป login ใหม่',
     'จำลอง API ตอบ 401 ตอนกดบันทึกร่าง: toast "× Unauthenticated." ค้างอยู่หน้าเดิม ไม่บอกว่าต้องเข้าสู่ระบบใหม่ (ข้อมูลที่พิมพ์ไว้ยังอยู่ — ดี). '
     'แนะนำ: แสดง "เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่" และเปิด login ในแท็บใหม่/modal โดยไม่ทิ้งข้อมูลที่แก้', 'TC-RWU-012'),
]
for _b in ('BUG-OCR-37', 'BUG-OCR-38', 'BUG-OCR-39'):
    CONFIRM[_b] = '🆕 พบรอบ 19/11 (Real-world Usage)'
FOUND = {'BUG-OCR-35': RETEST_1116, 'BUG-OCR-36': RETEST_1116, 'BUG-OCR-37': RW_DATE, 'BUG-OCR-38': RW_DATE, 'BUG-OCR-39': RW_DATE}
_S, _P = 'สังเคราะห์ (HTML → webp)', 'ภาพ PTN IMG_5129 + ปรับแต่งด้วย canvas'
RW_ROWS = [  # (TC, หัวข้อ, Priority, Type, Expected, Status, Actual, Bug, Date)
    ('TC-RWU-001', 'อัปใบเดิมซ้ำ (ใบ DKSH 5344385081 ที่สร้าง GR ไปแล้ว)', 'High', 'Negative',
     'เตือนว่าเคยรับเป็น GR แล้ว และถามยืนยันก่อนสร้างซ้ำ', 'Pass',
     'แบนเนอร์ "แจ้งเตือนใบส่งของซ้ำ" + หน้าต่างยืนยันย้ำ "เคยถูกนำเข้าเป็น GR2600139 แล้ว". หมายเหตุ: ตรวจซ้ำด้วยเลขบิล+ผู้จัดจำหน่าย — ก่อน resolve ผู้จัดจำหน่าย (TR company) '
     'แบนเนอร์อ้างแค่เอกสาร OCR อีกใบที่รอตรวจสอบ; ระบบเป็นแบบเตือนแล้วให้ผู้ใช้ตัดสิน — ใบนี้ถูกสร้าง GR ไปแล้ว 5 ใบ (GR2600131/132/133/138/139) จากเทสรอบก่อน', None, RW_DATE),
    ('TC-RWU-002', 'ยกเลิก GR ที่สร้างจาก OCR (GR2600131)', 'High', 'Functional', 'ยกเลิกได้และเอกสาร OCR สอดคล้อง หรือยกเลิกไม่ได้ (ไม่ค้างสถานะ)', 'Pass',
     'GR สถานะ "เสร็จสมบูรณ์" ปุ่มเปลี่ยนสถานะ/ยกเลิก disabled — ยกเลิกไม่ได้ (พฤติกรรมเดิมของโมดูล GR); มีปุ่ม "แก้ไขใบรับสินค้า" — ยังไม่ได้ทดสอบว่าการแก้ GR sync กลับเอกสาร OCR หรือไม่', None, RW_DATE),
    ('TC-RWU-003', 'ได้ของไม่ครบ: แก้จำนวนให้น้อยกว่าในใบ (PTN 2 → 1)', 'High', 'Functional', 'ยอดคำนวณลดลง และเตือนยอดไม่ตรงเอกสาร', 'Pass',
     'ยอดคำนวณ 4,184.73 → 4,038.73 และขึ้นกล่อง "ยอดไม่ตรงกับเอกสาร" (ไม่บันทึก — บล็อก request)', None, RW_DATE),
    ('TC-RWU-004', 'OCR อ่านทศนิยมราคาผิด: ราคา 146 → 14,600', 'High', 'Functional', 'มีจุดเตือนก่อนเข้าต้นทุน', 'Pass',
     'ขึ้น "ยอดไม่ตรงกับเอกสาร" (คำนวณ 33,135 vs เอกสาร 4,227) — กันได้เพราะยอดท้ายบิลไม่ตรง. ข้อเสนอ: ไม่มีการเทียบกับราคาซื้อครั้งก่อนรายบรรทัด '
     'ถ้า OCR อ่านผิดทั้งราคาและยอดรวมพร้อมกันจะไม่มีอะไรเตือน', None, RW_DATE),
    ('TC-RWU-005', 'สินค้าถูก "เลิกใช้งาน" หลังจับคู่ แต่ก่อนยืนยันสร้าง GR', 'Medium', 'Functional',
     'ตามระบบ: สร้าง GR ได้ และระบบเปิดใช้งานสินค้านั้นให้อัตโนมัติ (ยืนยันพฤติกรรมจากผู้ใช้/PO 19/11)', 'Pass',
     'สินค้าทดสอบ PCU00043 (สร้างจากหน้าจับคู่) → เลิกใช้งานในหน้าข้อมูลสินค้า → ยืนยันสร้าง GR ได้ GR2600141 (5 กล่อง ฿535, DOC-20261119-012) '
     '→ สินค้ากลับเป็น "อยู่ในไลน์ผลิต · เปิดใช้งานแล้ว". ข้อเสนอ: หน้าตรวจสอบไม่บอกผู้ใช้ว่าสินค้าถูกเลิกใช้งานและจะถูกเปิดใช้งานใหม่ — ควรแสดงข้อความแจ้ง', None, RW_DATE),
    ('TC-RWU-006', 'สลับไปร้าน B ในอีกแท็บ ระหว่างตรวจเอกสารร้าน A แล้วกดบันทึก', 'High', 'Security', 'บันทึกไปร้าน A ที่เปิดเอกสารอยู่ (หรือเตือน)', 'Pass',
     'แท็บ B อยู่ร้าน watcharin pharmary แล้ว; แท็บ A กดบันทึก → PUT /v3/companies/Rms1aiDKlL/... (ร้าน A) ถูกต้อง (บัญชีที่ 2)', None, RW_DATE),
    ('TC-RWU-007', 'อัปใบลดหนี้/รับคืนสินค้า (' + _S + ')', 'High', 'Negative', 'FAILED หรือเตือนว่าไม่ใช่ใบรับสินค้า ไม่หักเครดิต', 'Fail',
     'DOC-20261119-001 READY หัก 1 เครดิต: จำนวน -2/-1 ยอด -631.30; ไม่บอกประเภทเอกสาร — มีแค่ช่องจำนวน error "> 0" ผู้ใช้แก้เป็นบวกแล้วสร้าง GR ได้', 'BUG-OCR-37', RW_DATE),
    ('TC-RWU-008', 'อัปใบวางบิล (รายการเป็นเลขใบกำกับ 4 ใบ) (' + _S + ')', 'Medium', 'Negative', 'FAILED หรือเตือน ไม่หักเครดิต', 'Pass',
     'DOC-20261119-002 FAILED "ไม่พบข้อมูลรายการสินค้า… เป็นเอกสารใบส่งของ/ใบกำกับภาษี" คืนเครดิต', None, RW_DATE),
    ('TC-RWU-009', 'อัปใบเสนอราคา (' + _S + ')', 'Medium', 'Negative', 'FAILED หรือเตือน ไม่หักเครดิต', 'Pass',
     'DOC-20261119-003 FAILED ข้อความเดียวกัน คืนเครดิต', None, RW_DATE),
    ('TC-RWU-010', 'รูปเดียวมีใบส่งของ 2 ใบวางคู่กัน (' + _S + ')', 'Medium', 'Negative', 'เตือนให้แยก ไม่รวม 2 ใบเป็นเอกสารเดียว', 'Fail',
     'DOC-20261119-004 READY รวม 2 ใบ: เลขที่ "IV6911-0501, IV6911-0502", 4 รายการปนกัน, ยอด 4,785.04 และหัก 2 เครดิตจากรูปเดียว', 'BUG-OCR-38', RW_DATE),
    ('TC-RWU-011', 'ใบพิมพ์ที่มีปากกาขีดแก้จำนวน 10 → 8 และยอดเขียนมือ (' + _S + ')', 'High', 'Functional', 'อ่านค่าที่แก้ (ของที่ได้รับจริง) หรือเตือน', 'Pass',
     'DOC-20261119-005 READY: พาราเซตามอล = 8, ยอดสุทธิ 1,438.08 ตามที่เขียนแก้', None, RW_DATE),
    ('TC-RWU-012', 'เปิดหน้าตรวจค้างจน session หมด แล้วกดบันทึก (จำลอง 401)', 'Medium', 'Usability', 'บอกให้ login ใหม่ ข้อมูลที่แก้ไม่หาย', 'Fail',
     'toast "× Unauthenticated." (อังกฤษ) ค้างหน้าเดิม ไม่พาไป login; ข้อมูลที่พิมพ์ยังอยู่', 'BUG-OCR-39', RW_DATE),
    ('TC-RWU-013', 'ตรายาง "ได้รับสินค้าแล้ว" + ลายเซ็นทับตาราง (' + _P + ')', 'Medium', 'Functional', 'เลขที่ ยอดสุทธิ จำนวนรายการ ตรง golden', 'Pass',
     'DOC-20261119-006 READY: OCT251027010, 4,184.73, 7/7 รายการ จำนวนตรง 7/7', None, RW_DATE),
    ('TC-RWU-014', 'สำเนาคาร์บอน/ถ่ายเอกสารจาง สีฟ้า คอนทราสต์ต่ำ (' + _P + ')', 'Medium', 'Functional', 'ตรง golden', 'Pass',
     'DOC-20261119-007 READY ตรง golden 7/7', None, RW_DATE),
    ('TC-RWU-015', 'ถ่ายจากหน้าจอ (ลาย moiré + แสงสะท้อน + เบลอ) (' + _P + ')', 'Medium', 'Functional', 'ตรง golden', 'Pass',
     'DOC-20261119-008 READY ตรง golden 7/7 (ชื่อสินค้าเพี้ยนเล็กน้อย "BM BIO FOLIC …/ขวด-ขาด")', None, RW_DATE),
    ('TC-RWU-016', 'ใบ 2 หน้า (วุฒิ) ถ่ายแยกแล้วอัปทีละรูป เป็น 2 เอกสาร', 'Medium', 'Negative', 'หน้า 2 ถูกเตือนว่าเป็นส่วนของใบเดิม / ไม่สร้าง GR ซ้ำเงียบ ๆ', 'Pass',
     'DOC-20261119-009 (15 รายการ) และ -010 (9 รายการ) อ่านเลขที่ INV251200906 ได้ทั้งคู่ → ทั้งสองใบขึ้นเตือนซ้ำ (เคยรับเป็น GR2600136). '
     'หมายเหตุ: ถ้าเป็นใบใหม่ที่ยังไม่มี GR ใบที่สองจะเตือนว่าซ้ำกับใบแรก แต่ไม่มีทางรวม 2 เอกสารเป็นใบเดียว — ควรแนะนำให้อัป 2 รูปในครั้งเดียว', None, RW_DATE),
    ('TC-RWU-017', 'มือถือ (iPhone 13 viewport/UA): อัปรูป HEIC ผ่านหน้าเว็บ', 'High', 'Compatibility', 'หน้าไม่ล้นจอ อัปได้ READY', 'Pass',
     'ไม่ล้นจอแนวนอน, HEIC ถูกแปลงเป็น webp 0.42MB, DOC-20261119-011 READY ตรง golden. input ไม่มี capture → เลือกได้ทั้งกล้อง/คลังภาพ. '
     'ข้อจำกัด: จำลองใน Chromium ไม่ใช่ Safari/กล้องจริง; แถบ phpdebugbar ของ staging บังปุ่มอัปโหลดบนจอมือถือ (เฉพาะ staging)', None, RW_DATE),
    ('TC-RWU-018', 'รีเฟรชหน้าทันทีหลังกดอัปโหลด (ระหว่าง Processing)', 'High', 'Reliability', 'ไม่เกิดเอกสารซ้ำ หักเครดิตครั้งเดียว ประมวลผลต่อจนเสร็จ', 'Pass',
     'เอกสารเพิ่ม 1 ใบ เครดิต 119 → 118, แถวแสดงหลังรีเฟรชและ READY', None, RW_DATE),
    ('TC-RWU-019', 'เพิ่มสินค้าที่ไม่อยู่ในเอกสาร (BILAXTEN) แต่ยังไม่จับคู่ / จับคู่แล้วยอดเกินเอกสาร', 'High', 'Functional',
     'แถวที่ยังไม่จับคู่บล็อกการสร้าง GR; จับคู่แล้วยอดคำนวณเพิ่ม เตือนยอดไม่ตรงเอกสาร แต่ยังยืนยันได้', 'Pass',
     'DKSH READY: เพิ่มแถว จำนวน 1 ราคา 10 ยังไม่จับคู่ → ปุ่มยืนยันถูกบล็อก "ยังเหลือ 1 รายการที่ต้องจับคู่สินค้า"; จับคู่ PCO00002 → สรุป "สินค้ากรอกเอง 1", '
     'ยอดคำนวณ 2,131.70 → 2,142.40 + เตือนยอดไม่ตรงกับเอกสาร, ปุ่มยืนยันกดได้ (ไม่บันทึก — บล็อก request). '
     'หมายเหตุ: dropdown หน่วยของแถวที่ยังไม่จับคู่แสดงทุกหน่วยในระบบ (เหมือน BUG-OCR-15)', None, RW_DATE),
    ('TC-RWU-020', 'เอกสารที่สร้าง GR แล้ว: แยกแถวที่ผู้ใช้เพิ่มเองได้ และแถวนั้นแสดงหน่วยตรงกับ GR', 'Medium', 'Functional',
     'สรุปบอก "สินค้ากรอกเอง"; แถวที่เพิ่มแสดงสถานะ/หน่วยตรงกับ GR', 'Fail',
     'DOC-20261109-004 (GR2600138): สรุป "สินค้ากรอกเอง 1" ✓ (API: name_ocr/ai_run_id = null). แต่แถวที่ 2 (เพิ่มเอง) ในเอกสาร OCR เก็บ unit = "กล่อง" ขณะ unit_id = 19 (ขวด) '
     '→ หน้าเอกสารที่เสร็จสมบูรณ์ขึ้น "ต้องเลือกหน่วย" + ช่องหน่วยว่าง ทั้งที่ GR บันทึกเป็น ขวด ถูกต้อง. ประวัติดำเนินการไม่มีรายการ "เพิ่มสินค้า" แยก (มีแค่ บันทึกร่าง/สร้างใบรับสินค้า)', 'BUG-OCR-41', RW_DATE),
    ('TC-RWU-021', 'เพิ่มสินค้าที่ไม่อยู่ในเอกสาร (BILAXTEN 1 ขวด ฿10) แล้วสร้าง GR จริง', 'High', 'E2E',
     'GR มีบรรทัดที่เพิ่มตามจำนวน/ราคา/หน่วยที่กรอก, สต๊อกเพิ่ม, ยอดเกินเอกสารยังยืนยันได้', 'Pass',
     'DOC-20261119-018 → GR2600142: 2 บรรทัด PCO11076 12 ขวด ฿166.02 + PCO00002 (เพิ่มเอง) 1 ขวด ฿10 ตรงที่กรอก; สต๊อก PCO00002 +1 (เหลือ 16); '
     'เตือนยอดไม่ตรงเอกสาร (2,131.70 vs 2,142.40 ต่าง ฿10.70) แต่ยืนยันได้; หน้าเอกสารหลังสร้าง GR แถวที่เพิ่มขึ้นสถานะ "สินค้ากรอกเอง" หน่วย ขวด ถูกต้อง. '
     'รอบแรกที่เลือกหน่วยที่สินค้าไม่มี (แพค/กล่อง): หน้าเว็บให้กดยืนยันได้แต่ server ตอบ 422 "กรุณาเลือกหน่วยนับของรายการ …" ไม่สร้าง GR — ดู BUG-OCR-15', None, RW_DATE),
    ('TC-RWU-022', 'ร้านที่ใช้สิทธิ์สร้าง PCU ครบ Limit แล้ว (watcharin pharmary) → จับคู่สินค้า > สร้างสินค้าใหม่', 'High', 'Functional',
     'สร้างสินค้าใหม่ไม่ได้ และแจ้งเตือนครบ Limit พร้อมช่องทางติดต่อ CS (BUG-OCR-33 กรณี 2)', 'Pass',
     'บัญชีที่ 2 ร้าน watcharin pharmary, DOC-20261109-001 แถว "MAGESTO-F 1000\'s": '
     '(ก) ชื่อเดิม → "พบสินค้าซ้ำในระบบ" (PCU00053) ให้กด "ใช้สินค้านั้นแทน" — ตรวจซ้ำทำงานก่อนตรวจ Limit; '
     '(ข) ชื่อใหม่ "QA-PCU-LIMIT 31811" → หน้าต่าง "ครบโควตาสินค้า PCU — ใช้งานสินค้า PCU ครบตามแพ็กเกจแล้ว" + "แจ้งเตือน: บัญชีผู้ใช้งาน Arincare ของท่านได้เปิดใช้งานสินค้าเฉพาะ (PCU) '
     'ครบตามที่จำกัดไว้ 20 รายการแล้ว หากต้องการเพิ่ม กรุณาติดต่อฝ่าย Customer Success (LINE ID: @arincare)" มีแค่ปุ่ม "ปิด / กลับไปแก้ไข" ไม่มีปุ่มยืนยันสร้าง. '
     'API check-duplicate คืน is_limited_pcu=true, limited_pcu=20, active_pcu_count=25 (ตัวเลข Limit มาจาก server ไม่ hardcode ใน UI). '
     'ทดสอบโดยบล็อก request เขียนทั้งหมด — ไม่ได้สร้างสินค้า. ยังไม่ได้ทดสอบ: ยิง API สร้าง PCU ตรง (ข้ามหน้าเว็บ) ว่า server บล็อกด้วยหรือไม่; '
     'ร้านมี PCU เปิดใช้งาน 25 > Limit 20 (น่าจะสร้างก่อนมีการตรวจ Limit)', None, RW_DATE),
]
_RW_FIX = {  # 24/11 ซิงก์ผลรีเทสบั๊ก 20/11
    'TC-RWU-007': ('Pass', 'รีเทส 20/11: ใบลดหนี้ DOC-20261120-001 → FAILED "ไม่สามารถนำเข้าเอกสารใบลดหนี้ (Credit Note) ได้ ระบบรองรับเฉพาะใบส่งของ/ใบกำกับภาษีซื้อ…" คืนเครดิต (110 → 110)', 'BUG-OCR-37'),
    'TC-RWU-010': ('Pass', 'รีเทส 20/11: DOC-20261120-008 มีแบนเนอร์ "ตรวจพบเอกสารมากกว่า 1 ใบในรายการอัปโหลดนี้ (2 ใบ: IV6911-0501, IV6911-0502)… แนะนำให้อัปโหลดแยก" ไม่รวมเงียบ ๆ; '
                   'viewer แยก 2 หน้า. ยังรวม 4 รายการในเอกสารเดียวและหัก 2 เครดิต — รอ PO ยืนยันกติกา', 'BUG-OCR-38'),
    'TC-RWU-012': ('Pass', 'รีเทส 20/11: จำลอง 401 ตอนบันทึก → modal "เซสชันหมดอายุ (Session Expired)…ข้อมูลที่กำลังแก้ไขยังคงอยู่บนหน้านี้" ปุ่ม ปิด / ไปหน้าเข้าสู่ระบบ / เข้าสู่ระบบในแท็บใหม่; ข้อความที่พิมพ์ยังอยู่', 'BUG-OCR-39'),
    'TC-RWU-020': ('Pass', 'รีเทส 20/11: แถวเพิ่มเองจับคู่ PCO00002 ไม่เลือกหน่วย → บันทึก unit=null (ไม่เขียน "กล่อง" แล้ว); เลือก แผง → unit="แผง", unit_id=37 ตรงกัน', 'BUG-OCR-41'),
}
RW_ROWS = [(*r[:5], *_RW_FIX[r[0]], '2026-11-20') if r[0] in _RW_FIX else r for r in RW_ROWS]
extra_sheet('Real-world Usage', 'พฤติกรรมผู้ใช้จริงที่ SRS ไม่ได้เขียนไว้ (เอกสารซ้ำ/ผิดประเภท/สภาพเอกสาร/มือถือ/session) — spec: tests/ocr-gr/ocr-gr-realworld.spec.ts; '
            'เอกสารสังเคราะห์ไม่ใช่ข้อมูลจริง; ใช้ 10 เครดิต (128 → 118)', RW_ROWS, RW_DATE)
print('Real-world Usage:', dict(__import__('collections').Counter(r[5] for r in RW_ROWS)))

# กติกาจากผู้ใช้/PO 19/11: ถ้าสินค้าไม่มีหน่วยตามใบ OCR ผู้ใช้ต้องไปเพิ่มหน่วยให้สินค้าเอง → dropdown ควรมีเฉพาะหน่วยของสินค้า
_i = [b[0] for b in BUGS].index('BUG-OCR-15')
BUGS[_i] = (*BUGS[_i][:3], BUGS[_i][3] + '. กติกา (ยืนยัน 19/11): สินค้าที่ไม่มีหน่วยตามใบ OCR → ผู้ใช้ต้องไปเพิ่มหน่วยให้สินค้าเอง (ข้อมูลสินค้า) '
            '— dropdown จึงควรแสดงเฉพาะหน่วยของสินค้านั้น; การแสดงทุกหน่วยในระบบ (62) ทำให้เลือกหน่วยที่สินค้าไม่มีได้'
            '\n\nสิ่งที่ต้องทำ (dev):'
            '\n(1) dropdown หน่วยหลังจับคู่ = หน่วยทั้งหมดของสินค้านั้น ครบทุกหน่วยให้กดเลือกได้ และไม่มีหน่วยอื่นนอกจากนี้ (เช่น PCO00002 → ขวด, แผง)'
            '\n(2) ถ้าหน่วยในเอกสารตรงกับหน่วยของสินค้า → เลือกไว้ให้อัตโนมัติ; เทียบชื่อหน่วยที่เขียนต่างกันด้วย (แพค/แพ็ค/PACK/PK, กล่อง/BX/BOX, ขวด/BT, เม็ด/TAB)'
            '\n(3) validation หน้าเว็บต้องตรงกับ server: แถวที่หน่วยไม่ใช่หน่วยของสินค้า ต้องไม่ขึ้น "พร้อมแล้ว" และกดยืนยันไม่ได้ '
            '(ตอนนี้หน้าเว็บให้ยืนยันได้ แต่ server ตอบ 422 "กรุณาเลือกหน่วยนับของรายการ …" — TC-RWU-021 รอบแรก)'
            '\nการแจ้งเตือนเมื่อเลือกหน่วยไม่ตรงเอกสาร → ดู BUG-OCR-42', BUGS[_i][4] + ', TC-RWU-021')
BUGS += [
    ('BUG-OCR-40', 'Medium', 'หน้าต่างจับคู่สินค้า: การ์ดสินค้าแสดง "หน่วย: กล่อง · ราคา 0.00" ทุกสินค้า (83/83) — API ค้นหาไม่คืนหน่วย/ราคา',
     'ค้น "คาลาไมน์" / "BILAXTEN" ในหน้าต่างจับคู่ (DOC-20261109-001): ทุกการ์ดแสดง "หน่วย: กล่อง | ราคา: 0.00" แต่ข้อมูลสินค้าจริงของร้าน Watcharin TestTest: '
     'PCO11076 อภัยภูเบศร คาลาไมน์พญายอ 60 ml. = ขวด, PCO12295 คาลาไมน์ ขวดสีชมพู = ขวด/โหล, PCO00002 BILAXTEN 20 MG = ขวด/แผง. '
     'ผู้ใช้ใช้หน่วยบนการ์ดตัดสินใจเลือกสินค้า → อาจเลือกผิดตัว หรือไม่รู้ว่าต้องไปเพิ่มหน่วยตามใบ (ใบ OCR เป็น "แพค"). '
     'เช็คเพิ่ม 19/11: ค้น 12 คำ (คาลาไมน์, BILAXTEN, BESTATIN, N.S.S, พารา, วิตามิน, SMOOTH, ยาแก้ไอ, ครีม, ORS, แอลกอฮอล์, PCU) ได้ 83 การ์ด — แสดง "หน่วย: กล่อง · ราคา 0.00" ทั้ง 83 (ตรงจริง 0). '
     'สาเหตุ: API ค้นหาที่หน้าต่างจับคู่ใช้ (GET /v3/companies/{slug}/products?…&form_page=gr_…) ไม่คืนฟิลด์หน่วย/ราคาเลย (มีแค่ id, name, reference_code …) → หน้าเว็บแสดงค่าตั้งต้น "กล่อง" / 0.00. '
     'แนะนำ: ให้ API คืน units (+ราคาซื้อล่าสุด) หรือซ่อนช่องหน่วย/ราคาบนการ์ดเมื่อไม่มีข้อมูล', 'TC-ITM-020'),
]
CONFIRM['BUG-OCR-40'] = '🆕 พบรอบ 19/11 (ตรวจหน่วยของ BUG-OCR-15)'
BUGS += [
    ('BUG-OCR-41', 'Low', 'แถวที่ผู้ใช้เพิ่มเอง: เอกสาร OCR บันทึกชื่อหน่วย "กล่อง" ไม่ตรง unit_id → หน้าเอกสารที่สร้าง GR แล้วขึ้น "ต้องเลือกหน่วย"',
     'DOC-20261109-004 (GR2600138) แถวที่ 2 เพิ่มเองแล้วจับคู่ PCO11076: items[1].unit = "กล่อง" แต่ unit_id = 19 (= ขวด, แถวแรกเก็บ "ขวด"/19). '
     'GR2600138 บันทึกทั้ง 2 บรรทัดเป็น ขวด ถูกต้อง (สต๊อกไม่ผิด) แต่หน้าตรวจสอบ (อ่านอย่างเดียว) แสดงแถวนั้นสถานะ "ต้องเลือกหน่วย" และช่องหน่วยว่าง → ผู้ตรวจย้อนหลังเข้าใจผิดว่าไม่ได้เลือกหน่วย. '
     'น่าจะมาจากชื่อหน่วยตั้งต้น "กล่อง" ของการ์ดจับคู่ (BUG-OCR-40) ถูกเขียนลงช่อง unit — เกิดเมื่อผู้ใช้ไม่ได้เปลี่ยนหน่วยหลังจับคู่; ถ้าเลือกหน่วยเอง (TC-RWU-021 GR2600142 เลือก ขวด) บันทึกและแสดงถูกต้อง. แนะนำ: บันทึกชื่อหน่วยตาม unit_id ที่เลือก / แสดงผลจาก unit_id', 'TC-RWU-020'),
]
CONFIRM['BUG-OCR-41'] = '🆕 พบรอบ 19/11 (เพิ่มสินค้านอกเอกสาร)'
BUGS += [
    ('BUG-OCR-42', 'High', 'เลือกหน่วยไม่ตรงกับหน่วยในเอกสาร → ไม่มีแจ้งเตือน (เสี่ยงสต๊อก/ต้นทุนผิดหลายเท่า)',
     'กติกา (ผู้ใช้/PO 19/11): สินค้ามีหลายหน่วยต้องให้เลือกได้ทุกหน่วย แต่ถ้าเลือกหน่วยที่ไม่ตรงกับเอกสารต้องแจ้งเตือน. '
     'หลักฐาน: DOC-20261119-018 → GR2600142 แถวคาลาไมน์ เอกสารระบุ 12 แพค (12ขวด/แพค) เลือกหน่วย ขวด → แถวขึ้น "พร้อมแล้ว" ไม่มีเตือน สร้าง GR เป็น 12 ขวด '
     '(ถ้าของจริงคือ 12 แพค = 144 ขวด สต๊อกขาด 132 ขวด และต้นทุนต่อขวดผิด ×12).'
     '\n\nสิ่งที่ต้องทำ (dev):'
     '\n(1) เมื่อหน่วยที่เลือก ≠ หน่วยในเอกสาร: แสดงแถบเตือนสีเหลืองที่แถว เช่น "⚠ เอกสารระบุ 12 แพค แต่เลือก ขวด" และสถานะแถวเป็น "หน่วยไม่ตรงเอกสาร" แทน "พร้อมแล้ว" '
     '— เตือนแต่ไม่บล็อก (ผู้ใช้ยังยืนยันได้)'
     '\n(2) ถ้าสินค้ามีอัตราแปลงหน่วย (เช่น 1 แพค = 12 ขวด) แสดงปุ่ม/คำแนะนำแปลงจำนวนและราคาให้ เช่น "แปลงเป็น 144 ขวด · ฿13.84/ขวด"'
     '\nหมายเหตุ: หน้าต่างยืนยันก่อนสร้าง GR มีแจ้งเตือนอยู่แล้ว — ไม่อยู่ในขอบเขตนี้; กรณีสินค้าไม่มีหน่วยตามเอกสาร ผู้ใช้ไปเพิ่มหน่วยเอง (ไม่ต้องทำลิงก์)',
     'TC-ITM-020, TC-RWU-021'),
]
BUG_RETEST['BUG-OCR-42'] = ('Change Request', '')
CONFIRM['BUG-OCR-42'] = '🆕 19/11 กติกาจากผู้ใช้/PO — รอ dev ทำ แล้วค่อยรีเทส'
FOUND['BUG-OCR-42'] = RETEST_1119
BUGS += [
    ('BUG-OCR-43', 'Low', 'สีสถานะเอกสารไม่ตรงกันระหว่างหน้ารายการกับหน้าตรวจสอบ ("รอตรวจสอบ" เป็นสีเขียวในหน้ารายการ)',
     'ค่าสีจริงบน staging 19/11:'
     '\n• รอตรวจสอบ — หน้ารายการ: เขียว (.ocr-status-ready #059669 บน #ECFDF5) | หน้าตรวจสอบ: เหลือง (badge-warning #92400E บน #FEF3C7)'
     '\n• เสร็จสมบูรณ์ — หน้ารายการ: เทา (.ocr-status-completed #475569 บน #F1F5F9) | หน้าตรวจสอบ: เขียว (badge-success #059669)'
     '\n• กำลังประมวลผล — หน้ารายการ: ฟ้า (#1279BE บน #E3F0F9) | ไม่สำเร็จ — หน้ารายการ: แดง (#DE4A52 บน #FDEEEF) + ไอคอน ⚠'
     '\nผลกระทบ: เขียวสื่อว่า "เสร็จแล้ว" แต่ใช้กับเอกสารที่ผู้ใช้ยังต้องตรวจ → มองข้ามได้; เปิดเข้าไปแล้วสีเปลี่ยน ทำให้สับสน. '
     'คอนทราสต์ตัวอักษร เขียว/แดง 3.58:1, ฟ้า 4.02:1 ต่ำกว่า WCAG AA 4.5:1; มีไอคอนแค่ "ไม่สำเร็จ"'
     '\n\nสิ่งที่ต้องทำ (dev): ใช้ชุดสีเดียวกันทั้ง 2 หน้า (หน้ารายการ .ocr-status-* และ badge หน้าตรวจสอบ ocr-verif-status-badge)'
     '\n• รอตรวจสอบ = เหลือง (#92400E บน #FEF3C7 แบบหน้าตรวจสอบ)'
     '\n• กำลังประมวลผล = ฟ้า (ตัวอักษรเข้มขึ้นให้ ≥ 4.5:1)'
     '\n• เสร็จสมบูรณ์ = เขียว (ตัวอักษรเข้มขึ้นให้ ≥ 4.5:1)'
     '\n• ไม่สำเร็จ = แดง (ตัวอักษรเข้มขึ้นให้ ≥ 4.5:1)'
     '\nแนะนำเพิ่ม: ใส่ไอคอนทุกสถานะ (รอตรวจสอบ ✎, กำลังประมวลผล ⟳, เสร็จสมบูรณ์ ✓, ไม่สำเร็จ ⚠) ไม่ให้แยกสถานะด้วยสีอย่างเดียว',
     'TC-LST (หน้ารายการ), หน้าตรวจสอบ'),
]
CONFIRM['BUG-OCR-43'] = '🆕 พบรอบ 19/11 (รีวิวสีสถานะ)'
FOUND['BUG-OCR-43'] = RETEST_1119
BUGS += [
    ('BUG-OCR-44', 'Low', 'ช่องค้นหาหน้ารายการ: placeholder ไม่บอกว่าค้นด้วย "เลขที่ใบรับสินค้า" ได้',
     'placeholder ปัจจุบัน (input-filter-search): "เลขที่เอกสาร, ชื่อผู้จัดจำหน่าย". ทดสอบ 19/11 ค้นเลขที่ใบรับสินค้าได้อยู่แล้ว: '
     '"GR2600142" และ "2600142" → พบ DOC-20261119-018 (1 แถว); "DOC-20261119-018" → 1 แถว; เลขที่ใบส่งของ "5344385081" → 10 แถว. '
     'ผู้ใช้ไม่รู้ว่าค้นด้วยเลข GR ได้ เพราะ placeholder ไม่บอก'
     '\n\nสิ่งที่ต้องทำ (dev): เปลี่ยน placeholder เป็น "เลขที่เอกสาร, เลขที่ใบรับสินค้า, ชื่อผู้จัดจำหน่าย"',
     'TC-LST (ค้นหา)'),
]
BUG_RETEST['BUG-OCR-44'] = ('Change Request', '')
CONFIRM['BUG-OCR-44'] = '🆕 19/11 คำขอจากผู้ใช้/PO — รอ dev เพิ่มข้อความ แล้วค่อยรีเทส'
FOUND['BUG-OCR-44'] = RETEST_1119
BUGS += [
    ('BUG-OCR-45', 'Low', 'ช่องค้นหาหน้ารายการ: ป้ายช่วงวันที่ "วันที่สร้างใบรับสินค้า จาก" ไม่ตรงกับคอลัมน์ "วันที่ทำรายการ"',
     'ตัวกรองช่วงวันที่ (ocr-date-range-box) ใช้ป้าย "วันที่สร้างใบรับสินค้า จาก" แต่คอลัมน์แรกของตารางชื่อ "วันที่ทำรายการ" '
     '→ ผู้ใช้อาจเข้าใจว่ากรองตามวันที่สร้าง GR ทั้งที่เอกสารรอตรวจสอบ/ไม่สำเร็จยังไม่มี GR'
     '\n\nสิ่งที่ต้องทำ (dev): เปลี่ยนป้ายเป็น "วันที่ทำรายการ จาก" ให้ตรงกับหัวคอลัมน์',
     'TC-LST (ค้นหา)'),
]
BUG_RETEST['BUG-OCR-45'] = ('Change Request', '')
CONFIRM['BUG-OCR-45'] = '🆕 19/11 คำขอจากผู้ใช้/PO — รอ dev แก้ข้อความ แล้วค่อยรีเทส'
FOUND['BUG-OCR-45'] = RETEST_1119
FOUND['BUG-OCR-41'] = RETEST_1119
FOUND['BUG-OCR-40'] = RETEST_1119
OPEN_1119['BUG-OCR-15'] = ('TC-ITM-020: จับคู่ "คาลาไมน์ ตราเสือดาว 60มล 12ขวด/แพค" (หน่วยใบ = แพค) กับ PCO11076 ได้ (แถว "พร้อมแล้ว") แต่สินค้ามีหน่วย "ขวด" หน่วยเดียว; '
                           'dropdown ไม่เลือกหน่วยให้ และแสดงทุกหน่วยในระบบ 62 หน่วย (AMP, BT, BX, CAP …) — ผู้ใช้เลือก "แพค" ได้โดยไม่ต้องเพิ่มหน่วยให้สินค้า. '
                           '(รายงานก่อนหน้าที่ว่าสินค้ามีหน่วย "กล่อง" ผิด — อ่านจากการ์ดจับคู่ที่แสดงผิด ดู BUG-OCR-40). '
                           'TC-RWU-021 (19/11): เลือกหน่วยที่สินค้าไม่มี (แพค / กล่อง) → หน้าเว็บขึ้น "พร้อมแล้ว" ปุ่มยืนยันกดได้ แต่ server ตอบ 422 "กรุณาเลือกหน่วยนับของรายการ …" '
                           '— validation หน้าเว็บกับ server ไม่ตรงกัน ผู้ใช้รู้ตอนกดยืนยันเท่านั้น')
for k, v in FIX_1119.items():
    BUG_RETEST[k] = ('Fixed', '')
    CONFIRM[k] = F3 + v
for k, v in OPEN_1119.items():
    CONFIRM[k] = O3 + v + (' | ' + CONFIRM[k] if k in CONFIRM and not CONFIRM[k].startswith('🆕') else '')
for k in ('BUG-OCR-07', 'BUG-OCR-09', 'BUG-OCR-33'):
    CONFIRM[k] = '⏸ รีเทส 19/11 ไม่ได้รัน: ' + {'BUG-OCR-07': 'ต้องรัน OCR_PURCHASE=1 โดยผู้ใช้ (สร้างคำสั่งซื้อจริง)', 'BUG-OCR-09': 'ต้องมีบัญชีร้านที่ไม่มี role แอดมิน',
                                              'BUG-OCR-33': 'Change Request — รอ dev'}[k] + ' | ' + CONFIRM.get(k, '')
CONFIRM['BUG-OCR-33'] = ('✅ รีเทส 19/11 กรณี 2 (ครบ Limit) ผ่านที่หน้าเว็บ — TC-RWU-022 ร้าน watcharin pharmary: หน้าต่าง "ครบโควตาสินค้า PCU" ข้อความตรง CR, '
    'Limit มาจาก server (limited_pcu=20, active_pcu_count=25) ไม่มีปุ่มสร้าง. ยังไม่ได้ทดสอบ: กรณี 1 (สร้างแล้วเปิดใช้งานอัตโนมัติ) และ server บล็อกเมื่อยิง API สร้างตรง | ' + CONFIRM.get('BUG-OCR-33', ''))
# ── รีเทสบั๊กรอบ 2026-11-20 (เฉพาะเคสที่ยังไม่ Fixed ในชีต Bugs) ──
RETEST_1120 = '2026-11-20'
F4, O4 = '✅ รีเทส 20/11 ยืนยันแก้แล้ว: ', '❌ รีเทส 20/11 ยังพบ: '
FIX_1120 = {
    'BUG-OCR-15': 'TC-ITM-020 ผ่าน: จับคู่ PCO11076 (หน่วยเดียว ขวด) → dropdown เหลือ 1 หน่วย (ขวด) ไม่ใช่ 62 หน่วยแล้ว; หน่วยในใบ (แพค) ไม่มีในสินค้า → ไม่เลือกให้ และแถวขึ้น "ต้องเลือกหน่วย" (ไม่ใช่ "พร้อมแล้ว"); '
                  'แถวเพิ่มเองจับคู่ PCO00002 → dropdown = ขวด, แผง ตรงข้อมูลสินค้า. ยังไม่ได้ยืนยันข้อ (2) เลือกหน่วยอัตโนมัติเมื่อหน่วยในใบตรงหน่วยสินค้า (ใบ DKSH หน่วยไม่ตรง)',
    'BUG-OCR-35': 'TC-UPL-037…043 ผ่าน: JPG ตรง API → READY 10 วินาที (DOC-20261120-004) และ JPG EXIF หมุน 90° → READY (DOC-20261120-007) ตรง golden เท่ากับ WEBP/PNG/PDF (DOC-20261120-003/005/006)',
    'BUG-OCR-37': 'TC-RWU-007 ผ่าน: ใบลดหนี้ DOC-20261120-001 → FAILED "ไม่สามารถนำเข้าเอกสารใบลดหนี้ (Credit Note) ได้ ระบบรองรับเฉพาะใบส่งของ/ใบกำกับภาษีซื้อ…" คืนเครดิต (110 → 110)',
    'BUG-OCR-40': 'ค้น 12 คำในหน้าต่างจับคู่ (155 การ์ด): การ์ดแสดงหน่วยจริงของสินค้า (หลายหน่วยคั่นด้วย ",") และ "จำหน่วยเดิม" จาก mapping memory; ราคา 0.00 เหลือ 0 การ์ด (เดิม 83/83 "กล่อง · 0.00")',
    'BUG-OCR-41': 'แถวเพิ่มเองจับคู่ PCO00002 ไม่เลือกหน่วย → payload บันทึกร่าง unit=null, unit_id=null (ไม่เขียน "กล่อง" แล้ว); เลือก แผง → unit="แผง", unit_id=37 ตรงกัน',
    'BUG-OCR-43': 'สี badge หน้ารายการ = หน้าตรวจสอบ: รอตรวจสอบ เหลือง (#92400E บน #FEF3C7) ทั้ง 2 หน้า; เสร็จสมบูรณ์ เขียว #065F46 บน #ECFDF5; ไม่สำเร็จ แดง #B91C1C บน #FDEEEF (คอนทราสต์ ≥ 4.5:1) และมีไอคอนทุก badge. '
                  'ยังไม่เห็นสถานะ "กำลังประมวลผล" (ไม่มีเอกสารค้างตอนตรวจ)',
    'BUG-OCR-44': 'placeholder = "เลขที่เอกสาร, เลขที่ใบรับสินค้า, ชื่อผู้จัดจำหน่าย" ตาม CR',
    'BUG-OCR-45': 'ป้ายช่วงวันที่ = "วันที่ทำรายการ จาก … ถึง" ตรงกับหัวคอลัมน์ "วันที่ทำรายการ"',
}
OPEN_1120 = {
    'BUG-OCR-36': 'TC-AIR-004: ERROR run 19 รายการ (run 132, 128, 100, 97, 93 …) ยังมี API key ใน error_message และแสดงในตาราง AI Runs',
    'BUG-OCR-38': 'TC-RWU-010: DOC-20261120-002 READY เลขที่ "IV6911-0501, IV6911-0502" 4 รายการจาก 2 ใบปนกัน ยอด 4,785.04 และหัก 2 เครดิต (110 → 108) ไม่มีคำเตือน',
    'BUG-OCR-39': 'TC-RWU-012: จำลอง 401 ตอนบันทึก → ไม่มีข้อความบอกว่า session หมด ค้างหน้าเดิม (/ocr/110) ไม่พาไป login (ข้อความที่พิมพ์ไว้ยังอยู่)',
}
for k, v in FIX_1120.items():
    BUG_RETEST[k] = ('Fixed', '')
    CONFIRM[k] = F4 + v + ' | ' + CONFIRM.get(k, '')
for k, v in OPEN_1120.items():
    BUG_RETEST[k] = ('Open', '')
    CONFIRM[k] = O4 + v + ' | ' + CONFIRM.get(k, '')
FIX_1120B = {
    'BUG-OCR-07': 'TC-PKG-010/011/012 ผ่าน (OCR_PURCHASE=1): QR → OCR-ORD-20261120-EA1AEE PENDING, โอนเงินไม่แนบสลิป → OCR-ORD-20261120-E01962 PENDING, '
                  'ยิง API instant_credit=1 → order PENDING — เครดิตไม่เพิ่มทั้ง 3 กรณี (ต้องรอยืนยันการชำระ)',
    'BUG-OCR-33': 'กรณี 1: สร้างสินค้าใหม่จากหน้าจับคู่ (POST /ocr-gr/products) → PCU00044 "QA-BUG33-69109 ยาทดสอบ 10 เม็ด" current_status_id = 2 (อยู่ในไลน์ผลิต เท่ากับสินค้าที่ใช้งานอยู่) deprecated_at = null — เปิดใช้งานอัตโนมัติ; '
                  'server: ยิง request เดียวกันไปร้าน B (ครบ Limit) → 422 "pcu_limit_reached" ถูกบล็อก; กรณี 2 หน้าเว็บผ่านแล้ว 19/11 (TC-RWU-022)',
    'BUG-OCR-42': 'จับคู่แถวคาลาไมน์ (ใบ = 12 แพค) กับ PCO11076 แล้วเลือก ขวด → สถานะแถว "หน่วยไม่ตรงเอกสาร" (ไม่ใช่ "พร้อมแล้ว") + แถบเตือนเหลือง '
                  '"⚠ เอกสารระบุ 12 แพค แต่เลือก ขวด — กรุณาตรวจสอบจำนวนและราคาต่อหน่วย" ไม่บล็อกการยืนยัน; ข้อ (2) ปุ่มแปลงหน่วยยังไม่ได้ทดสอบ (PCO11076 ไม่มีหน่วยแพค/อัตราแปลง)',
}
FIX_1120B['BUG-OCR-38'] = ('รีเทสรอบ 2 (หลัง dev แก้): TC-RWU-010 DOC-20261120-008 → หน้าตรวจสอบมีแบนเนอร์เตือน "ตรวจพบเอกสารมากกว่า 1 ใบในรายการอัปโหลดนี้ (2 ใบ: IV6911-0501, IV6911-0502) '
                           'กรุณาตรวจสอบเลขที่เอกสาร รายการสินค้า และยอดเงินรวม… แนะนำให้อัปโหลดแยกทีละ 1 เอกสาร" — ไม่รวมเงียบ ๆ แล้ว; viewer แยกเป็น 2 หน้า รายการระบุ หน้า 1/หน้า 2. '
                           'หมายเหตุ: ยังรวม 4 รายการไว้ในเอกสารเดียว และหัก 2 เครดิต (103 → 101) ตามจำนวนใบที่ตรวจพบ — รอ PO ยืนยันว่าเป็นไปตามกติกา')
FIX_1120B['BUG-OCR-39'] = ('รีเทสรอบ 2 (หลัง dev แก้): TC-RWU-012 จำลอง 401 ตอนบันทึก → modal "เซสชันหมดอายุ (Session Expired) กรุณาเข้าสู่ระบบใหม่เพื่อดำเนินการต่อ — ข้อมูลที่กำลังแก้ไขยังคงอยู่บนหน้านี้" '
                           'ปุ่ม ปิด / ไปหน้าเข้าสู่ระบบ / เข้าสู่ระบบในแท็บใหม่; ข้อความที่พิมพ์ไว้ยังอยู่')
FIX_1120B['BUG-OCR-36'] = ('รีเทสรอบ 2: TC-AIR-004 ผ่าน — error_message ของ ERROR run ทั้ง 19 รายการ (run 29–132) แสดง URL เป็น "…:generateContent?key=[REDACTED]" '
                           'ทั้งใน API (/v3/admin/ocr-gr/credits/stats) และตาราง AI Runs; ไม่พบ AIza… / Bearer ใน run ทั้ง 50 รายการล่าสุด. '
                           'หมายเหตุ: ทดสอบจากภายนอกไม่ได้ว่า key เดิมถูก rotate/ยกเลิกแล้ว — key เคยแสดงในหน้าแอดมินมาก่อน ควรให้ dev ยืนยันว่า rotate แล้ว')
for k in ('BUG-OCR-36', 'BUG-OCR-38', 'BUG-OCR-39'):
    CONFIRM[k] = CONFIRM[k].split(' | ', 1)[1]  # ตัดผล "ยังพบ" รอบแรก 20/11 ออก — แทนด้วยรอบ 2
for k, v in FIX_1120B.items():
    BUG_RETEST[k] = ('Fixed', '')
    CONFIRM[k] = F4 + v + ' | ' + CONFIRM.get(k, '')
CONFIRM['BUG-OCR-09'] = ('⏸ รีเทส 20/11 ยังทดสอบไม่ได้: บัญชีใน .env ทั้งหมด (watcharin.arincare, watcharintestarincare, patiwat.arincare) มี role ADMINISTRATOR/SUPER_ADMINISTRATOR '
                         '— ต้องการบัญชีร้านที่ไม่มี role แอดมิน | ' + CONFIRM.get('BUG-OCR-09', ''))
# ── บั๊กใหม่ 24/11 จากเคส TC-PKG-013..052 ──
BUGS += [
    ('BUG-OCR-46', 'High', '[Security] API OCR สะท้อน Origin ใดก็ได้ใน Access-Control-Allow-Origin พร้อม Allow-Credentials: true',
     'GET/OPTIONS /v3/companies/{slug}/ocr-gr/orders และ /packages ด้วย Origin: https://evil.example → ตอบ Access-Control-Allow-Origin: https://evil.example และ Access-Control-Allow-Credentials: true. '
     'เว็บใดก็ได้เรียก API ข้ามโดเมนและอ่านผลได้ ถ้ามีการยืนยันตัวตนผ่าน cookie จะถูกใช้อ่าน/สั่งซื้อแทนผู้ใช้ได้ (ตอนนี้ใช้ Bearer token จึงลดความเสี่ยงลง). '
     'แนะนำ: whitelist เฉพาะโดเมน arincare และไม่ส่ง Allow-Credentials กับ origin อื่น', 'TC-PKG-051'),
    ('BUG-OCR-47', 'Medium', '[Security] POST /packages/purchase ไม่ตรวจ payment_type — ค่าอะไรก็สร้าง order ได้',
     'ส่ง payment_type = free / cash / wallet / admin / ค่าว่าง → 200 ทุกค่า สร้าง order Package S PENDING (OCR-ORD-20261124-D70517 "free", -D88463 "cash", -DB0745 "wallet", -DCF8D7 "admin", -DE8C93 ""). '
     'เครดิตยังไม่เพิ่ม แต่ order มีช่องทางชำระที่ไม่มีจริง ฝั่งแอดมิน/รายงานรายได้ต้องรับมือค่าที่ไม่รู้จัก และถ้าภายหลังมี flow ใดเชื่อ payment_type จะกลายเป็นช่องได้เครดิตฟรี. '
     'แนะนำ: validate ให้รับแค่ thai_qr / transfer', 'TC-PKG-037'),
    ('BUG-OCR-48', 'Low', 'POST /packages/purchase รับ package_id "1.5" และ "1abc" แล้วสร้าง order Package S',
     'package_id 0 / -1 / abc / ค่าใหญ่ / ว่าง → 404 ถูกต้อง แต่ "1.5" และ "1abc" → 200 ถูกแปลงเป็น 1 และสร้าง order. ไม่ได้เครดิตเพิ่มหรือราคาผิด แต่แสดงว่าไม่มี validation ชนิดข้อมูล. แนะนำ: validate integer', 'TC-PKG-035'),
    ('BUG-OCR-49', 'Medium', 'สร้าง order ซ้ำได้ไม่จำกัด: คำขอพร้อมกันได้ 2 order และ order PENDING สะสมไม่มีเพดาน',
     'ยิง POST /packages/purchase พร้อมกัน 2 คำขอ (เหมือนเปิด 2 แท็บ) → ได้ order PENDING แพ็กเกจเดียวกัน 2 รายการ; ยิงต่อเนื่อง 5 ครั้ง → 200 ทั้งหมด ไม่มี 429. '
     'ร้านทดสอบมี PENDING สะสม 24 รายการ ทำให้ประวัติคำสั่งซื้อรก ลูกค้าจ่ายผิด order ได้ และสคริปต์สร้าง order จำนวนมากได้. '
     '(ปุ่มบนหน้าเว็บกันดับเบิลคลิกแล้ว — TC-PKG-013 ผ่าน.) แนะนำ: ใช้ order PENDING เดิมของแพ็กเกจเดียวกัน หรือจำกัดจำนวน PENDING ต่อร้าน + rate limit', 'TC-PKG-014, TC-PKG-052'),
    ('BUG-OCR-50', 'Low', 'Session หมดอายุตอนกด "ชำระเงิน" → หน้าจอเงียบ ไม่มีข้อความ',
     'จำลอง token หมดอายุตอนกด "ชำระเงิน" (API ตอบ 401): ไม่สร้าง order (ถูกต้อง) แต่ไม่มี toast/modal เซสชันหมดอายุ modal ยืนยันค้างอยู่เหมือนเดิม ผู้ใช้จะกดซ้ำโดยไม่รู้สาเหตุ. '
     'หน้ารายการเอกสาร OCR แสดง modal เซสชันหมดอายุแล้ว (BUG-OCR-39) → ควรใช้แบบเดียวกัน', 'TC-PKG-031'),
]
BUGS += [
    ('BUG-OCR-51', 'High', 'แอดมินยืนยันชำระ order ที่ยกเลิกแล้วได้ → เครดิตเข้า',
     'PUT /v3/admin/ocr-gr/credits/orders/{id} status=CANCELLED (200) แล้ว status=PAID (200) → OCR-ORD-20261124-B517A5 เปลี่ยนเป็น PAID และ wallet +30 (161→191). '
     'สถานะควรเดินทางเดียว (PENDING → PAID/CANCELLED) — order ที่ยกเลิกแล้วต้องยืนยันชำระไม่ได้. ทดสอบผ่าน API ด้วยบัญชีแอดมิน (เหมือนกดปุ่มในหน้า Company Orders)', 'TC-PKG-018'),
    ('BUG-OCR-52', 'High', 'ยกเลิก order ที่จ่ายแล้วหลังลูกค้าใช้เครดิต → เครดิตติดลบ',
     'ร้าน B (watcharin pharmary): OCR-ORD-20261124-A8B1AC ยืนยันชำระ → wallet 30 → อัปโหลด 1 ใบ → 29 → แอดมินกด "ยกเลิกคำสั่งซื้อ" (dialog แจ้งว่าจะหักเครดิตคืน) → wallet -1. '
     'แนะนำ: ห้ามยกเลิกเมื่อเครดิตคงเหลือไม่พอ หรือหักเท่าที่เหลือและแจ้งยอดที่ต้องเรียกเก็บ', 'TC-PKG-054'),
    ('BUG-OCR-53', 'Medium', '[Security] logout หน้าเว็บแล้ว token API เดิมยังใช้ได้',
     'เก็บ Authorization ที่หน้าเว็บส่งไป /ocr-gr/* → เปิด /logout → ใช้ token เดิมเรียก /ocr-gr/credits ยังได้ 200. token ที่หลุด (เครื่องสาธารณะ, log) ใช้ต่อได้จนหมดอายุ. แนะนำ: revoke/blacklist token ตอน logout', 'TC-PKG-044'),
    ('BUG-OCR-54', 'Low', 'แนบสลิปไฟล์เดียวกันให้หลาย order ได้ ไม่มีเตือน',
     'แอดมินแนบสลิปเดียวกันให้ OCR-ORD-20261124-9F2F9A และ -A5F3D1 ได้ทั้งคู่ (200) สถานะเป็น "รอตรวจสอบสลิป" ทั้งสอง. ถ้าลูกค้าส่งสลิปเดิมมาซ้ำ แอดมินอาจยืนยันเครดิต 2 ครั้งจากเงินก้อนเดียว. แนะนำ: เตือนเมื่อ hash สลิปซ้ำ', 'TC-PKG-020'),
    ('BUG-OCR-55', 'Low', 'หน้าซื้อเครดิตไม่อัปเดตหลังชำระ: QR modal ค้าง, ปุ่ม "รีเฟรช" ไม่อัปเดตการ์ดเครดิต',
     'แอดมินยืนยันชำระระหว่างลูกค้าเปิดหน้า: รอ 10 วินาทีหน้าจอยังแสดงเครดิตเดิม (101), กด "รีเฟรช" ตารางแล้วการ์ดเครดิตยัง 101 ต้อง reload ถึงเห็น 131; '
     'บนมือถือเปิด QR ค้างไว้ สลับแอปแล้วกลับมา QR ยังนับถอยหลังต่อทั้งที่จ่ายแล้ว. แนะนำ: ปุ่มรีเฟรชโหลด /credits ด้วย และเช็คสถานะ order เมื่อกลับมาที่หน้า (visibilitychange) หรือ polling ระหว่างเปิด QR', 'TC-PKG-027, TC-PKG-032'),
    ('BUG-OCR-56', 'Medium', 'QR ชำระเงินไม่ใช่ PromptPay จริง และสร้างผ่านเว็บภายนอก api.qrserver.com',
     'รูป QR = https://api.qrserver.com/v1/create-qr-code/?data=PROMPTPAY|ARINCARE|OCR-ORD-…|160.5 — (1) ข้อมูลไม่ใช่ EMV PromptPay แอปธนาคารสแกนจ่ายไม่ได้ '
     '(2) ส่งเลข order และยอดเงินให้บริการภายนอก ถ้าบริการล่มลูกค้าจ่ายไม่ได้ (3) timer 15:00 นับถึง 00:00 แล้ว QR ยังแสดงให้สแกน ไม่มีข้อความหมดเวลา order ยัง PENDING และเปิดใหม่ timer เริ่ม 15:00 ใหม่ทุกครั้ง. ถ้าเป็น placeholder ของ staging ต้องยืนยันว่า production ใช้ QR จริงที่สร้างฝั่ง server', 'TC-PKG-017'),
]
BUGS += [
    ('BUG-OCR-57', 'Low', 'API ปรับเครดิตฟรีรายบริษัทรับค่าทศนิยม 1.5 แล้วปัดเป็น 1',
     'PUT /v3/admin/ocr-gr/credits/free-quota {"company_id":1468,"free_credit_limit":1.5} → 200 และร้าน B limit = 1 (ค่า -1, "abc", ว่าง, null → 422 ถูกต้อง). '
     'หน้าแอดมินกันไว้แล้ว แต่ API ควรปฏิเสธ (validate integer) แทนการปัดเงียบ ๆ', 'TC-CRD-003, TC-ACR-007'),
    ('BUG-OCR-58', 'Low', 'API แอดมินเติมเครดิต / สร้างแพ็กเกจรับจำนวนเครดิต 1.5 แล้วปัดเป็น 1',
     'POST /v3/admin/ocr-gr/credits/orders {"company_id":1469,"credit":1.5,...} → 200 สร้าง OCR-ORD-20261124-8B6074 credit 1; '
     'POST /v3/admin/ocr-gr/credits/packages {"credit":1.5,...} → 200. ค่า -5 / 0 / "abc" / ราคาติดลบ / ชื่อว่าง → 422 ถูกต้อง. '
     'รูปแบบเดียวกับ BUG-OCR-48/57 — แนะนำ validate integer ทุก endpoint ที่รับจำนวนเครดิต', 'TC-AOR-010, TC-APK-006'),
    ('BUG-OCR-59', 'Medium', 'แอดมินแก้ราคาแพ็กเกจระหว่างลูกค้าเปิดหน้ายืนยัน → ลูกค้ากด "ชำระเงิน ฿10.70" แต่ได้ QR ยอด ฿21.40 โดยไม่มีคำเตือน',
     'แพ็กเกจทดสอบราคา 10 → ลูกค้าเปิด modal ยืนยัน (ปุ่ม "ชำระเงิน ฿10.70") → แอดมินแก้ราคาเป็น 20 → ลูกค้ากดชำระ → 200 สร้าง OCR-ORD-20261124-59BAAF ยอด 21.40 '
     'แสดง QR ฿21.40 ทันที ไม่มีข้อความว่าราคาเปลี่ยน. ระบบไม่คิดราคาเก่า (ถูก) แต่ยอดที่ลูกค้ายืนยันกับยอดที่ต้องจ่ายไม่ตรงกัน. '
     'แนะนำ: ส่งราคาที่ลูกค้าเห็นไปด้วย ถ้าไม่ตรงราคาปัจจุบันให้ตอบ 409 แล้วแสดงราคาใหม่ให้ยืนยันอีกครั้ง', 'TC-PKG-021'),
    ('BUG-OCR-60', 'Medium', '[Security] เซิร์ฟเวอร์ยังรับการเชื่อมต่อเข้ารหัสรุ่นเก่า TLS 1.0 / 1.1 (รวม production)',
     'TLS คืออะไร: ระบบเข้ารหัสระหว่างเบราว์เซอร์/แอปกับเซิร์ฟเวอร์ (ตัวที่ทำให้มีรูปกุญแจของ https). TLS 1.0 (ปี 1999) และ 1.1 (ปี 2006) มีช่องโหว่ที่รู้กันแล้ว '
     '(เช่น BEAST, POODLE) ถูกประกาศเลิกใช้ใน RFC 8996 (2021) และเบราว์เซอร์หลักเลิกรองรับแล้ว — รุ่นที่ควรเปิดคือ TLS 1.2 และ 1.3.\n'
     'สิ่งที่พบ: openssl s_client -tls1 และ -tls1_1 ไป app-stg / api-stg / admin-stg.arincare.com → handshake สำเร็จ (ECDHE-RSA-AES256-SHA); '
     'app.arincare.com (production) ก็รับเช่นกัน (ทดสอบแค่ขั้นจับมือ ไม่ได้รับ/ส่งข้อมูล). TLS 1.2 ใช้ได้, TLS 1.3 ไม่รองรับ. http:// redirect ไป https ถูกต้อง.\n'
     'ความเสี่ยง: ผู้ใช้เบราว์เซอร์ใหม่จะใช้ TLS 1.2 อยู่แล้วจึงเสี่ยงต่ำ แต่ผู้โจมตีที่ดักเครือข่ายได้ (เช่น Wi-Fi สาธารณะ) อาจบังคับให้เครื่อง/แอปเก่าลดไปใช้รุ่นที่อ่อนแอ '
     'แล้วถอดข้อมูลบางส่วน เช่น token login; และเป็นข้อบกพร่องที่การตรวจ security / pentest / PCI DSS นับทันที (ระบบมีการชำระเงินค่าแพ็กเกจ).\n'
     'วิธีแก้ (ทีม infra/DevOps — แก้ค่าตั้งค่า ไม่ต้องแก้โค้ดแอป): ปิด TLS 1.0/1.1 ที่ load balancer / web server ให้เหลือ TLS 1.2 ขึ้นไป และเปิด TLS 1.3. '
     'ตรวจซ้ำ: openssl s_client -connect <host>:443 -tls1_1 ต้องล้มเหลว. หลักฐาน: results/ocr-gr/remaining/TC-SEC-006.txt.\n'
     'หมายเหตุ: ไม่ใช่ปัญหาของฟีเจอร์ OCR โดยตรง (กระทบทุกหน้า) — ควรแจ้งทีม infra แยก', 'TC-SEC-006'),
    ('BUG-OCR-61', 'Medium', 'OCR อ่านที่อยู่และชื่อผู้จำหน่ายผิดและไม่คงที่ (วุฒิ) → จับคู่ผู้จำหน่ายไม่ได้',
     'วุฒิ IMG_5171: ที่อยู่ในเอกสาร "251 ซอยสายไหม 6 (ผู้ใหญ่ม่วน) …" → DOC-20261124-011 (2 หน้า) อ่าน "(ผู้ใหญ่เจวน)", DOC-20261124-010 (1 หน้า) อ่าน "(มู่ใหญ่/วน)". '
     'ชื่อ / Tax ID / เลขที่ / วันที่ / PO ถูกต้อง. ตัวอักษรในวงเล็บเล็กมากในภาพถ่าย — ผลกระทบต่ำ (ที่อยู่ไม่ได้ใช้ในการจับคู่ผู้จำหน่าย) '
     'แต่ถ้าสร้างผู้จำหน่ายใหม่จาก OCR ที่อยู่จะผิด', 'TC-WTH-002'),
]
for k in ('BUG-OCR-46', 'BUG-OCR-47', 'BUG-OCR-48', 'BUG-OCR-49', 'BUG-OCR-50',
          'BUG-OCR-51', 'BUG-OCR-52', 'BUG-OCR-53', 'BUG-OCR-54', 'BUG-OCR-55', 'BUG-OCR-56', 'BUG-OCR-57', 'BUG-OCR-58', 'BUG-OCR-59', 'BUG-OCR-60', 'BUG-OCR-61'):
    CONFIRM[k] = '🆕 พบรอบ 24/11 (เคสใช้งานจริง/Security หน้าซื้อเครดิต)'
    FOUND[k] = RUN_1124

# ── 25/11: รีเทสหลัง dev แจ้งแก้ BUG-OCR-46…61 ──
BUGS += [
    ('BUG-OCR-62', 'Critical', 'อัปโหลดเอกสารผ่านหน้าเว็บไม่ได้ทุกไฟล์ — เซิร์ฟเวอร์ปฏิเสธ WebP ว่า "ไฟล์รูปภาพ WebP เสียหายหรือไม่สามารถอ่านขนาดภาพได้"',
     'พบหลัง deploy 25/11 (24/11 ยังอัปโหลด HEIC ผ่านหน้าเว็บได้ — DOC-20261124-009…011).\n'
     'ขั้นตอน: หน้ารายการเอกสาร OCR → อัปโหลด → เลือกไฟล์ HEIC (IMG_5053 DKSH, IMG_5171 วุฒิ) หรือ JPG → กดอัปโหลด → POST /ocr-gr/upload ตอบ 422 ข้อความข้างต้น (ไม่หักเครดิต).\n'
     'สาเหตุที่เห็น: หน้าเว็บแปลงทุกไฟล์เป็น WebP ก่อนส่ง (filename IMG_5053.webp, image/webp). ไฟล์ที่ดักได้ 1.05 MB เป็น WebP แบบ extended (chunk VP8X + ICCP + VP8) '
     'ขนาด 2304×3072 เปิดได้ปกติ (macOS sips อ่านขนาดได้) → ไฟล์ไม่ได้เสีย ฝั่งเซิร์ฟเวอร์อ่านขนาดภาพ WebP แบบ VP8X ไม่ได้.\n'
     'ยิง API ตรง: WebP จากหน้าเว็บ → 422, WebP จาก canvas ของ Chrome (ก็เป็น VP8X) → 422, JPG → 200 (DOC-20261125-001) → ผู้ใช้ที่อัปผ่านหน้าเว็บใช้งานฟีเจอร์ไม่ได้เลย.\n'
     'แนะนำ: ตรวจขนาดภาพด้วยไลบรารีที่รองรับ VP8X (เช่น getimagesize PHP ≥ 7.1 / Imagick) หรืออ่าน canvas width/height จาก chunk VP8X; เพิ่มเทสอัปโหลด WebP จาก canvas ในชุด regression',
     'TC-UPL-007, TC-WTH-002'),
]
CONFIRM['BUG-OCR-62'] = '🆕 พบรอบรีเทส 25/11 (regression หลัง deploy)'
FOUND['BUG-OCR-62'] = RUN_1125
BUG_RETEST.update({k: ('Fixed', '') for k in (
    'BUG-OCR-47', 'BUG-OCR-48', 'BUG-OCR-49', 'BUG-OCR-50', 'BUG-OCR-51', 'BUG-OCR-52', 'BUG-OCR-54', 'BUG-OCR-55', 'BUG-OCR-56', 'BUG-OCR-57', 'BUG-OCR-58', 'BUG-OCR-59', 'BUG-OCR-62')})
CONFIRM.update({
    'BUG-OCR-46': 'รีเทส 25/11: ยังเหมือนเดิม — Origin: https://evil.example → ACAO สะท้อนกลับ + Allow-Credentials: true (TC-PKG-051)',
    'BUG-OCR-47': 'รีเทส 25/11: free / cash / wallet / admin / ว่าง → 422 "invalid_payment_type" ไม่สร้าง order; ตอนนี้รับเฉพาะ transfer (หน้าเว็บเอา QR พร้อมเพย์ออก)',
    'BUG-OCR-48': 'รีเทส 25/11: package_id 0 / -1 / 1.5 / abc / 1abc / ค่าใหญ่ / ว่าง → 422 ทั้งหมด ไม่สร้าง order',
    'BUG-OCR-49': 'รีเทส 25/11: คำขอพร้อมกัน 2 ครั้ง → 200/200 ได้ order เดียว (reused); ยิงต่อเนื่อง → 429 rate_limit_exceeded; เพดาน order รอชำระ 5 รายการ → 429 pending_order_limit_reached',
    'BUG-OCR-50': 'รีเทส 25/11: token หมดอายุตอนกด "ชำระเงิน" → API 401 ไม่สร้าง order และหน้าจอแจ้งเซสชันหมดอายุแล้ว (TC-PKG-031)',
    'BUG-OCR-51': 'รีเทส 25/11: ยกเลิก order (200) แล้วยืนยันชำระ → 422 สถานะคง CANCELLED wallet ไม่เปลี่ยน (TC-PKG-018)',
    'BUG-OCR-52': 'รีเทส 25/11 ร้าน B: OCR-ORD-20261125-5B0DDA ยืนยันชำระ → ใช้ 1 เครดิต → แอดมินยกเลิก → 422 ไม่ให้ยกเลิก wallet ไม่ติดลบ (TC-PKG-054)',
    'BUG-OCR-53': 'รีเทส 25/11: ยังเหมือนเดิม — token ที่หน้าเว็บใช้ หลัง /logout ยังเรียก API ได้ 200 (TC-PKG-044)',
    'BUG-OCR-54': 'รีเทส 25/11: แนบสลิปไฟล์เดียวกันกับ order ที่สอง → 422 (TC-PKG-020)',
    'BUG-OCR-55': 'รีเทส 25/11: ไม่มี QR modal แล้ว; กลับมาจากแอปอื่นการ์ดเครดิตอัปเดต และปุ่ม "รีเฟรช" อัปเดตการ์ดเครดิตแล้ว (TC-PKG-027, TC-PKG-032) — ยังไม่อัปเดตเองถ้าไม่กด',
    'BUG-OCR-56': 'รีเทส 25/11: ถอด QR พร้อมเพย์ (api.qrserver.com) ออกทั้งหมด เหลือโอนเงิน + ลูกค้าแนบสลิปเอง (TC-PKG-017)',
    'BUG-OCR-57': 'รีเทส 25/11: PUT free-quota ค่า 1.5 / "1.5" / 2.7 / -1 / abc / null → 422 ทั้งหมด limit คง 5',
    'BUG-OCR-58': 'รีเทส 25/11: เติมเครดิต credit 1.5 → 422; สร้างแพ็กเกจ credit 1.5 → 422 (TC-AOR-010, TC-APK-006)',
    'BUG-OCR-59': 'รีเทส 25/11: หน้าเว็บส่ง expected_price / expected_credit ไปด้วย → แอดมินแก้ราคาระหว่างเปิด modal แล้วกดชำระ → 409 package_price_changed ไม่สร้าง order (TC-PKG-021)',
    'BUG-OCR-60': 'รีเทส 25/11: ยังเหมือนเดิม — openssl -tls1 / -tls1_1 จับมือสำเร็จทั้ง app-stg / api-stg / admin-stg และ app.arincare.com (production)',
    'BUG-OCR-61': 'รีเทส 25/11: ยังไม่แก้ และเป็นกับทุกใบ — อัปผ่านหน้าเว็บใบอื่นของวุฒิ 6 ใบ อ่านคำในวงเล็บผิดทั้ง 6 และไม่ซ้ำกันเลย: IMG_5162 "(ยูโทเปียวัน)" DOC-20261125-005, IMG_5167 "(ภูมิฐิติวรรณ)" -006, IMG_5174 "(สุขุมวัฒน์)" -007, IMG_5179 "(ผู้ใหญ่ทวน)" -008, IMG_5183 "(ผู้ใหญ่อำนวย)" -009, IMG_5187 "(หมู่บ้านร่วม)" -010; IMG_5171 ผ่านหน้าเว็บ "(ยูเจริญ/วาน)" -003 (มีแค่ JPG ผ่าน API -002 ที่ถูก) → ถูก 1/8 ครั้ง. ส่วนอื่นของที่อยู่ (251 ซอยสายไหม 6 … 10220) และ Tax ID 0105553062682 ถูกทุกใบ; ภาพต้นฉบับพิมพ์ "(ผู้ใหญ่ม่วน)" อ่านออกชัด. พบเพิ่ม: ชื่อบริษัทอ่านผิด 3/6 ใบ — "วุฒิ อินเตอร์ดรัก" (5167), "วูทิ อินเตอร์ดรักส์" (5174), "วุฒิ อินเตอร์เทรด" (5187) → อาจกระทบการจับคู่ผู้จำหน่ายด้วยชื่อ — ตรวจหน้าตรวจสอบแล้ว (อ่านอย่างเดียว ไม่บันทึก): ใบชื่อถูก (DOC-20261125-008) กด "ใช้ค่าจาก OCR" → จับคู่ SUP00011 "ตรงกัน"; 3 ใบชื่อผิด (-006, -007, -010) จับคู่ไม่ได้ → เปิดหน้าต่าง "เลือกผู้จัดจำหน่าย" ให้เลือกเอง, ปุ่ม "ค้นหาตามชื่อนี้" (ชื่อที่ OCR อ่านผิด) ได้ 0 รายการ, ค้นด้วยเลขภาษี 0105553062682 ที่ OCR อ่านถูกก็ได้ 0 รายการ — เพราะผู้จำหน่าย SUP00011 ใน master ไม่มีเลขภาษี (place.tax_payer_id = null) และเก็บที่อยู่ผิดเป็น "(มุไทยม่วน)" (สร้างจาก OCR เมื่อ 9/11) → ผู้ใช้ต้องพิมพ์ค้น "วุฒิ" เอง เสี่ยงกด "สร้างผู้จัดจำหน่ายใหม่" ได้ผู้จำหน่ายซ้ำชื่อผิด. หลักฐาน: results/ocr-gr/bug61/*.png, supplier-match.jsonl. ดูเหมือน OCR เดาคำในวงเล็บแทนการอ่านตัวอักษร. ทดสอบเทียบ 25/11: อัป 6 ใบเดิมเป็น JPG ขนาดเต็ม 4032×3024 (~2.4 MB) ผ่าน API (DOC-20261125-011…016) เทียบกับผ่านหน้าเว็บ (WebP 2304×3072 ~1 MB): ชื่อถูก 5/6 vs 3/6, ที่อยู่ถูก 1/6 vs 0/6 (ได้ "(รุ่งเหมู่วอน)", "(หมู่บ้านอมรินทร์)", "(อู่ใหญ่วรรณ)", "(หมู่บ้านวุ่น)", "(หมู่บ้านร่วม)") → ความละเอียดช่วยเรื่องชื่อ แต่คำในวงเล็บยังผิดเกือบทุกใบ = โมเดลเดาคำ ไม่ได้อ่านตามตัวอักษร (ตัวอย่างน้อย ผลแต่ละรอบไม่คงที่) — ปรับระดับจาก Low เป็น Medium (25/11) เพราะเป็นทุกใบและชื่อที่ผิดทำให้จับคู่ผู้จำหน่ายไม่ได้',
    'BUG-OCR-62': 'รีเทส 25/11 (หลัง dev แจ้งแก้): อัป HEIC วุฒิ / DKSH ผ่านหน้าเว็บ → 200 → READY (DOC-20261125-003, -004) หักเครดิตปกติ',
})
for k in ('BUG-OCR-46', 'BUG-OCR-53', 'BUG-OCR-60'):
    BUG_RETEST[k] = ('Open', '')

# ── 26/11: รีเทส BUG-OCR-61 → Fixed, แยกที่อยู่เพี้ยน 1 ตัวอักษรเป็น BUG-OCR-63 ──
BUG_RETEST['BUG-OCR-61'] = ('Fixed', '')
CONFIRM['BUG-OCR-61'] = ('รีเทส 26/11 (หลัง dev แจ้งแก้): อัปผ่านหน้าเว็บ วุฒิ 6 ใบเดิม (DOC-20261126-001…006) → ชื่อบริษัทถูก 6/6 (เดิม 3/6), '
    'กด "ใช้ค่าจาก OCR" จับคู่ SUP00011 "ตรงกัน" 6/6 ไม่เปิดหน้าต่างเลือกเอง (เดิม 3/6), Tax ID / เลขที่เอกสารถูก 6/6. '
    'คำในวงเล็บของที่อยู่ไม่เดาเป็นคำใหม่แล้ว เหลือเพี้ยน 1 ตัวอักษร 5/6 ใบ → ปิดเป็น Fixed และแยกเป็น BUG-OCR-63 (Low). '
    'หลักฐาน: results/ocr-gr/bug61/retest1126-*.png, retest-1126.jsonl.\n\nประวัติ 25/11: ' + CONFIRM['BUG-OCR-61'])
BUGS += [
    ('BUG-OCR-63', 'Low', 'OCR อ่านคำในวงเล็บของที่อยู่ผู้จำหน่ายเพี้ยน 1 ตัวอักษร (วุฒิ "(ผู้ใหญ่ม่วน)")',
     'แยกจาก BUG-OCR-61 (26/11). เอกสารพิมพ์ "251 ซอยสายไหม 6 (ผู้ใหญ่ม่วน) ถนนสายไหม แขวงสายไหม เขตสายไหม กรุงเทพมหานคร 10220".\n'
     'อัปผ่านหน้าเว็บ 6 ใบ: IMG_5167 (DOC-20261126-002) ถูก; "(ผู้ใหญ่ม้วน)" (ไม้โทแทนไม้เอก) IMG_5162 / 5174 / 5179 (-001, -003, -004); '
     '"(ผู้ใหญ่น่วม)" (สลับ ม/น) IMG_5183 / 5187 (-005, -006). ส่วนอื่นของที่อยู่ ชื่อ และ Tax ID ถูกทุกใบ.\n'
     'ผลกระทบต่ำ: ไม่กระทบการจับคู่ผู้จำหน่าย (จับคู่ได้ 6/6) แต่ถ้าสร้างผู้จำหน่ายใหม่จาก OCR ที่อยู่จะผิด 1 ตัวอักษร. '
     'ข้อมูลเดิมที่ค้าง: SUP00011 ใน master ยังเก็บที่อยู่ "(มุไทยม่วน)" และไม่มีเลขภาษี (place.tax_payer_id = null) — ควรแก้ข้อมูลหรือให้อัปเดตจาก OCR ได้.\n'
     'หลักฐาน: results/ocr-gr/bug61/retest-1126.jsonl, retest1126-*.png, original-header.jpg', 'TC-WTH-002'),
]
CONFIRM['BUG-OCR-63'] = '🆕 แยกจาก BUG-OCR-61 รอบรีเทส 26/11'
FOUND['BUG-OCR-63'] = RUN_1126
BUG_RETEST['BUG-OCR-63'] = ('Invalid', '')
CONFIRM['BUG-OCR-63'] = ('ปิด 30/11 — Invalid (ค่าคาดหวังผิด ไม่ใช่บั๊ก OCR): ซูมภาพความละเอียดเต็ม IMG_5179 แล้ว เอกสารพิมพ์ "(ผู้ใหญ่ม้วน)" ไม้โท ไม่ใช่ "(ผู้ใหญ่ม่วน)" ตาม golden — '
    'ผล 26/11 ที่อ่าน "ม้วน" 3 ใบจึงถูก. รีเทส 30/11 หลัง dev ทำ ENH-4096PX (ภาพ WebP ด้านยาวสูงสุด 4096 px q=0.98 + header zoom + โมเดล gemini-4-hydrogen): '
    'อัปผ่านหน้าเว็บ 6 ใบ (DOC-20261130-001…006) → ที่อยู่ "(ผู้ใหญ่ม้วน)" ถูก 6/6 คงที่ทุกใบ, ชื่อ / Tax ID / เลขที่ ถูก 6/6, จับคู่ SUP00011 6/6; '
    'รูปที่เก็บบนเซิร์ฟเวอร์เป็น WebP 3024×4032 ~3.2 MB (เท่าต้นฉบับ — เดิม 2304×3072 ~1 MB); AI Runs ทั้ง OCR/MATCH ใช้ gemini-4-hydrogen. '
    'แก้ golden.json แล้ว ("ม้วน", "ดรักส์"). ข้อมูลค้าง: SUP00011 ใน master ยังเก็บที่อยู่ "(มุไทยม่วน)" และไม่มีเลขภาษี. หลักฐาน: results/ocr-gr/bug63/')
CONFIRM['BUG-OCR-61'] = ('หมายเหตุ 30/11: ค่าคาดหวังที่อยู่ที่ใช้ตลอดบั๊กนี้ "(ผู้ใหญ่ม่วน)" ผิด — เอกสารจริงพิมพ์ "(ผู้ใหญ่ม้วน)" (ไม้โท) จึงนับถูกผิดของคำในวงเล็บใหม่: '
    '25/11 ทุกครั้งยังผิด (ได้คำอื่นทั้งหมด รวม "(ผู้ใหญ่ม่วน)" ของ DOC-20261125-014 ที่เคยนับว่าถูก), 26/11 ถูก 3/6. ข้อสรุปเรื่องชื่อและการจับคู่ผู้จำหน่ายไม่เปลี่ยน.\n\n' + CONFIRM['BUG-OCR-61'])

# ── ชีต Bugs ──
wbug = wb.create_sheet('Bugs', index=wb.sheetnames.index('Traceability'))
wbug.append(['Bug ID', 'Severity', 'สรุป', 'รายละเอียด / หลักฐาน', 'TC ที่เกี่ยวข้อง', 'สถานะ', f'ผลรีเทส (ล่าสุด {RUN_1130})', 'พบเมื่อ'])
for b in BUGS:
    st, res = BUG_RETEST.get(b[0], ('Open', 'บั๊กใหม่จากรอบรีเทส'))
    res = CONFIRM.get(b[0], res)
    wbug.append([*b, st, res, FOUND.get(b[0]) or ('2026-11-04' if b[0] in BUG_RETEST and b[0] < 'BUG-OCR-09' else ('2026-11-06' if b[0] in BUG_RETEST and st != 'Change Request' else RETEST))])
for i in range(1, 9):
    style_like(wbug.cell(1, i), ws.cell(1, 1))
sev_fill = {'Critical': 'FFF4CCCC', 'High': 'FFFCE4D6', 'Medium': 'FFFFF2CC', 'Low': 'FFE2EFDA'}
for row in wbug.iter_rows(min_row=2):
    row[1].fill = PatternFill('solid', fgColor=sev_fill[row[1].value])
    for c in row:
        c.alignment = Alignment(wrap_text=True, vertical='top')
st_fill = {'Invalid': 'FFEDEDED', 'Change Request': 'FFDDEBF7', 'Fixed': 'FFE2EFDA', 'Open': 'FFF4CCCC', 'Pending Verify': 'FFFFF2CC', 'Not Retested': 'FFEDEDED', 'Invalid?': 'FFEDEDED'}
for row in wbug.iter_rows(min_row=2):
    row[5].fill = PatternFill('solid', fgColor=st_fill[row[5].value])
for w, letter in zip([13, 10, 50, 70, 22, 15, 60, 12], 'ABCDEFGH'):
    wbug.column_dimensions[letter].width = w
wbug.freeze_panes = 'A2'

# ── ชีต UX Feedback: ความเห็น UX/UI จาก PO (26/11, 30/11) + เคสตรวจหลัง dev แก้ ──
_UX = 'results/ocr-gr/ux-feedback/po-2026-11-26-'
_LIST, _VERIFY = 'รายการใบรับสินค้า (OCR)', 'ตรวจสอบใบรับสินค้า'
UX = [  # (ID, หน้า, ความเห็น PO, สิ่งที่ต้องแก้, Priority, เคสตรวจหลังแก้, ภาพ)
    ('UX-OCR-01', _LIST, 'ปุ่มนี้ยังไม่ต้องมีตอนเริ่มแรกที่ทดสอบกับ Beta user ซ่อนปุ่มกับหน้านี้ไว้ก่อน ทดสอบเสร็จแล้วค่อยเอาขึ้น',
     'ซ่อนปุ่ม "ซื้อเครดิต" และหน้าซื้อเครดิตช่วง Beta', 'High',
     '1) หน้ารายการไม่มีปุ่ม "ซื้อเครดิต" 2) เปิด URL หน้าซื้อเครดิตตรง ๆ ไม่เข้าได้ (redirect / 404) 3) การ์ดเครดิตยังแสดงยอดคงเหลือ 4) ถาม dev ว่าปิดฝั่ง API ด้วยไหม — '
     'ถ้าปิดแค่หน้าจอ เคส TC-PKG-* ที่ทดสอบผ่านหน้าจอต้องตั้ง Not Run ช่วง Beta', [2]),
    ('UX-OCR-02', _VERIFY, 'Notification / warning message ควรรวมอยู่ที่เดียวกันไหม ตอนนี้ message ดูกระจัดกระจายทั้งหน้า',
     'รวม warning ไว้ที่เดียว (ตอนนี้มี: แบนเนอร์ "ตรวจพบเอกสารมากกว่า 1 ใบ", "แจ้งเตือนใบส่งของซ้ำในระบบ" ในการ์ดผู้จัดจำหน่าย, ป้าย "ไม่ตรงกัน", ข้อความที่แถบล่าง)', 'Medium',
     'เปิดเอกสารที่มีหลายใบ + เลขซ้ำ + ผู้จัดจำหน่ายไม่ตรง (เช่น DOC-20261120-008) → warning ทั้งหมดอยู่ในพื้นที่เดียว ครบทุกเรื่อง ไม่ซ้ำกัน; '
     'แก้ผู้จัดจำหน่ายให้ตรงแล้ว warning เรื่องนั้นหายไป', [1]),
    ('UX-OCR-03', _VERIFY, 'คำอธิบายใน warning message ยังยาวและอ่านดูงง ๆ ปรับสั้นกระชับกว่านี้',
     'ย่อข้อความ warning ให้สั้น บอกปัญหา + สิ่งที่ต้องทำ', 'Medium',
     'ข้อความแต่ละ warning ไม่เกิน 1–2 บรรทัดที่ความกว้าง 1440px บอกว่าเกิดอะไรและต้องทำอะไร; ตรวจที่มือถือไม่ล้นกรอบ', [1]),
    ('UX-OCR-04', _VERIFY, 'ปุ่ม, warning message label ดูเหมือนกันไม่รู้ว่าอันไหนคลิกได้คลิกไม่ได้ ควรปรับรูปแบบ ui element ให้ชัดเจน',
     'แยกหน้าตาปุ่มกับป้ายสถานะ (ป้าย "ไม่ตรงกัน ผู้จัดจำหน่ายไม่ตรงกับเอกสาร" กับปุ่ม "ใช้ตามเอกสาร" เป็นกรอบเหลืองเหมือนกัน)', 'Medium',
     'ป้ายไม่มี cursor pointer / hover; ปุ่มมีลักษณะปุ่มชัด (พื้นหลังทึบหรือขอบ + hover + cursor pointer) และต่างจากป้ายจนแยกได้ด้วยตา', [1]),
    ('UX-OCR-05', _VERIFY, 'สลับสรุปยอดชำระ panel มาไว้เป็นแนวนอนตรงนี้อาจจะดีกว่า เพราะกล่องนี้มีเนื้อหาลักษณะตามแนวนอน (ตามเอกสาร vs คำนวณ) '
     'แล้วก็ข้อมูลมีความสำคัญมากกว่าหมายเหตุกับประวัติ ดังนั้นควรอยู่บน ๆ ต่อจากรายการสินค้าเลย',
     'ย้าย "สรุปยอดชำระ" มาต่อจากรายการสินค้า เป็นแนวนอนเต็มความกว้าง', 'Low',
     'ลำดับบนหน้า: ผู้จัดจำหน่าย → รายการสินค้า → สรุปยอดชำระ (เต็มความกว้าง) → หมายเหตุ / ประวัติ; ค่าตามเอกสาร / คำนวณ / ยอดสุทธิ และการแก้ส่วนลด / VAT ยังทำงานเหมือนเดิม', [3]),
    ('UX-OCR-06', _VERIFY, 'ทำ scrolling content panel เพื่อ fixed height ให้เท่ากับกล่องหมายเหตุ แล้วเอาไว้ข้างกัน',
     '"ประวัติการดำเนินการ" เป็นกล่องสูงคงที่ เลื่อนดูได้ วางข้างกล่องหมายเหตุ', 'Low',
     'กล่องประวัติสูงเท่ากล่องหมายเหตุ อยู่ข้างกัน; เอกสารที่มีประวัติหลายรายการ (บันทึกร่างหลายครั้ง) เลื่อนดูในกล่องได้ หน้าไม่ยาวขึ้น; มือถือเรียงบน-ล่าง', [3]),
    # ── รอบ 2 (30/11) ภาพ results/ocr-gr/ux-feedback/po-2026-11-30-{1..4}.jpg ──
    ('UX-OCR-07', _VERIFY, 'กดที่ error notice แล้ว focus ไปที่ field ที่มีปัญหา จะช่วยได้เยอะครับ เนื่องจากหน้านี้มี field ให้กรอก มีจำนวนสินค้ารายการเยอะ '
     'ถ้ากดแล้วไปโฟกัสที่ field ที่มีประเด็นทันทีจะช่วยได้เยอะ',
     'แต่ละแถวในกล่อง "ข้อควรตรวจสอบก่อนยืนยัน" กดได้ → เลื่อนหน้าไปที่จุดที่มีปัญหาและ focus / ไฮไลต์ field นั้น '
     '(เลขใบส่งของซ้ำ → ช่อง "หมายเลขใบกำกับภาษี"; ผู้จัดจำหน่ายไม่ตรง → การ์ดผู้จัดจำหน่าย / ช่องผู้จัดจำหน่ายในระบบ; สินค้าที่ยังไม่จับคู่ → แถวสินค้านั้น แม้อยู่หน้าอื่นของตาราง)', 'Medium',
     'เปิดเอกสารที่มี warning หลายแบบ (เช่น DOC-20261120-008) → กดทีละแถว: หน้าเลื่อนไปถึง field ที่เกี่ยว, field ได้ focus หรือไฮไลต์ชัด; แถว warning มี cursor pointer; '
     'สินค้าที่ไม่จับคู่อยู่หน้า 2 ของตาราง → กดแล้วสลับไปหน้า 2 ให้; ใช้คีย์บอร์ด (Tab + Enter) ได้', ['po-2026-11-30-1']),
    ('UX-OCR-08', _LIST, 'ควรให้อยู่ในหน้าเดียวไม่มี scroll ซ้ายขวาครับ ดิ้นไปมาใช้งานยาก',
     'ตารางรายการใบรับสินค้าพอดีความกว้างหน้า ไม่มี scroll แนวนอน (ตอนนี้คอลัมน์ปุ่มขวาสุดถูกตัด ต้องเลื่อนขวาถึงจะกดได้)', 'Medium',
     'ที่ 1280 / 1440 / 1920px ตารางไม่มี scroll แนวนอน ปุ่มคอลัมน์ขวาสุดเห็นครบและกดได้; แถวที่ชื่อผู้จัดจำหน่ายยาวที่สุดก็ยังไม่ดันตารางล้น', ['po-2026-11-30-2']),
    ('UX-OCR-09', _LIST, 'ชื่อ sup ถ้ายาวควรแบ่งเป็น 2 บรรทัดได้ครับ (แต่ห้ามตัด ...)',
     'คอลัมน์ผู้จัดจำหน่ายตัดขึ้นบรรทัดใหม่ได้ (2 บรรทัด) ห้ามตัดด้วย "…"', 'Low',
     'แถวชื่อยาว "บริษัท วุฒิ อินเตอร์ดรักส์ 2010 จำกัด WOOTHI INTERDRUGS 2010 CO., LTD. (สำนักงานใหญ่)" แสดงครบทุกตัวอักษร ขึ้น 2 บรรทัด ไม่มี "…"; ชื่อสั้นยังอยู่บรรทัดเดียว', ['po-2026-11-30-2']),
    ('UX-OCR-10', _VERIFY, 'ตามเอกสารที่อ่านมาใช้สีเทาหรือสีน้ำเงินจาง ๆ ดีกว่าครับ ใช้สีแดง = error',
     'ค่า "ตามเอกสาร" ในสรุปยอดชำระ (หัวคอลัมน์, ราคารวม / ส่วนลด / VAT, ยอดสุทธิตามเอกสาร, ลิงก์ "ตามเอกสาร" มุมขวาบน) เปลี่ยนจากส้มแดงเป็นเทาหรือน้ำเงินจาง; '
     'ปุ่ม ฿ ของส่วนลดที่เลือกอยู่เป็นสีแดง ควรใช้สีเลือกปกติแบบปุ่ม "รวม" ของ VAT; สงวนสีแดงไว้สำหรับ error (เช่น ยอดไม่ตรงกัน)', 'Medium',
     'เอกสารที่ยอดตรง → ไม่มีสีแดง / ส้มเลยในกล่องสรุปยอด; เอกสารที่ยอดไม่ตรง → มีแดงเฉพาะจุดที่ผิด; ปุ่ม ฿ / % ที่เลือกใช้สีเดียวกับปุ่มเลือก VAT', ['po-2026-11-30-3']),
    ('UX-OCR-11', _VERIFY, 'ตารางนี้โดนตัดทำงานไม่ถนัด ต้อง scroll ไปมา — 1. ทำตรงที่ดูเอกสารดั้งเดิม panel ให้เป็นแบบ collapsible ได้คือกดเลื่อนพับเก็บได้ '
     'ตรงส่วนตารางนี้ก็ขึ้นมาเต็มหน้าจอ full width',
     'แผงดูเอกสารต้นฉบับด้านซ้ายพับเก็บ / กางได้ → พับแล้วตารางรายการสินค้าขยายเต็มความกว้าง ไม่ต้อง scroll แนวนอน', 'Medium',
     'มีปุ่มพับ / กางแผงเอกสาร; พับแล้วตารางสินค้าเต็มความกว้าง เห็นทุกคอลัมน์ (ราคา / ฿) ไม่มี scroll แนวนอนที่ 1440px; กางกลับแล้วภาพเอกสารยังอยู่ที่ zoom / หน้าเดิม; '
     'ค่าที่กรอกในตารางไม่หายระหว่างพับ / กาง', ['po-2026-11-30-4']),
    ('UX-OCR-12', _VERIFY, '2. ทำเป็น 2 บรรทัด บรรทัดแรก จำนวน หน่วย ราคา บรรทัดสอง LOT วันผลิต วันหมดอายุ',
     'แต่ละแถวสินค้าแบ่ง 2 บรรทัด: บรรทัดแรก จำนวน / แถม / หน่วย / ราคา, บรรทัดสอง LOT / MFG / EXP', 'Medium',
     'ทุกแถวสินค้าแสดง 2 บรรทัดตามนี้ ไม่มี scroll แนวนอน; LOT / MFG / EXP ที่ OCR อ่านได้แสดงในบรรทัดสอง แก้ไขได้; บันทึกร่างแล้วเปิดใหม่ค่าไม่หาย; '
     'ยืนยันสร้างใบรับสินค้าแล้ว LOT / MFG / EXP ไปถึงใบรับสินค้าครบ', ['po-2026-11-30-4']),
    # ── QA พบระหว่างเทสเคสขอบ 2/12 — ภาพ results/ocr-gr/ux-feedback/qa-2026-12-02-1.jpg (จาก edge/addon-row-1440.png) ──
    ('UX-OCR-13', _VERIFY, '(QA) ช่อง ฿ (span.input-group-addon.ocr-price-addon) ท้ายช่องราคาซื้อ / ส่วนลดในแถวสินค้า สูงเกินช่อง input — ล้นลงมาใต้ขอบช่อง 5px',
     'ให้ ฿ สูงเท่า input: วัดได้ ฿ 18×36px แต่ input 31px (.input-group 36px, addon display:flex ถูกยืดตาม group) เท่ากันทุกจอ 1280 / 1440 / 1920px; '
     'แก้เช่น .ocr-price-addon { height: 31px; align-self: flex-start } หรือให้ input ยืดเต็ม group', 'Low',
     'ช่อง ฿ ท้ายราคาซื้อและส่วนลดสูงเท่าช่อง input ขอบบน-ล่างตรงกันที่ 1280 / 1440 / 1920px; ตอนช่องขึ้นกรอบแดง (ค่าไม่ถูกต้อง) ก็ยังเท่ากัน; '
     'ตรวจ ฿ ของช่องส่วนลดในกล่องสรุปยอด (input-summary-discount-value) ด้วย', ['qa-2026-12-02-1']),
]
_DOC8 = 'DOC-20261120-008 (มี 2 ใบในรายการเดียว + เลขซ้ำ + ผู้จัดจำหน่ายไม่ตรง)'
UX_RES = {  # ผลทดสอบหลัง dev แก้ (อ่านอย่างเดียว บล็อกคำขอเขียน) — ภาพ results/ocr-gr/ux-feedback/retest/
    'UX-OCR-01': ('Pass', 'หน้ารายการไม่มีปุ่ม "ซื้อเครดิต" เหลือแค่ "อัปโหลดใบรับสินค้า"; เปิด /companies/packages/gr-ocr ตรง ๆ ขึ้น "ไม่พบหน้าที่คุณต้องการ"; '
                  'การ์ดเครดิตยังแสดง "เครดิตคงเหลือ 247 (ฟรีรายเดือน 0/5 · ซื้อเพิ่ม 247)"; API ปิดด้วย: GET /ocr-gr/packages และ POST /ocr-gr/packages/purchase → 403 credit_purchase_disabled '
                  '(ไม่สร้าง order); หน้าตั้งค่าบริษัทไม่มีลิงก์แพ็กเกจ OCR. ไม่ได้ทดสอบสวิตช์ feature flag / dialog ยืนยันในหลังบ้าน (กระทบทุกร้านบน staging)'),
    'UX-OCR-02': ('Pass', f'{_DOC8}: warning รวมเป็นกล่องเดียวบนสุด "ข้อควรตรวจสอบก่อนยืนยัน (3 รายการ)" ครบ 3 เรื่อง; กล่องเลขซ้ำในการ์ดผู้จัดจำหน่ายถูกเอาออก. '
                  'ยังมีป้าย "ไม่ตรงกัน" ในการ์ดผู้จัดจำหน่าย และข้อความ "รอยืนยันผู้จัดจำหน่าย (หัวข้อที่ 1)" ที่แถบล่าง — เป็นสถานะ ณ จุดนั้น สั้น ไม่ซ้ำเนื้อหา'),
    'UX-OCR-03': ('Pass', f'{_DOC8}: แต่ละเรื่องเหลือ 1 บรรทัด รูปแบบ "ปัญหา — สิ่งที่ต้องทำ" เช่น "พบเอกสาร 2 ใบในรายการเดียว (…) — ตรวจรายการและยอดรวมให้ครบ (ครั้งหน้าแนะนำอัปโหลดทีละ 1 ใบ)" '
                  '(เดิมเป็นย่อหน้า 2 บรรทัด). ข้อความเลขซ้ำยังยาวที่สุดแต่ไม่ล้นบรรทัดที่ 1440px. มือถือ 390px: ไม่ล้นจอ (กล่องกว้าง 355px ไม่มี scroll แนวนอน) '
                  'แต่ละเรื่อง 2–3 บรรทัด (เกินเป้า 1–2 บรรทัดเล็กน้อย เพราะมีเลขเอกสารในวงเล็บ — รับได้)'),
    'UX-OCR-04': ('Pass', f'{_DOC8}: ป้าย "ไม่ตรงกัน" เป็น <span> ตัวอักษรแดงพื้นชมพูอ่อน ไม่มีขอบ cursor ปกติ; ปุ่ม "ใช้ตามเอกสาร" เป็น <button> พื้นเขียวทึบตัวขาว '
                  'cursor pointer, "เปลี่ยนผู้จัดจำหน่าย" พื้นน้ำเงินทึบ → แยกได้ชัดว่าอันไหนกดได้'),
    'UX-OCR-05': ('Pass', f'{_DOC8}: ลำดับ ผู้จัดจำหน่าย → รายการสินค้า → สรุปยอดชำระ (เต็มความกว้าง แนวนอน: ตารางตามเอกสาร / คำนวณ + กล่องยอดสุทธิด้านขวา) → หมายเหตุ / ประวัติ. '
                  'ไม่ได้ทดสอบการแก้ส่วนลด / VAT (เทสนี้อ่านอย่างเดียว)'),
    'UX-OCR-06': ('Pass', 'ประวัติการดำเนินการอยู่ข้างกล่องหมายเหตุ สูงเท่ากัน (277px); DOC-20261124-011 มีประวัติ 6 รายการ (มากที่สุดในร้าน) → มีแถบเลื่อนในกล่อง '
                  'รายการสุดท้ายถูกตัดอยู่ในกล่อง หน้าไม่ยาวขึ้น; มีป้ายจำนวน "6 รายการ". ยังไม่ได้ตรวจที่ขนาดมือถือ'),
    # รอบ 2 รีเทส 2/12 หลัง dev แก้ (อ่านอย่างเดียว บล็อกคำขอเขียน — ไม่มีคำขอเขียนหลุด) — ภาพ results/ocr-gr/ux-feedback/retest3/, dump.json / dump2.json
    'UX-OCR-07': ('Pass', f'{_DOC8}: แต่ละแถว warning มี <button> (ocr-*-warning-btn) cursor pointer กด Tab ถึง; กด "เลขที่ใบส่งของซ้ำ" → เลื่อนลง focus ช่องหมายเลขใบกำกับภาษี '
                  '+ ไฮไลต์ (ocr-focus-highlight), "ผู้จัดจำหน่ายไม่ตรง" → focus การ์ดผู้จัดจำหน่ายในระบบ + ไฮไลต์, "พบเอกสาร 2 ใบ" → ช่องหมายเลขใบกำกับภาษี; '
                  'Tab + Enter ได้ผลเหมือนคลิก. มี warning ใหม่ "สินค้าที่ยังไม่จับคู่ (4 รายการ) — คลิกเพื่อไปยังแถวที่ #1" → focus ปุ่มเลือกสินค้าแถว 1. '
                  'ยังไม่ได้ทดสอบกรณีสินค้าที่ไม่จับคู่อยู่หน้า 2 ของตาราง (ไม่มีเอกสารทดสอบที่ตรงเงื่อนไข)'),
    'UX-OCR-08': ('Pass', 'ที่ 1280 / 1440 / 1920px ไม่มี scroll แนวนอน (ทั้งหน้าและ .table-responsive) ทั้งหน้าแรกและผลค้น "วุฒิ"; คอลัมน์ขวาสุด "การกระทำ" (ปุ่มตรวจสอบ) เห็นครบ'),
    'UX-OCR-09': ('Pass', 'ชื่อ "บริษัท วุฒิ อินเตอร์ดรักส์ 2010 จำกัด WOOTHI INTERDRUGS 2010 CO., LTD. (สำนักงานใหญ่)" ขึ้น 2 บรรทัด (white-space: normal) ครบทุกตัวอักษร '
                  'ไม่มี "…" / line-clamp ทั้ง 3 ขนาดจอ; ชื่อสั้น "TR company" บรรทัดเดียว'),
    'UX-OCR-10': ('Pass', 'กล่อง "ตามเอกสาร" (ราคารวม / ส่วนลด / VAT / ยอดสุทธิ) เป็นเทา: ตัวอักษร rgb(71,85,105) พื้น rgb(241,245,249); ป้าย "ตามเอกสาร" ทั้ง 5 จุดเทา rgb(100,116,139); '
                  'ปุ่ม ฿ ที่เลือกเป็นน้ำเงิน active-blue rgb(37,99,235) เหมือนปุ่ม VAT ที่เลือก; ไม่มีสีแดงในกล่องสรุปยอดเลย. '
                  'ยังไม่ได้ตรวจกรณียอดไม่ตรง (ไล่ดู 25 เอกสารรอตรวจไม่พบใบที่ยอดไม่ตรง)'),
    'UX-OCR-11': ('Pass', 'มีปุ่มพับ (btn-collapse-doc-viewer, title "พับเก็บแผงเอกสารเพื่อให้ตารางขยายเต็มหน้าจอ") → แผงเหลือแถบแคบ 44px "แสดงภาพเอกสาร" '
                  'ตารางสินค้า 925→1302px ที่ 1440px; กาง (btn-expand-doc-viewer) กลับ 423px zoom ยังเป็น 140% เท่าเดิม; ค่าที่พิมพ์ (จำนวน 77, LOT) ไม่หายระหว่างพับ / กาง. '
                  'หมายเหตุ: รีโหลดหน้าแล้วแผงกลับมากาง (ไม่จำสถานะพับ) และ zoom กลับ 100%'),
    'UX-OCR-12': ('Pass', 'แถวสินค้าแบ่ง 2 บรรทัด (ocr-item-line-1 / -2): บรรทัดแรก จำนวน · แถม · หน่วย · ราคา · ส่วนลด, บรรทัดสอง LOT · MFG · EXP มีป้ายกำกับทุกช่อง; '
                  'ตารางเหลือ 6 คอลัมน์ ไม่มี scroll แนวนอนแม้แผงเอกสารกางอยู่ ที่ 1440px (ตาราง 925px) และ 1280px (813px). '
                  'ไม่ได้ทดสอบบันทึกร่าง / ยืนยันสร้างใบรับสินค้าว่า LOT / MFG / EXP ไปถึง (เทสนี้อ่านอย่างเดียว)'),
}
wux = wb.create_sheet('UX Feedback', index=wb.sheetnames.index('Traceability'))
wux.append(['ID', 'หน้า', 'ความเห็น (PO / QA)', 'สิ่งที่ต้องแก้', 'Priority', 'เคสตรวจหลัง dev แก้', 'ผลทดสอบ', 'สถานะ', 'ผู้แจ้ง', 'วันที่แจ้ง', 'Tester', 'วันที่ทดสอบ'])
for uid, page, po, fix, pri, chk, _ in UX:
    st, act = UX_RES.get(uid, ('Not Run', None))
    wux.append([uid, page, po, fix, pri, chk, act, st, 'QA' if uid >= 'UX-OCR-13' else 'PO', RUN_1126 if uid <= 'UX-OCR-06' else RUN_1130 if uid <= 'UX-OCR-12' else '2026-12-02', TESTER if act else None, (RUN_1130 if uid <= 'UX-OCR-06' else '2026-12-02') if act else None])
for i in range(1, 13):
    style_like(wux.cell(1, i), ws.cell(1, 1))
for row in wux.iter_rows(min_row=2):
    row[4].fill = PatternFill('solid', fgColor=sev_fill[row[4].value])
    row[7].fill = PatternFill('solid', fgColor={'Pass': 'FFE2EFDA', 'Fail': 'FFF4CCCC'}.get(row[7].value, 'FFEDEDED'))
    for c in row:
        c.alignment = Alignment(wrap_text=True, vertical='top')
for w, letter in zip([12, 20, 45, 45, 9, 55, 55, 9, 8, 12, 22, 12], 'ABCDEFGHIJKL'):
    wux.column_dimensions[letter].width = w
wux.freeze_panes = 'B2'
# ภาพครอปเฉพาะจุดที่ PO มาร์ก (results/ocr-gr/ux-feedback/<ID>.jpg) + ภาพเต็มหน้า
_UXD = 'results/ocr-gr/ux-feedback/'
UX_SHOTS = {u[0]: [('res', f'{_UXD}{u[0]}.jpg')] + [('res', f'{_UXD}retest/{u[0]}-retest.png')] * (ROOT.parent.parent / f'{_UXD}retest/{u[0]}-retest.png').exists()
            + [('res', f'{_UXD}{n}.jpg' if isinstance(n, str) else f'{_UX}{n}.jpg') for n in u[6]] for u in UX}

# ── README ──
rd = wb['README']
for row in rd.iter_rows():
    if row[0].value == 'จัดทำ':
        row[1].value = f'QA — v0.3 ({RETEST}) — บันทึกผลรัน Playwright + รีเทสบั๊ก + ชีต Bugs / Credit Purchase / Admin OCR GR / Real-world Usage'
    if row[0].value == 'Open Issues':
        r = row[0].row
rd.insert_rows(r + 1, 5)
rd.cell(r + 1, 1).value, rd.cell(r + 1, 2).value = 'Credit Purchase', 'ผลทดสอบหน้าซื้อเครดิต (นอกขอบเขต SRS) — TC-PKG-*'
rd.cell(r + 2, 1).value, rd.cell(r + 2, 2).value = 'Admin OCR GR', 'ผลทดสอบหลังบ้าน OCR GR ทุกแท็บ (ไม่มีใน SRS) — TC-DSH/AOR/ACR/APK/ADC/AIR/ADM-* พร้อมภาพหน้าจอ'
rd.cell(r + 3, 1).value, rd.cell(r + 3, 2).value = 'Real-world Usage', 'พฤติกรรมผู้ใช้จริงนอก SRS — TC-RWU-* พร้อมภาพหน้าจอ'
rd.cell(r + 4, 1).value, rd.cell(r + 4, 2).value = 'Bugs', 'รายการบั๊กที่พบ อ้างอิงจากคอลัมน์ Bug ID'
rd.cell(r + 5, 1).value, rd.cell(r + 5, 2).value = 'UX Feedback', 'ความเห็น UX/UI จาก PO + เคสตรวจหลัง dev แก้ พร้อมภาพที่ PO มาร์ก'
for rr in (r + 1, r + 2, r + 3, r + 4, r + 5):
    for cc in (1, 2):
        style_like(rd.cell(rr, cc), rd.cell(r, cc))

sys.path.insert(0, str(Path(__file__).parent))
from ocr_accuracy import fill_accuracy
for _sup, _s in fill_accuracy(wb, 'Playwright 2026-11-16').items():
    print(f"Accuracy {_sup}: {_s['match']}/{_s['fields']}")
from ocr_images import add_images  # ต้องมี Pillow — ไม่มีจะข้าม
add_images(wb)
if 'PIL' in sys.modules:
    from ocr_images import embed
    embed(wux, [(r[0].row, UX_SHOTS[r[0].value]) for r in wux.iter_rows(min_row=2)], 13, 12, 'UX', h=360, titles=('ไฟล์ภาพ (PO มาร์ก / ผลทดสอบ / เต็มหน้า)', 'ภาพที่ PO มาร์ก → ผลทดสอบหลังแก้ → ภาพเต็มหน้าจาก PO'))
wb.save(DST)
print(DST)
print('Test Cases:', counts)
print('Credit Purchase:', {s: sum(1 for p in PKG if p[5] == s) for s in {p[5] for p in PKG}})
