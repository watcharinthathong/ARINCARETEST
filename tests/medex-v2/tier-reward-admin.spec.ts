import { test, expect, type Page, type Browser, type BrowserContext } from '@playwright/test';
import { MedExV2Page } from '../../pages/MedExV2Page.js';
import { adminLogin } from '../../pages/adminLogin.js';
import { useLoggedIn } from './auth.js';
import { dbQuery } from './db.js';
import { note } from './cart-helpers.js';

/**
 * MedEx React V2 — โมดูล 27 ตั้งค่า Tier / Reward Catalog ฝั่ง admin (อนุมัติ 25/12: แก้รอบ Tier, สร้าง tier/รางวัล QA แล้วคืนค่า)
 * ค่าเดิม 25/12: รอบ Tier = 2 เดือน (cycle_settings id 19), Rebate = รายครึ่งปี (period id 18), tier id 1–7, รางวัล id 2,3,4,6,7
 * ข้อมูลเทส: tier "QA-MXV2-TIER" level 7, รางวัล "QA-MXV2-REWARD" — afterAll ลบทิ้งและคืนรอบเป็นค่าเดิม
 * รัน: HEADLESS=false npx playwright test tests/medex-v2/tier-reward-admin.spec.ts --project=chromium --workers=1
 */
const ADMIN = process.env.ADMIN_BASE_URL!;
// ชื่อ/level ของ tier ที่ soft delete แล้วยังถูกจอง (สร้างซ้ำไม่ได้) → ใช้ค่าใหม่ทุก worker
let LV = 24 + (Date.now() % 85); // tier_level เป็น tinyint(4) — เกิน 127 API ตอบ 500
const nextLv = () => String(LV++);
const TIER_LV = nextLv();
const TIER = `QA-MXV2-T${TIER_LV}`;
const REWARD = `QA-MXV2-REWARD-${Date.now() % 10000}`;
const F = 'test-data/medex-v2/';

let ctx: BrowserContext;
let ap: Page;
const dialogs: string[] = [];
const api: string[] = [];
async function admin(browser: Browser) {
  if (!ap || ap.isClosed()) {
    ctx = await browser.newContext();
    ap = await ctx.newPage();
    // confirm() ทุกตัว: จดข้อความ — ยืนยันเฉพาะเมื่อ acceptNext ถูกตั้ง (กันเผลอลบ tier จริง)
    ap.on('response', async (r) => {
      if (r.request().method() !== 'GET' && /loyalty|reward/.test(r.url())) api.push(`${r.request().method()} ${r.status()} ${(await r.text().catch(() => '')).slice(0, 200)}`);
    });
    ap.on('dialog', (d) => { dialogs.push(d.message()); (acceptNext ? d.accept() : d.dismiss()).catch(() => {}); });
    await adminLogin(ap, ADMIN, process.env.ADMIN_EMAIL!, process.env.ADMIN_PASSWORD!);
  }
  return ap;
}
let acceptNext = false;
const visibleMsg = async (p: Page) =>
  (await p.locator('.swal2-popup:visible, .alert:visible, .toast:visible, .invalid-feedback:visible, .text-danger:visible, .error:visible').allInnerTexts()).join(' | ').replace(/\s+/g, ' ').slice(0, 300);

async function tierPage(p: Page) {
  await p.goto(ADMIN + '/arinlink/tier-setup', { waitUntil: 'networkidle' });
}
/** การ์ดตั้งค่ารอบ (heading h3) → combobox + บันทึก */
const cycleCard = (p: Page, h: RegExp) => p.locator('div').filter({ has: p.getByRole('heading', { name: h, level: 3 }) }).filter({ has: p.getByRole('combobox') }).last();
async function setCycle(p: Page, h: RegExp, label: string) {
  await tierPage(p);
  const c = cycleCard(p, h);
  await c.getByRole('combobox').selectOption({ label });
  acceptNext = true;
  await c.getByRole('button', { name: 'บันทึก' }).click();
  await p.waitForTimeout(2500);
  const msg = await visibleMsg(p);
  await p.locator('.swal2-confirm:visible').click().catch(() => {});
  acceptNext = false;
  await tierPage(p);
  return { msg, selected: await cycleCard(p, h).getByRole('combobox').evaluate((s: HTMLSelectElement) => s.selectedOptions[0]?.text), updated: (await cycleCard(p, h).innerText()).match(/อัปเดตล่าสุด:[^\n]*/)?.[0] };
}

const tierRows = () => dbQuery<{ id: number; tier_level: number; tier_name: string; status: string; condition_logic: string; purchase_amount_threshold: string; order_count_threshold: number | null; point_rate: string; point_rate_base_amount: string; card_image_id: string | null; deleted_at: Date | null }>(
  `SELECT id, tier_level, tier_name, status, condition_logic, purchase_amount_threshold, order_count_threshold, point_rate, point_rate_base_amount, card_image_id, deleted_at FROM loyalty_tiers WHERE id > 7 ORDER BY id`);
const tierCount = async () => (await dbQuery<{ n: number }>('SELECT COUNT(*) n FROM loyalty_tiers'))[0].n;

/** ฟอร์ม Tier (Vue modal) — บรรพบุรุษตัวแรกของช่องชื่อที่มีปุ่ม primary */
const tierForm = (p: Page) => p.locator('input[placeholder="เช่น Diamond Plus"]').locator('xpath=ancestor::*[.//button[contains(@class,"btn-primary")]][1]');
/** ข้อความจาก API (Vue ใช้ alert() แจ้งข้อความทั่วไป — จับ body 4xx/2xx จริงไว้ด้วย) */

type TierIn = { level?: string; name?: string; desc?: string; logic?: 'OR' | 'AND'; amount?: string; orders?: string; base?: string; rate?: string; img?: string; status?: string };
async function fillTier(p: Page, t: TierIn) {
  const f = tierForm(p);
  const sp = f.locator('input[type=number]');
  if (t.level !== undefined) await sp.nth(0).fill(t.level);
  if (t.name !== undefined) await f.locator('input[placeholder="เช่น Diamond Plus"]').fill(t.name);
  if (t.status) await f.locator('select').selectOption({ label: t.status });
  if (t.desc !== undefined) await f.locator('input[placeholder="เช่น สมาชิกระดับพิเศษ"]').fill(t.desc);
  if (t.logic) await f.locator('button.tier-logic-btn', { hasText: t.logic + ' —' }).click();
  if (t.amount !== undefined) await sp.nth(1).fill(t.amount);
  if (t.orders !== undefined) await sp.nth(2).fill(t.orders);
  if (t.base !== undefined) await sp.nth(3).fill(t.base);
  if (t.rate !== undefined) await sp.nth(4).fill(t.rate);
  if (t.img) await f.locator('input[type=file]').setInputFiles(F + t.img);
  return f;
}
/** modal "แก้ไขการตั้งค่า Tier: … (Level n)" — ไม่มีช่อง level, number = ยอด/ออเดอร์/ฐาน/อัตรา */
// ปุ่มของ modal แก้ไขอยู่นอกกล่องหัวข้อ → ใช้ตัวเลือกระดับหน้า
const edit = (p: Page) => ({
  status: p.locator('select:visible').filter({ has: p.locator('option', { hasText: /^Inactive/ }) }),
  file: p.locator('input[type=file]').last(),
  save: p.getByRole('button', { name: 'บันทึกการเปลี่ยนแปลง' }),
});
async function openEdit(p: Page, name: string) {
  await tierPage(p);
  await tierRow(p, name).first().locator('button.tier-edit-button').click();
  await expect(p.getByRole('heading', { name: /แก้ไขการตั้งค่า Tier/ })).toBeVisible();
  return edit(p);
}
async function saveEdit(p: Page) {
  dialogs.length = 0; api.length = 0;
  await edit(p).save.click();
  await p.waitForTimeout(3000);
  const msg = [...dialogs, (await visibleMsg(p)).replace(/(\* \| )*\*$/, '')].filter(Boolean).join(' | ');
  await p.locator('.swal2-confirm:visible').click().catch(() => {});
  return { msg, api: api.join(' | ').slice(0, 200), open: await edit(p).save.isVisible().catch(() => false) };
}
async function submitTier(p: Page, f = tierForm(p)) {
  const before = await tierCount();
  dialogs.length = 0; api.length = 0;
  await f.locator('button.btn-primary').click();
  await p.waitForTimeout(3000);
  const msg = [...dialogs, (await visibleMsg(p)).replace(/(\* \| )*\*$/, '')].filter(Boolean).join(' | ');
  const apiMsg = api.join(' | ').slice(0, 300);
  const html5 = await f.locator(':invalid').evaluateAll((els) => els.map((e) => (e as HTMLInputElement).validationMessage).filter(Boolean)).catch(() => []);
  await p.locator('.swal2-confirm:visible').click().catch(() => {});
  return { msg, api: apiMsg, html5: html5.join(' | '), added: (await tierCount()) - before, formOpen: await f.isVisible().catch(() => false) };
}
const tierRow = (p: Page, name: string) => p.getByRole('row').filter({ hasText: name });

const rewardRows = () => dbQuery<{ id: number; reward_name: string; description: string | null; points_required: number; sort_order: number; status: string; reward_image_id: string | null; deleted_at: Date | null; updated_at: Date }>(
  'SELECT id, reward_name, description, points_required, sort_order, status, reward_image_id, deleted_at, updated_at FROM loyalty_rewards WHERE id > 7 ORDER BY id');
const rewardCount = async () => (await dbQuery<{ n: number }>('SELECT COUNT(*) n FROM loyalty_rewards'))[0].n;
async function rewardPage(p: Page) {
  await p.goto(ADMIN + '/arinlink/reward-catalog', { waitUntil: 'networkidle' });
}
const rewardForm = (p: Page) => p.locator('input[placeholder="เช่น กาต้มน้ำไฟฟ้า"]').locator('xpath=ancestor::*[.//button[contains(@class,"btn-primary")]][1]');
type RwIn = { name?: string; desc?: string; pts?: string; order?: string; status?: string; img?: string };
async function fillReward(p: Page, r: RwIn) {
  const f = rewardForm(p);
  if (r.name !== undefined) await f.locator('input[placeholder="เช่น กาต้มน้ำไฟฟ้า"]').fill(r.name);
  if (r.status) await f.locator('select').selectOption({ label: r.status });
  if (r.desc !== undefined) await f.locator('[placeholder^="รายละเอียดของรางวัล"]').fill(r.desc);
  if (r.pts !== undefined) await f.locator('input[type=number]').nth(0).fill(r.pts);
  if (r.order !== undefined) await f.locator('input[type=number]').nth(1).fill(r.order);
  if (r.img) await f.locator('input[type=file]').setInputFiles(F + r.img);
}
async function submitReward(p: Page) {
  const f = rewardForm(p);
  const before = await rewardCount();
  dialogs.length = 0; api.length = 0;
  await p.getByRole('button', { name: 'สร้างรางวัล' }).click();
  await p.waitForTimeout(3000);
  const msg = [...dialogs, (await visibleMsg(p)).replace(/(\* \| )*\*$/, '')].filter(Boolean).join(' | ');
  const apiMsg = api.join(' | ').slice(0, 300);
  const html5 = await f.locator(':invalid').evaluateAll((els) => els.map((e) => (e as HTMLInputElement).validationMessage).filter(Boolean)).catch(() => []);
  await p.locator('.swal2-confirm:visible').click().catch(() => {});
  return { msg, api: apiMsg, html5: html5.join(' | '), added: (await rewardCount()) - before, formOpen: await f.isVisible().catch(() => false) };
}

/** ลบแถว (ปุ่มไอคอนที่ 2 ในคอลัมน์จัดการ) — accept=false กดยกเลิก */
async function deleteRow(p: Page, name: string, accept: boolean) {
  dialogs.length = 0; api.length = 0;
  acceptNext = accept;
  await tierRow(p, name).first().locator('button.tier-delete-button, button.reward-delete-button').click();
  await p.waitForTimeout(1500);
  const swal = await visibleMsg(p);
  // modal ยืนยันแบบ Vue (ถ้ามี): จดข้อความ แล้วกดปุ่มยืนยัน/ยกเลิก
  const modal = p.locator('.modal:visible, [class*=confirm]:visible, [class*=modal]:visible').last();
  const modalText = (await modal.count()) ? (await modal.innerText()).replace(/\s+/g, ' ').slice(0, 200) : '';
  if (await p.locator('.swal2-popup:visible').count()) await p.locator(accept ? '.swal2-confirm:visible' : '.swal2-cancel:visible').click();
  else if (modalText) await modal.getByRole('button', { name: accept ? /ยืนยัน|ลบ|ตกลง/ : /ยกเลิก|ปิด/ }).last().click().catch(() => {});
  await p.waitForTimeout(2500);
  await p.locator('.swal2-confirm:visible').click().catch(() => {});
  acceptNext = false;
  return [...dialogs, swal, modalText, ...api].filter(Boolean).join(' | ');
}
/** มี tier QA active ไหม ถ้าไม่มีสร้างใหม่ (level 20) — ให้แต่ละเทสรันแยกได้ */
async function ensureTier(p: Page) {
  if ((await tierRows()).some((r) => r.tier_name === TIER && !r.deleted_at)) return;
  await tierPage(p);
  await p.getByRole('button', { name: /เพิ่ม Tier/ }).click();
  await fillTier(p, { level: TIER_LV, name: TIER, desc: 'QA-MXV2 tier ทดสอบ', logic: 'OR', amount: '200000', orders: '80', base: '100', rate: '3.5', img: 'QA-MXV2-CARD-650x260.png' });
  const r = await submitTier(p);
  expect(r.added, `สร้าง ${TIER}: ${r.msg} API ${r.api}`).toBe(1);
}
async function medexRewards(page: Page) {
  const v2 = new MedExV2Page(page);
  await v2.goto('/rewards');
  await page.waitForTimeout(3000);
  return (await page.getByRole('main').innerText()).replace(/\s+/g, ' ');
}

test.describe('MedEx V2 · Tier/Reward admin', () => {
  useLoggedIn();
  test.describe.configure({ mode: 'default' });
  test.afterAll(async ({ browser }) => {
    const p = await admin(browser);
    // คืนรอบเป็นค่าเดิม
    const cyc = (await dbQuery<{ cycle_months: number }>('SELECT cycle_months FROM loyalty_cycle_settings WHERE is_active=1 AND deleted_at IS NULL ORDER BY id DESC LIMIT 1'))[0];
    if (cyc?.cycle_months !== 2) await setCycle(p, /รอบคำนวณระดับ Tier/, '2 เดือน (Default)');
    const per = (await dbQuery<{ period_type: string }>('SELECT period_type FROM loyalty_rebate_periods WHERE deleted_at IS NULL ORDER BY id DESC LIMIT 1'))[0];
    if (per?.period_type !== 'half_year') await setCycle(p, /รอบสะสมยอดซื้อ/, 'รายครึ่งปี (6 เดือน)');
    // ลบ tier / รางวัล QA ที่ค้าง
    for (const t of (await tierRows()).filter((r) => !r.deleted_at && r.tier_name.startsWith('QA-MXV2'))) { await tierPage(p); await deleteRow(p, t.tier_name, true); }
    for (const r of (await rewardRows()).filter((r) => !r.deleted_at && r.reward_name.startsWith('QA-MXV2'))) { await rewardPage(p); await deleteRow(p, r.reward_name, true); }
    note(`cleanup: tier ${JSON.stringify((await tierRows()).filter((r) => !r.deleted_at).map((r) => r.tier_name))} reward ${JSON.stringify((await rewardRows()).filter((r) => !r.deleted_at).map((r) => r.reward_name))}`);
    await ctx?.close();
  });

  test('TC-MXV2-320 เปลี่ยนรอบคำนวณ Tier 2 → 3 เดือน แล้วคืน', async ({ browser }) => {
    const p = await admin(browser);
    const before = await dbQuery<{ id: number }>('SELECT MAX(id) id FROM loyalty_cycle_settings');
    const r3 = await setCycle(p, /รอบคำนวณระดับ Tier/, '3 เดือน');
    await p.screenshot({ path: 'results/medex-v2/tier-cycle-3.png', fullPage: true });
    const act3 = await dbQuery<{ id: number; cycle_months: number; is_active: number }>(`SELECT id, cycle_months, is_active FROM loyalty_cycle_settings WHERE id > ${before[0].id} ORDER BY id`);
    const cycles = await dbQuery('SELECT id, cycle_setting_id, cycle_start, cycle_end, status FROM loyalty_tier_cycles ORDER BY id DESC LIMIT 2');
    const r2 = await setCycle(p, /รอบคำนวณระดับ Tier/, '2 เดือน (Default)');
    const active = await dbQuery<{ id: number; cycle_months: number }>('SELECT id, cycle_months FROM loyalty_cycle_settings WHERE is_active=1 AND deleted_at IS NULL');
    note(`→3: ${JSON.stringify(r3)} DB ${JSON.stringify(act3)} | tier_cycles ${JSON.stringify(cycles)} | →2: ${JSON.stringify(r2)} active ${JSON.stringify(active)}`);
    expect(r3.selected).toBe('3 เดือน');
    expect(act3.some((r) => r.cycle_months === 3 && r.is_active === 1)).toBe(true);
    expect(r2.selected).toBe('2 เดือน (Default)');
    expect(active).toHaveLength(1);
    expect(active[0].cycle_months).toBe(2);
  });

  test('TC-MXV2-321 เปลี่ยนรอบ Rebate ครึ่งปี → รายปี แล้วคืน', async ({ browser }) => {
    const p = await admin(browser);
    const before = (await dbQuery<{ id: number }>('SELECT MAX(id) id FROM loyalty_rebate_periods'))[0].id;
    const r12 = await setCycle(p, /รอบสะสมยอดซื้อ/, 'รายปี (12 เดือน)');
    const again = await setCycle(p, /รอบสะสมยอดซื้อ/, 'รายปี (12 เดือน)'); // กดบันทึกซ้ำค่าเดิม
    const r6 = await setCycle(p, /รอบสะสมยอดซื้อ/, 'รายครึ่งปี (6 เดือน)');
    const rows = await dbQuery<{ id: number; period_type: string; status: string }>(`SELECT id, period_type, status FROM loyalty_rebate_periods WHERE id > ${before} ORDER BY id`);
    const open = await dbQuery<{ n: number }>("SELECT COUNT(*) n FROM loyalty_rebate_periods WHERE status='open' AND deleted_at IS NULL");
    note(`→12: ${JSON.stringify(r12)} ซ้ำ: ${JSON.stringify(again)} →6: ${JSON.stringify(r6)} | แถวใหม่ ${JSON.stringify(rows)} | open ทั้งหมด ${open[0].n}`);
    expect(r12.selected).toBe('รายปี (12 เดือน)');
    expect(r6.selected).toBe('รายครึ่งปี (6 เดือน)');
    expect.soft(rows.length, 'ไม่สร้างแถว period ทุกครั้งที่กดบันทึก').toBeLessThanOrEqual(2);
    expect.soft(open[0].n, 'มี period open แค่แถวเดียว').toBe(1);
  });

  test('TC-MXV2-322 เพิ่ม Tier QA → MedEx เกณฑ์ระดับ → ลบ', async ({ page, browser }) => {
    test.setTimeout(240_000);
    const p = await admin(browser);
    const before = await tierCount();
    await ensureTier(p);
    const res = { added: (await tierCount()) - before };
    await tierPage(p);
    const row = (await tierRow(p, TIER).allInnerTexts()).join(' ').replace(/\s+/g, ' ');
    await p.screenshot({ path: 'results/medex-v2/tier-qa.png', fullPage: true });
    const db = (await tierRows()).filter((r) => r.tier_name === TIER && !r.deleted_at);
    const mx = await medexRewards(page);
    await page.screenshot({ path: 'results/medex-v2/tier-qa-medex.png', fullPage: true });
    const mxRow = mx.match(new RegExp(`${TIER}.{0,160}`))?.[0];
    const top = mx.match(/MedEx Super.{0,200}/)?.[0];
    note(`สร้าง ${JSON.stringify(res)} | แถว admin "${row}" | DB ${JSON.stringify(db)} | MedEx เกณฑ์ "${mxRow}" | การ์ด "${top}"`);
    expect(db).toHaveLength(1);
    expect(row).toMatch(/QA-MXV2 tier ทดสอบ OR 200,000 80 ทุก 100 บาท = 3\.5 คะแนน 0 Active/);
    expect.soft(mxRow, 'MedEx แสดง tier ใหม่ในเกณฑ์ระดับ').toBeTruthy();
    expect.soft(top, 'การ์ดบอกว่ายังไม่ถึงระดับสูงสุด/ยอดที่ขาด').not.toMatch(/ระดับสูงสุดแล้ว/);
  });

  test('TC-MXV2-323 เพิ่ม Tier ค่าผิด ถูกปฏิเสธ ไม่มีแถวขยะ', async ({ browser }) => {
    test.setTimeout(420_000);
    const p = await admin(browser);
    await ensureTier(p);
    const base: TierIn = { name: 'QA-MXV2-NEG', amount: '250000', orders: '', base: '100', rate: '1' };
    const cases: [string, TierIn][] = [
      ['ชื่อว่าง', { name: '' }],
      ['level ว่าง', { level: '' }],
      ['ยอดติดลบ', { amount: '-1' }],
      ['ออเดอร์ติดลบ', { orders: '-1' }],
      ['ออเดอร์ทศนิยม', { orders: '1.5' }],
      ['อัตรา 0', { rate: '0' }],
      ['อัตราติดลบ', { rate: '-1' }],
      ['ฐานบาท 0', { base: '0' }],
      ['ยอดน้อยกว่า tier ล่าง (1,000 < Super 100,000)', { amount: '1000' }],
      ['ชื่อซ้ำ tier QA ที่ active', { name: TIER }],
      ['level ซ้ำ 6 (Super)', { level: '6' }],
      ['level 128 (เกิน tinyint)', { level: '128' }],
      ['level ของ tier ที่ถูกลบ (8)', { level: '8', name: 'QA-MXV2-NEG3' }],
      ['ชื่อของ tier ที่ถูกลบ (QA-MXV2-TIER)', { name: 'QA-MXV2-TIER', level: '22' }],
    ];
    const out: string[] = [];
    let junk = 0;
    for (const [label, over] of cases) {
      await tierPage(p);
      await p.getByRole('button', { name: /เพิ่ม Tier/ }).click();
      const lv = nextLv();
      const t = { ...base, level: lv, name: `QA-MXV2-N${lv}`, ...over };
      await fillTier(p, t);
      const r = await submitTier(p);
      junk += Math.max(0, r.added);
      out.push(`${label}: ${r.added ? 'บันทึกได้!' : 'ไม่บันทึก'} หน้าจอ "${r.msg}" (API ${r.api.match(/"errors":(\{[^}]*\})/)?.[1] ?? r.api.slice(0, 60)})`);
      if (r.added) {
        await p.screenshot({ path: `results/medex-v2/tier-neg-${out.length}.png`, fullPage: true });
        await tierPage(p);
        await deleteRow(p, t.name!, true); // ลบทิ้งทันที กันชนเคสถัดไป
      }
    }
    note(out.join(' ‖ '));
    expect.soft(junk, 'ไม่มีแถวขยะใน loyalty_tiers').toBe(0);
    expect.soft(out.filter((o) => /ไม่บันทึก/.test(o) && /หน้าจอ "ไม่สามารถสร้าง Tier ได้ กรุณาลองใหม่อีกครั้ง"/.test(o)), 'หน้าจอบอกช่องที่ผิด ไม่ใช่ข้อความรวม').toEqual([]);
  });

  test('TC-MXV2-327 รูปบัตร Tier QA: ภาพ / ไม่ใช่ภาพ / เกิน 1 MB', async ({ page, browser }) => {
    test.setTimeout(240_000);
    const p = await admin(browser);
    await ensureTier(p);
    const img = async () => (await tierRows()).find((r) => r.tier_name === TIER && !r.deleted_at)?.card_image_id;
    const out: string[] = [];
    for (const f of ['QA-MXV2-NOTIMG.txt', 'QA-MXV2-BIG-2MB.png', 'QA-MXV2-SLIP.png']) {
      const before = await img();
      await tierPage(p);
      dialogs.length = 0; api.length = 0;
      const ef = await openEdit(p, TIER);
      dialogs.length = 0; api.length = 0;
      await ef.file.setInputFiles(F + f);
      await p.waitForTimeout(2500);
      const pre = [...dialogs, ...api.map((a) => a.slice(0, 120)), (await visibleMsg(p)).replace(/(\* \| )*\*$/, '')].filter(Boolean).join(' | ');
      const r = await saveEdit(p);
      out.push(`${f}: ตอนเลือก "${pre}" บันทึก "${r.msg}" รูป ${before} → ${await img()}`);
    }
    await tierPage(p);
    const src = await tierRow(p, TIER).first().locator('img').getAttribute('src').catch(() => null);
    const mx = await medexRewards(page);
    note(`${out.join(' ‖ ')} | admin img ${src} | MedEx มี ${TIER}: ${mx.includes(TIER)}`);
    expect.soft(out[0], 'ไฟล์ไม่ใช่ภาพถูกปฏิเสธ').toMatch(/(ตอนเลือก "[^"]+")|รูป (\S+) → \1$/);
    expect.soft(out[1], 'ไฟล์เกิน 1 MB ถูกปฏิเสธ').toMatch(/(ตอนเลือก "[^"]+")|รูป (\S+) → \1$/);
    expect(out[2], 'ภาพถูกต้องเปลี่ยนรูป').not.toMatch(/รูป (\S+) → \1$/);
  });

  test('TC-MXV2-326 Tier QA Inactive → MedEx, ลบ tier ที่มีร้าน (กดยกเลิก)', async ({ page, browser }) => {
    test.setTimeout(300_000);
    const p = await admin(browser);
    await ensureTier(p);
    const mx0 = await medexRewards(page);
    const ef = await openEdit(p, TIER);
    await ef.status.selectOption({ label: 'Inactive (ปิดใช้งาน)' });
    const r = await saveEdit(p);
    await tierPage(p);
    const row = (await tierRow(p, TIER).first().innerText()).replace(/\s+/g, ' ');
    const db = (await tierRows()).find((x) => x.tier_name === TIER && !x.deleted_at);
    const mx1 = await medexRewards(page);
    await page.screenshot({ path: 'results/medex-v2/tier-inactive-medex.png', fullPage: true });
    const DEL = `QA-MXV2-D${LV}`;
    // ทดลอง flow ลบกับ tier ทิ้งได้ก่อน: กดยกเลิกต้องยังอยู่ — ถ้าหายโดยไม่ถาม ห้ามไปแตะ Starter
    await tierPage(p);
    await p.getByRole('button', { name: /เพิ่ม Tier/ }).click();
    await fillTier(p, { level: nextLv(), name: DEL, amount: '300000', base: '100', rate: '1' });
    const made = await submitTier(p);
    await tierPage(p);
    const cancelMsg = await deleteRow(p, DEL, false);
    const stillThere = (await tierRows()).some((x) => x.tier_name === DEL && !x.deleted_at);
    let starter = 'ไม่ได้ทดสอบ (กดยกเลิกแล้ว tier ทิ้งหาย หรือไม่มีขั้นยืนยัน)';
    if (made.added === 1 && stillThere && cancelMsg) {
      await tierPage(p);
      const m = await deleteRow(p, 'MedEx Starter', false);
      const ok = (await dbQuery<{ deleted_at: Date | null }>('SELECT deleted_at FROM loyalty_tiers WHERE id=1'))[0].deleted_at === null;
      starter = `ข้อความ "${m}" | Starter ยังอยู่: ${ok}`;
    }
    // ลบ tier ทิ้งจริง (ขั้น "ลบ" ของ TC-322)
    await tierPage(p);
    const delMsg = await deleteRow(p, DEL, true);
    const del = (await tierRows()).find((x) => x.tier_name === DEL);
    await tierPage(p);
    note(`inactive: ${JSON.stringify(r)} แถว "${row}" DB status ${db?.status} | MedEx ก่อน มี ${TIER}: ${mx0.includes(TIER)} หลัง: ${mx1.includes(TIER)} | ลบ tier ทิ้ง(ยกเลิก): "${cancelMsg}" ยังอยู่ ${stillThere} | Starter: ${starter} | ลบจริง: "${delMsg}" deleted_at ${del?.deleted_at} admin ยังเห็น ${await tierRow(p, DEL).count()}`);
    expect(db?.status).toBe('inactive');
    expect.soft(mx1.includes(TIER), 'tier Inactive ไม่แสดงใน MedEx').toBe(false);
    expect(stillThere, 'กดยกเลิกแล้วต้องไม่ลบ').toBe(true);
    expect.soft(starter, 'ลบ tier ที่มีร้านต้องเตือนชัดเจน/ห้ามลบ').toMatch(/(ร้าน|578|ไม่สามารถ|ห้าม).*Starter ยังอยู่: true/);
    expect(del?.deleted_at, 'ลบแล้วเป็น soft delete').toBeTruthy();
  });

  test('TC-MXV2-328 เพิ่มรางวัล QA → MedEx → แก้แต้ม 600 → Inactive → ลบ', async ({ page, browser }) => {
    test.setTimeout(360_000);
    const p = await admin(browser);
    const mxDialog = async () => {
      const v2 = new MedExV2Page(page);
      await v2.goto('/rewards');
      await page.getByRole('button', { name: 'แลกของผ่านเจ้าหน้าที่' }).click();
      const d = page.getByRole('dialog');
      await expect(d).toBeVisible();
      await page.waitForTimeout(1000);
      const t = (await d.innerText()).replace(/\s+/g, ' ');
      await page.keyboard.press('Escape');
      return t;
    };
    await rewardPage(p);
    const editedBefore = (await p.locator('body').innerText()).match(/แก้ไขล่าสุด:[^\n]*/)?.[0];
    await p.getByRole('button', { name: /เพิ่มรางวัล/ }).click();
    await fillReward(p, { name: REWARD, desc: 'QA-MXV2 รางวัลทดสอบ', pts: '500', order: '0', status: 'Active', img: 'QA-MXV2-SLIP.png' });
    const c = await submitReward(p);
    await rewardPage(p);
    const names = (await p.getByRole('row').allInnerTexts()).slice(1).map((r) => r.trim().split(/\s+/)[0]);
    const db1 = (await rewardRows()).find((r) => r.reward_name === REWARD);
    const mx1 = await mxDialog();
    await page.screenshot({ path: 'results/medex-v2/reward-qa-medex.png', fullPage: true });
    // แก้แต้มเป็น 600
    await rewardPage(p);
    await tierRow(p, REWARD).first().locator('button.reward-edit-button').click();
    await expect(p.getByRole('heading', { name: /แก้ไขรางวัล/ })).toBeVisible();
    await p.locator('input[type=number]:visible').nth(0).fill('600');
    const e = await saveEdit(p);
    const mx2 = await mxDialog();
    // Inactive
    await rewardPage(p);
    await tierRow(p, REWARD).first().locator('button.reward-edit-button').click();
    await edit(p).status.selectOption({ label: 'Inactive' });
    const i = await saveEdit(p);
    await rewardPage(p);
    const rowInactive = (await tierRow(p, REWARD).first().innerText()).replace(/\s+/g, ' ');
    const mx3 = await mxDialog();
    // ลบ
    await rewardPage(p);
    const delMsg = await deleteRow(p, REWARD, true);
    await rewardPage(p);
    const editedAfter = (await p.locator('body').innerText()).match(/แก้ไขล่าสุด:[^\n]*/)?.[0];
    const db4 = (await rewardRows()).find((r) => r.reward_name === REWARD);
    const mx4 = await mxDialog();
    const at = (t: string) => t.match(new RegExp(`${REWARD}.{0,80}`))?.[0];
    note(`สร้าง ${JSON.stringify(c)} | ลำดับ admin ${JSON.stringify(names)} | DB ${JSON.stringify(db1)} | MedEx "${mx1.slice(0, 260)}" | แก้ 600 ${JSON.stringify(e)} MedEx "${at(mx2)}" | Inactive ${JSON.stringify(i)} แถว "${rowInactive}" MedEx มี: ${mx3.includes(REWARD)} | ลบ "${delMsg}" deleted_at ${db4?.deleted_at} admin เห็น ${await tierRow(p, REWARD).count()} MedEx มี: ${mx4.includes(REWARD)} | แก้ไขล่าสุด ${editedBefore} → ${editedAfter}`);
    expect(c.added).toBe(1);
    expect.soft(names[0], 'ลำดับ 0 อยู่ก่อนลำดับ 1').toBe(REWARD);
    expect.soft(mx1.indexOf(REWARD), 'MedEx เรียงลำดับ 0 ก่อน').toBeLessThan(mx1.indexOf('reward_free_shipping'));
    expect.soft(at(mx2), 'MedEx เห็นแต้มใหม่ 600').toMatch(/600/);
    expect.soft(mx3.includes(REWARD), 'Inactive ไม่แสดงใน MedEx').toBe(false);
    expect(db4?.deleted_at, 'ลบแล้ว soft delete').toBeTruthy();
    expect.soft(mx4.includes(REWARD)).toBe(false);
    expect.soft(editedAfter, '"แก้ไขล่าสุด" อัปเดต').not.toBe(editedBefore);
  });

  test('TC-MXV2-329 เพิ่มรางวัลค่าผิด ถูกปฏิเสธ', async ({ browser }) => {
    test.setTimeout(420_000);
    const p = await admin(browser);
    let k = Date.now() % 10000;
    const cases: [string, RwIn][] = [
      ['ชื่อว่าง', { name: '' }],
      ['ชื่อยาว 300 ตัว', { name: 'QA-MXV2-' + 'ก'.repeat(292) }],
      ['ชื่อ emoji', { name: `QA-MXV2-E${k} 🎁✨ของขวัญ` }],
      ['แต้ม 0', { pts: '0' }],
      ['แต้มติดลบ', { pts: '-1' }],
      ['แต้มทศนิยม', { pts: '1.5' }],
      ['แต้มว่าง', { pts: '' }],
      ['ลำดับติดลบ', { order: '-1' }],
      ['รูปไม่ใช่ภาพ', { img: 'QA-MXV2-NOTIMG.txt' }],
      ['รูปเกิน 1 MB', { img: 'QA-MXV2-BIG-2MB.png' }],
    ];
    const out: string[] = [];
    let emoji = '';
    for (const [label, over] of cases) {
      await rewardPage(p);
      await p.getByRole('button', { name: /เพิ่มรางวัล/ }).click();
      const r0: RwIn = { name: `QA-MXV2-V${k++}`, pts: '100', order: '50', ...over };
      dialogs.length = 0; api.length = 0;
      await fillReward(p, r0);
      await p.waitForTimeout(over.img ? 2500 : 0);
      const pre = [...dialogs].join(' | ');
      const r = await submitReward(p);
      const db = (await rewardRows()).find((x) => x.reward_name.startsWith(r0.name!.slice(0, 40)) && !x.deleted_at);
      if (label === 'ชื่อ emoji') emoji = `DB "${db?.reward_name}" ตรง: ${db?.reward_name === r0.name}`;
      out.push(`${label}: ${r.added ? 'บันทึกได้' : 'ไม่บันทึก'}${pre ? ' ตอนเลือก "' + pre + '"' : ''} หน้าจอ "${r.msg}" (API ${r.api.match(/"errors":(\{[^}]*\})/)?.[1] ?? r.api.slice(0, 50)})${db ? ` DB pts ${db.points_required} order ${db.sort_order} img ${db.reward_image_id}` : ''}`);
      if (db) { await rewardPage(p); await deleteRow(p, db.reward_name, true); }
    }
    note(`${out.join(' ‖ ')} | emoji ${emoji}`);
    const bad = out.filter((o) => !o.startsWith('ชื่อ emoji') && /บันทึกได้/.test(o));
    expect.soft(bad, 'ค่าผิดบันทึกไม่ได้').toEqual([]);
    expect.soft(emoji, 'emoji ไม่เพี้ยน').toMatch(/ตรง: true/);
    expect.soft(out.filter((o) => /ไม่บันทึก/.test(o) && /หน้าจอ "(ไม่สามารถ[^"]*ลองใหม่อีกครั้ง)?"/.test(o) && !/ตอนเลือก/.test(o)), 'ข้อความ error ชัดเจน').toEqual([]);
  });
});
