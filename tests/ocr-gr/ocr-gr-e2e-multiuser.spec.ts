/**
 * OCR GR — TC-E2E-003 ผู้ใช้ 2 คนในร้านเดียวกันทำเอกสารต่อกัน
 * X (USER) ตรวจบางส่วน + บันทึกร่าง → Y (USER2 เลือกร้าน A) เปิดทำต่อและสร้าง GR → activity log ระบุ X / Y ถูกขั้น
 * TC-GRC-022 ต่อท้าย: Y กดเลข GR จากรายการ OCR → หน้าใบรับสินค้าเดิม → หัวใบ/ยอด/ทุกบรรทัดตรงกับเอกสาร OCR
 * สร้าง GR จริงในร้าน A — ตั้ง OCR_E2E_GR=1 · ใช้เอกสาร READY ล่าสุดที่ยังไม่มีร่าง (ไม่เสียเครดิต)
 */
import { test, expect, Page } from '@playwright/test';
import * as fs from 'fs';
import { OcrGrPage, DESKTOP_UA, API_BASE, USER2, apiToken, apiGet, apiDocs, openGrFromList, readGrPage, diffGrPage } from '../../pages/OcrGrPage.js';

const OUT = 'results/ocr-gr/remaining';
test.use({ userAgent: DESKTOP_UA, viewport: { width: 1440, height: 900 } });

const me = async (request: any, t: string) =>
  (await (await request.get(`${API_BASE}/v3/me`, { headers: { Authorization: `Bearer ${t}`, Accept: 'application/json' } })).json()).data;

/** จับคู่สินค้าที่เหลือด้วยสินค้าที่มีอยู่ (ค้นคำแรกของชื่อ) + เลือกหน่วยที่ว่าง */
async function matchRest(page: Page) {
  await page.getByTestId('select-items-page-size').selectOption('0').catch(() => {}); // แสดงทุกรายการ — แถวหน้า 2 ไม่งั้นจับคู่ไม่ถึง
  for (let i = 0; i < 30; i++) {
    const btn = page.getByTestId('btn-map-item').first();
    if (!(await btn.count())) break;
    const row = page.locator('[data-testid^="ocr-item-row-"]').filter({ has: btn }).first();
    const name = (await row.getByTestId('ocr-item-ocr-name').innerText()).trim();
    await btn.click();
    let ok = false;
    for (const q of [name.split(/[\s(]/)[0], 'ยา', 'a']) {
      await page.getByTestId('input-mapping-search').fill(q);
      const card = page.locator('[data-testid^="ocr-mapping-product-card-"]').first();
      if (await card.waitFor({ timeout: 6000 }).then(() => true, () => false)) { await card.getByTestId('btn-select-product-match').click(); ok = true; break; }
    }
    expect(ok, `จับคู่ "${name}" ไม่ได้`).toBe(true);
  }
  // สินค้าในระบบที่ไม่มีหน่วย (ข้อมูล staging เช่น PCO00087-A) เลือกหน่วยไม่ได้ → ลบแถวนั้นออก
  const noUnit = () => page.locator('[data-testid^="ocr-item-row-"]').filter({ has: page.locator('[data-testid="select-item-unit"]:disabled') });
  while (await noUnit().count()) {
    await noUnit().first().getByTestId('btn-remove-item').click();
    await page.getByRole('button', { name: 'ยืนยันลบรายการ' }).click();
  }
  for (const sel of await page.getByTestId('select-item-unit').all()) if (!(await sel.inputValue())) await sel.selectOption({ index: 1 });
}

test('TC-E2E-003 X ตรวจบางส่วน + บันทึกร่าง → Y เปิดทำต่อและสร้าง GR → log ระบุ X และ Y', async ({ browser, request }) => {
  test.skip(process.env.OCR_E2E_GR !== '1', 'สร้าง GR จริง — ตั้ง OCR_E2E_GR=1');
  test.skip(!USER2.email, 'ต้องมี USER2');
  test.setTimeout(300_000);
  const tX = await apiToken(request), tY = await apiToken(request, USER2);
  const [mX, mY] = [await me(request, tX), await me(request, tY)];
  const nameOf = (m: any) => [m?.first_name, m?.last_name].filter(Boolean).join(' ') || m?.name || m?.email;
  const doc = (await apiDocs(request, tX)).filter(d => d.status === 'READY' && !d.draft_saved_at && d.supplier_id).sort((a, b) => b.id - a.id)[0];
  test.skip(!doc, 'ไม่มีเอกสาร READY ที่ยังไม่มีร่าง');

  // ── X: ตรวจบางส่วน (เลือกหน่วยแถวแรก + หมายเหตุ) แล้วบันทึกร่าง ──
  const ctxX = await browser.newContext({ userAgent: DESKTOP_UA, viewport: { width: 1440, height: 900 } });
  const pX = await ctxX.newPage();
  await new OcrGrPage(pX).login();
  await new OcrGrPage(pX).gotoDoc(doc.id);
  await expect(pX.getByTestId('ocr-verification-view')).toBeVisible();
  await pX.getByTestId('textarea-notes-internal').fill('E2E-003: X ตรวจบางส่วน');
  const [sv] = await Promise.all([pX.waitForResponse(r => r.url().includes(`/documents/${doc.id}`) && r.request().method() !== 'GET'), pX.getByTestId('btn-save-draft').click()]);
  expect(sv.status(), 'X บันทึกร่าง').toBeLessThan(300);
  await ctxX.close();

  // ── Y: เปิดเอกสารเดียวกัน เห็นร่างของ X → ทำต่อ → สร้าง GR ──
  const ctxY = await browser.newContext({ userAgent: DESKTOP_UA, viewport: { width: 1440, height: 900 } });
  const pY = await ctxY.newPage();
  await new OcrGrPage(pY).login(USER2);
  await new OcrGrPage(pY).gotoDoc(doc.id);
  await expect(pY.getByTestId('ocr-verification-view')).toBeVisible();
  const draftSeen = await pY.getByTestId('textarea-notes-internal').inputValue();
  if (await pY.getByTestId('ocr-supplier-mismatch-badge').count()) await pY.getByTestId('btn-use-ocr-supplier').click();
  await matchRest(pY);
  await pY.getByTestId('textarea-notes-receipt').fill('E2E-003: หมายเหตุใบรับโดย Y');
  const [res] = await Promise.all([
    pY.waitForResponse(r => r.url().endsWith(`/documents/${doc.id}/confirm-gr`) && r.request().method() === 'POST', { timeout: 60_000 }),
    (async () => {
      await pY.getByTestId('btn-confirm-gr').click();
      const go = pY.getByTestId('btn-proceed-confirm-gr');
      if (await go.waitFor({ timeout: 5000 }).then(() => true, () => false)) await go.click();
    })(),
  ]);
  const gr = (await res.json()).data;
  await pY.waitForTimeout(2000);
  await new OcrGrPage(pY).gotoDoc(doc.id);
  await pY.getByTestId('ocr-activity-log').scrollIntoViewIfNeeded().catch(() => {});
  await pY.screenshot({ path: `${OUT}/TC-E2E-003.png`, fullPage: true });
  const d = await apiGet<any>(request, tX, `/documents/${doc.id}`);

  // ── TC-GRC-022: กดเลข GR จากรายการ OCR → หน้า GR เดิมต้องตรงกับที่ยืนยันไว้ ──
  await openGrFromList(pY, d);
  const grPage = await readGrPage(pY);
  await pY.screenshot({ path: `${OUT}/TC-GRC-022.png`, fullPage: true });
  const diff = diffGrPage(d, grPage);
  const n = grPage.lines.length;
  fs.appendFileSync(`${OUT}/results.jsonl`, JSON.stringify({ id: 'TC-GRC-022', status: diff.length ? 'Fail' : 'Pass',
    actual: `${d.document_code} → กด ${d.gr_reference_code} ในรายการ OCR เปิด /companies/goods-receipts/${d.goods_receipt_id}; ` +
      `เทียบเลขใบกำกับ/วันที่/วิธีคิดภาษี/อัตรา/หมายเหตุ/ส่วนลด/VAT ${grPage.summary.vat}/ยอดชำระ ${grPage.summary.total} + ${n} บรรทัด (ชื่อ จำนวน แถม หน่วย ราคา ส่วนลด ราคารวม Lot MFG EXP): ` +
      (diff.length ? `ไม่ตรง ${diff.length} จุด — ${diff.join('; ')}` : 'ตรงทั้งหมด') }) + '\n');
  expect.soft(diff, 'TC-GRC-022 หน้า GR ต้องตรงกับเอกสาร OCR').toEqual([]);
  await ctxY.close();

  // ── log จาก API ──
  const hist = (d.histories ?? []).map((h: any) => `${h.action ?? h.event ?? h.type}:${h.user?.email ?? h.user_id}`);
  const by = (re: RegExp) => (d.histories ?? []).filter((h: any) => re.test(JSON.stringify(h))).map((h: any) => h.user?.email ?? h.user_id);
  const draftBy = by(/draft|ร่าง/i), grBy = by(/confirm|goods_receipt|ใบรับ|GR/i);
  const ok = res.status() === 200 && d.status === 'COMPLETED' && draftSeen.includes('X ตรวจบางส่วน')
    && draftBy.includes(mX.email) && grBy.includes(mY.email);
  const actual = `${d.document_code}: X=${mX.email} (${nameOf(mX)}) บันทึกร่าง → Y=${mY.email} (${nameOf(mY)}) เปิดแล้วเห็นหมายเหตุของ X="${draftSeen}" → สร้าง GR ${res.status()} ${gr?.reference_code} สถานะ ${d.status}; ` +
    `log บันทึกร่างโดย [${draftBy.join(', ')}], สร้าง GR โดย [${grBy.join(', ')}]; ทั้งหมด: ${hist.join(' | ')}`;
  fs.appendFileSync(`${OUT}/results.jsonl`, JSON.stringify({ id: 'TC-E2E-003', status: ok ? 'Pass' : 'Fail', actual }) + '\n');
  expect.soft(ok, actual).toBe(true);
});
