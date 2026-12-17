/**
 * เก็บ selector จากระบบจริง — ใช้ได้ทุกระบบ/ทุกหน้า (แทนการเขียน discover-*.ts ใหม่ทุกฟีเจอร์)
 *
 *   npx tsx scripts/discovery/snapshot.ts <system> <out-dir> <url-or-path>...
 *   เช่น npx tsx scripts/discovery/snapshot.ts admin docs/coupon-discovery /coupons /coupons/create
 *
 * system: app | admin | pos | link | mc-cms | tele-cms | none (ไม่ login)
 * ต่อหน้าได้: <slug>.png, <slug>.aria.yml (accessibility tree), <slug>.fields.md (ตาราง element + selector แนะนำ)
 * HEADLESS=false จำเป็นสำหรับ app/pos (api-stg บล็อก HeadlessChrome); tele-cms ต้องกรอก OTP เองในหน้าต่าง (รอ 3 นาที)
 */
import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { chromium, Page } from '@playwright/test';
import { LoginPage } from '../../pages/LoginPage.js';
import { adminLogin } from '../../pages/adminLogin.js';
import { PosRegisterPage } from '../../pages/PosRegisterPage.js';
import { TelepharmacyLoginPage, TELEPHARMACY_BASE } from '../../pages/TelepharmacyLoginPage.js';

const env = process.env;
const [system, outDir, ...targets] = process.argv.slice(2);
if (!system || !outDir || !targets.length) {
  console.error('usage: npx tsx scripts/discovery/snapshot.ts <app|admin|pos|link|mc-cms|tele-cms|none> <out-dir> <url-or-path>...');
  process.exit(1);
}

const BASE: Record<string, string> = {
  app: env.BASE_URL ?? 'https://app-stg.arincare.com',
  admin: env.ADMIN_BASE_URL ?? 'https://admin-stg.arincare.com',
  pos: env.POS_BASE_URL ?? 'https://pos-stg.arincare.com',
  link: 'https://link-stg.arincare.com',
  'mc-cms': env.MC_CMS_URL ?? 'https://mc-cms-demo.arincare.com',
  'tele-cms': TELEPHARMACY_BASE,
  none: '',
};

const LOGIN: Record<string, (p: Page) => Promise<void>> = {
  app: async (p) => {
    const l = new LoginPage(p);
    await l.goto();
    await l.login(env.TEST_USERNAME!, env.TEST_PASSWORD!);
    await l.selectCompany('Watcharin TestTest'); // ร้านเทส 1469 เสมอ (COMPANY_NAME ใน .env = company 4 ห้ามแตะ)
    await l.selectBranch('สำนักงานใหญ่');
  },
  admin: (p) => adminLogin(p, BASE.admin, env.ADMIN_EMAIL!, env.ADMIN_PASSWORD!),
  pos: async (p) => {
    const pos = new PosRegisterPage(p);
    await pos.goto();
    await pos.loginToPos({ company: 'Watcharin TestTest', branch: 'สำนักงานใหญ่' });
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
    const t = new TelepharmacyLoginPage(p);
    await t.goto();
    await t.fillCredentials(env.TELE_CMS_EMAIL!, env.TELE_CMS_PASSWORD!);
    await t.submit();
    console.log('⏳ กรอก OTP ในหน้าต่าง browser (รอ 3 นาที)');
    await p.waitForURL((u) => !u.pathname.includes('login'), { timeout: 180_000 });
  },
  none: async () => {},
};

/** element ที่โต้ตอบได้ + selector แนะนำ (ลำดับ: testid > id > name > label/placeholder > text) */
function fields(page: Page) {
  return page.locator('input, select, textarea, button, a[href], [role="button"], [role="tab"], [data-testid]').evaluateAll((els) =>
    els.filter((e) => (e as HTMLElement).offsetParent !== null || e.tagName === 'INPUT').map((e) => {
      const el = e as HTMLInputElement;
      const attr = (n: string) => el.getAttribute(n);
      const label = (el.labels?.[0]?.innerText || attr('aria-label') || attr('placeholder') || el.innerText || '').trim().replace(/\s+/g, ' ').slice(0, 50);
      const tag = el.tagName.toLowerCase();
      const sel = attr('data-testid') ? `[data-testid="${attr('data-testid')}"]`
        : el.id && !/^v-\d|^\d/.test(el.id) ? `#${el.id}`
        : attr('name') ? `${tag}[name="${attr('name')}"]`
        : attr('placeholder') ? `[placeholder="${attr('placeholder')}"]`
        : label && ['button', 'a'].includes(tag) ? `${tag}:has-text("${label}")`
        : `${tag}${el.type ? `[type="${el.type}"]` : ''} (ไม่มี attr เฉพาะ — ใช้ getByLabel/ตำแหน่ง)`;
      return { tag: el.type && tag === 'input' ? `input:${el.type}` : tag, label, sel };
    }));
}

const browser = await chromium.launch({ headless: env.HEADLESS !== 'false' });
const page = await browser.newPage({ baseURL: BASE[system] || undefined, locale: 'th-TH', timezoneId: 'Asia/Bangkok', viewport: { width: 1440, height: 900 } });
await page.addInitScript('window.__name = (f) => f'); // tsx ใส่ __name ในฟังก์ชันที่ส่งเข้า browser
fs.mkdirSync(outDir, { recursive: true });
try {
  await LOGIN[system](page);
  for (const t of targets) {
    const url = /^https?:/.test(t) ? t : `${BASE[system]}${t}`;
    await page.goto(url, { waitUntil: 'networkidle' }).catch(() => {});
    await page.waitForTimeout(1500);
    const slug = new URL(page.url()).pathname.replace(/^\/|\/$/g, '').replace(/[^\w-]+/g, '_') || 'home';
    const rows = await fields(page);
    await page.screenshot({ path: path.join(outDir, `${slug}.png`), fullPage: true });
    fs.writeFileSync(path.join(outDir, `${slug}.aria.yml`), await page.locator('body').ariaSnapshot());
    fs.writeFileSync(path.join(outDir, `${slug}.fields.md`), [
      `# ${page.url()}`, `เก็บเมื่อ ${new Date().toLocaleString('th-TH')} · ${rows.length} element`, '',
      '| element | label/text | selector แนะนำ |', '|---|---|---|',
      ...rows.map((r) => `| ${r.tag} | ${r.label.replace(/\|/g, '/')} | \`${r.sel}\` |`),
    ].join('\n'));
    console.log(`✅ ${url} → ${slug}.* (${rows.length} element)`);
  }
} finally {
  await browser.close();
}
