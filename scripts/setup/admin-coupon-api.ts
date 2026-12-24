import { chromium } from '@playwright/test';
import 'dotenv/config';
import fs from 'fs';
import { AdminCouponPage } from '../../pages/AdminCouponPage.js';
// admin coupon API (QA-MXV2-* เท่านั้น): get <id> | post new <json...> | update <file: "id json" ต่อบรรทัด>
// ⚠️ POST สร้างใหม่ไม่บันทึก company/catalog — ต้อง update ซ้ำด้วย body เดิมทันที ไม่งั้นคูปองเปิดให้ทุกร้าน
// header auth เก็บจาก session admin ที่ login ผ่าน UI
const ADMIN = process.env.ADMIN_BASE_URL ?? 'https://admin-stg.arincare.com';
const API = 'https://api-stg.arincare.com/v3/admin/coupons';
(async () => {
  const [cmd, a, b] = process.argv.slice(2);
  const browser = await chromium.launch({ headless: false });
  const page = await browser.newPage();
  let headers: Record<string, string> | null = null;
  page.on('request', (r) => { if (r.url().startsWith(API) && r.headers()['authorization']) headers = r.headers(); });
  const c = new AdminCouponPage(page);
  await c.login(ADMIN, process.env.ADMIN_EMAIL!, process.env.ADMIN_PASSWORD!);
  await c.gotoEdit(ADMIN, cmd === 'get' ? a : '19492');
  await page.waitForTimeout(2500);
  if (!headers) throw new Error('no auth header captured');
  const h = { authorization: headers!['authorization'], accept: 'application/json', 'content-type': 'application/json' };
  if (cmd === 'get') {
    const r = await page.request.get(`${API}/${a}`, { headers: h });
    console.log(r.status(), (await r.text()).slice(0, 4000));
  } else if (cmd === 'post') { // post <id|new> <json-file>...
    for (const f of process.argv.slice(4)) {
      const body = JSON.parse(fs.readFileSync(f, 'utf8'));
      if (!String(body.code).startsWith('QA-MXV2-')) throw new Error('QA code only');
      const r = await page.request.post(a === 'new' ? API : `${API}/${a}`, { headers: h, data: body });
      console.log(body.code, r.status(), (await r.text()).slice(0, 160));
    }
  } else if (cmd === 'update') { // update <file with "id path" per line>
    for (const line of fs.readFileSync(a, 'utf8').trim().split('\n')) {
      const [id, f] = line.split(' ');
      const body = JSON.parse(fs.readFileSync(f, 'utf8'));
      if (!String(body.code).startsWith('QA-MXV2-')) throw new Error('QA code only');
      const r = await page.request.post(`${API}/${id}`, { headers: h, data: body });
      console.log(id, body.code, r.status());
    }
  }
  await browser.close();
})();
