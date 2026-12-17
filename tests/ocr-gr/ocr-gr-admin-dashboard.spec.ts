/**
 * Admin › OCR GR › แดชบอร์ดและสถิติระบบ OCR ใบรับสินค้า (read-only — ไม่แก้ข้อมูล)
 * https://admin-stg.arincare.com/ocr-gr?tab=ocr-gr-dashboard
 * API: GET /v3/admin/ocr-gr/credits/stats?company_id[]=&from_date=&to_date=
 *
 * รัน: npx playwright test tests/ocr-gr/ocr-gr-admin-dashboard.spec.ts --project=chromium
 * ต้องมี ADMIN_EMAIL / ADMIN_PASSWORD ใน .env
 */
import { test, expect, Page } from '@playwright/test';
import { adminLogin, adminShot } from '../../pages/adminLogin.js';
import { API_BASE, COMPANY_SLUG, DESKTOP_UA, STORE_NAME, apiToken, apiGet, adminRoles, Credits } from '../../pages/OcrGrPage.js';

const ADMIN = process.env.ADMIN_BASE_URL ?? 'https://admin-stg.arincare.com';
const DASH_URL = `${ADMIN}/ocr-gr?tab=ocr-gr-dashboard`;
const STATS_API = `${API_BASE}/v3/admin/ocr-gr/credits/stats`;

test.use({ userAgent: DESKTOP_UA });
test.afterEach(async ({ page }, info) => { await adminShot(page, info.title); });

/** ตัวเลขแรกในข้อความ: "฿2,439.60" → 2439.6, "6 ใบ (7 หน้า)" → 6 */
const num = (s: string) => Number(s.replace(/,/g, '').match(/-?\d+(\.\d+)?/)?.[0] ?? NaN);
const close = (a: number, b: number) => Math.abs(a - b) <= 0.01;

let stats: any;      // response ล่าสุดของ /credits/stats (ไม่กรอง)

async function openDashboard(page: Page) {
  await page.addInitScript('window.__name = (f) => f');
  await adminLogin(page, ADMIN, process.env.ADMIN_EMAIL!, process.env.ADMIN_PASSWORD!);
  const [res] = await Promise.all([
    page.waitForResponse(r => r.url().startsWith(STATS_API)),
    page.goto(DASH_URL, { waitUntil: 'domcontentloaded' }),
  ]);
  stats = (await res.json()).data;
  await expect(page.getByTestId('admin-ocr-gr-dashboard-page')).toBeVisible();
  return stats;
}

async function filter(page: Page, opts: { company?: string; from?: string; to?: string }) {
  if (opts.company) {
    const sel = page.getByTestId('select-admin-ocr-dashboard-company');
    await sel.locator('[data-role=trigger]').click();
    await sel.getByPlaceholder('Search...').fill(opts.company);
    await sel.locator('ul.dropdown-menu a:visible', { hasText: opts.company }).first().click();
  }
  if (opts.from !== undefined) await page.getByTestId('input-admin-ocr-dashboard-from-date').fill(opts.from);
  if (opts.to !== undefined) await page.getByTestId('input-admin-ocr-dashboard-to-date').fill(opts.to);
  const [res] = await Promise.all([
    page.waitForResponse(r => r.url().startsWith(STATS_API)),
    page.getByTestId('btn-admin-ocr-dashboard-search').click(),
  ]);
  return { url: res.url(), status: res.status(), data: (await res.json().catch(() => ({}))).data };
}

test.describe('Admin OCR GR Dashboard', () => {
  test.beforeEach(async ({ page }) => { await openDashboard(page); });

  test('TC-DSH-001 แสดงข้อมูลระบบ AI Engine / Provider / Storage & Queue ตาม API', async ({ page }) => {
    const s = stats.system_info;
    const panel = page.getByTestId('admin-ocr-system-info-panel');
    await expect(panel).toContainText(s.active_provider.toUpperCase());
    await expect(panel).toContainText(s.active_model);
    await expect(panel).toContainText(`Thinking: ${s.thinking_level}`);
    await expect(panel).toContainText(s.prompt_version);
    await expect(panel).toContainText(new RegExp(`Gemini \\(${s.gemini_model}\\): ${s.gemini_key_configured ? 'พร้อมใช้งาน' : 'ไม่ได้ตั้งค่า Key'}`));
    await expect(panel).toContainText(new RegExp(`Claude \\(${s.claude_model}\\): ${s.claude_key_configured ? 'พร้อมใช้งาน' : 'ไม่ได้ตั้งค่า Key'}`));
    await expect(panel).toContainText(`Queue Driver: ${s.queue_driver}`);
    await expect(panel).toContainText(s.storage_prefix);
    await expect(panel).toContainText(s.billing_month);
    await expect(page.getByTestId('admin-ocr-ai-ref-below-filter')).toContainText(`โควตาฟรีเริ่มต้น: ${stats.default_free_credit_limit} เครดิต/เดือน`);
  });

  test('TC-DSH-002 KPI รายได้แพ็กเกจ = API และคำนวณถูก (VAT 7%, รวมรายแพ็กเกจ)', async ({ page }) => {
    const o = stats.orders;
    const kpi = page.getByTestId('admin-ocr-kpi-revenue');
    expect(num(await page.getByTestId('admin-ocr-kpi-revenue-value').innerText())).toBeCloseTo(o.total_revenue_inc_vat, 2);
    await expect(kpi).toContainText(`ก่อนภาษี ฿${o.total_revenue_ex_vat.toLocaleString('en-US', { minimumFractionDigits: 2 })}`);
    await expect(kpi).toContainText(`ชำระแล้ว ${o.paid_orders_count} รายการ`);
    await expect(kpi).toContainText(`ขายแล้ว ${o.total_credits_sold} เครดิต`);
    if (o.pending_orders_count) await expect(kpi).toContainText(`รอชำระ ${o.pending_orders_count}`);

    expect.soft(close(o.total_revenue_inc_vat, o.total_revenue_ex_vat * 1.07), 'รวม VAT = ก่อนภาษี × 1.07').toBe(true);
    const pk = o.packages_breakdown as any[];
    const sum = (k: string) => pk.reduce((a, p) => a + Number(p[k]), 0);
    expect.soft(sum('orders_count'), 'Σ ขายแล้วรายแพ็กเกจ = ชำระแล้ว').toBe(o.paid_orders_count);
    expect.soft(close(sum('total_revenue_inc_vat'), o.total_revenue_inc_vat), 'Σ รายได้รายแพ็กเกจ = รายได้รวม').toBe(true);
    expect.soft(sum('credits_sold'), 'Σ เครดิตขายรายแพ็กเกจ = ขายแล้ว').toBe(o.total_credits_sold);
    for (const p of pk) {
      expect.soft(p.credits_sold, `${p.name} credits_sold = credit × ครั้ง`).toBe(p.credit * p.orders_count);
      expect.soft(close(p.total_revenue_inc_vat, p.total_amount * p.orders_count), `${p.name} รายได้ = ราคา × ครั้ง`).toBe(true);
      expect.soft(close(p.total_amount, p.price * 1.07), `${p.name} ราคารวม VAT`).toBe(true);
    }
  });

  test('TC-DSH-003 ตารางแพ็กเกจ (ยอดขาย) แสดงตาม API', async ({ page }) => {
    const rows = page.getByTestId('admin-ocr-dashboard-packages-table').locator('tbody tr');
    const pk = stats.orders.packages_breakdown as any[];
    await expect(rows).toHaveCount(pk.length);
    for (const [i, p] of pk.entries()) {
      const cells = (await rows.nth(i).locator('td').allInnerTexts()).map(t => t.trim());
      expect.soft(cells[0]).toBe(p.name);
      expect.soft(num(cells[1])).toBe(p.credit);
      expect.soft(num(cells[2])).toBeCloseTo(p.total_amount, 2);
      expect.soft(num(cells[4])).toBe(p.orders_count);
      expect.soft(num(cells[5])).toBeCloseTo(p.total_revenue_inc_vat, 2);
    }
  });

  test('TC-DSH-004 KPI การใช้เครดิต = API และ = ผลรวมรายบริษัท', async ({ page }) => {
    const c = stats.credits_overview;
    const kpi = page.getByTestId('admin-ocr-kpi-credits-overview');
    await expect(kpi).toContainText(`${c.current_month_free_used + c.current_month_paid_used} เครดิตที่ใช้`);
    await expect(kpi).toContainText(`เดือนนี้ใช้ฟรี ${c.current_month_free_used}`);
    await expect(kpi).toContainText(`ใช้เครดิตซื้อ ${c.current_month_paid_used}`);
    await expect(kpi).toContainText(`คงเหลือในกระเป๋ารวม ${c.total_wallet_balance.toLocaleString('en-US')}`);

    const cb = stats.company_breakdown as any[];
    const sum = (k: string) => cb.reduce((a, r) => a + Number(r[k]), 0);
    expect.soft(sum('wallet_balance'), 'Σ wallet รายบริษัท = คงเหลือในกระเป๋ารวม').toBe(c.total_wallet_balance);
    expect.soft(sum('free_credit_used'), 'Σ ฟรีที่ใช้รายบริษัท = เดือนนี้ใช้ฟรี').toBe(c.current_month_free_used);
    expect.soft(c.total_wallet_balance, 'คงเหลือ = ซื้อ − ใช้').toBe(c.total_wallet_purchased - c.total_wallet_used);
    for (const r of cb) {
      expect.soft(r.free_credit_remaining, `${r.company_name} ฟรีคงเหลือ`).toBe(r.free_credit_limit - r.free_credit_used);
      expect.soft(r.total_available_credits, `${r.company_name} เครดิตใช้ได้รวม`).toBe(r.wallet_balance + r.free_credit_remaining);
    }
  });

  test('TC-DSH-005 KPI เอกสาร: รวม = สำเร็จ + รอตรวจ + กำลังประมวลผล + ล้มเหลว, ช่องทาง WEB + LINE = รวม', async ({ page }) => {
    const d = stats.documents;
    expect(num(await page.getByTestId('admin-ocr-kpi-docs-value').innerText())).toBe(d.total_docs);
    const kpi = page.getByTestId('admin-ocr-kpi-docs');
    await expect(kpi).toContainText(`(${d.total_pages} หน้า)`);
    await expect(kpi).toContainText(`สำเร็จ ${d.completed_docs} · รอตรวจ ${d.ready_docs} · กำลังประมวลผล ${d.processing_docs} · ล้มเหลว ${d.failed_docs}`);
    await expect(page.getByTestId('admin-ocr-kpi-accuracy')).toContainText(new RegExp(`WEB\\s*${d.web_docs_count}`));
    await expect(page.getByTestId('admin-ocr-kpi-accuracy')).toContainText(new RegExp(`LINE\\s*${d.line_docs_count}`));
    if (d.avg_accuracy_percent == null) await expect(page.getByTestId('admin-ocr-kpi-accuracy-value')).toContainText('-');

    expect.soft(d.completed_docs + d.ready_docs + d.processing_docs + d.failed_docs, 'Σ สถานะ = รวม').toBe(d.total_docs);
    expect.soft(d.web_docs_count + d.line_docs_count, 'WEB + LINE = รวม').toBe(d.total_docs);
    expect.soft(d.free_credit_docs_count + d.paid_credit_docs_count, 'FREE + PAID = รวม').toBe(d.total_docs);
    expect.soft((stats.company_breakdown as any[]).reduce((a, r) => a + r.docs_count, 0), 'Σ เอกสารรายบริษัท = รวม').toBe(d.total_docs);
  });

  test('TC-DSH-006 KPI AI (Tokens / Runs / Matching / Mappings) = API และผลรวมย่อยถูก', async ({ page }) => {
    const a = stats.ai_cost, m = stats.matching;
    await expect(page.getByTestId('admin-ocr-kpi-ai-cost')).toContainText(`Prompt ${a.prompt_tokens.toLocaleString('en-US')} · Output ${a.candidates_tokens.toLocaleString('en-US')}`);
    expect(num(await page.getByTestId('admin-ocr-kpi-ai-cost-value').innerText())).toBe(a.total_tokens);
    await expect(page.getByTestId('admin-ocr-kpi-ai-runs')).toContainText(`${a.total_ai_runs} Runs`);
    await expect(page.getByTestId('admin-ocr-kpi-ai-runs')).toContainText(`OCR ${a.ocr_step_runs} · Match ${a.match_step_runs} · สำเร็จ ${a.success_runs} · ผิดพลาด ${a.error_runs}`);
    await expect(page.getByTestId('admin-ocr-kpi-matching')).toContainText(`(${m.matched_items}/${m.total_items} รายการ)`);
    await expect(page.getByTestId('admin-ocr-kpi-mappings-memory')).toContainText(`${m.saved_mappings_count} คู่คำศัพท์`);

    expect.soft(a.success_runs + a.error_runs + a.unusable_runs, 'Runs = สำเร็จ + ผิดพลาด + ใช้ไม่ได้').toBe(a.total_ai_runs);
    expect.soft(a.ocr_step_runs + a.match_step_runs, 'Runs = OCR + Match').toBe(a.total_ai_runs);
    const thoughts = a.thoughts_tokens ?? a.thinking_tokens ?? 0;
    console.log(`ai-cost card: ${(await page.getByTestId('admin-ocr-kpi-ai-cost').innerText()).replace(/\s+/g, ' ')} | thoughts=${thoughts}`);
    expect.soft(a.prompt_tokens + a.candidates_tokens + thoughts, 'Tokens = Prompt + Output + Thinking').toBe(a.total_tokens);
    // BUG-OCR-13: การ์ดแสดงแค่ Prompt/Output — รวมไม่ได้เท่ากับยอด Tokens ถ้าไม่แสดง Thinking
    if (a.total_tokens !== a.prompt_tokens + a.candidates_tokens) await expect.soft(page.getByTestId('admin-ocr-kpi-ai-cost'), 'การ์ด Tokens ต้องแสดง Thinking tokens ด้วย').toContainText(/Thinking|Thought/i);
    expect.soft(m.matched_items + m.unmatched_items, 'Matching = จับคู่ได้ + ยังไม่ได้').toBe(m.total_items);
    // release 19/11: การ์ดแยก Manual (จับคู่เอง) กับ รอจับคู่ (ยังไม่จับคู่) แล้ว
    console.log(`matching card: ${(await page.getByTestId('admin-ocr-kpi-matching').innerText()).replace(/\s+/g, ' ')}`);
    await expect.soft(page.getByTestId('admin-ocr-kpi-matching')).toContainText(`Manual ${m.level_3_manual_count}`);
    await expect.soft(page.getByTestId('admin-ocr-kpi-matching')).toContainText(`รอจับคู่ ${m.total_items - m.matched_items}`);
    expect.soft(m.level_1_rule_count + m.level_2_ai_count + m.level_3_manual_count, 'Rule + AI + Manual = จับคู่แล้ว').toBe(m.matched_items);
    if (a.total_ai_runs === 0) {
      await expect(page.getByTestId('admin-ocr-provider-breakdown-table')).toContainText('ยังไม่มีประวัติ');
      await expect(page.getByTestId('admin-ocr-purpose-breakdown-table')).toContainText('ยังไม่มีข้อมูล');
    }
  });

  test('TC-DSH-007 ข้อมูลรายบริษัทตรงกับฝั่งร้าน (เครดิต / จำนวนเอกสาร)', async ({ request }) => {
    const row = (stats.company_breakdown as any[]).find(r => r.company_slug === COMPANY_SLUG);
    expect(row, `${STORE_NAME} ต้องอยู่ใน company_breakdown`).toBeTruthy();
    const token = await apiToken(request);
    const cr = await apiGet<Credits & Record<string, number>>(request, token, '/credits');
    const docs = await apiGet(request, token, '/documents');
    expect.soft(row.wallet_balance, 'wallet').toBe(cr.wallet_balance);
    expect.soft(row.free_credit_used, 'ฟรีที่ใช้').toBe(cr.free_credit_used);
    expect.soft(row.free_credit_remaining, 'ฟรีคงเหลือ').toBe(cr.free_credit_remaining);
    expect.soft(row.total_available_credits, 'เครดิตใช้ได้รวม').toBe(cr.quota_remaining);
    expect.soft(row.docs_count, 'จำนวนเอกสาร').toBe(Array.isArray(docs) ? docs.length : docs.total);
  });

  test('TC-DSH-008 กรองบริษัท → ส่ง company_id และ KPI = ข้อมูลของบริษัทนั้น / รีเซ็ตกลับเป็นทั้งระบบ', async ({ page }) => {
    const row = (stats.company_breakdown as any[]).find(r => r.company_slug === COMPANY_SLUG);
    const f = await filter(page, { company: STORE_NAME });
    expect(f.url).toContain(`company_id%5B%5D=${row.company_id}`);
    expect.soft(f.data.documents.total_docs, 'เอกสาร').toBe(row.docs_count);
    expect.soft(f.data.credits_overview.total_wallet_balance, 'wallet').toBe(row.wallet_balance);
    expect.soft(f.data.orders.total_credits_sold, 'เครดิตที่ขาย = ที่บริษัทซื้อ').toBe(row.total_credit_purchased);
    expect.soft(f.data.company_breakdown.map((r: any) => r.company_id)).toEqual([row.company_id]);
    expect(num(await page.getByTestId('admin-ocr-kpi-docs-value').innerText())).toBe(row.docs_count);

    const [res] = await Promise.all([
      page.waitForResponse(r => r.url().startsWith(STATS_API)),
      page.getByTestId('btn-admin-ocr-dashboard-reset').click(),
    ]);
    expect(res.url()).not.toContain('company_id');
    await expect(page.getByTestId('select-admin-ocr-dashboard-company')).toContainText('Select...');
    await expect(page.getByTestId('admin-ocr-kpi-docs-value')).toContainText(`${stats.documents.total_docs} ใบ`);
  });

  test('TC-DSH-009 กรองช่วงวันที่: อนาคต → 0 เอกสาร / เดือนนี้ → ครบ / วันเริ่ม > วันสิ้นสุด ไม่ error', async ({ page }) => {
    const future = await filter(page, { from: '2099-01-01', to: '2099-12-31' });
    expect(future.status).toBe(200);
    expect.soft(future.data.documents.total_docs, 'ช่วงอนาคตต้องไม่มีเอกสาร').toBe(0);
    expect.soft(future.data.orders.paid_orders_count, 'ช่วงอนาคตต้องไม่มีคำสั่งซื้อ').toBe(0);
    await expect(page.getByTestId('admin-ocr-kpi-docs-value')).toContainText('0 ใบ');

    const month = await filter(page, { from: '2026-11-01', to: '2026-11-30' });
    expect.soft(month.data.documents.total_docs, 'เอกสารทั้งหมดอัปโหลดเดือน 11').toBe(stats.documents.total_docs);

    const reversed = await filter(page, { from: '2026-11-30', to: '2026-11-01' });
    expect(reversed.status, 'วันเริ่ม > วันสิ้นสุด ต้องไม่ 5xx').toBeLessThan(500);
    await expect(page.getByTestId('admin-ocr-gr-dashboard-page')).toBeVisible();
  });

  test('TC-DSH-010 / NFR-001 ไม่มีเอกสารค้าง PROCESSING เกิน 10 นาที (ทั้งระบบ)', async () => {
    test.info().annotations.push({ type: 'bug', description: 'BUG-OCR-01' });
    const now = Date.now();
    // created_at เป็นเวลาไทย (UTC+7)
    const stuck = (stats.recent_documents as any[])
      .filter(d => d.status === 'PROCESSING' && now - Date.parse(d.created_at.replace(' ', 'T') + '+07:00') > 10 * 60_000)
      .map(d => `DOC-${d.id} ${d.company_name} ${d.created_at}`);
    expect(stuck, `AI Runs ทั้งระบบ = ${stats.ai_cost.total_ai_runs}`).toEqual([]);
  });
});

test.describe('Admin OCR GR Dashboard — สิทธิ์การเข้าถึง', () => {
  test('TC-DSH-011 ไม่ login เปิดหน้าแดชบอร์ด → ไปหน้า login ไม่เห็นข้อมูล', async ({ page }) => {
    await page.goto(DASH_URL, { waitUntil: 'domcontentloaded' });
    await expect(page).toHaveURL(/\/login/);
    await expect(page.getByTestId('admin-ocr-gr-dashboard-page')).toHaveCount(0);
  });

  test('TC-DSH-012 [Security] API admin: ไม่มี token → 401 / token ของผู้ใช้ร้าน → 401/403', async ({ request }) => {
    const shopToken = await apiToken(request);
    const roles = await adminRoles(request, shopToken);
    test.skip(roles.length > 0, `บัญชีทดสอบมี role ${roles.join(', ')} — เรียก /v3/admin/* ได้โดยสิทธิ์ ต้องใช้บัญชีร้านทั่วไป`);
    const shopAuth = `Bearer ${shopToken}`;
    for (const url of [STATS_API, `${API_BASE}/v3/admin/companies?limit=1`]) {
      const noAuth = await request.get(url, { headers: { Accept: 'application/json' } });
      expect.soft(noAuth.status(), `${url} ไม่มี token`).toBe(401);
      const shop = await request.get(url, { headers: { Authorization: shopAuth, Accept: 'application/json' } });
      expect.soft([401, 403], `${url} token ร้านได้ ${shop.status()}`).toContain(shop.status());
    }
  });
});
