/**
 * Admin › OCR GR แท็บอื่นนอกจาก Dashboard — Company Orders / Company Credits / Packages / Documents / AI Runs
 * https://admin-stg.arincare.com/ocr-gr?tab=ocr-gr-{orders,credits,packages,documents,ai-runs}
 * ⚠️ อ่านอย่างเดียว: เปิด modal ได้แต่ไม่กดบันทึก — guard ดักทุก request ที่ไม่ใช่ GET ไป /v3/admin/
 *   (เติมเครดิต / ปรับเครดิตฟรี / ยืนยันชำระเงิน / เพิ่ม-แก้-ลบแพ็คเกจ เป็นเคสเขียนข้อมูล — ยังไม่รัน)
 *
 * รัน: npx playwright test tests/ocr-gr/ocr-gr-admin-tabs.spec.ts --project=chromium (ต้องมี ADMIN_EMAIL / ADMIN_PASSWORD ใน .env)
 */
import { test, expect, Page, Response } from '@playwright/test';
import { adminLogin, adminShot } from '../../pages/adminLogin.js';
import { API_BASE, DESKTOP_UA, STORE_NAME, apiToken, apiGet, apiDocs, Credits } from '../../pages/OcrGrPage.js';

const ADMIN = process.env.ADMIN_BASE_URL ?? 'https://admin-stg.arincare.com';
const ADM_API = `${API_BASE}/v3/admin/ocr-gr/credits`;
test.use({ userAgent: DESKTOP_UA, viewport: { width: 1440, height: 900 } });

const n2 = (v: unknown) => Number(v).toFixed(2);
const plain = (s: string) => s.replace(/,/g, '').replace(/\s+/g, ' ');
const vat = (price: number) => Math.round(price * 7) / 100;

let writes: string[] = [];
test.beforeEach(async ({ page }) => {
  writes = [];
  page.on('request', r => { if (r.url().includes('/v3/admin/') && r.method() !== 'GET') writes.push(`${r.method()} ${r.url()}`); });
  page.on('dialog', d => d.dismiss());
  await page.addInitScript('window.__name = (f) => f');
  await adminLogin(page, ADMIN, process.env.ADMIN_EMAIL!, process.env.ADMIN_PASSWORD!);
});
test.afterEach(async ({ page }, info) => {
  if (!info.title.startsWith('TC-ADM-001')) await adminShot(page, info.title);
  expect(writes, 'ต้องไม่มี request เขียนข้อมูล').toEqual([]);
});

/** เปิดแท็บแล้วคืน JSON ของ API หลักของแท็บนั้น */
async function openTab(page: Page, tab: string, api: (u: string) => boolean) {
  const [res] = await Promise.all([page.waitForResponse(r => r.request().method() === 'GET' && api(r.url())), page.goto(`${ADMIN}/ocr-gr?tab=${tab}`, { waitUntil: 'domcontentloaded' })]);
  await page.waitForLoadState('networkidle');
  return (await res.json()).data;
}
async function search(page: Page, btn: string, api: (u: string) => boolean): Promise<{ url: string; data: any }> {
  const [res] = await Promise.all([page.waitForResponse((r: Response) => r.request().method() === 'GET' && api(r.url())), page.getByTestId(btn).click()]);
  await page.waitForLoadState('networkidle');
  return { url: decodeURIComponent(res.url()), data: (await res.json()).data };
}
/** modal ของแท็บ Orders/Credits อยู่ใน DOM พร้อมกัน — เลือกตัวที่มองเห็น */
const vis = (page: Page, id: string) => page.locator(`[data-testid="${id}"]:visible`);
const rowsOf = (page: Page, table: string) => page.getByTestId(table).locator('tbody tr').filter({ hasNot: page.locator('td[colspan]') });
const isOrders = (u: string) => u.startsWith(`${ADM_API}/orders?`);
const isPkgs = (u: string) => u.startsWith(`${ADM_API}/packages?page`);
const isStats = (key: string) => (u: string) => u.startsWith(`${ADM_API}/stats?q=`) && u.includes(key);

// ───────────────────────── Company Orders ─────────────────────────
test.describe('Company Orders', () => {
  test('TC-AOR-001 ตารางคำสั่งซื้อ = API (เลขคำสั่งซื้อ บริษัท แพ็คเกจ เครดิต ยอดรวม)', async ({ page }) => {
    const data: any[] = await openTab(page, 'ocr-gr-orders', isOrders);
    const rows = rowsOf(page, 'admin-ocr-orders-table');
    await expect(rows).toHaveCount(data.length);
    for (const [i, o] of data.slice(0, 10).entries()) {
      const t = plain(await rows.nth(i).innerText());
      for (const v of [o.reference_code, o.company?.name, o.package?.name ?? '', String(o.credit), n2(o.total_amount)]) expect.soft(t, `แถว ${o.reference_code}`).toContain(v);
    }
  });

  test('TC-AOR-002 กรองสถานะคำสั่งซื้อ → ส่ง status และแสดงเฉพาะสถานะนั้น', async ({ page }) => {
    await openTab(page, 'ocr-gr-orders', isOrders);
    const sel = page.getByTestId('select-admin-ocr-order-status');
    const values = (await sel.locator('option').evaluateAll(os => os.map(o => (o as HTMLOptionElement).value))).filter(v => v && v !== 'all');
    expect(values.length).toBeGreaterThan(0);
    const seen: string[] = [];
    for (const v of values) {
      await sel.selectOption(v);
      const { url, data } = await search(page, 'btn-admin-ocr-order-search', isOrders);
      expect.soft(url, `status=${v}`).toContain(`status=${v}`);
      expect.soft([...new Set(data.map((o: any) => o.status))].filter(s => s !== v), `กรอง ${v} แต่มีสถานะอื่น`).toEqual([]);
      await expect.soft(rowsOf(page, 'admin-ocr-orders-table')).toHaveCount(data.length);
      seen.push(`${v}=${data.length}`);
    }
    console.log('สถานะ:', seen.join(', '));
  });

  test('TC-AOR-003 ค้นหาด้วยเลขคำสั่งซื้อ / ชื่อบริษัท', async ({ page }) => {
    const all: any[] = await openTab(page, 'ocr-gr-orders', isOrders);
    test.skip(!all.length, 'ไม่มีคำสั่งซื้อ');
    const o = all[0];
    await page.getByTestId('input-admin-ocr-order-keyword').fill(o.reference_code);
    let r = await search(page, 'btn-admin-ocr-order-search', isOrders);
    expect(r.data.map((x: any) => x.reference_code)).toEqual([o.reference_code]);
    await page.getByTestId('input-admin-ocr-order-keyword').fill(o.company.name);
    r = await search(page, 'btn-admin-ocr-order-search', isOrders);
    expect(r.data.length).toBeGreaterThan(0);
    expect(r.data.filter((x: any) => x.company?.name !== o.company.name).map((x: any) => x.reference_code), 'ผลค้นต้องเป็นบริษัทนั้น').toEqual([]);
  });

  test('TC-AOR-004 ดูรายละเอียดคำสั่งซื้อ → ตรง API, VAT 7% และยอดสุทธิถูก', async ({ page }) => {
    const all: any[] = await openTab(page, 'ocr-gr-orders', isOrders);
    test.skip(!all.length, 'ไม่มีคำสั่งซื้อ');
    const o = all[0];
    expect.soft(Number(o.tax_amount), 'API: VAT = 7% ของราคา').toBeCloseTo(vat(o.price), 2);
    expect.soft(Number(o.total_amount), 'API: สุทธิ = ราคา + VAT').toBeCloseTo(o.price + o.tax_amount, 2);
    await rowsOf(page, 'admin-ocr-orders-table').first().getByText('ดูรายละเอียด').click();
    const body = vis(page, 'admin-ocr-order-info-body');
    await expect(body).toBeVisible();
    const t = plain(await body.innerText());
    for (const v of [o.reference_code, o.company.name, `+${o.credit}`, n2(o.price), n2(o.tax_amount), n2(o.total_amount)]) expect.soft(t).toContain(v);
  });

  test('TC-AOR-005 Modal เติมเครดิต: เลือกแพ็คเกจ/กำหนดเอง → คำนวณ VAT ยอดสุทธิ เฉลี่ยต่อเครดิต (ไม่บันทึก)', async ({ page }) => {
    const pkgRes = page.waitForResponse(r => r.url().startsWith(`${ADM_API}/packages?limit=-1`));
    await openTab(page, 'ocr-gr-orders', isOrders);
    const pkgs: any[] = (await (await pkgRes).json()).data;
    await page.getByTestId('btn-admin-open-purchase-modal').click();
    const t = (id: string) => vis(page, id);
    const opts = await t('select-admin-ocr-purchase-package').locator('option').evaluateAll(os => os.map(o => ({ v: (o as HTMLOptionElement).value, l: o.textContent!.trim() })));
    for (const p of pkgs.filter(x => x.is_active)) {
      const o = opts.find(x => x.l.startsWith(`${p.name} (`));
      expect.soft(o, `dropdown มี ${p.name}`).toBeTruthy();
      if (!o) continue;
      await t('select-admin-ocr-purchase-package').selectOption(o.v);
      await expect.soft(t('input-admin-ocr-purchase-credit'), p.name).toHaveValue(String(p.credit));
      await expect.soft(t('input-admin-ocr-purchase-price'), p.name).toHaveValue(String(p.price));
      await expect.soft(t('input-admin-ocr-purchase-tax'), p.name).toHaveValue(n2(vat(p.price)));
      await expect.soft(t('input-admin-ocr-purchase-total'), p.name).toHaveValue(n2(p.price + vat(p.price)));
      await expect.soft(t('input-admin-ocr-purchase-avg'), p.name).toHaveValue(new RegExp(`^${n2(p.price / p.credit)}`));
    }
    await t('select-admin-ocr-purchase-package').selectOption({ index: 0 });
    await t('input-admin-ocr-purchase-credit').fill('45');
    await t('input-admin-ocr-purchase-price').fill('199');
    await expect.soft(t('input-admin-ocr-purchase-tax')).toHaveValue('13.93');
    await expect.soft(t('input-admin-ocr-purchase-total')).toHaveValue('212.93');
    await expect.soft(t('input-admin-ocr-purchase-avg')).toHaveValue(/^4\.42/);
  });

  test('TC-AOR-006 Modal เติมเครดิต: ยังไม่เลือกบริษัท → ปุ่มยืนยันกดไม่ได้ (ไม่กดจริง)', async ({ page }) => {
    await openTab(page, 'ocr-gr-orders', isOrders);
    await page.getByTestId('btn-admin-open-purchase-modal').click();
    const submit = vis(page, 'btn-admin-ocr-purchase-submit');
    await expect(submit).toBeVisible();
    // ไม่กดปุ่ม: ถ้าไม่มี validation ฝั่ง client จะสร้างคำสั่งซื้อจริง
    await expect(submit, 'ไม่เลือกบริษัทต้อง disable ปุ่ม (ถ้า enable ต้องทดสอบด้วยการกด = เขียนข้อมูล)').toBeDisabled();
  });
});

// ───────────────────────── Company Credits ─────────────────────────
test.describe('Company Credits', () => {
  test('TC-ACR-001 ตารางเครดิตรายบริษัท = API; เครดิตคงเหลือรวม = ฟรีคงเหลือ + ซื้อคงเหลือ', async ({ page }) => {
    const d = await openTab(page, 'ocr-gr-credits', isStats('upload_source='));
    const cb: any[] = d.company_breakdown;
    const rows = rowsOf(page, 'admin-ocr-company-ai-cost-table');
    await expect(rows).toHaveCount(cb.length);
    const bad: string[] = [];
    for (const [i, c] of cb.entries()) {
      if (c.free_credit_remaining + c.wallet_balance !== c.total_available_credits) bad.push(`${c.company_name}: ${c.free_credit_remaining}+${c.wallet_balance}≠${c.total_available_credits}`);
      if (c.completed_count + c.ready_count + c.failed_count > c.docs_count) bad.push(`${c.company_name}: สำเร็จ+รอตรวจ+ล้มเหลว > เอกสารทั้งหมด`);
      const t = plain(await rows.nth(i).innerText());
      for (const v of [c.company_name, String(c.docs_count), String(c.wallet_balance), String(c.total_available_credits), String(c.total_tokens)]) if (!t.includes(v)) bad.push(`${c.company_name}: UI ไม่มี ${v}`);
    }
    expect.soft(bad).toEqual([]);
  });

  test('TC-ACR-002 เครดิตร้านทดสอบในหลังบ้าน = ฝั่งร้าน (/credits)', async ({ page, request }) => {
    const d = await openTab(page, 'ocr-gr-credits', isStats('upload_source='));
    const c = d.company_breakdown.find((x: any) => x.company_name === STORE_NAME);
    test.skip(!c, `ไม่พบ ${STORE_NAME}`);
    const store = await apiGet<Credits & any>(request, await apiToken(request), '/credits');
    expect.soft(c.wallet_balance, 'เครดิตซื้อคงเหลือ').toBe(store.wallet_balance);
    expect.soft(c.free_credit_remaining, 'ฟรีคงเหลือ').toBe(store.free_credit_remaining);
    expect.soft(c.free_credit_limit, 'โควตาฟรี').toBe(store.free_credit_limit);
    expect.soft(c.total_available_credits, 'คงเหลือรวม').toBe(store.quota_remaining);
    expect.soft(c.total_credit_purchased, 'ซื้อรวม').toBe(store.total_credit_purchased);
  });

  test('TC-ACR-003 ค้นหาบริษัท / กรองช่องทาง WEB/LINE → ส่ง parameter และผลตรงเงื่อนไข', async ({ page }) => {
    await openTab(page, 'ocr-gr-credits', isStats('upload_source='));
    await page.getByTestId('input-admin-ocr-credit-keyword').fill(STORE_NAME);
    let r = await search(page, 'btn-admin-ocr-credit-search', isStats('upload_source='));
    expect.soft(r.data.company_breakdown.map((c: any) => c.company_name)).toEqual([STORE_NAME]);
    await page.getByTestId('input-admin-ocr-credit-keyword').fill('');
    for (const src of ['WEB', 'LINE']) {
      await page.getByTestId('select-admin-ocr-credit-source').selectOption(src);
      r = await search(page, 'btn-admin-ocr-credit-search', isStats('upload_source='));
      expect.soft(r.url, src).toContain(`upload_source=${src}`);
      console.log(src, '→', r.data.company_breakdown.map((c: any) => `${c.company_name}:${c.docs_count}`).join(', '), '| เอกสาร', r.data.documents.total_docs, `(web ${r.data.documents.web_docs_count} / line ${r.data.documents.line_docs_count})`);
      expect.soft(src === 'WEB' ? r.data.documents.line_docs_count : r.data.documents.web_docs_count, `กรอง ${src} แต่ยังนับช่องทางอื่น`).toBe(0);
    }
  });

  test('TC-ACR-004 Modal ตั้งค่าเครดิตฟรีเริ่มต้น / ปรับรายบริษัท แสดงค่าปัจจุบันถูก (ไม่บันทึก)', async ({ page }) => {
    const d = await openTab(page, 'ocr-gr-credits', isStats('upload_source='));
    await expect(page.getByTestId('btn-admin-open-default-free-quota-modal')).toContainText(`(${d.default_free_credit_limit} ใบ)`);
    await page.getByTestId('btn-admin-open-default-free-quota-modal').click();
    await expect(page.getByTestId('input-admin-default-free-quota')).toHaveValue(String(d.default_free_credit_limit));
    await page.getByTestId('btn-admin-cancel-default-free-quota').click();
    const i = d.company_breakdown.findIndex((x: any) => x.company_name === STORE_NAME);
    test.skip(i < 0, `ไม่พบ ${STORE_NAME}`);
    await rowsOf(page, 'admin-ocr-company-ai-cost-table').nth(i).getByText('เครดิตฟรี', { exact: true }).click();
    await expect(page.getByTestId('admin-ocr-edit-free-quota-form')).toContainText(STORE_NAME);
    await expect(page.getByTestId('input-admin-company-free-quota')).toHaveValue(String(d.company_breakdown[i].free_credit_limit));
  });
});

// ───────────────────────── Packages ─────────────────────────
test.describe('Packages', () => {
  test('TC-APK-001 ตารางแพ็คเกจ = API; VAT 7%, ยอดรวม, เฉลี่ย/เครดิต คำนวณถูก', async ({ page }) => {
    const data: any[] = await openTab(page, 'ocr-gr-packages', isPkgs);
    const rows = rowsOf(page, 'admin-ocr-packages-table');
    await expect(rows).toHaveCount(data.length);
    for (const [i, p] of data.entries()) {
      expect.soft(p.tax_amount, `${p.name} VAT`).toBeCloseTo(vat(p.price), 2);
      expect.soft(p.total_amount, `${p.name} รวม`).toBeCloseTo(p.price + p.tax_amount, 2);
      expect.soft(p.price_per_credit, `${p.name} เฉลี่ย`).toBeCloseTo(p.price / p.credit, 2);
      const t = plain(await rows.nth(i).innerText());
      for (const v of [p.name, String(p.credit), n2(p.price), n2(p.total_amount), String(p.orders_count)]) expect.soft(t, p.name).toContain(v);
    }
  });

  test('TC-APK-002 แพ็คเกจที่เปิดใช้งานในหลังบ้าน = แพ็คเกจที่ร้านเห็น; ตัวกรอง "เฉพาะที่เปิดใช้งาน"', async ({ page, request }) => {
    const all: any[] = await openTab(page, 'ocr-gr-packages', isPkgs);
    await page.getByTestId('checkbox-admin-ocr-pkg-only-active').check();
    const { url, data } = await search(page, 'btn-admin-ocr-pkg-search', isPkgs);
    expect.soft(url).toMatch(/only_active=(1|true)/);
    expect.soft(data.filter((p: any) => !p.is_active).map((p: any) => p.name), 'มีแพ็คเกจที่ปิดอยู่').toEqual([]);
    expect.soft(data.length).toBe(all.filter(p => p.is_active).length);
    const store = await apiGet<any>(request, await apiToken(request), '/packages');
    const storeList = (Array.isArray(store) ? store : store.data ?? store.packages).map((p: any) => `${p.name}|${p.credit}|${Number(p.price)}`).sort();
    expect(storeList, 'ร้านเห็นเฉพาะแพ็คเกจที่เปิด ราคา/เครดิตตรงกัน').toEqual(data.map((p: any) => `${p.name}|${p.credit}|${Number(p.price)}`).sort());
  });

  test('TC-APK-003 Modal แก้ไขแพ็คเกจ: ค่าตั้งต้น = API, แก้ราคาแล้วคำนวณใหม่, ยกเลิกไม่บันทึก', async ({ page }) => {
    const data: any[] = await openTab(page, 'ocr-gr-packages', isPkgs);
    const p = data[0];
    const t = (id: string) => page.getByTestId(id);
    await rowsOf(page, 'admin-ocr-packages-table').first().getByText('ดูรายละเอียด/แก้ไข').click();
    await expect(t('input-admin-ocr-pkg-name')).toHaveValue(p.name);
    await expect(t('input-admin-ocr-pkg-credit')).toHaveValue(String(p.credit));
    await expect(t('input-admin-ocr-pkg-price')).toHaveValue(String(p.price));
    await expect(t('checkbox-admin-ocr-pkg-is-active')).toBeChecked({ checked: !!p.is_active });
    await t('input-admin-ocr-pkg-price').fill('300');
    await expect.soft(t('input-admin-ocr-pkg-tax')).toHaveValue('21.00');
    await expect.soft(t('input-admin-ocr-pkg-total')).toHaveValue('321.00');
    await expect.soft(t('input-admin-ocr-pkg-avg')).toHaveValue(new RegExp(`^${n2(300 / p.credit)}`));
    await t('btn-admin-ocr-pkg-cancel').click();
    const [res] = await Promise.all([page.waitForResponse(r => isPkgs(r.url())), page.reload()]);
    expect((await res.json()).data.find((x: any) => x.id === p.id).price, 'ยกเลิกแล้วราคาต้องไม่เปลี่ยน').toBe(p.price);
  });
});

// ───────────────────────── Documents ─────────────────────────
test.describe('Documents', () => {
  test('TC-ADC-001 ตารางเอกสาร = API และตรงกับฝั่งร้าน (สถานะ หน้า เครดิต ยอด OCR)', async ({ page, request }) => {
    const d = await openTab(page, 'ocr-gr-documents', isStats('doc_status='));
    const docs: any[] = d.recent_documents;
    await expect(rowsOf(page, 'admin-ocr-recent-documents-table')).toHaveCount(docs.length);
    const store = new Map((await apiDocs(request, await apiToken(request))).map((x: any) => [x.id, x]));
    const bad: string[] = [];
    for (const a of docs.filter(x => x.company_name === STORE_NAME)) {
      const s: any = store.get(a.id);
      if (!s) { bad.push(`#${a.id} ไม่พบฝั่งร้าน`); continue; }
      for (const [k, sk] of [['status', 'status'], ['total_page', 'total_page'], ['credit_used', 'credit_used'], ['document_code', 'document_code'], ['gr_reference_code', 'gr_reference_code']] as const)
        if (String(a[k] ?? '') !== String(s[sk] ?? '')) bad.push(`#${a.id} ${k}: หลังบ้าน ${a[k]} / ร้าน ${s[sk]}`);
      if (Math.abs(Number(a.total_amount_ocr ?? 0) - Number(s.total_amount_ocr ?? 0)) > 0.01) bad.push(`#${a.id} ยอด OCR ${a.total_amount_ocr}≠${s.total_amount_ocr}`);
    }
    expect.soft(bad).toEqual([]);
  });

  test('TC-ADC-002 กรองสถานะ / ช่องทาง / ประเภทเครดิต → แสดงเฉพาะที่ตรงเงื่อนไข; ล้างตัวกรองกลับค่าเริ่มต้น', async ({ page }) => {
    await openTab(page, 'ocr-gr-documents', isStats('doc_status='));
    const isDocs = isStats('doc_status=');
    const out: string[] = [];
    for (const [sel, param, field] of [['select-admin-ocr-documents-status', 'doc_status', 'status'], ['select-admin-ocr-documents-source', 'upload_source', 'upload_source'], ['select-admin-ocr-documents-credit-source', 'credit_source', 'credit_source']] as const) {
      const values = (await page.getByTestId(sel).locator('option').evaluateAll(os => os.map(o => (o as HTMLOptionElement).value))).filter(Boolean);
      for (const v of values) {
        await page.getByTestId(sel).selectOption(v);
        const { url, data } = await search(page, 'btn-admin-ocr-documents-search', isDocs);
        expect.soft(url, `${param}=${v}`).toContain(`${param}=${v}`);
        const wrong = data.recent_documents.filter((x: any) => String(x[field]) !== v).map((x: any) => `#${x.id}:${x[field]}`);
        expect.soft(wrong, `กรอง ${param}=${v}`).toEqual([]);
        out.push(`${v}=${data.recent_documents.length}`);
      }
      await page.getByTestId(sel).selectOption('');
    }
    console.log(out.join(', '));
    await page.getByTestId('input-admin-ocr-documents-keyword').fill('x');
    await page.getByTestId('btn-admin-ocr-documents-reset').click();
    await expect(page.getByTestId('input-admin-ocr-documents-keyword')).toHaveValue('');
  });

  test('TC-ADC-003 ค้นหาด้วยเลขที่เอกสาร / Doc ID → ได้เอกสารนั้น', async ({ page }) => {
    const d = await openTab(page, 'ocr-gr-documents', isStats('doc_status='));
    const doc = d.recent_documents.find((x: any) => x.doc_no_ocr) ?? d.recent_documents[0];
    for (const q of [String(doc.id), doc.document_code]) {
      await page.getByTestId('input-admin-ocr-documents-keyword').fill(q);
      const { data } = await search(page, 'btn-admin-ocr-documents-search', isStats('doc_status='));
      expect.soft(data.recent_documents.map((x: any) => x.id), `ค้น "${q}"`).toContain(doc.id);
      if (q === doc.document_code) expect.soft(data.recent_documents.length, `ค้น ${q}`).toBe(1);
    }
  });

  test('TC-ADC-004 ดูรายละเอียดเอกสาร = ฝั่งร้าน (เลขบิล ผู้จำหน่าย ยอด จำนวนรายการ)', async ({ page, request }) => {
    const d = await openTab(page, 'ocr-gr-documents', isStats('doc_status='));
    const i = d.recent_documents.findIndex((x: any) => x.company_name === STORE_NAME && x.status !== 'FAILED');
    test.skip(i < 0, 'ไม่มีเอกสารร้านทดสอบ');
    const a = d.recent_documents[i];
    const s = await apiGet<any>(request, await apiToken(request), `/documents/${a.id}`);
    await rowsOf(page, 'admin-ocr-recent-documents-table').nth(i).getByText('ดูรายละเอียด').click();
    const body = vis(page, 'admin-ocr-document-info-body');
    await expect(body).toBeVisible();
    const t = plain(await body.innerText());
    for (const v of [String(s.id), s.status, s.doc_no_ocr, s.supplier_name_ocr, s.supplier?.name, `รายการสินค้า (${s.items.length})`, n2(s.tax_amount_ocr)])
      if (v) expect.soft(t, `#${s.id}`).toContain(String(v));
  });
});

// ───────────────────────── AI Runs ─────────────────────────
test.describe('AI Runs', () => {
  test('TC-AIR-001 ตาราง AI Runs = API; Tokens รวม = Prompt + Output + Thinking ทุกแถว', async ({ page }) => {
    const d = await openTab(page, 'ocr-gr-ai-runs', isStats('run_status='));
    const runs: any[] = d.recent_ai_runs;
    const rows = rowsOf(page, 'admin-ocr-recent-ai-runs-table');
    await expect(rows).toHaveCount(runs.length);
    const bad: string[] = [];
    for (const [i, r] of runs.entries()) {
      const sum = r.prompt_tokens + r.candidates_tokens + (r.thoughts_tokens ?? 0);
      if (sum !== r.total_tokens) bad.push(`run ${r.id}: ${r.prompt_tokens}+${r.candidates_tokens}+${r.thoughts_tokens}≠${r.total_tokens}`);
      if (i < 15) {
        const t = plain(await rows.nth(i).innerText());
        for (const v of [String(r.id), r.purpose, r.status, String(r.total_tokens)]) if (!t.includes(v)) bad.push(`run ${r.id}: UI ไม่มี ${v}`);
      }
    }
    expect.soft(bad).toEqual([]);
    const a = d.ai_cost;
    console.log(`ai_cost: total ${a.total_tokens} prompt ${a.prompt_tokens} output ${a.candidates_tokens} thinking ${a.thoughts_tokens} → P+O+T = ${a.prompt_tokens + a.candidates_tokens + a.thoughts_tokens}`);
    expect.soft(a.prompt_tokens + a.candidates_tokens + a.thoughts_tokens, 'สรุปรวม: Tokens = Prompt + Output + Thinking').toBe(a.total_tokens);
  });

  test('TC-AIR-002 กรองขั้นตอน / Provider / สถานะ → แสดงเฉพาะที่ตรงเงื่อนไข', async ({ page }) => {
    await openTab(page, 'ocr-gr-ai-runs', isStats('run_status='));
    const out: string[] = [];
    for (const [sel, param, field] of [['select-admin-ocr-ai-runs-purpose', 'run_purpose', 'purpose'], ['select-admin-ocr-ai-runs-provider', 'run_provider', 'provider'], ['select-admin-ocr-ai-runs-status', 'run_status', 'status']] as const) {
      const values = (await page.getByTestId(sel).locator('option').evaluateAll(os => os.map(o => (o as HTMLOptionElement).value))).filter(Boolean);
      for (const v of values) {
        await page.getByTestId(sel).selectOption(v);
        const { url, data } = await search(page, 'btn-admin-ocr-ai-runs-search', isStats('run_status='));
        expect.soft(url, `${param}=${v}`).toContain(`${param}=${v}`);
        const wrong = data.recent_ai_runs.filter((x: any) => String(x[field]).toUpperCase() !== v.toUpperCase()).map((x: any) => `${x.id}:${x[field]}`);
        expect.soft(wrong, `กรอง ${param}=${v}`).toEqual([]);
        out.push(`${v}=${data.recent_ai_runs.length}`);
      }
      await page.getByTestId(sel).selectOption('');
    }
    console.log(out.join(', '));
  });

  test('TC-AIR-003 ดูรายละเอียด AI Run = API (ขั้นตอน สถานะ Tokens ต้นทุน เวลา เอกสาร)', async ({ page }) => {
    const d = await openTab(page, 'ocr-gr-ai-runs', isStats('run_status='));
    const r = d.recent_ai_runs[0];
    await rowsOf(page, 'admin-ocr-recent-ai-runs-table').first().getByText('ดูรายละเอียด').click();
    const body = vis(page, 'admin-ocr-ai-run-info-body');
    await expect(body).toBeVisible();
    const t = plain(await body.innerText());
    for (const v of [`Run ID: ${r.id}`, r.purpose, r.status, `${r.total_tokens} Tokens`, `Prompt: ${r.prompt_tokens}`, `Output: ${r.candidates_tokens}`, `${r.duration_ms} ms`, `เอกสาร ID ${r.ocr_gr_id}`, r.model])
      expect.soft(t, `run ${r.id}`).toContain(String(v));
  });

  test('TC-AIR-004 [Security] ข้อความ error ของ AI Run ต้องไม่มี API key / secret', async ({ page }) => {
    await openTab(page, 'ocr-gr-ai-runs', isStats('run_status='));
    await page.getByTestId('select-admin-ocr-ai-runs-status').selectOption('ERROR');
    const { data } = await search(page, 'btn-admin-ocr-ai-runs-search', isStats('run_status='));
    // 2026-11-20: server ปิด key เป็น "key=[REDACTED]" — นับเฉพาะ key จริงที่หลุด
    const secret = /[?&]key=(?!\[REDACTED\])[\w-]+|AIza[\w-]{10,}|Bearer\s+[\w.-]{10,}/i;
    const leaked = data.recent_ai_runs.filter((r: any) => secret.test(r.error_message ?? '')).map((r: any) => r.id);
    const ui = plain(await page.getByTestId('admin-ocr-recent-ai-runs-table').innerText());
    console.log(`ERROR runs ${data.recent_ai_runs.length}, มี key ใน error_message: ${leaked.length} (run ${leaked.slice(0, 10).join(', ')}), แสดงในตาราง: ${secret.test(ui)}`);
    expect.soft(leaked, 'API คืน error_message ที่มี API key (BUG-OCR-36)').toEqual([]);
    expect.soft(secret.test(ui), 'ตาราง AI Runs แสดง API key').toBe(false);
  });

  test('TC-AIR-005 เอกสาร FAILED ของร้านทดสอบทุกใบมี AI Run สถานะ ERROR/UNUSABLE_OUTPUT ที่อ้างเอกสารนั้น', async ({ page, request }) => {
    const d = await openTab(page, 'ocr-gr-ai-runs', isStats('run_status='));
    const runs: any[] = d.recent_ai_runs;
    const oldest = Math.min(...runs.map(r => r.ocr_gr_id));
    const failed = (await apiDocs(request, await apiToken(request))).filter((x: any) => x.status === 'FAILED' && x.id >= oldest);
    test.skip(!failed.length, 'ไม่มีเอกสาร FAILED ในช่วง 50 run ล่าสุด');
    // AI อ่านสำเร็จแต่ไม่พบรายการสินค้า (เช่น ใบวางบิล/ใบเสนอราคา) → run SUCCESS + เอกสาร FAILED พร้อมเหตุผล = ตามระบบ
    // 2026-11-20: เอกสารผิดประเภท (ใบลดหนี้ — BUG-OCR-37) ก็ถูกปฏิเสธหลัง AI อ่านสำเร็จเช่นกัน
    const noItems = (f: any) => /ไม่พบข้อมูลรายการสินค้า|รองรับเฉพาะใบส่งของ/.test(f.error_message ?? '') && runs.some(r => r.ocr_gr_id === f.id);
    const missing = failed.filter((f: any) => !noItems(f) && !runs.some(r => r.ocr_gr_id === f.id && r.status !== 'SUCCESS')).map((f: any) => f.document_code);
    const reasons = [...new Set(runs.filter(r => failed.some((f: any) => f.id === r.ocr_gr_id)).map(r => `${r.status}: ${(r.error_message ?? '').replace(/key=[^`\s]+/g, 'key=***').slice(0, 80)}`))];
    console.log(`FAILED ${failed.length} ใบ — สาเหตุ: ${reasons.join(' | ')}`);
    expect(missing, 'เอกสาร FAILED ที่ไม่มี AI Run ผิดพลาดให้ตามสาเหตุ').toEqual([]);
  });
});

test('TC-ADM-001 ไม่ login เปิดทุกแท็บ OCR GR → ไปหน้า login', async ({ browser }) => {
  const ctx = await browser.newContext({ userAgent: DESKTOP_UA });
  const p = await ctx.newPage();
  for (const tab of ['ocr-gr-orders', 'ocr-gr-credits', 'ocr-gr-packages', 'ocr-gr-documents', 'ocr-gr-ai-runs']) {
    await p.goto(`${ADMIN}/ocr-gr?tab=${tab}`, { waitUntil: 'domcontentloaded' });
    await expect.soft(p, tab).toHaveURL(/\/login/);
  }
  await adminShot(p, 'TC-ADM-001');
  await ctx.close();
});
