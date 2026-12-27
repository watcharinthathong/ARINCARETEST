/**
 * เก็บ selector จากระบบจริง — ใช้ได้ทุกระบบ/ทุกหน้า (แทนการเขียน discover-*.ts ใหม่ทุกฟีเจอร์)
 *
 *   npx tsx scripts/discovery/snapshot.ts <system> <out-dir> <url-or-path>...
 *   เช่น npx tsx scripts/discovery/snapshot.ts admin docs/coupon-discovery /coupons /coupons/create
 *
 * system: app | admin | pos | link | mc-cms | tele-cms | none (ไม่ login)
 * ต่อหน้าได้: <slug>.png, <slug>.aria.yml (accessibility tree), <slug>.fields.md (ตาราง element + selector แนะนำ)
 * ขั้นตอนแบบคลิก (SPA เช่น POS / modal) ใส่แทน path ได้ เรียงตามลำดับ:
 *   @<ชื่อ>                 เก็บหน้าจอปัจจุบัน (ไม่เปลี่ยน URL)
 *   click:<ชื่อ>=<selector>  คลิก แล้วเก็บเป็น <ชื่อ> — ห้ามใช้กับปุ่มที่บันทึก/ชำระ/ยืนยัน (ปฏิเสธถ้าชื่อปุ่มเข้าข่าย)
 *   dbl:<ชื่อ>=<selector>    เหมือน click แต่ดับเบิลคลิก (เช่น รายชื่อลูกค้าใน <select multiple>)
 *   do:<ชื่อ>=<selector>     เหมือน click แต่ไม่ปฏิเสธปุ่มที่เปลี่ยนข้อมูล — ใช้เฉพาะเมื่อผู้ใช้สั่งให้ทำรายการจริง
 *   select:<selector>=><option>  เลือก option ใน <select> ตามข้อความ ไม่เก็บ
 *   fill:<selector>=><ข้อความ>  กรอกช่อง ไม่เก็บ
 *   key:<Key>               กดคีย์ (เช่น Escape ปิด modal) ไม่เก็บ
 *   wait:<ms>               รอ (เช่น modal ที่โหลดข้อมูลช้า)
 *   close                   กดปุ่ม × ของ modal ที่เปิดอยู่ (modal ที่ Escape ปิดไม่ได้)
 * --follow: เก็บหน้าย่อยที่ลิงก์จากหน้าเป้าหมาย (path ขึ้นต้นเหมือนกัน เช่น create/edit/detail) รูปแบบ URL ละ 1 หน้า
 *   ข้ามลิงก์ที่อาจเปลี่ยนข้อมูล (delete/cancel/approve/export/print/...) — เปิดหน้าอย่างเดียว ไม่กดปุ่มใด ๆ
 * ได้ <out-dir>/README.md สรุปหน้าที่เก็บรอบนี้
 * SNAP_WIDTH=390 เก็บหน้าจอมือถือ (ค่าเริ่มต้น 1440)
 * HEADLESS=false จำเป็นสำหรับ app/pos (api-stg บล็อก HeadlessChrome); tele-cms ต้องกรอก OTP เองในหน้าต่าง (รอ 3 นาที)
 */
import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { chromium, devices, Page } from '@playwright/test';
import { LoginPage } from '../../pages/LoginPage.js';
import { adminLogin } from '../../pages/adminLogin.js';
import { PosRegisterPage } from '../../pages/PosRegisterPage.js';
import { TelepharmacyLoginPage, TELEPHARMACY_BASE } from '../../pages/TelepharmacyLoginPage.js';

const env = process.env;
// session หลัง OTP/LINE login (gitignored) — รอบถัดไปไม่ต้อง login ซ้ำ
const STATE: Record<string, string> = { 'tele-cms': '.auth/tele-cms-snapshot.json', liff: '.auth/liff-snapshot.json' };
const LIFF_PROVIDER = 'rms1aidkll_btch00001';
const args = process.argv.slice(2);
const follow = args.includes('--follow');
const [system, outDir, ...targets] = args.filter((a) => a !== '--follow');
if (!system || !outDir || !targets.length) {
  console.error('usage: npx tsx scripts/discovery/snapshot.ts <app|admin|pos|link|mc-cms|tele-cms|liff|medex|none> <out-dir> <url-or-path>...');
  process.exit(1);
}

const BASE: Record<string, string> = {
  app: env.BASE_URL ?? 'https://app-stg.arincare.com',
  admin: env.ADMIN_BASE_URL ?? 'https://admin-stg.arincare.com',
  pos: env.POS_BASE_URL ?? 'https://pos-stg.arincare.com',
  link: 'https://link-stg.arincare.com',
  'mc-cms': env.MC_CMS_URL ?? 'https://mc-cms-demo.arincare.com',
  'tele-cms': TELEPHARMACY_BASE,
  liff: 'https://telepharmacy-liff.vercel.app',
  medex: env.MEDEX_BASE_URL ?? 'https://medex-stg.arincare.com',
  none: '',
};

const LOGIN: Record<string, (p: Page) => Promise<void>> = {
  app: async (p) => {
    const l = new LoginPage(p);
    await l.goto();
    await l.login(env.TEST_USERNAME!, env.TEST_PASSWORD!);
    // ร้านเทส 1469 เป็นค่าเริ่มต้น (COMPANY_NAME ใน .env = company 4 ห้ามแตะ); ร้านอื่นใช้ SNAP_APP_COMPANY / SNAP_APP_BRANCH
    await l.selectCompany(env.SNAP_APP_COMPANY ?? 'Watcharin TestTest');
    await l.selectBranch(env.SNAP_APP_BRANCH ?? 'สำนักงานใหญ่');
  },
  admin: (p) => adminLogin(p, BASE.admin, env.ADMIN_EMAIL!, env.ADMIN_PASSWORD!),
  pos: async (p) => {
    const pos = new PosRegisterPage(p);
    await pos.goto();
    // ร้านอื่น (เช่น ร้านยาเครือข่ายที่รับ MPS = watcharin pharmary 1468): SNAP_POS_COMPANY / SNAP_POS_BRANCH
    await pos.loginToPos({ company: env.SNAP_POS_COMPANY ?? 'Watcharin TestTest', branch: env.SNAP_POS_BRANCH ?? 'สำนักงานใหญ่' });
    await pos.stopAutoDismissPopups();
  },
  link: async (p) => {
    await p.goto(`${BASE.link}/login`, { waitUntil: 'networkidle' });
    await p.locator('input[data-vv-name="email"]').fill(env.ARINLINK_EMAIL!);
    await p.locator('input[data-vv-name="password"]').fill(env.ARINLINK_PASSWORD!);
    await p.locator('button[type="submit"]').click();
    await p.waitForURL((u) => !u.pathname.includes('login'));
  },
  'mc-cms': async (p) => {
    await p.goto(`${BASE['mc-cms']}/login`, { waitUntil: 'networkidle' });
    await p.locator('input[type="text"]').fill(env.MC_CMS_USER!);
    await p.locator('input[type="password"]').fill(env.MC_CMS_PASS!);
    await p.locator('button[type="submit"]').click();
    await p.waitForURL((u) => !u.pathname.includes('login'));
  },
  'tele-cms': async (p) => {
    await p.goto(`${BASE['tele-cms']}/`, { waitUntil: 'networkidle' });
    await p.waitForTimeout(2000);
    if (!p.url().includes('login')) return; // session เดิมจาก TELE_STATE ยังใช้ได้ ไม่ต้องขอ OTP ใหม่
    const t = new TelepharmacyLoginPage(p);
    await t.goto();
    await t.fillCredentials(env.TELE_CMS_EMAIL!, env.TELE_CMS_PASSWORD!);
    await t.submit();
    console.log('⏳ กรอก OTP ในหน้าต่าง browser (รอ 3 นาที)');
    await p.waitForURL((u) => !u.pathname.includes('login'), { timeout: 180_000 });
    await p.context().storageState({ path: STATE['tele-cms'] });
  },
  // ผู้ป่วยผ่าน LINE (LINE_TEST_PHONE/PASS) — ถ้า LINE ขอยืนยันในมือถือ กดยืนยันในแอป LINE (รอ 3 นาที)
  // 17/12/2026: LIFF SDK 2.28 เปิดนอกแอป LINE ไม่ได้ (LINE ตอบ 400 ให้อัปเป็น ≥2.31.1) — รอ Dev อัป SDK ก่อนใช้
  liff: async (p) => {
    await p.goto(`https://liff.line.me/2013238687-h5aHSCrg/profile?provider_code=${LIFF_PROVIDER}`, { waitUntil: 'domcontentloaded' });
    await p.waitForTimeout(4000);
    if (!p.url().includes('line.me')) return;
    await p.locator('input[name="tid"], input[type="tel"], input[type="email"]').first().fill(env.LINE_TEST_PHONE!);
    const pass = p.locator('input[name="tpasswd"], input[type="password"]').first();
    if (!(await pass.isVisible().catch(() => false))) await p.locator('button:has-text("Continue"), button:has-text("ถัดไป")').first().click();
    await pass.fill(env.LINE_TEST_PASS!);
    await p.locator('button[type="submit"]:not([disabled]), button:has-text("Log in"), button:has-text("เข้าสู่ระบบ")').first().click();
    console.log('⏳ ถ้า LINE ขอยืนยัน ให้กดยืนยันในมือถือ (รอ 3 นาที)');
    await p.waitForURL((u) => !u.hostname.endsWith('line.me'), { timeout: 180_000 });
    await p.waitForTimeout(3000);
  },
  // MedEx V2 (Next.js) — บัญชีเดียวกับ app; ถ้ามีหน้าเลือกบริษัทให้เลือกร้านเทส 1469
  medex: async (p) => {
    await p.goto(`${BASE.medex}/login`, { waitUntil: 'networkidle' });
    await p.locator('#login-email').fill(env.TEST_USERNAME!);
    await p.locator('#login-password').fill(env.TEST_PASSWORD!);
    await p.getByRole('button', { name: 'เข้าสู่ระบบ' }).click();
    await p.waitForURL((u) => !u.pathname.includes('login'), { timeout: 30_000 });
    await p.waitForLoadState('networkidle').catch(() => {});
    const shop = p.getByText(env.SNAP_MEDEX_COMPANY ?? 'Watcharin TestTest', { exact: false }).first();
    if (/compan|select|shop-select/.test(p.url()) && (await shop.isVisible().catch(() => false))) {
      await shop.click();
      await p.waitForLoadState('networkidle').catch(() => {});
    }
  },
  none: async () => {},
};

/**
 * element ที่โต้ตอบได้ + selector แนะนำ — ลำดับ: testid > id > name > placeholder > getByLabel > getByRole(name) > ไอคอน
 * ตัด layout ที่ซ้ำทุกหน้า (sidebar/header/footer/breadcrumb) และ element ที่มองไม่เห็นออก (ดูครบได้ใน .aria.yml)
 */
function fields(page: Page) {
  return page.locator('input, select, textarea, button, a, [role="button"], [role="tab"], [data-testid]').evaluateAll((els) => {
    const LAYOUT = 'nav, header, footer, aside, .sidebar, .main-sidebar, .navbar, .main-header, .main-footer, .breadcrumb, .phpdebugbar';
    const clean = (t?: string | null) => (t ?? '').trim().replace(/\s+/g, ' ').slice(0, 50);
    const q = (t: string) => t.replace(/'/g, "\\'");
    const shown = (e: Element) => (e as HTMLElement).offsetParent !== null;
    return els.filter((e) => {
      const el = e as HTMLInputElement;
      if (el.type === 'hidden' || el.closest(LAYOUT)) return false;
      if (el.tagName === 'A' && !el.hasAttribute('href') && !el.innerText.trim()) return false; // <a> เปล่าไม่มี href = ไม่ใช่ปุ่ม
      const tr = el.closest('tbody tr');
      if (tr && tr !== tr.parentElement?.querySelector('tr')) return false; // ตาราง: เก็บแถวแรกเป็นตัวอย่างพอ
      // checkbox/radio แบบ custom มักซ่อน input ไว้ — นับเมื่อ label มองเห็น
      return shown(el) || (['checkbox', 'radio'].includes(el.type) && !!el.labels?.[0] && shown(el.labels[0]));
    }).map((e) => {
      const el = e as HTMLInputElement;
      const attr = (n: string) => el.getAttribute(n);
      const tag = el.tagName.toLowerCase();
      const isField = ['input', 'select', 'textarea'].includes(tag);
      const ownLabel = clean(el.labels?.[0]?.innerText || attr('aria-label'));
      // label ของ Vue/Bootstrap form ที่ไม่ได้ผูก for= : อยู่ใน .form-group เดียวกัน
      const groupLabel = isField ? clean(el.closest('.form-group, .input-group, .form-item')?.querySelector('label')?.innerText) : '';
      const text = tag === 'select' ? '' : clean(el.innerText || attr('value') || attr('title'));
      const icon = (el.querySelector('i[class*="fa-"], i[class*="icon"]')?.className.match(/fa-(?!fw|lg|solid|regular)[\w-]+|icon-[\w-]+/) ?? [])[0];
      const label = ownLabel || groupLabel || attr('placeholder') || text || (icon ? `[ไอคอน ${icon}]` : '');
      // <a> ไม่มี href (Vue @click / onclick เช่น Download QR, เมนูสถานะ PO) ไม่มี role link
      const role = tag === 'a' ? (el.hasAttribute('href') ? 'link' : '') : tag === 'button' || ['button', 'submit'].includes(el.type) ? 'button' : '';
      const one = (css: string) => document.querySelectorAll(css).length === 1;
      const val = attr('value') ? `[value="${attr('value')}"]` : '';
      const idSel = el.id && !/^v-\d|^\d/.test(el.id) ? `#${CSS.escape(el.id)}` : '';
      const nameSel = attr('name') ? `${tag}[name="${attr('name')}"]` : '';
      const sel = attr('data-testid') ? `[data-testid="${attr('data-testid')}"]`
        : idSel && one(idSel) ? idSel
        : nameSel && one(nameSel) ? nameSel
        : (idSel || nameSel) && val && one((idSel || nameSel) + val) ? (idSel || nameSel) + val // radio/checkbox ที่ใช้ id/name ซ้ำ
        : attr('placeholder') ? `[placeholder="${attr('placeholder')}"]`
        : ownLabel && isField ? `getByLabel('${q(ownLabel)}')`
        : groupLabel ? `.form-group:has(label:text-is("${groupLabel}")) ${tag}`
        : role && text ? `getByRole('${role}', { name: '${q(text)}' })`
        : tag === 'a' && text ? `a:has-text("${text}")`
        : icon ? `${tag}:has(i.${icon})`
        : tag === 'select' && (el as unknown as HTMLSelectElement).options[0] ? `select:has(option:text-is("${clean((el as unknown as HTMLSelectElement).options[0].text)}"))`
        : el.closest('tbody tr') ? `tbody tr:nth-child(1) ${tag}${el.type ? `[type="${el.type}"]` : ''}${icon ? `:has(i.${icon})` : ''} (แถวตาราง — เปลี่ยนเลขแถว/ใช้ tr:has-text())`
        : `${idSel || nameSel || tag}${el.type ? `[type="${el.type}"]` : ''} (ซ้ำ/ไม่มี attr เฉพาะ — ใช้ .nth() หรือดู .aria.yml)`;
      return { tag: el.type && tag === 'input' ? `input:${el.type}` : tag, label, sel };
    });
  });
}

const browser = await chromium.launch({ headless: env.HEADLESS !== 'false' });
const page = await browser.newPage({
  storageState: STATE[system] && fs.existsSync(STATE[system]) ? STATE[system] : undefined, baseURL: BASE[system] || undefined, locale: 'th-TH', timezoneId: 'Asia/Bangkok',
  ...(system === 'liff' ? devices['iPhone 13'] : { viewport: { width: +(env.SNAP_WIDTH ?? 1440), height: env.SNAP_WIDTH ? 844 : 900 } }),
});
await page.addInitScript('window.__name = (f) => f'); // tsx ใส่ __name ในฟังก์ชันที่ส่งเข้า browser
fs.mkdirSync(outDir, { recursive: true });
// ลิงก์ GET ที่อาจเปลี่ยนข้อมูล/ดาวน์โหลด — ไม่เปิด
const UNSAFE = /delete|destroy|remove|cancel|void|approve|reject|confirm|logout|export|download|print|pdf|excel|sync|send|duplicate|copy|clone|restore|close|toggle|status|activate|deactivate|reset|import|issue|mark|paid|refund|number|connect|authorize|oauth|callback|revoke|unlink|subscribe|checkout|upgrade|buy|invite|resend|verify|clear|cache|flush|purge|refresh|rebuild|recalc|execute|trigger|\brun\b/i;
// ชื่อแท็บ/ปุ่มภาษาไทยที่อาจเปลี่ยนข้อมูล — ไม่คลิก
const UNSAFE_TH = /ล้าง|ลบ|ยกเลิก|อนุมัติ|ยืนยัน|ชำระ|ออกเลข|คำนวณ|ซิงค์|นำเข้า|ส่งออก|ดาวน์โหลด|รีเซ็ต|บันทึก|ส่งข้อความ|ส่งอีเมล|เริ่ม|รัน/;
const pattern = (u: string) => {
  const { pathname, searchParams } = new URL(u);
  // query ที่เป็น "ชื่อ" (เช่น ?report=bestseller) = คนละหน้า; ตัวเลข/วันที่/page = หน้าเดิม
  const q = [...searchParams].filter(([k, v]) => k !== 'provider_code' && /^[A-Za-z][\w-]*$/.test(v)).sort().map(([k, v]) => `${k}=${v}`).join('&');
  return pathname.replace(/\/\d+(?=\/|$)/g, '/:id').replace(/\/[A-Za-z0-9]{10}(?=\/|$)/g, '/:code') + (q ? `?${q}` : '');
};
const done = new Set<string>();
const index: string[] = [];

/** เขียนไฟล์ของสถานะหน้าปัจจุบัน + บรรทัดใน README */
async function writeSnap(slug: string, pat: string) {
  // รายการซ้ำ (การ์ด/แถวที่ไม่ใช่ table) เหลือแถวแรก + บอกจำนวน
  const count = new Map<string, number>();
  const rows = (await fields(page)).filter((r) => { const k = r.tag + r.label + r.sel; count.set(k, (count.get(k) ?? 0) + 1); return count.get(k) === 1; })
    .map((r) => { const n = count.get(r.tag + r.label + r.sel)!; return n > 1 ? { ...r, sel: `${r.sel} (×${n} — ใช้ .nth()/filter)` } : r; });
  const png = path.join(outDir, `${slug}.png`); // หน้ายาวมาก fullPage ไม่จบ → ถ่ายแค่ viewport
  await page.screenshot({ path: png, fullPage: true, timeout: 20_000 }).catch(() => page.screenshot({ path: png, timeout: 20_000 }).catch(() => {}));
  fs.writeFileSync(path.join(outDir, `${slug}.aria.yml`), await page.locator('body').ariaSnapshot());
  fs.writeFileSync(path.join(outDir, `${slug}.fields.md`), [
    `# ${page.url()}`, `เก็บเมื่อ ${new Date().toLocaleString('th-TH')} · ${rows.length} element`, '',
    '| element | label/text | selector แนะนำ |', '|---|---|---|',
    ...rows.map((r) => `| ${r.tag} | ${r.label.replace(/\|/g, '/')} | \`${r.sel}\` |`),
  ].join('\n'));
  index.push(`| \`${pat}\` | ${(await page.title()).replace(/\|/g, '/')} | ${rows.length} | [fields](${slug}.fields.md) · [aria](${slug}.aria.yml) |`);
  console.log(`✅ ${page.url()} → ${slug}.* (${rows.length} element)`);
}

/** แท็บในหน้า (สลับด้วย JS ไม่เปลี่ยน URL) — คลิกทีละแท็บแล้วเก็บแยก; คลิกแท็บไม่บันทึกข้อมูล */
const TABS = '[role="tab"], [data-toggle="tab"], [data-bs-toggle="tab"], a[href^="#"]:not([href="#"])';
/** index ของแท็บที่มองเห็น — ลิงก์ #hash นับเป็นแท็บเมื่อมี element id ปลายทาง หรืออยู่ในกลุ่มเมนู (nav/tablist/aside) */
const tabIndexes = () => page.locator(TABS).evaluateAll((els) => els.map((e, i) => {
  const href = e.getAttribute('href') ?? '';
  const ok = (e as HTMLElement).offsetParent !== null && (!href.startsWith('#') || !!document.getElementById(href.slice(1))
    || !!e.closest('.nav, [role="tablist"], aside, .menu-modern'));
  return ok ? { i, name: (e as HTMLElement).innerText.trim().replace(/\s+/g, ' ') } : null;
}).filter((x): x is { i: number; name: string } => !!x));

/** เก็บสถานะปัจจุบันจากขั้นตอนคลิก — ชื่อไฟล์ = ชื่อขั้นตอน */
async function stepSnap(name: string) {
  const slug = name.replace(/[^\w-]+/g, '_');
  await writeSnap(slug, `${pattern(page.url())} › ${name}`).catch((e) => console.log(`⚠️ เก็บ ${name} ไม่ได้: ${(e as Error).message.split('\n')[0]}`));
}

async function capture(url: string) {
  await page.goto(url, { waitUntil: 'networkidle' }).catch(() => {});
  await page.waitForTimeout(1500);
  if (system !== 'none' && /\/login/.test(new URL(page.url()).pathname)) // session หลุด/ระบบ login ล่ม — หยุด ไม่เก็บหน้า login ปน
    throw new Error(`session หลุดที่ ${url} (เด้งไป ${page.url()}) — หยุดเก็บ`);
  const pat = pattern(page.url());
  if (done.has(pat)) return page.url();
  done.add(pat);
  const slug = pat.replace(/^\/|\/$/g, '').replace(/:/g, '').replace(/[^\w-]+/g, '_') || 'home';
  // บางหน้า redirect/reload ตัวเองหลังโหลด → รอให้นิ่งแล้วลองใหม่ 1 ครั้ง ไม่ได้ก็ข้าม (ไม่ให้ทั้งรอบล้ม)
  const ok = await writeSnap(slug, pat).then(() => true).catch(async () => {
    await page.waitForLoadState('networkidle').catch(() => {});
    await page.waitForTimeout(3000);
    return writeSnap(slug, pat).then(() => true).catch((e) => { console.log(`⚠️ ข้าม ${url}: ${(e as Error).message.split('\n')[0]}`); return false; });
  });
  if (!ok) return page.url();
  const tabs = await tabIndexes();
  for (const [n, t] of tabs.entries()) {
    if (n === 0 || !t.name || UNSAFE.test(t.name) || UNSAFE_TH.test(t.name)) continue; // แท็บแรก = สถานะที่เก็บไปแล้ว
    await page.locator(TABS).nth(t.i).click({ timeout: 5000 }).catch(() => {});
    await page.waitForTimeout(1200);
    const p2 = pattern(page.url()); // แท็บที่เปลี่ยน ?tab= ใช้ชื่อจาก URL ใหม่
    if (p2 !== pat && done.has(p2)) continue;
    done.add(p2);
    await writeSnap(p2 !== pat ? p2.replace(/^\/|\/$/g, '').replace(/:/g, '').replace(/[^\w-]+/g, '_') : `${slug}__tab${n}`,
      p2 !== pat ? p2 : `${pat} › แท็บ "${t.name}"`);
  }
  return page.url();
}

try {
  await LOGIN[system](page);
  for (const t of targets) {
    if (t.startsWith('wait:')) { await page.waitForTimeout(+t.slice(5)); continue; }
    if (t === 'close') {
      const x = page.locator('.modal .close, .modal [aria-label="Close"], .modal .btn-close, .modal button:has-text("×")')
        .or(page.getByRole('button', { name: /^(close|×)$/i })).filter({ visible: true }).last();
      await x.click({ timeout: 5000 }).catch(() => page.keyboard.press('Escape'));
      await page.waitForTimeout(800);
      continue;
    }
    if (t.startsWith('fill:')) { const [sel, text] = t.slice(5).split('=>'); await page.locator(sel).first().fill(text).catch((e) => console.log(`⚠️ กรอก ${sel} ไม่ได้: ${(e as Error).message.split('\n')[0]}`)); await page.waitForTimeout(500); continue; }
    if (t.startsWith('select:')) { const [sel, label] = t.slice(7).split('=>'); await page.locator(sel).first().selectOption({ label }).catch((e) => console.log(`⚠️ เลือก ${sel} ไม่ได้: ${(e as Error).message.split('\n')[0]}`)); await page.waitForTimeout(500); continue; }
    if (t.startsWith('key:')) { await page.keyboard.press(t.slice(4)); await page.waitForTimeout(800); continue; }
    if (t.startsWith('@')) { await stepSnap(t.slice(1)); continue; }
    if (t.startsWith('click:') || t.startsWith('dbl:') || t.startsWith('do:')) { // do: = ตั้งใจกดปุ่มที่เปลี่ยนข้อมูล (ไม่เช็คคำเสี่ยง) — ใช้เมื่อผู้ใช้สั่งเท่านั้น
      const force = t.startsWith('do:');
      const dbl = t.startsWith('dbl:');
      const [name, ...sel] = t.slice(t.indexOf(':') + 1).split('=');
      const el = page.locator(sel.join('=')).first();
      const label = (await el.innerText({ timeout: 5000 }).catch(() => '')).trim();
      if (!force && (UNSAFE.test(label) || UNSAFE_TH.test(label))) { console.log(`⛔ ไม่คลิก "${label}" (${name})`); continue; }
      const clicked = await (dbl ? el.dblclick({ timeout: 8000 }) : el.click({ timeout: 8000 })).then(() => true).catch((e) => { console.log(`⚠️ คลิก ${name} ไม่ได้: ${(e as Error).message.split('\n')[0]}`); return false; });
      if (clicked) { await page.waitForTimeout(1500); await stepSnap(name); }
      continue;
    }
    const url = /^https?:/.test(t) ? t : `${BASE[system]}${t}`;
    if (!done.has(pattern(url))) await capture(url);
    else if (follow) await page.goto(url, { waitUntil: 'networkidle' }).catch(() => {}); // เก็บแล้ว แต่ยังต้องตามลิงก์จากหน้านี้
    if (!follow) continue;
    const { origin, pathname } = new URL(page.url());
    const prefix = pathname.split('/').slice(0, 3).join('/'); // เช่น /companies/products
    const hrefs: string[] = await page.locator('a[href]').evaluateAll((els) => els.map((e) => (e as HTMLAnchorElement).href));
    const next = new Map<string, string>();
    for (const h of hrefs) {
      if (!h.startsWith(origin) || h.includes('#') || UNSAFE.test(h)) continue;
      if (system === 'liff' && /\/(chat|video-call|voice-call)\b/.test(h)) continue; // เปิดแล้วสร้าง encounter/คิวจริง
      const p = pattern(h);
      if (p.startsWith(prefix) && !done.has(p) && !next.has(p)) next.set(p, h);
    }
    for (const h of [...next.values()].slice(0, 50)) if (!done.has(pattern(h))) await capture(h);
  }
} finally {
  // tele-cms ออก token ใหม่ตอนเลือกร้าน/สาขา (token เก่าถูก revoke) → เก็บ session ล่าสุดไว้ใช้รอบหน้า
  if (STATE[system]) {
    if (/login|line\.me/.test(page.url())) fs.rmSync(STATE[system], { force: true }); // token ถูก revoke — รอบหน้า login ใหม่
    else await page.context().storageState({ path: STATE[system] }).catch(() => {});
  }
  await browser.close();
  if (index.length) fs.writeFileSync(path.join(outDir, 'README.md'), [
    `# Selectors — ${system} · ${path.basename(outDir)}`, '',
    `เก็บเมื่อ ${new Date().toLocaleString('th-TH')} ด้วย \`npx tsx scripts/discovery/snapshot.ts ${process.argv.slice(2).join(' ')}\``,
    'ภาพหน้าจอ (.png) อยู่ในโฟลเดอร์เดียวกันแต่ไม่เข้า git', '',
    '| path | title | # element | ไฟล์ |', '|---|---|---|---|', ...index,
  ].join('\n'));
}
