import fs from 'node:fs';
import { test, expect, Page, APIRequestContext } from '@playwright/test';
import { LoginPage } from '../../pages/LoginPage.js';
import { PosRegisterPage } from '../../pages/PosRegisterPage.js';
import { adminLogin } from '../../pages/adminLogin.js';

/**
 * JWT Token lifetime: 1 ปี → 24 ชั่วโมง (อ้างอิง QA_Testing_Guide_JWT_24Hours.pdf)
 * เกณฑ์: exp - iat = 86,400 วินาที (เดิม 31,622,400 = 366 วัน) และ Cookie jwt Expires ≈ now + 1 วัน
 *
 * ไม่ครอบคลุม: web-shop/LIFF (เลิกใช้แล้ว)
 * ⚠️ ต้องรัน headless:false (nginx บล็อก headless Chromium)
 *
 * รันเฉพาะไฟล์นี้: npx playwright test jwt-24h-expiry --project=chromium
 *
 * เทสหมดอายุจริง (TC-JWT-005) ต้องรัน 2 รอบห่างกัน > 24 ชม.:
 *   วันที่ 1: JWT_SAVE=1 npx playwright test jwt-24h-expiry --project=chromium   → เก็บ token ลง .auth/ (gitignored)
 *   วันที่ 2: npx playwright test jwt-24h-expiry -g TC-JWT-005 --project=chromium
 *   ⚠️ วันที่ 2 อย่ารันแบบมี JWT_SAVE=1 — จะเขียน token ใหม่ทับก่อน TC-JWT-005 ได้อ่าน
 */

const DAY = 86_400;
const TOLERANCE = 600; // วินาที — เผื่อ clock skew ระหว่างเครื่องเทสกับ server
const API2 = 'https://api2-stg.arincare.com';
const COMPANY_ID = 'lbeIdC5mld';
const ADMIN_BASE_URL = process.env.ADMIN_BASE_URL ?? 'https://admin-stg.arincare.com';
const API2_PROBE = `${API2}/api/medex/companies/${COMPANY_ID}/recommend-products?limit=1&current_tab=recommend`;
const THIRD_PARTY_PROBE =
  'https://third-party-services-api-stg.arincare.com/avision/inventories/stock-on-hand' +
  "?%24filter=(locationFilter%20eq%20%27MED%20CARE%202%27%20and%20itemFilter%20eq%20%27PCO00165%7CPCO00176%27)";
const SAVED = '.auth/jwt-tokens-saved.json';

type Saved = Record<string, { token: string; exp: number; savedAt: string; statusWhenFresh: number; probe?: string }>;
const readSaved = (): Saved => (fs.existsSync(SAVED) ? JSON.parse(fs.readFileSync(SAVED, 'utf8')) : {});

/** JWT_SAVE=1 → เก็บ token + status ตอนยังใหม่ (ใช้เทียบว่า 401 พรุ่งนี้มาจากการหมดอายุจริง ไม่ใช่ API ไม่รับ token ระบบนี้อยู่แล้ว) */
async function saveToken(system: string, token: string, request: APIRequestContext, probe = API2_PROBE) {
  if (!process.env.JWT_SAVE) return;
  const res = await request.get(probe, { headers: { Authorization: `Bearer ${token}` } });
  const saved = readSaved();
  saved[system] = { token, exp: decode(token).exp, savedAt: new Date().toISOString(), statusWhenFresh: res.status(), probe };
  fs.mkdirSync('.auth', { recursive: true });
  fs.writeFileSync(SAVED, JSON.stringify(saved, null, 2));
}

function decode(token: string) {
  const payload = JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString());
  return payload as { iat: number; exp: number };
}

async function jwtCookie(page: Page) {
  const cookie = (await page.context().cookies()).find((c) => c.name === 'jwt');
  expect(cookie, 'ต้องมี cookie ชื่อ jwt หลัง login').toBeTruthy();
  return cookie!;
}

/** ตรวจทั้ง token lifetime (exp-iat) และ cookie Expires (+1 วัน ไม่ใช่ 1 ปี/5 ปี) */
async function expect24hCookie(page: Page) {
  const cookie = await jwtCookie(page);
  const { iat, exp } = decode(decodeURIComponent(cookie.value));
  const now = Date.now() / 1000;
  console.log(`jwt iat=${iat} exp=${exp} lifetime=${exp - iat}s cookie.expires=${cookie.expires}`);

  expect(exp - iat, 'exp - iat ต้องเท่ากับ 86,400 วินาที').toBe(DAY);
  expect(Math.abs(exp - (now + DAY)), 'exp ต้องอยู่ห่างจากเวลา login 24 ชม.').toBeLessThan(TOLERANCE);
  expect(Math.abs(cookie.expires - (now + DAY)), 'Cookie Expires ต้อง +1 วัน').toBeLessThan(TOLERANCE);
  return decodeURIComponent(cookie.value);
}

test.describe('JWT Token อายุ 24 ชั่วโมง (Staging)', () => {
  test('TC-JWT-001 web-app: cookie jwt มีอายุ 24 ชม. + web-api-v2 ตอบ 200 / token ปลอมได้ 401', async ({ page, request }) => {
    const login = new LoginPage(page);
    await login.goto();
    await login.login(process.env.TEST_USERNAME ?? '', process.env.TEST_PASSWORD ?? '');
    await login.expectLoggedIn();

    const token = await expect24hCookie(page);
    await saveToken('web-app', token, request);

    // TC-JWT-003 web-api-v2: token ใหม่ใช้งานได้
    const url = API2_PROBE;
    const ok = await request.get(url, { headers: { Authorization: `Bearer ${token}` } });
    expect(ok.status()).toBe(200);

    // token ที่ signature ไม่ถูกต้องต้องถูกปฏิเสธ (proxy ของ "token หมดอายุ" — กรณีหมดอายุจริงต้องรอ 24 ชม. ดู TC-JWT-005)
    const tampered = token.slice(0, -4) + (token.endsWith('AAAA') ? 'BBBB' : 'AAAA');
    const bad = await request.get(url, { headers: { Authorization: `Bearer ${tampered}` } });
    expect(bad.status()).toBe(401);
  });

  test('TC-JWT-002 web-admin: cookie jwt มีอายุ 24 ชม.', async ({ page, request }) => {
    test.skip(!process.env.ADMIN_EMAIL, 'ไม่มี ADMIN_EMAIL ใน .env');
    await adminLogin(page, ADMIN_BASE_URL, process.env.ADMIN_EMAIL!, process.env.ADMIN_PASSWORD ?? '');
    await expect(page).not.toHaveURL(/login/i);
    await saveToken('web-admin', await expect24hCookie(page), request);
  });

  test('TC-JWT-006 arinlink: cookie jwt มีอายุ 24 ชม. (ไม่ใช่ 365 วัน)', async ({ page, request }) => {
    test.skip(!process.env.ARINLINK_EMAIL, 'ไม่มี ARINLINK_EMAIL ใน .env');
    await page.goto('https://link-stg.arincare.com/login', { waitUntil: 'networkidle' });
    await page.locator('input[data-vv-name="email"]').fill(process.env.ARINLINK_EMAIL!);
    await page.locator('input[data-vv-name="password"]').fill(process.env.ARINLINK_PASSWORD ?? '');
    await page.locator('button[type="submit"]').click();
    await expect(page).not.toHaveURL(/login/i);
    await saveToken('arinlink', await expect24hCookie(page), request);
  });

  test('TC-JWT-004 pos-v2: api_token ใน IndexedDB pos.arincare > settings มีอายุ 24 ชม.', async ({ page, request }) => {
    // ⚠️ ชื่อ DB จริงบน staging คือ `pos.arincare` (คู่มือ PDF เขียน `arincare_pos` ซึ่งไม่มีอยู่จริง — ตรวจ 2026-10-26)
    const pos = new PosRegisterPage(page);
    await pos.goto();
    await pos.loginToPos();
    // loginToPos จบระหว่าง POS ยัง redirect อยู่ — retry จน context นิ่งและเจอ token
    let token = '';
    await expect(async () => {
      const raw = await page.evaluate(
      () =>
        new Promise<unknown>((resolve, reject) => {
          const open = indexedDB.open('pos.arincare');
          open.onerror = () => reject(open.error);
          open.onsuccess = () => {
            const get = open.result.transaction('settings').objectStore('settings').getAll();
            get.onsuccess = () => resolve(get.result);
            get.onerror = () => reject(get.error);
          };
        }),
      );
      // settings เก็บเป็น record เดียว (key 0) — ดึง JWT ของ api_token ออกจาก record
      token = JSON.stringify(raw ?? '').match(/eyJ[\w-]+\.[\w-]+\.[\w-]+/)?.[0] ?? '';
      expect(token, 'ต้องพบ api_token รูปแบบ JWT ใน IndexedDB').not.toBe('');
    }).toPass({ timeout: 30_000 });

    const { iat, exp } = decode(token);
    console.log(`pos api_token iat=${iat} exp=${exp} lifetime=${exp - iat}s`);
    expect(exp - iat).toBe(DAY);
    await saveToken('pos', token, request);
  });

  test('TC-JWT-007 third-party-services-api: token 24 ชม. ใช้ได้ / token เก่า 1 ปี, ลายเซ็นผิด, ไม่มี token → 401', async ({ request }) => {
    const login = await request.post('https://api-stg.arincare.com/v1/login', {
      data: { email: process.env.TEST_USERNAME, password: process.env.TEST_PASSWORD },
      headers: { Accept: 'application/json' },
    });
    expect(login.status()).toBe(200);
    const { token } = await login.json();
    const { iat, exp } = decode(token);
    expect(exp - iat, 'token จาก /v1/login ต้องอายุ 86,400 วินาที').toBe(DAY);
    await saveToken('third-party', token, request, THIRD_PARTY_PROBE);

    const call = (auth?: string) =>
      request.get(THIRD_PARTY_PROBE, { headers: auth ? { Authorization: `Bearer ${auth}` } : {} }).then((r) => r.status());

    expect.soft(await call(token), 'A: token ใหม่ 24 ชม. → 200').toBe(200);
    const tampered = token.slice(0, -4) + (token.endsWith('AAAA') ? 'BBBB' : 'AAAA');
    expect.soft(await call(tampered), 'C: ลายเซ็นผิด → 401').toBe(401);
    expect.soft(await call(), 'D: ไม่มี token → 401').toBe(401);

    // B: token อายุ 1 ปีที่ออกก่อนเปลี่ยน (iss api-local) — ผลที่ควรเป็นคือถูกปฏิเสธ
    // 🔴 ณ 2026-10-26 staging ยังตอบ 200 (secret เดียวกับ local + ไม่เช็คอายุ) → เคสนี้ fail จนกว่า dev จะแก้
    const old = process.env.OLD_1Y_JWT;
    if (old) {
      expect(decode(old).exp - decode(old).iat).toBeGreaterThan(DAY);
      expect.soft(await call(old), 'B: token เก่าอายุ 1 ปี (ออกก่อนเปลี่ยน) ต้องถูกปฏิเสธ → 401').toBe(401);
    } else {
      test.info().annotations.push({ type: 'skipped-case', description: 'B: ไม่มี OLD_1Y_JWT ใน .env' });
    }
  });

  // หมดอายุจริง: ใช้ token ที่เก็บไว้เมื่อวาน (JWT_SAVE=1) ยิง endpoint ของระบบนั้น → ต้องได้ 401
  // ส่วน POS Alert สีส้ม "เซสชันหมดอายุ (ครบ 24 ชั่วโมง)" + ข้อมูลการขายไม่หาย ยังตรวจ manual (คู่มือหัวข้อ 3.3)
  test('TC-JWT-005 token ที่เก็บไว้ หมดอายุแล้ว (> 24 ชม.) → API ตอบ 401', async ({ request }) => {
    const saved = readSaved();
    test.skip(Object.keys(saved).length === 0, `ยังไม่มี ${SAVED} — รัน JWT_SAVE=1 ก่อนแล้วรอ 24 ชม.`);
    const now = Date.now() / 1000;
    const notYet = Object.entries(saved).filter(([, s]) => now < s.exp);
    test.skip(notYet.length > 0, `ยังไม่หมดอายุ: ${notYet.map(([k, s]) => `${k} (exp ${new Date(s.exp * 1000).toLocaleString('th-TH')})`).join(', ')}`);

    for (const [system, s] of Object.entries(saved)) {
      const res = await request.get(s.probe ?? API2_PROBE, { headers: { Authorization: `Bearer ${s.token}` } });
      console.log(`${system}: savedAt=${s.savedAt} statusWhenFresh=${s.statusWhenFresh} statusNow=${res.status()}`);
      // ถ้าตอนยังใหม่ api2 ก็ไม่รับ token ระบบนี้อยู่แล้ว 401 วันนี้ไม่ได้พิสูจน์อะไร → บันทึกไว้ ไม่นับเป็นผล
      if (s.statusWhenFresh !== 200) {
        test.info().annotations.push({ type: 'inconclusive', description: `${system}: ตอนยังใหม่ได้ ${s.statusWhenFresh} ไม่ใช่ 200` });
        continue;
      }
      expect.soft(res.status(), `${system}: token หมดอายุต้องได้ 401`).toBe(401);
    }
  });
});
