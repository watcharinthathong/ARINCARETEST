import type { APIRequestContext } from '@playwright/test';

/** MedEx Multilingual Search (ClickUp 14ynekymh9f) — helper เรียก auto-suggest ของร้าน Watcharin TestTest 1469 */
export const API = 'https://api-stg.arincare.com';
export const API2 = 'https://api2-stg.arincare.com'; // web-api-v2 (admin API คำพ้อง)
export const MINI = 'https://mini-api-stg.arincare.com'; // api-service (internal)
const SLUG = 'Rms1aiDKlL'; // companies.id 1469

export type Item = {
  product_id: number;
  reference_code: string;
  name: string;
  short_name?: string;
  search_match?: { field: string; text: string; segments: { text: string; highlight: boolean }[] };
};

let token: string | undefined;
export async function userToken(req: APIRequestContext) {
  if (!token) {
    const r = await req.post(`${API}/v1/login`, { data: { email: process.env.TEST_USERNAME, password: process.env.TEST_PASSWORD } });
    token = (await r.json()).token;
  }
  return token!;
}

export async function suggest(req: APIRequestContext, q: string, auth = true) {
  const headers: Record<string, string> = { accept: 'application/json' };
  if (auth) headers.authorization = `Bearer ${await userToken(req)}`;
  const t = Date.now();
  const r = await req.get(`${API}/v3/companies/${SLUG}/arinlink/catalog/auto-suggest`, { params: { q }, headers });
  const ms = Date.now() - t;
  const items: Item[] = r.ok() ? (await r.json()).data ?? [] : [];
  return { status: r.status(), ms, items, names: items.map((i) => i.name), ids: items.map((i) => i.product_id) };
}

/** สัดส่วน id ของ a ที่อยู่ใน b */
export const overlap = (a: number[], b: number[]) => (a.length ? a.filter((x) => b.includes(x)).length / a.length : 0);
