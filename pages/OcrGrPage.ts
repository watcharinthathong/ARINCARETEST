import { APIRequestContext, Locator, Page, expect } from '@playwright/test';
import { LoginPage } from './LoginPage.js';

/**
 * OCR GR — รายการใบรับสินค้า (OCR) /companies/goods-receipts/ocr
 * Selectors = data-testid จาก live DOM (2026-11-04) — ดู scripts/discovery/discover-ocr-gr-*.ts
 */
export const OCR_URL = '/companies/goods-receipts/ocr';
export const API_BASE = process.env.API_BASE_URL ?? 'https://api-stg.arincare.com';
export const COMPANY_SLUG = process.env.OCR_COMPANY_SLUG ?? 'Rms1aiDKlL'; // Watcharin TestTest
export const OCR_API = `${API_BASE}/v3/companies/${COMPANY_SLUG}/ocr-gr`;

export const USER = {
  email: process.env.TEST_USERNAME ?? 'watcharin.arincare@gmail.com',
  pass: process.env.TEST_PASSWORD ?? '',
};
export const STORE_NAME = process.env.STORE_NAME ?? 'Watcharin TestTest';

/** บัญชีที่สอง: เจ้าของร้าน B + พนักงานคลังสินค้าของร้าน A (ใช้ทดสอบข้ามร้าน / หลายผู้ใช้) */
export const USER2 = { email: process.env.OCR_USER2_EMAIL ?? '', pass: process.env.OCR_USER2_PASSWORD ?? '' };
export const STORE_B = { name: process.env.OCR_STORE_B ?? 'watcharin pharmary', slug: process.env.OCR_STORE_B_SLUG ?? 'eoMCahXYCY' };
export type Creds = { email: string; pass: string };

/** Staging ตอบ 403 ถ้า UA มี "HeadlessChrome" */
export const DESKTOP_UA =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

export type UploadFile = { name: string; mimeType: string; buffer: Buffer };

export class OcrGrPage {
  constructor(private page: Page) {}

  // ── List page ──
  get uploadBtn(): Locator { return this.page.getByTestId('btn-open-upload-modal'); }
  get creditBox(): Locator { return this.page.getByTestId('ocr-credit-box'); }
  get freeRemaining(): Locator { return this.page.getByTestId('ocr-free-credit-remaining'); } // "4/5"
  get walletBalance(): Locator { return this.page.getByTestId('ocr-wallet-balance'); }
  get keyword(): Locator { return this.page.getByTestId('input-filter-search'); }
  get supplierFilter(): Locator { return this.page.getByTestId('select-filter-supplier'); }
  get dateFrom(): Locator { return this.page.getByTestId('input-filter-date-from'); }
  get dateTo(): Locator { return this.page.getByTestId('input-filter-date-to'); }
  get searchBtn(): Locator { return this.page.getByTestId('btn-filter-submit'); }
  get resetBtn(): Locator { return this.page.getByTestId('btn-filter-reset'); }
  statusCheckbox(s: 'ready' | 'processing' | 'completed' | 'failed'): Locator {
    return this.page.getByTestId(`checkbox-status-${s}`);
  }
  get headers(): Locator { return this.page.getByTestId('ocr-document-table').locator('thead th'); }
  get rows(): Locator { return this.page.getByTestId('ocr-document-table').locator('tbody tr'); }
  get tableBody(): Locator { return this.page.getByTestId('ocr-document-table').locator('tbody'); }
  get statusList(): Locator { return this.page.getByTestId('ocr-status-checkbox-list'); }

  // ── Upload modal ──
  get supplierSelect(): Locator { return this.page.getByTestId('select-upload-supplier'); }
  get fileInput(): Locator { return this.page.getByTestId('input-file-upload'); }
  get dropzone(): Locator { return this.page.getByTestId('ocr-upload-dropzone'); }
  get selectedFiles(): Locator { return this.page.getByTestId('ocr-upload-selected-files'); } // "ไฟล์ที่เลือก N ไฟล์ (x MB) · ใช้ N เครดิต"
  fileItem(i: number): Locator { return this.page.getByTestId(`ocr-selected-file-item-${i}`); }
  get fileErrors(): Locator { return this.page.locator('.ocr-file-item-error'); }
  get submitBtn(): Locator { return this.page.getByTestId('btn-submit-upload'); } // "อัปโหลด (N หน้า · ใช้ N เครดิต)"
  get cancelBtn(): Locator { return this.page.getByTestId('btn-cancel-upload'); }
  get modalQuotaRemaining(): Locator { return this.page.getByTestId('ocr-upload-quota-remaining'); }

  // ── Verification page /ocr/{id} ──
  get docId(): Locator { return this.page.getByTestId('ocr-verif-doc-id'); }
  get statusBadge(): Locator { return this.page.getByTestId('ocr-verif-status-badge'); }
  get imageError(): Locator { return this.page.getByTestId('ocr-image-error-state'); }
  get viewerImage(): Locator { return this.page.getByTestId('ocr-scanned-image-container').locator('img'); }
  get confirmGrBtn(): Locator { return this.page.getByTestId('btn-confirm-gr'); }
  get saveDraftBtn(): Locator { return this.page.getByTestId('btn-save-draft'); }
  get actionReason(): Locator { return this.page.getByTestId('ocr-action-reason'); }
  get activityLog(): Locator { return this.page.getByTestId('ocr-activity-log'); }

  async login(user: Creds = USER, store = STORE_NAME) {
    await this.page.addInitScript('window.__name = (f) => f'); // tsx/esbuild helper ใน evaluate
    const login = new LoginPage(this.page);
    await login.goto();
    await login.login(user.email, user.pass);
    await login.selectCompany(store);
  }

  async gotoList() {
    await this.page.goto(OCR_URL, { waitUntil: 'networkidle' }).catch(() => {});
    await expect(this.uploadBtn).toBeVisible();
    await this.waitTableLoaded();
  }

  async gotoDoc(id: number | string) {
    await this.page.goto(`${OCR_URL}/${id}`, { waitUntil: 'networkidle' }).catch(() => {});
  }

  /** เปิด modal อัปโหลด — ผู้จำหน่ายเป็นช่องบังคับ (FR-002, 2026-11-09) จึงเลือกรายการแรกให้ก่อน เพื่อให้เทสอื่นตรวจเฉพาะเรื่องไฟล์ */
  async openUploadModal(selectSupplier = true) {
    await this.uploadBtn.click();
    await expect(this.submitBtn).toBeVisible();
    if (selectSupplier) await this.supplierSelect.selectOption({ index: 1 });
  }

  /** เลือกไฟล์ใน modal (ยังไม่กดอัปโหลด → ไม่เสียเครดิต) */
  async selectFiles(files: UploadFile[] | string | string[]) {
    await this.fileInput.setInputFiles(files);
    // HEIC/รูปใหญ่ถูกแปลงเป็น webp ฝั่ง client (ใช้เวลาหลายวินาที) — รอจนทุกไฟล์ render เป็นแถวในรายการ
    const n = Array.isArray(files) ? files.length : 1;
    await expect(this.page.locator('[data-testid^="ocr-selected-file-item-"]')).toHaveCount(n, { timeout: 30_000 });
    await expect(this.selectedFiles).not.toContainText('กำลังเตรียมไฟล์', { timeout: 30_000 });
  }

  async closeModal() {
    await this.cancelBtn.click().catch(() => {});
    await expect(this.submitBtn).toBeHidden();
  }

  async search(filters: { keyword?: string; status?: Parameters<OcrGrPage['statusCheckbox']>[0][]; from?: string; to?: string }) {
    if (filters.keyword !== undefined) await this.keyword.fill(filters.keyword);
    for (const s of filters.status ?? []) await this.statusCheckbox(s).check({ force: true });
    if (filters.from) await this.dateFrom.fill(filters.from);
    if (filters.to) await this.dateTo.fill(filters.to);
    await this.searchBtn.click();
    await this.waitTableLoaded();
  }

  async waitTableLoaded() {
    await this.page.waitForLoadState('networkidle').catch(() => {});
    await expect(this.tableBody).not.toContainText('กำลังโหลด', { timeout: 20_000 });
  }
}

// ── API helpers (ใช้ยืนยันผลแทนการเดาจาก UI) ──
export async function apiToken(request: APIRequestContext, user: Creds = USER): Promise<string> {
  const res = await request.post(`${API_BASE}/v1/login`, {
    data: { email: user.email, password: user.pass },
    headers: { Accept: 'application/json' },
  });
  expect(res.status(), 'login API').toBe(200);
  return (await res.json()).token;
}

export async function apiGet<T = any>(request: APIRequestContext, token: string, path: string): Promise<T> {
  const res = await request.get(`${OCR_API}${path}`, {
    headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
  });
  expect(res.status(), `GET ${path}`).toBe(200);
  return (await res.json()).data;
}

/** บัญชีที่มี role ผู้ดูแลระบบ (ADMINISTRATOR / SUPER_ADMINISTRATOR / ARINCARE) เข้าได้ทุกร้านและ /v3/admin/* — ใช้พิสูจน์สิทธิ์ข้ามร้านไม่ได้ */
export async function adminRoles(request: APIRequestContext, token: string): Promise<string[]> {
  const r = await request.get(`${API_BASE}/v3/me`, { headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' } });
  return ((await r.json()).data?.roles ?? []).map((x: any) => x.slug).filter((s: string) => /ADMIN|ARINCARE/.test(s));
}

export type Credits = { quota_remaining: number; free_credit_remaining: number; free_credit_limit: number; wallet_balance: number };
export type OcrDoc = { id: number; status: string; created_at: string; updated_at: string; error_message: string | null; items: any[]; [k: string]: any };

/** รายการเอกสาร — response อาจเป็น array หรือ paginator { data: [] } */
export async function apiDocs(request: APIRequestContext, token: string): Promise<OcrDoc[]> {
  const d = await apiGet(request, token, '/documents?per_page=100'); // ค่าเริ่มต้นของ API = 10/หน้า
  return Array.isArray(d) ? d : d.data ?? [];
}

/** สร้างไฟล์ขนาดตามต้องการโดยต่อท้าย JPG จริงด้วย 0x00 (รูปยังเปิดได้) */
export function padTo(jpg: Buffer, size: number): Buffer {
  return Buffer.concat([jpg, Buffer.alloc(Math.max(0, size - jpg.length))]).subarray(0, size);
}

// ── หน้า GR เดิม /companies/goods-receipts/{id} (Blade + Vue ไม่มี data-testid → อ่านตาม label) ──
export type GrPageLine = { name: string; qty: number; free: number; unit: string; lot: string; mfg: string; exp: string; price: number; discount: number; total: number };
export type GrPage = { code: string; header: Record<string, string>; summary: Record<string, number>; lines: GrPageLine[] };
const num = (s = '') => Number(s.replace(/[^\d.-]/g, '')) || 0;
const dash = (s = '') => (s.trim() === '-' ? '' : s.trim()); // หน้า GR แสดงค่าว่างเป็น "-"

/** จากรายการ OCR: กรองเสร็จสมบูรณ์ → กดเลข GR ของเอกสาร → อยู่หน้า GR เดิม */
export async function openGrFromList(page: Page, doc: OcrDoc) {
  const ocr = new OcrGrPage(page);
  await ocr.gotoList();
  await ocr.search({ keyword: doc.document_code, status: ['completed'] });
  const link = page.getByTestId(`ocr-document-row-${doc.id}`).getByTestId('ocr-doc-gr-code');
  await expect(link).toHaveText(String(doc.gr_reference_code));
  await link.click();
  await page.waitForURL(`**/companies/goods-receipts/${doc.goods_receipt_id}`);
  await page.waitForLoadState('networkidle').catch(() => {});
}

/** อ่านหัวใบ (แท็บข้อมูลทั่วไป) + สรุปยอด + การ์ดสินค้า (แท็บรายการสินค้า) จากหน้าที่ผู้ใช้เห็น */
export async function readGrPage(page: Page): Promise<GrPage> {
  await expect(page.getByText('ยอดชำระทั้งหมด').first()).toBeVisible({ timeout: 30_000 });
  const raw = await page.evaluate(() => {
    const t = (e: Element | null | undefined) => (e?.textContent ?? '').replace(/\s+/g, ' ').trim();
    const header: Record<string, string> = {};
    for (const l of Array.from(document.querySelectorAll('label'))) {
      const k = t(l).replace(/\s*\*$/, '');
      const box = l.closest('.form-group') ?? l.parentElement;
      const i = box?.querySelector('input:not([type=radio]):not([type=checkbox]),select,textarea') as HTMLInputElement | HTMLSelectElement | null;
      if (k && i && !(k in header)) header[k] = i instanceof HTMLSelectElement ? t(i.selectedOptions[0]) : i.value.trim();
    }
    const box = Array.from(document.querySelectorAll('div.box')).find(e => /^สรุปยอดชำระ ราคาสินค้า/.test(t(e)));
    return { header, summaryText: t(box), code: t(document.querySelector('h1,h2.gr-code')) };
  });
  const summary: Record<string, number> = {};
  for (const [k, re] of [['goods', /ราคาสินค้า\s+([\d,.-]+)/], ['discount', /ส่วนลด\s+-?\s*([\d,.]+)/], ['afterDiscount', /หลังคิดส่วนลด\s+([\d,.-]+)/],
    ['vat', /ภาษี\s*\(\s*[\d.]+%\s*\)\s+([\d,.-]+)/], ['total', /ยอดชำระทั้งหมด\s+([\d,.-]+)/]] as const) summary[k] = num(raw.summaryText.match(re)?.[1]);

  const cards = page.locator('li.gr-editor-item');
  await expect(async () => { // แท็บเป็น Vue โหลดช้า — คลิกซ้ำจนการ์ดแสดง
    await page.locator('a', { hasText: /^\s*รายการสินค้า \(\d+\)\s*$/ }).first().click();
    await expect(cards.first()).toBeVisible({ timeout: 3000 });
  }).toPass({ timeout: 30_000 });
  const lines = await cards.evaluateAll(lis => lis.map(li => {
    const t = (e: Element | null | undefined) => (e?.textContent ?? '').replace(/\s+/g, ' ').trim();
    const kv: Record<string, string[]> = {};
    li.querySelectorAll(':scope > .row .row').forEach(r => { const c = Array.from(r.children).map(t); kv[c[0].replace(/:$/, '')] = c.slice(1); });
    const priceKey = Object.keys(kv).find(k => k.startsWith('ราคาซื้อ')) ?? '';
    return { name: t(li.querySelector('h2 label')).replace(/^\d+:\s*/, ''), kv, priceUnit: priceKey.split('/')[1]?.trim() ?? '' };
  }));
  return {
    code: raw.code, header: raw.header, summary,
    lines: lines.map(({ name, kv, priceUnit }) => ({
      name, lot: dash(kv['เลขที่ผลิต']?.[0]), mfg: dash(kv['MFG']?.[0]), exp: dash(kv['EXP']?.[0]),
      qty: num(kv['จำนวนซื้อ']?.[0]), unit: kv['จำนวนซื้อ']?.[1] ?? priceUnit, free: num(kv['จำนวนแถม']?.[0]),
      discount: num(kv['ส่วนลดรวม']?.[0]), price: num(Object.entries(kv).find(([k]) => k.startsWith('ราคาซื้อ'))?.[1][0]), total: num(kv['ราคารวม']?.[0]),
    })),
  };
}

/** เทียบหน้า GR กับเอกสาร OCR (ค่าสุดท้ายที่ผู้ใช้ยืนยัน) — คืนรายการที่ไม่ตรง, [] = ตรงทั้งหมด */
export function diffGrPage(doc: OcrDoc, gr: GrPage): string[] {
  const out: string[] = [];
  const eq = (what: string, got: unknown, want: unknown) => {
    const same = typeof want === 'number' ? Math.abs(Number(got) - want) < 0.005 : String(got ?? '').trim() === String(want ?? '').trim();
    if (!same) out.push(`${what}: GR "${got}" ≠ OCR "${want}"`);
  };
  const h = gr.header;
  eq('เลขใบกำกับภาษี', h['หมายเลขใบกำกับภาษี'], doc.doc_no_ocr);
  eq('วันที่ใบกำกับภาษี', h['วันที่ใบกำกับภาษี'], doc.doc_date_ocr);
  eq('วิธีคิดภาษี', h['วิธีคิดคำนวนภาษี'], ({ INCLUDE: 'ราคารวมภาษี', EXCLUDE: 'ราคายังไม่รวมภาษี', NONE: 'ไม่มีภาษี' } as Record<string, string>)[doc.vat_type] ?? doc.vat_type);
  eq('อัตราภาษี', num(h['ภาษีมูลค่าเพิ่ม']), Number(doc.vat_rate));
  eq('หมายเหตุ (ใบรับ)', h['หมายเหตุ'], doc.remark ?? '');
  if (doc.note && String(h['หมายเหตุ']).includes(doc.note)) out.push(`บันทึกภายใน "${doc.note}" หลุดไปอยู่ในหมายเหตุ GR`);
  // ยอดที่หน้าตรวจสอบ OCR แสดง (ocr-summary-*-calc) = คำนวณจากรายการที่นำเข้า — doc.tax_amount เก็บค่าที่ OCR อ่าน ไม่ใช่ค่าที่ผู้ใช้เห็น
  const items = doc.items.filter(i => i.status !== 'ignored');
  const r2 = (x: number) => Math.round(x * 100) / 100;
  const disc = Number(doc.discount_amount ?? 0), rate = Number(doc.vat_rate ?? 0);
  const after = r2(items.reduce((a, i) => a + Number(i.quantity) * Number(i.price) - Number(i.discount ?? 0), 0) - disc);
  const vat = doc.vat_type === 'INCLUDE' ? r2(after * rate / (100 + rate)) : doc.vat_type === 'EXCLUDE' ? r2(after * rate / 100) : 0;
  eq('ส่วนลดท้ายบิล', gr.summary.discount, disc);
  eq('VAT', gr.summary.vat, vat);
  eq('ยอดชำระทั้งหมด', gr.summary.total, doc.vat_type === 'EXCLUDE' ? r2(after + vat) : after);

  eq('จำนวนรายการ', gr.lines.length, items.length);
  items.forEach((it, n) => {
    const g = gr.lines[n];
    if (!g) return;
    const p = `#${n + 1} ${it.product?.name ?? it.name_ocr}`;
    eq(`${p} ชื่อสินค้า`, g.name, String(it.product?.name ?? '').replace(/\s+/g, ' '));
    eq(`${p} จำนวน`, g.qty, Number(it.quantity));
    eq(`${p} ของแถม`, g.free, Number(it.free_quantity ?? 0));
    eq(`${p} หน่วย`, g.unit, it.unit);
    eq(`${p} ราคา/หน่วย`, g.price, Number(it.price));
    eq(`${p} ส่วนลด`, g.discount, Number(it.discount ?? 0));
    eq(`${p} ราคารวม`, g.total, Math.round((Number(it.quantity) * Number(it.price) - Number(it.discount ?? 0)) * 100) / 100);
    eq(`${p} Lot`, g.lot, it.lot_no ?? '');
    eq(`${p} MFG`, g.mfg, it.mfg_date ?? '');
    eq(`${p} EXP`, g.exp, it.exp_date ?? '');
  });
  return out;
}
