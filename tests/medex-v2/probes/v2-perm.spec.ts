import { test } from '@playwright/test';
const LINK = 'https://link-stg.arincare.com';
test('edit other seller product', async ({ page }) => {
  test.setTimeout(120_000);
  const calls: string[] = [];
  page.on('response', (r) => { if (/\/v3\/companies\/(VTWN00dKHa|FcHqAvszFm)\/arinlink\/catalog\/1\b/.test(r.url())) calls.push(`${r.status()} ${r.request().method()} ${r.url().replace(/^https?:\/\/[^/]+/, '')}`); });
  let auth = '';
  page.on('request', (r) => { const a = r.headers()['authorization']; if (a && r.url().includes('/v3/')) auth = a; });
  await page.goto(`${LINK}/login`, { waitUntil: 'networkidle' });
  await page.locator('input[data-vv-name="email"]').fill(process.env.ARINLINK_EMAIL!);
  await page.locator('input[data-vv-name="password"]').fill(process.env.ARINLINK_PASSWORD!);
  await page.keyboard.press('Enter');
  await page.waitForURL(/\/companies/, { timeout: 30_000 });
  await page.goto(LINK + '/companies/FcHqAvszFm/orders/list', { waitUntil: 'networkidle' }); await page.waitForTimeout(2000);
  const api = 'https://' + new URL(LINK).host.replace('link-stg', 'api-stg');
  for (const path of ['/v3/companies/VTWN00dKHa/arinlink/catalog/1', '/v3/companies/FcHqAvszFm/arinlink/catalog/1']) {
    const r = await page.request.get(api + path, { headers: auth ? { authorization: auth } : {} }).catch(() => null);
    const t = r ? await r.text() : '';
    let keys = ''; try { const j = JSON.parse(t); const d = j.results ?? j.data ?? j; keys = Object.keys(Array.isArray(d) ? d[0] : d).slice(0, 40).join(','); } catch { keys = t.slice(0, 80); }
    console.log('GET', path, r?.status(), 'auth:', !!auth, '| keys:', keys, '| has1169:', /"company_id":1169/.test(t), '| price:', (t.match(/"price_per_unit":[\d.]+/) || [''])[0]);
    const r2 = await page.request.get(api + path, { headers: { authorization: '' } }).catch(() => null);
    console.log('NOAUTH', path, r2?.status());
  }
});
