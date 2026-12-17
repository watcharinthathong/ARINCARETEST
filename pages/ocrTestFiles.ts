import { execFileSync } from 'child_process';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';

/**
 * ไฟล์ใบส่งของจริงไม่เก็บใน git — อ่านจากเครื่องผู้ทดสอบ
 *   รูป HEIC: OCR_IMAGES_DIR (ค่าเริ่มต้น ~/Downloads/12-25) แยกโฟลเดอร์ตามบริษัท
 *   PDF:      OCR_PDF_DIR    (ค่าเริ่มต้น ~/Downloads) ชื่อไฟล์ "<บริษัท> - Google Drive.pdf"
 * ไฟล์สังเคราะห์ (synthetic_*.pdf) อยู่ใน test-data/ocr-gr/pdf (สร้างเอง ไม่ใช่ข้อมูลจริง)
 */
export const IMAGES_DIR = process.env.OCR_IMAGES_DIR ?? path.join(os.homedir(), 'Downloads/12-25');
export const PDF_SRC_DIR = process.env.OCR_PDF_DIR ?? path.join(os.homedir(), 'Downloads');
export const SYNTHETIC_DIR = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../test-data/ocr-gr/pdf');

/** รหัสบริษัทใน golden.json → ชื่อโฟลเดอร์ใน 12-25 / ชื่อไฟล์ PDF */
export const SUPPLIER_FOLDER: Record<string, string> = { DKSH: 'DKSH', PTN: 'PTN', ZUE: 'Zuellig', WTH: 'วุฒิ', SMS: 'สมศักดิ์' };

function mustExist(p: string, hint: string): string {
  if (!fs.existsSync(p)) throw new Error(`ไม่พบไฟล์ทดสอบ ${p} — ${hint}`);
  return p;
}

/** รูป HEIC ต้นฉบับ เช่น ocrImage('DKSH', 'IMG_5053.HEIC') */
export function ocrImage(sup: string, file: string): string {
  return mustExist(path.join(IMAGES_DIR, SUPPLIER_FOLDER[sup] ?? sup, file), 'ตั้ง OCR_IMAGES_DIR ให้ชี้โฟลเดอร์ 12-25');
}

/** JPG ที่แปลงจาก HEIC (macOS `sips`) เก็บ cache ใน tmp — ใช้กับเทสที่ต้องการ JPEG จริง */
export function ocrJpg(sup: string, file: string): string {
  const out = path.join(os.tmpdir(), 'ocr-gr-jpg', `${sup}_${file.replace(/\.heic$/i, '.jpg')}`);
  if (!fs.existsSync(out)) {
    fs.mkdirSync(path.dirname(out), { recursive: true });
    execFileSync('sips', ['-s', 'format', 'jpeg', ocrImage(sup, file), '--out', out], { stdio: 'ignore' });
  }
  return out;
}

/** PDF ใบส่งของ (พิมพ์จาก Google Drive) เช่น ocrPdf('ZUE') → ~/Downloads/Zuellig - Google Drive.pdf */
export function ocrPdf(sup: string): string {
  return mustExist(path.join(PDF_SRC_DIR, `${SUPPLIER_FOLDER[sup] ?? sup} - Google Drive.pdf`), 'ตั้ง OCR_PDF_DIR ให้ชี้โฟลเดอร์ที่มี PDF');
}

export const syntheticPdf = (name: string) => path.join(SYNTHETIC_DIR, name);
