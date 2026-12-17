/**
 * OCR GR — แอดมินปรับเครดิตฟรีรายบริษัท (TC-CRD-002/003 = TC-ACR-005/007)
 * ระบบจริงไม่มี quota ตามแพ็กเกจ (SRS) — ใช้ "ปรับเครดิตฟรีรายบริษัท" ในแท็บ Company Credits แทน
 * เขียนข้อมูลจริง: ปรับร้าน B (watcharin pharmary) แล้วคืนเป็น 5 ตอนจบ — ตั้ง OCR_QUOTA_WRITE=1
 */
import { test, expect, Page, Response } from '@playwright/test';
import * as fs from 'fs';
import { adminLogin } from '../../pages/adminLogin.js';
import { DESKTOP_UA, API_BASE, OCR_API, USER2, STORE_B, OcrGrPage, apiToken, apiGet, Credits } from '../../pages/OcrGrPage.js';

const OUT = 'results/ocr-gr/crd';
const ADMIN = process.env.ADMIN_BASE_URL ?? 'https://admin-stg.arincare.com';
const B_ID = 1468; // company id ร้าน B ในแท็บ Company Credits
const rec = (id: string, ok: boolean, actual: string) => {
  fs.appendFileSync(`${OUT}/results.jsonl`, JSON.stringify({ id, status: ok ? 'Pass' : 'Fail', actual }) + '\n');
  expect.soft(ok, `${id}: ${actual}`).toBe(true);
};
test.use({ userAgent: DESKTOP_UA, viewport: { width: 1440, height: 900 } });

test.describe.serial('ปรับเครดิตฟรีรายบริษัท', () => {
  test.skip(process.env.OCR_QUOTA_WRITE !== '1', 'แก้ quota ร้าน B จริง — ตั้ง OCR_QUOTA_WRITE=1');
  let tB = '', tA = '';
  const credB = async (request: any) => (await (await request.get(`${OCR_API.replace(/companies\/[^/]+/, `companies/${STORE_B.slug}`)}/credits`, { headers: { Authorization: `Bearer ${tB}`, Accept: 'application/json' } })).json()).data as Credits;

  async function setQuota(page: Page, v: string): Promise<{ res: Response | null; err: string }> {
    await page.goto(`${ADMIN}/ocr-gr?tab=ocr-gr-credits`, { waitUntil: 'networkidle' });
    await page.getByTestId(`btn-admin-edit-free-quota-${B_ID}`).click();
    await page.getByTestId('input-admin-company-free-quota').fill(v).catch(() => {});
    const [res] = await Promise.all([
      page.waitForResponse(r => r.request().method() !== 'GET' && /free|quota/i.test(r.url()), { timeout: 5000 }).catch(() => null),
      page.getByTestId('btn-admin-submit-free-quota').click(),
    ]);
    await page.waitForTimeout(800);
    const err = (await page.locator('.invalid-feedback:visible, .text-danger:visible, .swal2-html-container:visible, .toast:visible').allInnerTexts()).join(' ').replace(/\s+/g, ' ').slice(0, 120);
    return { res, err };
  }

  test.beforeEach(async ({ page, request }) => {
    tA ||= await apiToken(request); tB ||= await apiToken(request, USER2);
    page.on('dialog', d => d.accept());
    await page.addInitScript('window.__name = (f) => f');
    await adminLogin(page, ADMIN, process.env.ADMIN_EMAIL!, process.env.ADMIN_PASSWORD!);
  });

  test('TC-CRD-002 แอดมินปรับเครดิตฟรีร้าน B = 10 → ร้าน B เห็นทันที ร้าน A ไม่เปลี่ยน', async ({ page, request, browser }) => {
    const [a0, b0] = [await apiGet<Credits>(request, tA, '/credits'), await credB(request)];
    const { res } = await setQuota(page, '10');
    console.log('endpoint', res?.request().method(), res?.url(), res?.request().postData());
    const [a1, b1] = [await apiGet<Credits>(request, tA, '/credits'), await credB(request)];
    const ctx = await browser.newContext({ userAgent: DESKTOP_UA });
    const p = await ctx.newPage(); const ocr = new OcrGrPage(p);
    await ocr.login(USER2, STORE_B.name); await ocr.gotoList();
    const ui = (await p.getByTestId('ocr-credit-box').innerText().catch(() => '')).replace(/\s+/g, ' ');
    await p.screenshot({ path: `${OUT}/TC-CRD-002.png` }); await ctx.close();
    rec('TC-CRD-002', res !== null && res.status() < 300 && b1.free_credit_limit === 10 && a1.free_credit_limit === a0.free_credit_limit && /10/.test(ui),
      `บันทึก ${res?.status()}: ร้าน B limit ${b0.free_credit_limit}→${b1.free_credit_limit} (ฟรีคงเหลือ ${b1.free_credit_remaining}, รวม ${b1.quota_remaining}); ร้าน A ${a0.free_credit_limit}→${a1.free_credit_limit}; หน้าร้าน B "${ui.slice(0, 80)}"`);
  });

  test('TC-CRD-003 ค่าผิดปกติ: -1 / abc / 1.5 / ว่าง / 0 / 999999', async ({ page, request }) => {
    const res: string[] = [];
    let bad = false;
    for (const v of ['-1', 'abc', '1.5', '', '999999', '0']) {
      const before = (await credB(request)).free_credit_limit;
      const { res: r, err } = await setQuota(page, v);
      const after = (await credB(request)).free_credit_limit;
      res.push(`"${v || 'ว่าง'}" → ${r ? r.status() : 'ไม่ส่ง'} limit ${before}→${after}${err ? ` (${err})` : ''}`);
      if (['-1', 'abc', '1.5', ''].includes(v) && after !== before) bad = true;
      if (v === '999999' && after === 999999) bad = true; // ควรมีเพดาน
    }
    await page.screenshot({ path: `${OUT}/TC-CRD-003.png` });
    rec('TC-CRD-003', !bad, res.join('; '));
  });

  test.afterAll(async ({ browser }) => {
    const ctx = await browser.newContext({ userAgent: DESKTOP_UA }); const page = await ctx.newPage();
    page.on('dialog', d => d.accept());
    await page.addInitScript('window.__name = (f) => f');
    await adminLogin(page, ADMIN, process.env.ADMIN_EMAIL!, process.env.ADMIN_PASSWORD!);
    const { res } = await setQuota(page, '5');
    console.log('คืนค่าร้าน B = 5:', res?.status());
    await ctx.close();
  });
});
