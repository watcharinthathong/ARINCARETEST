/**
 * Repro ClickUp 14ynekyqd41 — ยกเลิกบิลขาย 2 บิล แต่ใบรับคืนขึ้นใบเดียวและรายการซ้ำ (เลข SRT ซ้ำ)
 * ร้าน Watcharin TestTest (1469) HQ บน staging
 * VR_PHASE=probe → อ่านอย่างเดียว: dump หน้ารายการบิล + ใบรับคืน + API ที่หน้าเรียก
 */
import { test, expect, Page } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { LoginPage } from '../../pages/LoginPage.js';

const SLUG = 'Rms1aiDKlL';
const HQ_SLUG = 'LO6ri2vcZj';
const API = 'https://api-stg.arincare.com';
const OUT = path.resolve('docs/sales-return-discovery');
const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
test.use({ userAgent: UA, viewport: { width: 1440, height: 1000 } });

const PHASE = process.env.VR_PHASE ?? '';
const phase = (p: string) => (PHASE === p ? test : test.skip);

async function enter(page: Page, log: string[]) {
  fs.mkdirSync(OUT, { recursive: true });
  page.on('response', async (r) => {
    if (!r.url().startsWith(API)) return;
    const body = /json/.test(r.headers()['content-type'] ?? '') ? (await r.text().catch(() => '')).slice(0, 3000) : '';
    log.push(`${r.request().method()} ${r.status()} ${r.url()}\n${r.request().postData()?.slice(0, 2000) ?? ''}\n${body}\n`);
  });
  const login = new LoginPage(page);
  await login.goto();
  await login.login(process.env.TEST_USERNAME!, process.env.TEST_PASSWORD!);
  await page.goto(`/companies/${SLUG}`, { waitUntil: 'networkidle' });
  await expect(page).toHaveTitle(/Watcharin TestTest/);
  await page.goto(`/branches/${HQ_SLUG}`, { waitUntil: 'networkidle' });
}

phase('probe')('probe รายการบิล + ใบรับคืน (อ่านอย่างเดียว)', async ({ page }) => {
  test.setTimeout(180_000);
  const log: string[] = [];
  await enter(page, log);
  const links = await page.$$eval('a[href]', (as) => as.map((a) => `${a.textContent?.trim()} | ${(a as HTMLAnchorElement).href}`));
  fs.writeFileSync(path.join(OUT, 'probe-links.txt'), [...new Set(links)].join('\n'));
  for (const [name, url] of (process.env.VR_URLS ?? '/companies/list-bills').split(',').map((u, i) => [`p${i}`, u])) {
    await page.goto(url, { waitUntil: 'networkidle' });
    await page.waitForTimeout(3000);
    fs.writeFileSync(path.join(OUT, `probe-${name}.txt`), `${page.url()}\n${await page.locator('body').innerText()}`);
    fs.writeFileSync(path.join(OUT, `probe-${name}.html`), await page.content());
    await page.screenshot({ path: path.join(OUT, `probe-${name}.png`), fullPage: true });
  }
  fs.writeFileSync(path.join(OUT, 'probe-api.txt'), log.join('\n'));
});

const jwt = async (page: Page) => (await page.context().cookies()).find((c) => c.name === 'jwt')?.value ?? '';

phase('q')('นับผลค้นหา q=เลขบิล ของบิลที่ยกเลิกได้ (อ่านอย่างเดียว)', async ({ page }) => {
  test.setTimeout(180_000);
  await enter(page, []);
  const auth = { Accept: 'application/json', Authorization: `Bearer ${await jwt(page)}` };
  const bills = await (await page.request.get(`${API}/v3/companies/${SLUG}/list-bill?from_date=2026-01-01&to_date=2026-12-31&branch_id=&status_id=3&q=&n=100&page=0`, { headers: auth })).json();
  const rows = (bills.salesreceipts?.data ?? bills.salesreceipts ?? []) as any[];
  const out: any[] = [];
  for (const b of rows) {
    const r = await page.request.get(`${API}/v2/companies/${SLUG}/sales-receipts`, { headers: auth, params: { q: b.reference_code, current_status_id: '1,2,3' } });
    const d = (await r.json()).data ?? [];
    out.push({ ref: b.reference_code, id: b.id, branch: b.branch_id, status: b.current_status_id, details: b.details_count, matches: d.length, matchRefs: d.map((x: any) => x.attributes?.reference_code) });
  }
  fs.writeFileSync(path.join(OUT, 'q-matches.json'), JSON.stringify({ keys: Object.keys(bills), total: rows.length, out }, null, 2));
});

/** ยกเลิกบิลผ่าน UI หน้ารายการบิลขาย ทีละบิลต่อกัน (เหมือนที่ร้านทำ) — VR_BILLS=refA,refB */
async function voidBill(page: Page, ref: string, tag: string) {
  await page.goto('/companies/list-bills', { waitUntil: 'networkidle' });
  await page.evaluate(() => { (document.querySelector('#from_date') as HTMLInputElement).value = '2026-01-01'; });
  await page.locator('input[name="q"]').fill(ref);
  await page.locator('#search-button').click();
  const row = page.locator('tr', { hasText: ref }).first();
  await expect(row).toBeVisible({ timeout: 20_000 });
  await row.locator('.del_info').click();
  const modal = page.locator('#sales-return-modal');
  await expect(modal.locator('.sales-return-form')).toBeVisible({ timeout: 15_000 });
  await page.waitForTimeout(1000);
  await modal.screenshot({ path: path.join(OUT, `void-${tag}-modal.png`) });
  const modalText = (await modal.innerText()).replace(/\s+/g, ' ');
  await page.locator('#note').fill(`QA repro 14ynekyqd41 ${tag}`);
  const [res] = await Promise.all([
    page.waitForResponse((r) => r.request().method() === 'POST' && /\/v2\/sales-returns$/.test(r.url()), { timeout: 30_000 }),
    page.locator('#sales-return-save-btn').click(),
  ]);
  const sent = res.request().postDataJSON();
  await page.waitForTimeout(3000);
  return { ref, at: new Date().toISOString(), status: res.status(), sentRef: sent.reference_code, sentReceiptId: sent.sales_receipt_id, sentDetails: sent.details?.map((d: any) => ({ id: d.sales_receipt_detail_id, product: d.relationships?.product?.attributes?.name ?? d.product_id, qty: d.quantity })), response: (await res.text()).slice(0, 1500), modalText: modalText.slice(0, 800) };
}

phase('void')('ยกเลิก 2 บิลต่อกัน', async ({ page }) => {
  test.setTimeout(300_000);
  const log: string[] = [];
  await enter(page, log);
  const refs = (process.env.VR_BILLS ?? '').split(',').filter(Boolean);
  expect(refs.length).toBe(2);
  const results = [];
  for (const [i, ref] of refs.entries()) results.push(await voidBill(page, ref, String.fromCharCode(65 + i)));
  await page.goto(`/branches/${HQ_SLUG}`, { waitUntil: 'networkidle' });
  await page.goto('/branches/sales-returns', { waitUntil: 'networkidle' });
  await page.waitForTimeout(2000);
  await page.screenshot({ path: path.join(OUT, 'void-returns-list.png'), fullPage: true });
  fs.writeFileSync(path.join(OUT, 'void-result.json'), JSON.stringify({ results, returnsList: (await page.locator('table').first().innerText()).slice(0, 1500) }, null, 2));
  fs.writeFileSync(path.join(OUT, 'void-api.txt'), log.filter((l) => !/\/v2\/logs/.test(l)).join('\n'));
});

/** H1: POST sales-returns ช้า (จำลอง prod) → ปุ่มกดซ้ำได้ไหม และได้ SRT เลขซ้ำไหม — VR_BILLS=ref */
phase('dbl')('กดยกเลิกบิลซ้ำระหว่าง POST ช้า', async ({ page }) => {
  test.setTimeout(300_000);
  const log: string[] = [];
  await enter(page, log);
  const ref = process.env.VR_BILLS!;
  const posts: any[] = [];
  await page.route(/\/v2\/sales-returns$/, async (route) => {
    if (route.request().method() !== 'POST') return route.continue();
    const body = route.request().postDataJSON();
    posts.push({ at: new Date().toISOString(), ref: body.reference_code, receipt: body.sales_receipt_id });
    const res = await route.fetch(); // ส่งถึง server ทันที แต่หน่วงคำตอบให้เบราว์เซอร์
    await new Promise((r) => setTimeout(r, 15_000));
    await route.fulfill({ response: res });
  });
  await page.goto('/companies/list-bills', { waitUntil: 'networkidle' });
  await page.evaluate(() => { (document.querySelector('#from_date') as HTMLInputElement).value = '2026-01-01'; });
  await page.locator('input[name="q"]').fill(ref);
  await page.locator('#search-button').click();
  await page.locator('tr', { hasText: ref }).first().locator('.del_info').click();
  await expect(page.locator('#sales-return-modal .sales-return-form')).toBeVisible({ timeout: 15_000 });
  await page.locator('#note').fill('QA repro 14ynekyqd41 dbl');
  const btn = page.locator('#sales-return-save-btn');
  await btn.click();
  const states = [];
  for (const ms of [300, 1500, 4000]) {
    await page.waitForTimeout(ms);
    states.push({ ms, disabled: await btn.isDisabled(), text: (await btn.innerText()).trim(), modalOpen: await page.locator('#sales-return-modal').isVisible() });
  }
  const clickable = !(await btn.isDisabled());
  if (clickable) await btn.click({ timeout: 3000 }).catch(() => {});
  await page.waitForTimeout(25_000);
  fs.writeFileSync(path.join(OUT, 'dbl-result.json'), JSON.stringify({ ref, states, clickedAgain: clickable, posts }, null, 2));
  fs.writeFileSync(path.join(OUT, 'dbl-api.txt'), log.filter((l) => !/\/v2\/logs/.test(l)).join('\n'));
});

/** H2: ถ้า SRT เลขซ้ำเข้าไปได้ จะเกิดอาการแบบ prod ไหม — ยกเลิกบิลผ่าน UI แต่แทน reference_code ด้วยเลขที่มีอยู่แล้ว
 *  VR_BILLS=ref  VR_DUP=SRT... */
phase('dup')('ยกเลิกบิลด้วยเลข SRT ที่ซ้ำกับใบเดิม', async ({ page }) => {
  test.setTimeout(300_000);
  const log: string[] = [];
  await enter(page, log);
  const ref = process.env.VR_BILLS!;
  const dup = process.env.VR_DUP!;
  await page.route(/\/v2\/sales-returns$/, (route) => {
    if (route.request().method() !== 'POST') return route.continue();
    return route.continue({ postData: JSON.stringify({ ...route.request().postDataJSON(), reference_code: dup }) });
  });
  await page.goto('/companies/list-bills', { waitUntil: 'networkidle' });
  await page.evaluate(() => { (document.querySelector('#from_date') as HTMLInputElement).value = '2026-01-01'; });
  await page.locator('input[name="q"]').fill(ref);
  await page.locator('#search-button').click();
  await page.locator('tr', { hasText: ref }).first().locator('.del_info').click();
  await expect(page.locator('#sales-return-modal .sales-return-form')).toBeVisible({ timeout: 15_000 });
  await page.locator('#note').fill('QA repro 14ynekyqd41 dup-ref');
  const [res] = await Promise.all([
    page.waitForResponse((r) => r.request().method() === 'POST' && /\/v2\/sales-returns$/.test(r.url())),
    page.locator('#sales-return-save-btn').click(),
  ]);
  const created = { status: res.status(), body: (await res.text()).slice(0, 800) };
  await page.waitForTimeout(3000);
  // สถานะบิลหลังยกเลิก
  await page.goto('/companies/list-bills', { waitUntil: 'networkidle' });
  await page.evaluate(() => { (document.querySelector('#from_date') as HTMLInputElement).value = '2026-01-01'; (document.querySelector('select[name="status_id"]') as HTMLSelectElement).value = ''; });
  await page.locator('input[name="q"]').fill(ref);
  await page.locator('#search-button').click();
  await page.waitForTimeout(3000);
  const billRow = (await page.locator('tr', { hasText: ref }).first().innerText()).replace(/\s+/g, ' ');
  // รายการใบรับคืน + หน้า detail ของเลขที่ซ้ำ
  await page.goto(`/branches/${HQ_SLUG}`, { waitUntil: 'networkidle' });
  await page.goto('/branches/sales-returns', { waitUntil: 'networkidle' });
  await page.screenshot({ path: path.join(OUT, 'dup-returns-list.png'), fullPage: true });
  const listRows = (await page.locator('table').first().innerText()).split('\n').filter((l) => l.includes(dup));
  const hrefs = await page.locator(`a[href*="${dup}"]`).evaluateAll((as) => as.map((a) => (a as HTMLAnchorElement).getAttribute('href')));
  await page.goto(`/branches/sales-returns/${dup}`, { waitUntil: 'networkidle' });
  await page.screenshot({ path: path.join(OUT, 'dup-detail.png'), fullPage: true });
  const detail = (await page.locator('body').innerText()).replace(/\s+/g, ' ').match(/ใบรับคืนสินค้า วันที่ขาย.*?ยกเลิก ยืนยัน/)?.[0];
  fs.writeFileSync(path.join(OUT, 'dup-result.json'), JSON.stringify({ ref, dup, created, billRow, listRows, hrefs, detail }, null, 2));
});

/** H3: ผู้ใช้เปิด 2 แท็บ กดถังขยะบิล A/B เกือบพร้อมกัน → modal โหลดเสร็จวินาทีเดียวกัน → SRT เลขซ้ำ (UI ล้วน ไม่แก้ request)
 *  VR_BILLS=refA,refB */
async function openVoidModal(page: Page, ref: string) {
  await page.goto('/companies/list-bills', { waitUntil: 'networkidle' });
  await page.evaluate(() => { (document.querySelector('#from_date') as HTMLInputElement).value = '2026-01-01'; });
  await page.locator('input[name="q"]').fill(ref);
  await page.locator('#search-button').click();
  await expect(page.locator('tr', { hasText: ref }).first()).toBeVisible({ timeout: 20_000 });
}
const modalRef = (page: Page) => page.evaluate(() => (window as any).angular.element('#angularData').scope().$root.sales_return?.reference_code ?? null);

phase('tabs')('2 แท็บ ยกเลิกบิลคนละใบ', async ({ page, context }) => {
  test.setTimeout(300_000);
  const log: string[] = [];
  await enter(page, log);
  const [refA, refB] = (process.env.VR_BILLS ?? '').split(',');
  const tab2 = await context.newPage();
  await Promise.all([openVoidModal(page, refA), openVoidModal(tab2, refB)]);
  let tries = 0, srtA = null, srtB = null;
  for (; tries < 5; tries++) {
    // คลิกถังขยะทั้งสองแท็บห่างกัน ~300ms (คนสลับแท็บแล้วกดได้เร็วประมาณนี้)
    await page.locator('tr', { hasText: refA }).first().locator('.del_info').click();
    await tab2.waitForTimeout(300);
    await tab2.locator('tr', { hasText: refB }).first().locator('.del_info').click();
    await expect(page.locator('#sales-return-modal .sales-return-form')).toBeVisible({ timeout: 15_000 });
    await expect(tab2.locator('#sales-return-modal .sales-return-form')).toBeVisible({ timeout: 15_000 });
    [srtA, srtB] = [await modalRef(page), await modalRef(tab2)];
    if (srtA === srtB) break;
    // ข้ามวินาที → ปิด modal (ไม่มีอะไรถูกบันทึก) แล้วลองใหม่
    for (const p of [page, tab2]) { await p.locator('#close-sales-return-modal').click(); await p.waitForTimeout(1500); }
  }
  expect(srtA, `เลข SRT ไม่ตรงกันหลังลอง ${tries + 1} รอบ`).toBe(srtB);
  const save = async (p: Page, tag: string) => {
    await p.locator('#note').fill(`QA repro 14ynekyqd41 tabs ${tag}`);
    const [res] = await Promise.all([
      p.waitForResponse((r) => r.request().method() === 'POST' && /\/v2\/sales-returns$/.test(r.url())),
      p.locator('#sales-return-save-btn').click(),
    ]);
    return { status: res.status(), body: (await res.text()).slice(0, 600) };
  };
  const savedA = await save(page, 'A');
  await page.waitForTimeout(10_000); // เว้นช่วงเหมือนคนกรอกหมายเหตุอีกแท็บ
  const savedB = await save(tab2, 'B');
  await page.waitForTimeout(3000);
  await page.goto(`/branches/${HQ_SLUG}`, { waitUntil: 'networkidle' });
  await page.goto('/branches/sales-returns', { waitUntil: 'networkidle' });
  await page.screenshot({ path: path.join(OUT, 'tabs-returns-list.png'), fullPage: true });
  const listRows = (await page.locator('table').first().innerText()).split('\n').filter((l) => l.includes(srtA!));
  await page.goto(`/branches/sales-returns/${srtA}`, { waitUntil: 'networkidle' });
  await page.screenshot({ path: path.join(OUT, 'tabs-detail.png'), fullPage: true });
  const detail = (await page.locator('body').innerText()).replace(/\s+/g, ' ').match(/อ้างอิงใบเสร็จ \S+/)?.[0];
  fs.writeFileSync(path.join(OUT, 'tabs-result.json'), JSON.stringify({ refA, refB, tries: tries + 1, srt: srtA, savedA, savedB, listRows, detailOpens: detail }, null, 2));
});
