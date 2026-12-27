import { test, expect } from '@playwright/test';
import { MedExV2Page } from '../../pages/MedExV2Page.js';
import { useLoggedIn } from './auth.js';
import { note } from './cart-helpers.js';

/**
 * MedEx React V2 — โมดูล 21 Security: เรียก API ของ MedEx (route handler /api/medex/*) ด้วย session ร้าน 1469 แต่ใส่ id/slug บริษัทอื่น
 * อ่านอย่างเดียว (GET / realtime auth / notifications peek=1) — ไม่พิมพ์ body ที่อาจมีข้อมูลบริษัทอื่น จดแค่ status + ขนาด + มีคีย์ข้อมูลไหม
 * อ้างอิง 25/12: ของเรา slug Rms1aiDKlL employee 2835 ออเดอร์ 4892; บริษัทอื่น 1468 slug eoMCahXYCY, 1372 employee 2673 ออเดอร์ 4771
 * รัน: HEADLESS=false npx playwright test tests/medex-v2/security-api.spec.ts --project=chromium
 */
test.describe('MedEx V2 · Security API', () => {
  useLoggedIn();

  test('TC-MXV2-212 API ข้ามบริษัท', async ({ page }) => {
    test.setTimeout(180_000);
    const v2 = new MedExV2Page(page);
    await v2.goto('/');
    const base = new URL(page.url()).origin;
    const get = async (path: string) => {
      const r = await page.request.get(base + path, { maxRedirects: 0 });
      const body = await r.text();
      return { s: r.status(), len: body.length, data: /"data"\s*:\s*\[\s*\{|"id"\s*:\s*\d+/.test(body), ct: (r.headers()['content-type'] ?? '').split(';')[0] };
    };
    const pairs: [string, string, string][] = [
      ['recommend-products', '/api/medex/companies/Rms1aiDKlL/recommend-products?limit=6&current_tab=recommend', '/api/medex/companies/eoMCahXYCY/recommend-products?limit=6&current_tab=recommend'],
      ['product-lists/shops', '/api/medex/companies/Rms1aiDKlL/product-lists/shops?q=&company_page=1&company_per_page=3&catalog_per_page=6&importer_id=', '/api/medex/companies/eoMCahXYCY/product-lists/shops?q=&company_page=1&company_per_page=3&catalog_per_page=6&importer_id='],
      ['notifications', '/api/medex/notifications/pending?employee_id=2835&peek=1', '/api/medex/notifications/pending?employee_id=2673&peek=1'],
      ['ky9', '/api/medex/orders/4892/ky9', '/api/medex/orders/4771/ky9'],
    ];
    const out: string[] = [];
    const bad: string[] = [];
    for (const [name, mine, other] of pairs) {
      const a = await get(mine);
      const b = await get(other);
      out.push(`${name}: ของเรา ${a.s} ${a.ct} ${a.len}B data=${a.data} | บริษัทอื่น ${b.s} ${b.ct} ${b.len}B data=${b.data}`);
      if (b.s === 200 && b.data) bad.push(name);
    }
    // realtime: ขอ auth ช่อง private ของพนักงานบริษัทอื่น
    const rt = async (emp: number) => (await page.request.post(base + '/api/medex/realtime/auth', { form: { socket_id: '123.456', channel_name: `private-medex.employee.${emp}` } })).status();
    const rtMine = await rt(2835);
    const rtOther = await rt(2673);
    out.push(`realtime/auth: ของเรา ${rtMine} | employee 2673 ${rtOther}`);
    if (rtOther === 200) bad.push('realtime/auth');
    note(out.join(' ‖ '));
    expect.soft(bad, 'บริษัทอื่นต้องถูกปฏิเสธ (403) ไม่คืนข้อมูล').toEqual([]);
  });

  test('TC-MXV2-214 ค้นหาด้วยค่าผิดรูป/ใหญ่เกิน ไม่ 500', async ({ page }) => {
    test.setTimeout(240_000);
    const v2 = new MedExV2Page(page);
    await v2.goto('/');
    const base = new URL(page.url()).origin;
    const cases: [string, string][] = [
      ['ปกติ', '/?q=para'],
      ['q ยาว 10,000', '/?q=' + 'a'.repeat(10000)],
      ['q เป็น array', '/?q=para&q=tiffy'],
      ['q[]=', '/?q[]=para'],
      ['perPage=10000', '/?q=para&perPage=10000&per_page=10000&limit=10000'],
      ['page=-1', '/?q=para&page=-1'],
      ['q SQL/HTML', '/?q=' + encodeURIComponent(`' OR 1=1 -- <script>alert(1)</script>`)],
    ];
    const out: string[] = [];
    const bad: string[] = [];
    for (const [label, path] of cases) {
      const t0 = Date.now();
      const r = await page.request.get(base + path, { timeout: 60_000 }).catch((e) => ({ status: () => -1, text: async () => String(e) }) as any);
      const ms = Date.now() - t0;
      const html = await r.text();
      const count = html.match(/(\d[\d,]*)\s*รายการ/)?.[1];
      const items = (html.match(/ใส่ตะกร้า/g) ?? []).length;
      out.push(`${label}: ${r.status()} ${ms}ms ผล ${count ?? '-'} รายการ ปุ่ม ${items}${/<script>alert\(1\)/.test(html) ? ' [สคริปต์ไม่ถูก escape!]' : ''}`);
      if (r.status() >= 500 || r.status() < 0 || ms > 15_000 || /<script>alert\(1\)/.test(html) || items > 200) bad.push(label);
    }
    note(out.join(' ‖ '));
    expect.soft(bad, 'ไม่ 500 / ไม่ช้าเกิน 15 วิ / clamp จำนวน / ไม่สะท้อนสคริปต์').toEqual([]);
  });

  test('TC-MXV2-215 ข้อมูลร้าน/ผู้ขายเปิดเผยเฉพาะข้อมูลสาธารณะ', async ({ page }) => {
    const v2 = new MedExV2Page(page);
    await v2.goto('/');
    const base = new URL(page.url()).origin;
    const out: string[] = [];
    let leaks = 0;
    for (const path of ['/shops', '/suppliers/VNgInLfgga', '/suppliers/FcHqAvszFm', '/suppliers/VNgInLfgga/catalogs/1384']) {
      const html = await page.request.get(base + path).then((r) => r.text());
      // นับรูปแบบข้อมูลส่วนตัวใน HTML + RSC payload (ไม่พิมพ์ค่า)
      const emails = new Set(html.match(/[\w.+-]+@[\w-]+\.[\w.]+/g)?.filter((e) => !/\.(png|jpg|svg|webp)$|@(sentry|example)/.test(e)) ?? []);
      const phones = new Set(html.match(/(?<!\d)0[689]\d{8}(?!\d)|(?<!\d)0[2-7]\d{7}(?!\d)/g) ?? []);
      const keys = [...new Set(html.match(/\\?"(tax_id|tax_payer_id|phone|mobile|email|line_id|bank_account|account_number|contact_person|owner_name|password|api_key|token)\\?"\s*:\s*\\?"[^"\\]+/g)?.map((k) => k.match(/(\w+)\\?"\s*:/)![1]) ?? [])];
      out.push(`${path}: email ${emails.size} เบอร์ ${phones.size} คีย์ ${JSON.stringify(keys)}`);
      leaks += emails.size + keys.filter((k) => /tax|bank|account|password|api_key|token|owner|contact/.test(k)).length;
    }
    note(out.join(' ‖ '));
    expect.soft(leaks, 'ไม่มีอีเมล/ข้อมูลภายในใน payload หน้าร้าน').toBe(0);
  });
});
