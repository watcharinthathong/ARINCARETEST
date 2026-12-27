import { test, expect, type Page, type Browser, type BrowserContext } from '@playwright/test';
import { MedExV2Page } from '../../pages/MedExV2Page.js';
import { adminLogin } from '../../pages/adminLogin.js';
import { useLoggedIn } from './auth.js';
import { dbQuery } from './db.js';
import { note } from './cart-helpers.js';

/**
 * MedEx React V2 — โมดูล 27 Rewards ฝั่ง admin (/arinlink/calculate-rebate) ร้าน Watcharin TestTest (ARC1258, company 1469)
 * ปรับคะแนนจริง (อนุมัติข้อ 4) เหตุผลขึ้นต้น QA-MXV2 — afterAll คืนคงเหลือเป็น ORIG
 * รัน: HEADLESS=false npx playwright test tests/medex-v2/rewards-admin.spec.ts --project=chromium
 */
const ADMIN = process.env.ADMIN_BASE_URL!;
const ORIG = 39415.5; // 25/12 หลังออเดอร์จริง 0141(+60) 0142(+33) 0143(+15 แล้วหักคืน −15)
const bal = async () => Number((await dbQuery<{ balance: string }>('SELECT balance FROM company_point_balances WHERE company_id=1469'))[0].balance);
type L = { id: number; points: string; movement_type: string; balance_before: string; balance_after: string; reason: string | null; created_by: number | null; reference_type: string | null; reference_id: number | null; created_at: Date };
const ledger = (n = 10) => dbQuery<L>(`SELECT id, points, movement_type, balance_before, balance_after, reason, created_by, reference_type, reference_id, created_at FROM company_point_ledger WHERE company_id=1469 ORDER BY id DESC LIMIT ${n}`);

let ctx: BrowserContext;
let ap: Page;
async function admin(browser: Browser) {
  if (!ap || ap.isClosed()) {
    ctx = await browser.newContext();
    ap = await ctx.newPage();
    await adminLogin(ap, ADMIN, process.env.ADMIN_EMAIL!, process.env.ADMIN_PASSWORD!);
  }
  return ap;
}
async function search(p: Page, q: string, tier?: string) {
  await p.goto(ADMIN + '/arinlink/calculate-rebate', { waitUntil: 'networkidle' });
  await p.getByRole('textbox', { name: 'ระบุชื่อร้านค้า...' }).fill(q);
  if (tier) await p.getByRole('combobox').first().selectOption({ label: tier });
  await p.getByRole('button', { name: 'ค้นหา' }).click();
  await p.waitForTimeout(2500);
  return Number(((await p.locator('strong', { hasText: 'ผลการค้นหา' }).innerText()).match(/[\d,]+/)?.[0] ?? '0').replace(/,/g, ''));
}
/** เปิด "ปรับคะแนน" ของ ARC1258 กรอกแล้วกดยืนยัน — คืนข้อความที่เห็นหลังกด */
async function adjust(p: Page, kind: 'Add' | 'Deduct', pts: string, reason: string, dbl = false) {
  await search(p, 'ARC1258');
  await p.getByRole('row').filter({ hasText: 'ARC1258' }).getByRole('button', { name: /ปรับคะแนน/ }).click();
  // modal ไม่ใช่ .modal/role=dialog — จับกล่องที่มีหัวข้อ + ปุ่มยืนยัน
  const m = p.locator('div').filter({ has: p.getByRole('heading', { name: /ปรับปรุงคะแนนแบบ Manual/ }) })
    .filter({ has: p.getByRole('button', { name: 'ยืนยันการทำรายการ' }) }).last();
  await expect(m).toBeVisible();
  await m.getByRole('radio', { name: kind === 'Add' ? 'เพิ่มคะแนน (Add)' : 'หักคะแนน (Deduct)' }).check();
  await m.getByRole('spinbutton').fill(pts).catch(async () => m.getByRole('spinbutton').pressSequentially(pts));
  await m.getByRole('textbox', { name: /ระบุเหตุผล/ }).fill(reason);
  const dialogs: string[] = [];
  p.once('dialog', (d) => { dialogs.push(d.message()); d.accept().catch(() => {}); });
  const ok = m.getByRole('button', { name: 'ยืนยันการทำรายการ' });
  if (dbl) await ok.dblclick(); else await ok.click();
  await p.waitForTimeout(3000);
  const msg = [...dialogs, ((await p.locator('.swal2-popup:visible, .modal:visible, .alert:visible, .toast:visible').allInnerTexts()).join(' ')).replace(/\s+/g, ' ')].join(' | ');
  if (await m.isVisible()) await m.getByRole('button', { name: 'ยกเลิก' }).click().catch(() => {});
  await p.locator('.swal2-confirm:visible').click().catch(() => {});
  return msg.slice(0, 200);
}

test.describe('MedEx V2 · Rewards admin', () => {
  useLoggedIn();
  test.afterAll(async ({ browser }) => {
    const diff = Math.round(((await bal()) - ORIG) * 100) / 100;
    if (diff) await adjust(await admin(browser), diff > 0 ? 'Deduct' : 'Add', Math.abs(diff).toFixed(2), 'QA-MXV2 คืนคะแนนหลังเทส');
    expect(await bal(), 'คืนคงเหลือเดิม').toBe(ORIG);
    await ctx?.close();
  });

  test('TC-MXV2-331 ค้นหา/กรอง Tier/ล้างค่า ตรงกับ Tier Setup', async ({ browser }) => {
    const p = await admin(browser);
    const all = await search(p, '');
    const byCode = await search(p, 'ARC1258');
    const part = await search(p, 'Watcharin Test');
    const none = await search(p, 'QA-MXV2-ไม่มีร้านนี้');
    const tiers: Record<string, number> = {};
    for (const t of ['MedEx Starter', 'MedEx Plus', 'MedEx Pro', 'MedEx Max', 'MedEx Ultimateeeee', 'MedEx Ultra', 'MedEx Super']) tiers[t] = await search(p, '', t);
    await p.getByRole('button', { name: 'ล้างค่า' }).click();
    await p.waitForTimeout(2500);
    const cleared = Number(((await p.locator('strong', { hasText: 'ผลการค้นหา' }).innerText()).match(/[\d,]+/)?.[0] ?? '0').replace(/,/g, ''));
    note(`ทั้งหมด ${all} | ARC1258 ${byCode} | บางส่วน ${part} | ไม่พบ ${none} | tier ${JSON.stringify(tiers)} | ล้างค่า ${cleared}`);
    const db = await dbQuery<{ t: number; n: number }>(`SELECT r.assigned_tier_id t, COUNT(*) n FROM company_loyalty_tier_results r
      JOIN (SELECT company_id, MAX(id) id FROM company_loyalty_tier_results GROUP BY company_id) x ON x.id = r.id GROUP BY r.assigned_tier_id`);
    const want = Object.fromEntries(Object.keys(tiers).map((t, i) => [t, Number(db.find((d) => d.t === i + 1)?.n ?? 0)]));
    expect([all, byCode, part, none, cleared]).toEqual([580, 1, 1, 0, 580]);
    expect(tiers).toEqual(want);
    // Export Excel
    const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 30_000 }), p.getByRole('button', { name: /Export Excel/ }).click()]);
    const buf = (await import('node:fs')).readFileSync((await dl.path())!);
    const txt = buf.toString('utf8');
    const lines = txt.trim().split(/\r?\n/);
    const bom = buf[0] === 0xef && buf[1] === 0xbb && buf[2] === 0xbf;
    note(`Export: ${dl.suggestedFilename()} (${lines.length - 1} แถว, BOM ${bom}) หัว: ${lines[0].slice(0, 150)} | 1469: ${lines.find((l) => l.includes('ARC1258'))?.slice(0, 150)}`);
    expect(lines.length - 1, 'จำนวนแถว = หน้าจอ').toBe(580);
    expect(txt, 'ภาษาไทยไม่เพี้ยน').toContain('Watcharin TestTest');
    expect.soft(bom, 'CSV ต้องมี BOM ให้ Excel อ่านไทยถูก').toBe(true);
    expect.soft(dl.suggestedFilename(), 'ปุ่ม "Export Excel" แต่ได้ CSV').toMatch(/\.xlsx?$/);
  });

  test('TC-MXV2-332 เพิ่ม 10.50 แล้วหักคืน ตรงทุกที่', async ({ page, browser }) => {
    const p = await admin(browser);
    const b0 = await bal();
    const msg = await adjust(p, 'Add', '10.50', 'QA-MXV2 เพิ่มคะแนนทดสอบ');
    const [l] = await ledger(1);
    note(`เพิ่ม: ${msg} | ledger ${JSON.stringify(l)}`);
    expect(await bal()).toBe(b0 + 10.5);
    expect([l.movement_type, Number(l.points), Number(l.balance_before), Number(l.balance_after), l.reason]).toEqual(['adjust', 10.5, b0, b0 + 10.5, 'QA-MXV2 เพิ่มคะแนนทดสอบ']);
    expect(l.created_by, 'มีผู้ทำ').toBeTruthy();
    // admin แถว + MedEx header
    await search(p, 'ARC1258');
    await expect(p.getByRole('row').filter({ hasText: 'ARC1258' })).toContainText((b0 + 10.5).toLocaleString('en-US', { minimumFractionDigits: 2 }));
    await new MedExV2Page(page).goto('/');
    await page.waitForLoadState('networkidle').catch(() => {});
    const head = (await page.locator('header').innerText()).replace(/\s+/g, ' ');
    note(`MedEx header: ${head.match(/[\d,.]+\s*pt/)?.[0]}`);
    expect(head).toContain(`${(b0 + 10.5).toLocaleString('en-US')} pt`);
    await new MedExV2Page(page).goto('/rewards');
    await page.waitForLoadState('networkidle').catch(() => {});
    const rw = (await page.getByRole('main').innerText()).replace(/\s+/g, ' ');
    note(`/rewards มีรายการปรับ: ${/QA-MXV2|ปรับ|10\.5/.test(rw)}`);
    await adjust(p, 'Deduct', '10.50', 'QA-MXV2 หักคืน');
    const [d] = await ledger(1);
    expect([d.movement_type, Number(d.points), Number(d.balance_after)]).toEqual(['adjust', -10.5, b0]);
    expect(await bal()).toBe(b0);
  });

  test('TC-MXV2-333 ปรับคะแนนค่าผิด / เหตุผลว่าง / กดยืนยันซ้ำ', async ({ browser }) => {
    test.setTimeout(360_000); // 7 รอบ × ~15 วิ + ระวัง: หักเกินจะหักจนเหลือ 0 (BUG-49) afterAll คืนให้
    const p = await admin(browser);
    const b0 = await bal();
    const res: string[] = [];
    for (const [k, pts, reason] of [['Deduct', '9999999', 'QA-MXV2 หักเกิน'], ['Add', '0', 'QA-MXV2 ศูนย์'], ['Add', '-5', 'QA-MXV2 ติดลบ'],
      ['Add', '1.234', 'QA-MXV2 ทศนิยม3'], ['Add', 'abc', 'QA-MXV2 ตัวอักษร'], ['Add', '1', '']] as const) {
      const id0 = (await ledger(1))[0].id;
      const msg = await adjust(p, k, pts, reason);
      const after = await ledger(1);
      res.push(`${k} "${pts}" เหตุผล "${reason}": ${after[0].id !== id0 ? `บันทึก ${after[0].points}` : 'ไม่บันทึก'} — ${msg}`);
    }
    // กดยืนยันซ้ำเร็ว ๆ
    const id0 = (await ledger(1))[0].id;
    await adjust(p, 'Add', '0.01', 'QA-MXV2 กดซ้ำ', true);
    const dup = (await ledger(5)).filter((l) => l.id > id0).length;
    res.push(`ดับเบิลคลิก 0.01: เกิด ${dup} รายการ`);
    note(res.join(' || '));
    const b1 = await bal();
    expect(b1, 'คงเหลือไม่ติดลบ').toBeGreaterThanOrEqual(0);
    expect.soft(res.filter((r) => /บันทึก/.test(r) && !/ไม่บันทึก/.test(r) && !/ดับเบิล/.test(r)), 'ค่าผิดที่บันทึกได้').toEqual([]);
    expect.soft(dup, 'กดซ้ำต้องเกิดรายการเดียว').toBe(1);
    note(`คงเหลือก่อน ${b0} หลัง ${b1} (afterAll คืนค่า)`);
  });

  test('TC-MXV2-334 ดูประวัติ admin ตรงกับ ledger และ MedEx', async ({ page, browser }) => {
    const p = await admin(browser);
    await search(p, 'ARC1258');
    await p.getByRole('row').filter({ hasText: 'ARC1258' }).getByRole('button', { name: /ดูประวัติ/ }).click();
    await p.waitForTimeout(2500);
    const rows = await p.getByRole('row').filter({ hasText: /\d{1,2} [ก-๙.]+ \d{4} \d{2}:\d{2}/ }).allInnerTexts();
    const top = rows.slice(0, 5).map((r) => r.replace(/\s+/g, ' '));
    const db = await ledger(5);
    const mism: string[] = [];
    db.forEach((l, i) => {
      const pts = `${Number(l.points) > 0 ? '+' : ''}${Number(l.points).toLocaleString('en-US', { minimumFractionDigits: 2 })}`;
      const after = Number(l.balance_after).toLocaleString('en-US', { minimumFractionDigits: 2 });
      if (!top[i]?.includes(pts) || !top[i]?.includes(after)) mism.push(`#${l.id} ${pts}/${after} ≠ ${top[i]}`);
    });
    note(`admin 5 แถวแรก: ${top.join(' || ')}`);
    expect(mism).toEqual([]);
    await new MedExV2Page(page).goto('/rewards');
    await page.waitForLoadState('networkidle').catch(() => {});
    const t = (await page.getByRole('main').innerText()).replace(/\s+/g, ' ');
    const ref = (await dbQuery<{ reference_code: string }>(`SELECT c.reference_code FROM company_point_ledger l JOIN link_carts c ON c.id = l.reference_id
      WHERE l.company_id=1469 AND l.movement_type='earn' ORDER BY l.id DESC LIMIT 1`))[0]?.reference_code;
    note(`MedEx /rewards มี ${ref}: ${t.includes(ref)}`);
    expect.soft(t, 'MedEx แสดงรายการ earn ล่าสุด').toContain(ref);
  });
});
