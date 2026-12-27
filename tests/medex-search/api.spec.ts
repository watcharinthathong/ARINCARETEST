import { test, expect } from '@playwright/test';
import { API2, MINI, suggest, overlap, userToken } from './api.js';

/**
 * MedEx Multilingual Search — เคส API อ่านอย่างเดียว (auto-suggest, input ผิดปกติ, ความเร็ว, สิทธิ์)
 * รัน: HEADLESS=true npx playwright test tests/medex-search/api.spec.ts --project=chromium
 */
test.describe('MedEx Search · API auto-suggest', () => {
  test('TC-MXS-002 ทิฟฟี่ → TIFFY', async ({ request }) => {
    const r = await suggest(request, 'ทิฟฟี่');
    expect(r.names).toEqual(expect.arrayContaining(['TIFFY DEY SYRUP 60 ML', "TIFFY DEY TABLETS 4'S"]));
  });

  test('TC-MXS-003 พาราเซตามอล / อะเซตามิโนเฟน ≈ paracetamol', async ({ request }) => {
    const en = await suggest(request, 'paracetamol');
    const para = /PARACETAMOL|TYLENOL|CEMOL|SARA|CAPMOL|AMPOL|PARA/i; // ชื่อการค้าของ paracetamol
    for (const q of ['พาราเซตามอล', 'อะเซตามิโนเฟน']) {
      const th = await suggest(request, q);
      expect.soft(th.names.slice(0, 5).every((n) => para.test(n)), `${q}: ${th.names}`).toBe(true);
      expect.soft(overlap(th.ids, en.ids), q).toBeGreaterThanOrEqual(0.3);
    }
  });

  test('TC-MXS-004 ไอบูโพรเฟน / ไอบู ≈ ibuprofen', async ({ request }) => {
    const en = await suggest(request, 'ibuprofen');
    expect(en.ids.length).toBeGreaterThan(0);
    for (const q of ['ไอบูโพรเฟน', 'ไอบู']) {
      const th = await suggest(request, q);
      expect.soft(overlap(th.ids, en.ids), `${q}: ${th.names}`).toBeGreaterThanOrEqual(0.8);
    }
  });

  test('TC-MXS-005 consumer_terms: ลาเวนเดอร์ การบูร พิมเสน', async ({ request }) => {
    expect.soft((await suggest(request, 'ลาเวนเดอร์')).names.join()).toMatch(/LAVENDER/);
    expect.soft((await suggest(request, 'การบูร')).names.length).toBeGreaterThan(0);
    expect.soft((await suggest(request, 'พิมเสน')).names).toContain('PEPPERMINT FIELD INHALER 2 ML');
  });

  test('TC-MXS-006 คำบรรยายอาการ ไม่มีสินค้าไม่เกี่ยวข้องใน 5 อันดับแรก', async ({ request }) => {
    const junk = /FOAM|CREAM|SOAP|LOTION|BABYFACE|SHAMPOO|ซักผ้า/i;
    for (const q of ['ยาลดไข้', 'ยาแก้ปวด', 'ยาแก้แพ้ไม่ง่วง']) {
      const top = (await suggest(request, q)).names.slice(0, 5);
      expect.soft(top.length, q).toBeGreaterThan(0);
      expect.soft(top.filter((n) => junk.test(n)), `${q} (OI-5)`).toEqual([]);
    }
  });

  test('TC-MXS-007 มิ้นท์ ≈ มินต์, เปปเปอร์มิ้นท์', async ({ request }) => {
    const [a, b] = [await suggest(request, 'มิ้นท์'), await suggest(request, 'มินต์')];
    expect.soft(a.names.every((n) => /MINT/i.test(n)), `${a.names}`).toBe(true);
    expect.soft(overlap(a.ids, b.ids)).toBeGreaterThanOrEqual(0.5);
    expect.soft((await suggest(request, 'เปปเปอร์มิ้นท์')).names).toContain('PEPPERMINT FIELD INHALER 2 ML');
  });

  test('TC-MXS-008 dosage_forms: ยาน้ำ → syrup/suspension, แคปซูล → capsule', async ({ request }) => {
    const syr = (await suggest(request, 'ยาน้ำ')).names.slice(0, 5);
    expect.soft(syr.filter((n) => /SYR|SUSP|ML|CC/i.test(n)).length, `${syr}`).toBeGreaterThanOrEqual(3);
    const cap = (await suggest(request, 'แคปซูล')).names.slice(0, 5);
    expect.soft(cap.filter((n) => /CAP/i.test(n)).length, `${cap}`).toBeGreaterThanOrEqual(3);
  });

  test('TC-MXS-009 พารา: prefix ชื่อย่อไทย + ไฮไลต์', async ({ request }) => {
    const r = await suggest(request, 'พารา');
    expect(r.items.length).toBeGreaterThan(0);
    const thai = r.items.filter((i) => i.search_match?.field === 'product_shortname');
    expect(thai.length).toBeGreaterThan(0);
    for (const i of thai) {
      const hl = i.search_match!.segments.filter((s) => s.highlight).map((s) => s.text);
      expect.soft(hl, i.name).toEqual(['พารา']);
      expect.soft(i.search_match!.segments.map((s) => s.text).join(''), i.name).toBe(i.search_match!.text);
    }
  });

  test('TC-MXS-010 สะกดผิด 1 ตัว ไม่คืนสินค้ามั่ว (Thai Vowel-Preserving Guard)', async ({ request }) => {
    for (const q of ['พาราเซตมอล', 'พาราเซตตามอล']) {
      const r = await suggest(request, q);
      expect.soft(r.status, q).toBe(200);
      expect.soft(r.names, `${q} — by design ต้องได้ 0 (Dev 25/12)`).toEqual([]);
    }
  });

  test('TC-MXS-011 พารา 500 → paracetamol 500', async ({ request }) => {
    const r = await suggest(request, 'พารา 500');
    expect(r.names.length).toBeGreaterThan(0);
    expect(r.names.every((n) => /500/.test(n)), `${r.names}`).toBe(true);
  });

  test('TC-MXS-012 อังกฤษไม่สนตัวพิมพ์ + รหัสสินค้า', async ({ request }) => {
    const base = (await suggest(request, 'paracetamol')).ids.sort();
    for (const q of ['PARACETAMOL', 'Paracetamol']) expect.soft((await suggest(request, q)).ids.sort(), q).toEqual(base);
    expect((await suggest(request, 'bilaxten')).names.join()).toMatch(/BILAXTEN/);
    expect((await suggest(request, 'PCO01877')).items[0]?.reference_code).toBe('PCO01877');
  });
});

test.describe('MedEx Search · input ผิดปกติ', () => {
  test('TC-MXS-038 อักขระพิเศษ/สคริปต์ ไม่ 500', async ({ request }) => {
    for (const q of ["'; drop", '<script>alert(1)</script>', '%', '\\', '"']) {
      expect.soft((await suggest(request, q)).status, q).toBe(200);
    }
  });

  test('TC-MXS-039 emoji / คำไทยยาว 300 ตัว', async ({ request }) => {
    for (const q of ['😀', 'พาราเซตามอล'.repeat(28)]) {
      const r = await suggest(request, q);
      expect.soft(r.status, q.slice(0, 20)).toBe(200);
      expect.soft(r.ms, q.slice(0, 20)).toBeLessThan(3000);
    }
  });

  test('TC-MXS-040 q ว่าง / ช่องว่างล้วน ไม่คืนสินค้า', async ({ request }) => {
    for (const q of ['', '   ']) expect.soft((await suggest(request, q)).items.length, `"${q}" (OI-4)`).toBe(0);
  });

  test('TC-MXS-041 trim ช่องว่างหน้า-หลัง', async ({ request }) => {
    for (const [raw, q] of [['พารา   ', 'พารา'], ['  ไบแล็ก', 'ไบแล็ก']]) {
      expect.soft((await suggest(request, raw)).ids.sort(), raw).toEqual((await suggest(request, q)).ids.sort());
    }
  });

  test('TC-MXS-042 เลขไทย ๕๐๐ ≈ 500', async ({ request }) => {
    const th = await suggest(request, '๕๐๐');
    expect(th.ids.length).toBeGreaterThan(0);
    expect(th.names.every((n) => /500/.test(n)), `${th.names}`).toBe(true); // ผลของ "500" มีหลายร้อยตัว ลำดับต่างกันได้
  });
});

test.describe('MedEx Search · non-functional', () => {
  const WORDS = ['ไบแล็ก', 'ทิฟฟี่', 'พารา', 'พาราเซตามอล', 'อะเซตามิโนเฟน', 'ยาลดไข้', 'ยาแก้ปวด', 'ไอบู', 'ไอบูโพรเฟน', 'ลาเวนเดอร์',
    'มิ้นท์', 'มินต์', 'การบูร', 'พิมเสน', 'ยาแก้แพ้ไม่ง่วง', 'ยาน้ำ', 'แคปซูล', 'paracetamol', 'bilaxten', 'tiffy'];

  // 045 ก่อน 044: ยิง 100 ครั้งแล้วโดน rate limit ต่อผู้ใช้ (429) ~1 นาที
  test('TC-MXS-045 พร้อมกัน 20 request', async ({ request }) => {
    test.setTimeout(180_000);
    await userToken(request);
    await new Promise((r) => setTimeout(r, 61_000)); // ให้พ้น rate limit ต่อผู้ใช้ (~60/นาที) จากเคสก่อนหน้า
    const rs = await Promise.all(WORDS.map((q) => suggest(request, q)));
    expect(rs.map((r, i) => `${WORDS[i]}:${r.status}`).filter((x) => !x.endsWith(':200'))).toEqual([]);
  });

  test('TC-MXS-044 p95 < 500 ms', async ({ request }) => {
    test.setTimeout(300_000);
    await userToken(request);
    const ms: number[] = [];
    for (const q of WORDS) for (let i = 0; i < 5; i++) ms.push((await suggest(request, q)).ms);
    ms.sort((a, b) => a - b);
    const p95 = ms[Math.floor(ms.length * 0.95) - 1];
    test.info().annotations.push({ type: 'p95', description: `${p95} ms (median ${ms[ms.length >> 1]} ms, max ${ms.at(-1)} ms, n=${ms.length})` });
    expect(p95).toBeLessThan(500);
  });

  test('TC-MXS-048 internal API ต้องมี X-Internal-Api-Key', async ({ request }) => {
    const url = `${MINI}/internal/search/medex/suggest`;
    expect.soft((await request.get(url, { params: { q: 'ทิฟฟี่', limit: 3 } })).status()).toBe(401);
    expect.soft((await request.get(url, { params: { q: 'ทิฟฟี่' }, headers: { 'X-Internal-Api-Key': 'wrong' } })).status()).toBe(401);
    expect.soft((await request.post(`${MINI}/internal/search/medex/synonyms/reload`)).status()).toBe(401);
  });

  test('TC-MXS-049 token ผู้ใช้ร้านเรียก admin API คำพ้องไม่ได้', async ({ request }) => {
    const headers = { authorization: `Bearer ${await userToken(request)}`, accept: 'application/json' };
    expect.soft([401, 403], 'GET').toContain((await request.get(`${API2}/api/admin/search-synonyms`, { headers })).status());
    // body ว่างโดยตั้งใจ — ถ้าสิทธิ์หลุดจะได้ 422 ไม่ใช่สร้างแถวจริง
    expect.soft([401, 403], 'POST').toContain((await request.post(`${API2}/api/admin/search-synonyms`, { headers, data: {} })).status());
    expect.soft([401, 403], 'reload').toContain((await request.post(`${API2}/api/admin/search-synonyms/reload`, { headers })).status());
  });

  test('TC-MXS-051 ไม่ login เรียก auto-suggest ไม่ได้', async ({ request }) => {
    expect((await suggest(request, 'ไบแล็ก', false)).status).toBe(401);
  });
});
