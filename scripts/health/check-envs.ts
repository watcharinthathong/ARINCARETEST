/**
 * Preflight: เช็คว่าทุกระบบ staging/demo เข้าถึงได้ก่อนรันเทส
 * รัน: npm run health  (exit 1 ถ้ามีระบบไหนล่ม → ใช้ `npm run health && npx playwright test ...`)
 * เช็ค: DNS resolve, HTTP status (ตาม redirect), และ UA HeadlessChrome โดน WAF บล็อกไหม
 */
import dns from 'node:dns/promises';

const SYSTEMS: Record<string, string> = {
  app: 'https://app-stg.arincare.com/',
  admin: 'https://admin-stg.arincare.com/',
  link: 'https://link-stg.arincare.com/',
  pos: 'https://pos-stg.arincare.com/',
  'medad-cdp': 'https://medad-cdp-stg.arincare.com/login',
  'mc-cms-demo': 'https://mc-cms-demo.arincare.com/',
  'tele-admin': 'https://telepharmacy-admin.vercel.app/',
  'tele-cms': 'https://telepharmacy-cms.vercel.app/login',
};

const CHROME = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const HEADLESS = CHROME.replace('Chrome/', 'HeadlessChrome/');

async function get(url: string, ua: string) {
  const t = Date.now();
  try {
    const res = await fetch(url, { headers: { 'user-agent': ua }, redirect: 'follow', signal: AbortSignal.timeout(15_000) });
    return { status: res.status, ms: Date.now() - t, final: res.url };
  } catch (e) {
    return { status: 0, ms: Date.now() - t, final: (e as Error).cause?.toString() ?? (e as Error).message };
  }
}

async function check(name: string, url: string) {
  const host = new URL(url).hostname;
  const ip = await dns.resolve4(host).then((a) => a.join(','), () => 'DNS FAIL');
  const [normal, headless] = await Promise.all([get(url, CHROME), get(url, HEADLESS)]);
  const up = normal.status > 0 && normal.status < 400;
  const waf = up && (headless.status === 403 || headless.status === 0);
  return { name, ok: up, status: normal.status, headless: headless.status, ms: normal.ms, ip,
    note: !up ? normal.final : waf ? '⚠️ UA HeadlessChrome โดน 403 → เทสที่เรียก api-stg รัน headless ไม่ผ่าน ใช้ HEADLESS=false' : '' };
}

const rows = await Promise.all(Object.entries(SYSTEMS).map(([n, u]) => check(n, u)));
console.table(rows.map(({ ok, ...r }) => ({ '': ok ? '✅' : '❌', ...r })));
const bad = rows.filter((r) => !r.ok);
if (bad.length) {
  console.error(`\n❌ ${bad.length} ระบบมีปัญหา: ${bad.map((r) => r.name).join(', ')}`);
  process.exit(1);
}
console.log('\n✅ ทุกระบบพร้อม');
