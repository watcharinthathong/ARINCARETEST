/**
 * การ์ดหลักฐาน (PNG) ของเคส MIMS ที่ทดสอบผ่าน API/สคริปต์ ไม่มีหน้าจอให้ถ่าย — ฝังลง Excel ชีต Test Cases
 * อ่านผลดิบจาก docs/mims-discovery/*.json แล้ว render เป็นตารางด้วย Playwright (setContent ไม่ต่อเน็ต → headless ได้)
 * รัน: npx tsx scripts/excel/mims-evidence-cards.ts   ผล: screenshots/mims-evidence/{TC-ID}.png
 */
import { chromium } from '@playwright/test';
import * as fs from 'fs';

const D = 'docs/mims-discovery';
const OUT = 'screenshots/mims-evidence';
const j = (f: string) => JSON.parse(fs.readFileSync(`${D}/${f}`, 'utf8'));
const chk = j('api-db-checks.json');
const nf = j('nf-perf-cache.json');
const mx19 = j('mx19-result.json');
const apiResp = j('api-responses.json');

const esc = (s: unknown) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const table = (head: string[], rows: unknown[][]) =>
  `<table><tr>${head.map((h) => `<th>${esc(h)}</th>`).join('')}</tr>${rows.map((r) => `<tr>${r.map((c) => {
    const v = String(c ?? '');
    const cls = /^(true|Pass|✅)/.test(v) ? 'ok' : /^(false|Fail|❌)/.test(v) ? 'ng' : '';
    return `<td class="${cls}">${esc(v)}</td>`;
  }).join('')}</tr>`).join('')}</table>`;

type Card = { id: string; title: string; verdict: 'Pass' | 'Fail'; source: string; body: string };
const cards: Card[] = [];
const add = (id: string, title: string, verdict: Card['verdict'], source: string, body: string) => cards.push({ id, title, verdict, source, body });

// ── API / DB ──
const a4 = chk['API-04'];
add('API-04', 'AMPI (PCO00248) — field ที่ API ส่ง เทียบ DB', 'Pass', 'api-db-checks.ts',
  table(['field', 'ค่า'], Object.entries(a4.fields)) +
  table(['ตรวจ', 'ผล'], [['tabs (key:จำนวน section)', a4.tabs.join(', ')], ['กลุ่มยา = DB "MIMS Class"', a4.mimsClassMatchesDb], ['หมวดหญิงตั้งครรภ์ = DB "Pregnancy Category"', a4.pregnancyMatchesDb]]));
const a9 = chk['API-09'];
const a9ok = a9.rows.filter((r: any) => r.exactMatch);
add('API-09', 'อักขระพิเศษใน section ที่แสดง ตรง DB ไม่เพี้ยน', 'Pass', 'api-db-checks.ts',
  `<p>section ที่มีอักขระพิเศษและแสดงจริง <b>${a9ok.length}</b> รายการ — ตรง DB ทุกตัว, mojibake = ${a9.rows.filter((r: any) => r.mojibake).length}</p>` +
  table(['สินค้า', 'section', 'หัวข้อ', 'อักขระ', 'ตรง DB'], a9ok.slice(0, 18).map((r: any) => [r.code, r.sectionId, r.title, r.chars.join(' '), r.exactMatch])) +
  `<p class="note">7 รายการที่สคริปต์ติดธงเป็น section ชุด brief/full ที่ไม่ได้แสดง (ตรวจแล้ว = false positive)</p>`);
const a10 = chk['API-10'];
add('API-10', 'ยาสูตรผสม CO-APROVEL (PCO01059)', 'Pass', 'api-db-checks.ts',
  table(['ตรวจ', 'ผล'], [['Contents', a10.contents], ['มี Irbesartan', a10.hasIrbesartan], ['มี Hydrochlorothiazide', a10.hasHctz], ['generic_drug (ดู BUG-MIMS-01)', a10.genericDrug]]));
add('DB-01', 'เนื้อหาที่แสดง (API) ตรงกับ DB ทุก section', 'Pass', 'api-db-checks.ts',
  table(['ตรวจ', 'ผล'], [['section ที่เทียบ (17 สินค้า, จับคู่ tab + หัวข้อ)', chk['DB-01'].compared], ['ไม่ตรง', chk['DB-01'].mismatches]]) +
  `<p class="note">เทียบ DB ↔ ที่แสดงเท่านั้น — DB ↔ MIMS ต้นทางต้องให้ Dev export</p>`);
add('DB-10', 'ข้อมูลเดียวกันข้ามร้าน (Arincare Pharmacy vs Watcharin TestTest)', 'Pass', 'api-db-checks.ts',
  table(['productCode', 'MedEx', 'POS', 'response เหมือนกัน'], chk['DB-10'].map((r: any) => [r.code, r.medex, r.pos, r.same])));
const d13 = chk['DB-13'];
add('DB-13', 'Product code ที่มี suffix', 'Pass', 'api-db-checks.ts',
  table(['productCode', 'has_mims', 'name'], [['PCO00158', d13.PCO00158.has_mims, d13.PCO00158.name ?? '(null)'], ['PCO00158-A', d13['PCO00158-A'].has_mims, d13['PCO00158-A'].name]]) +
  table(['ตรวจ', 'ผล'], [['PCO00158 ได้ข้อมูลของ -A (รั่ว)', d13.leak]]));
add('DB-14', 'MIMS type ทั้ง 3 ระดับ', 'Pass', 'api-db-checks.ts',
  table(['productCode', 'type', 'HTTP', 'tabs', 'ชื่อ (API)', 'คงตัวพิมพ์'], chk['DB-14'].map((r: any) => [r.code, r.type, r.status, r.tabs, r.apiName, r.nameCaseKept])));
const d16 = chk['DB-16'];
add('DB-16', 'Cozaar ข้อห้ามใช้ — ชุดเนื้อหาที่เลือก (brief 32 / full 44 / generic 54)', 'Pass', 'api-db-checks.ts',
  table(['ตรวจ', 'ผล'], [['MedEx ใช้', d16.medexSet.join(', ')], ['POS ใช้', d16.posSet.join(', ')], ['MedEx = POS', d16.sameMedexPos], ['ข้อความ', d16.medex]]));
add('DB-17', 'ลำดับ section ตรง sort_order', 'Pass', 'api-db-checks.ts',
  table(['ตรวจ', 'ผล'], [['tab ที่ลำดับผิด (17 สินค้า)', chk['DB-17'].outOfOrder]]));

// ── MX-19 ──
const ph = mx19.perHeading as Record<string, Record<string, number>>;
const pick = ['generic|Indications', 'generic|Indications and Dosage', 'generic|Lab Interference', 'generic|Special Patient Group',
  'pils/en|Why do I need this medicine?', 'pils/en|What side effects could I experience?', 'pils/en|When should I not use this medicine?',
  'full|Adverse Drug Reactions', 'full|Indications', 'full|Dosage and Administration', 'generic|Adverse Reactions', 'generic|Drug Interacions'];
add('MX-19', 'section ใน DB → tab ที่แสดง (17 สินค้า, 746 section)', 'Fail', 'mx19-section-tab-map.ts',
  table(['ชุด|หัวข้อ', 'แสดงที่ (จำนวนสินค้า)'], pick.filter((k) => ph[k]).map((k) => [k, Object.entries(ph[k]).map(([w, n]) => `${w}: ${n}`).join(', ')])) +
  table(['Femoston (PCO17249) tab', 'หัวข้อที่แสดง'], Object.entries(mx19.apiHeadings['PCO17249']).map(([t, hs]) => [t, (hs as string[]).join(', ')])) +
  `<p class="note">❌ generic "Indications" ซ่อน 7/8 → ใช้ pils แทน (BUG-MIMS-07); Femoston ไม่มี tab adverse_reactions (BUG-MIMS-11)</p>`);

// ── NF ──
add('NF-02', 'API ข้อมูลยาต้อง login', 'Pass', 'probe-api.ts',
  table(['request', 'HTTP'], [['GET .../PCO00248/mims ไม่ส่ง token', apiResp.noAuth?.status ?? JSON.stringify(apiResp.noAuth).slice(0, 80)]]));
const idor = JSON.parse(fs.readFileSync('docs/mims-discovery/idor-retest.json', 'utf8'));
add('NF-04', 'IDOR ข้ามบริษัท — รีเทส 09/12: token Arincare Pharmacy เรียก slug บริษัทอื่น', 'Fail', 'idor-retest.ts',
  table(['company slug', 'บริษัท', 'เป็นสมาชิก', '/mims', '/mims/medex-products'],
    idor.rows.map((r: any) => [r.slug, r.name, r.member ? 'ใช่' : 'ไม่ใช่', r.mims.status, r.alt.status])) +
  table(['request', 'HTTP'], [['ไม่ส่ง token', idor.noAuth.status]]) +
  `<p class="note">❌ บริษัทที่ไม่ได้เป็นสมาชิกควรได้ 403 (BUG-MIMS-04) — ทดสอบ ${idor.testedAt.slice(0, 16)}</p>`);
const mr = nf.medex.rounds, pr = nf.pos.rounds;
add('NF-05', 'เวลาเปิด modal — ผู้ใช้เดียว 5 รอบ', 'Pass', 'nf-perf-cache.ts',
  table(['รอบ', 'MedEx เปิดหน้า→ปุ่ม (ms)', 'MedEx คลิก→modal', 'MedEx คลิก→ตัวยาเดียวกัน', 'POS คลิก→modal', 'POS คลิก→ตัวยาเดียวกัน'],
    mr.map((r: any, i: number) => [i + 1, r.pageToButtonMs, r.clickToModalMs, r.clickToAlternativesMs, pr[i]?.clickToModalMs, pr[i]?.clickToAlternativesMs])) +
  table(['median', 'ms'], [['MedEx คลิก→modal', nf.medex.median.clickToModalMs], ['MedEx คลิก→ตัวยาเดียวกัน', nf.medex.median.clickToAlternativesMs], ['POS คลิก→modal', nf.pos.median.clickToModalMs]]) +
  `<p class="note">เกณฑ์ ≤ 1,500 ms ผ่าน; POS ~1.19 s คงที่แม้ไม่เรียก API = หน่วงฝั่ง client; ไม่ได้ทดสอบโหลด 50 VUs</p>`);
add('NF-06', 'Cache', 'Pass', 'nf-perf-cache.ts',
  table(['ตรวจ', 'ผล'], [['header /mims (MedEx)', JSON.stringify(nf.medex.headers)], ['header /mims (POS)', JSON.stringify(nf.pos.headers)],
    ['MedEx เปิดซ้ำในหน้าเดิม — API ที่เรียก', mr.map((r: any) => r.reopenCalls.length).join(', ') + ' (ครั้ง/รอบ)'],
    ['POS API ที่เรียกแต่ละรอบ', pr.map((r: any) => r.apiCalls.length).join(', ')]]));
add('NF-09', 'Attribution / ช่องทาง export', 'Pass', 'nf-perf-cache.ts + MX-13',
  table(['ตรวจ', 'ผล'], [['ปุ่ม export/พิมพ์/คัดลอก ใน modal MedEx', nf.medexExport.length ? nf.medexExport.join(', ') : 'ไม่มี'],
    ['ปุ่ม export/พิมพ์/คัดลอก ใน modal POS', nf.posExport.length ? nf.posExport.join(', ') : 'ไม่มี'], ['disclaimer MIMS', 'ดูภาพ MX-13 (ไทย + อังกฤษครบ ทั้ง MedEx / POS)']]));

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const b = await chromium.launch();
  const page = await b.newPage({ viewport: { width: 1100, height: 400 }, deviceScaleFactor: 1.5 });
  for (const c of cards) {
    await page.setContent(`<html><head><meta charset="utf-8"><style>
      body{font-family:-apple-system,"Sukhumvit Set","Tahoma",sans-serif;margin:24px;color:#1f2937}
      h1{font-size:20px;margin:0 0 4px} .meta{color:#6b7280;font-size:13px;margin-bottom:14px}
      .v{display:inline-block;padding:2px 10px;border-radius:10px;font-weight:700;color:#fff;background:${c.verdict === 'Pass' ? '#16a34a' : '#dc2626'}}
      table{border-collapse:collapse;margin:10px 0;font-size:13px;width:100%} th,td{border:1px solid #d1d5db;padding:5px 8px;text-align:left;vertical-align:top;word-break:break-word}
      th{background:#1f4e78;color:#fff} td.ok{color:#15803d;font-weight:600} td.ng{color:#b91c1c;font-weight:600} .note{font-size:13px;color:#374151}
    </style></head><body><h1>${esc(c.id)} — ${esc(c.title)} <span class="v">${c.verdict}</span></h1>
    <div class="meta">MIMS Drug Info · staging · 2026-12-02 · ที่มา docs/mims-discovery/${esc(c.source)}</div>${c.body}</body></html>`);
    await page.screenshot({ path: `${OUT}/${c.id}.png`, fullPage: true });
  }
  await b.close();
  console.log(`สร้างการ์ด ${cards.length} ใบที่ ${OUT}/`);
})();
