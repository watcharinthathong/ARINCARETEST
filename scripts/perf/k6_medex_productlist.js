// ============================================================
//  k6 Load/Stress/Spike/Soak — MedEx (ARINCARE SHOP) หน้ารายการสินค้า
//  อ้างอิง: docs/test-cases/Arincare_MedEx_ProductListing_PerfFunctionalUI_TestPlan.md
//           หัวข้อ 4 (PF-08 – PF-14) + 7.1 (k6 script ตั้งต้น)
//
//  ✅ Endpoint ยืนยันจริงจาก Network capture (2026-10-15, docs/medex-productlist-perf-discovery/
//  discover-product-api.ts) — ไม่ใช่ค่าเดาแล้ว แต่ catalog_id/unit_id ที่ hardcode ไว้ (SKU/UNIT_ID
//  default ด้านล่าง) ผูกกับสินค้า "ACCIN-BP 5G." ของบัญชีทดสอบนี้เท่านั้น เปลี่ยนตาม SKU จริงที่จะยิงโหลด
//  ⚠️ listing endpoint ที่จับได้คือ "shops" (หน้าแรกตอนโหลด, company_per_page=3/catalog_per_page=6) —
//  ยังไม่เคยจับ endpoint ของการสลับ Tab "สินค้าปักตะกร้า"/"โปรโมชั่น" โดยเฉพาะ (ต้อง discovery เพิ่ม
//  ถ้าต้องการแยก metric ต่อ Tab จริงตาม PF-02/PF-06) — ตอนนี้ workload ใช้ shops + recommend-products
//  (= Tab Nicha AI) เท่านั้น
//
//  ติดตั้ง k6:  brew install k6   (macOS) — https://k6.io/docs/get-started/installation/
//
//  รัน:
//    export ARIN_TOKEN='eyJ0eXAi...'        # Bearer token จริง (หมดอายุตาม exp ใน JWT — เช็คก่อนรันยาว)
//    export COMPANY_ID='lbeIdC5mld'          # company slug ของบัญชีทดสอบที่ login จริง (ไม่ใช่ตัวเลข)
//    export SKU='2564'                       # catalog_id สำหรับ Add-to-cart / PF-12/13
//    export UNIT_ID='46'                     # unit_id ของ SKU นั้น (ดูจาก response ของ product-lists/shops)
//
//    PROFILE=baseline    k6 run scripts/perf/k6_medex_productlist.js   # PF-08  100 VUs / 5m ramp / 15m hold
//    PROFILE=load        k6 run scripts/perf/k6_medex_productlist.js   # PF-09  500 VUs / 10m ramp / 30m hold
//    PROFILE=stress      k6 run scripts/perf/k6_medex_productlist.js   # PF-10  500→1,500 VUs ทีละ 250 ทุก 5m
//    PROFILE=spike       k6 run scripts/perf/k6_medex_productlist.js   # PF-11  50→1,000 VUs ใน 30s, hold 5m, กลับ 50
//    PROFILE=concurrency k6 run scripts/perf/k6_medex_productlist.js   # PF-12/13  500 VUs ยิง Add-to-cart SKU เดียวกันพร้อมกัน
//    PROFILE=soak        k6 run scripts/perf/k6_medex_productlist.js   # PF-14  300 VUs คงที่ 4 ชั่วโมง
//
//    k6 run --out json=raw.json scripts/perf/k6_medex_productlist.js  # เก็บผลดิบ
// ============================================================

import http from 'k6/http';
import { check, sleep, group } from 'k6';
import { Rate } from 'k6/metrics';

// ---------- CONFIG ----------
// ⚠️ host แยกกันจริง: product listing อยู่บน api2-stg, ส่วน Add-to-cart (arinlink/cart) อยู่บน api-stg
const PRODUCTS_HOST = __ENV.PRODUCTS_HOST || 'https://api2-stg.arincare.com';
const CART_HOST      = __ENV.CART_HOST || 'https://api-stg.arincare.com';
const TOKEN     = __ENV.ARIN_TOKEN;
const COMPANY_ID = __ENV.COMPANY_ID || 'lbeIdC5mld';
const SKU        = __ENV.SKU || '2564';
const UNIT_ID     = __ENV.UNIT_ID || '46';
const UNIT_NAME   = __ENV.UNIT_NAME || 'หลอด';
const PRICE       = Number(__ENV.PRICE || '210');
const PROFILE  = __ENV.PROFILE || 'baseline';

if (!TOKEN) {
  throw new Error('ยังไม่ได้ตั้ง ARIN_TOKEN — export ARIN_TOKEN="eyJ..." ก่อนรัน (ดึงค่าจริงได้จาก '
    + 'docs/medex-productlist-perf-discovery/discover-product-api.ts)');
}

// ---------- PROFILES — ตรงกับ Load profile ในตาราง Scenario A ของ Test Plan ----------
const profiles = {
  baseline: { // PF-08
    executor: 'ramping-vus', startVUs: 0,
    stages: [{ duration: '5m', target: 100 }, { duration: '15m', target: 100 }, { duration: '2m', target: 0 }],
    gracefulRampDown: '30s',
    exec: 'browseAndMaybeAddToCart',
  },
  load: { // PF-09
    executor: 'ramping-vus', startVUs: 0,
    stages: [{ duration: '10m', target: 500 }, { duration: '30m', target: 500 }, { duration: '5m', target: 0 }],
    gracefulRampDown: '30s',
    exec: 'browseAndMaybeAddToCart',
  },
  stress: { // PF-10 — ไต่ทีละ 250 ทุก 5 นาทีจาก 500 ถึง 1,500 หรือจนพัง
    executor: 'ramping-vus', startVUs: 0,
    stages: [
      { duration: '5m', target: 500 },
      { duration: '5m', target: 750 },
      { duration: '5m', target: 1000 },
      { duration: '5m', target: 1250 },
      { duration: '5m', target: 1500 },
      { duration: '5m', target: 0 },
    ],
    gracefulRampDown: '30s',
    exec: 'browseAndMaybeAddToCart',
  },
  spike: { // PF-11
    executor: 'ramping-vus', startVUs: 50,
    stages: [
      { duration: '30s', target: 1000 },
      { duration: '5m', target: 1000 },
      { duration: '30s', target: 50 },
      { duration: '2m', target: 50 }, // เผื่อเวลาสังเกตการฟื้นตัวหลังลดโหลด
    ],
    gracefulRampDown: '20s',
    exec: 'browseAndMaybeAddToCart',
  },
  concurrency: { // PF-12/PF-13 — ทุก VU ยิง Add-to-cart SKU เดียวกันพร้อมกัน + วัดผลกระทบ API รายการสินค้าคู่กัน
    executor: 'ramping-vus', startVUs: 0,
    stages: [{ duration: '1m', target: 500 }, { duration: '3m', target: 500 }, { duration: '30s', target: 0 }],
    gracefulRampDown: '30s',
    exec: 'concurrentAddToCartSameSku',
  },
  soak: { // PF-14
    executor: 'constant-vus', vus: 300, duration: '4h',
    exec: 'browseAndMaybeAddToCart',
  },
  // สำหรับเช็ค endpoint/token ก่อนรันโหลดจริง — ⚠️ ห้ามใช้ `k6 run --vus N --iterations N` แทน PROFILE เพราะ
  // flag นั้น override ทั้ง scenarios object ทิ้งไปเลย (รวม exec ของ concurrency ด้วย) ยิง exec: default
  // (browseAndMaybeAddToCart) เสมอไม่ว่าตั้ง PROFILE อะไรไว้ — ใช้ PROFILE=smoke-* ด้านล่างแทนเพื่อ exercise
  // exec function ที่ถูกต้องจริงๆ
  'smoke-browse': {
    executor: 'shared-iterations', vus: 2, iterations: 4, maxDuration: '1m',
    exec: 'browseAndMaybeAddToCart',
  },
  'smoke-concurrency': {
    executor: 'shared-iterations', vus: 2, iterations: 4, maxDuration: '1m',
    exec: 'concurrentAddToCartSameSku',
  },
};

// ---------- CUSTOM METRICS ----------
const productsFailRate = new Rate('products_failed');
const cartFailRate      = new Rate('cart_failed');

// stress/soak มีไว้หา breaking point หรือ degradation ตามเวลา — ไม่ fail build ด้วย threshold ตายตัว
// baseline/load/spike/concurrency คือสภาวะทำงานปกติ ต้องผ่าน KPI จริง (ตารางหัวข้อ 3 ของ Test Plan)
const STRICT_PROFILES = ['baseline', 'load', 'spike', 'concurrency'];

export const options = {
  scenarios: { main: profiles[PROFILE] },
  thresholds: STRICT_PROFILES.includes(PROFILE) ? {
    'http_req_duration{api:products}': ['p(95)<800'],  // KPI หัวข้อ 3: API รายการสินค้า p95
    'http_req_duration{api:cart}':     ['p(95)<1000'], // KPI หัวข้อ 3: API Add-to-cart p95
    'http_req_failed':                 ['rate<0.01'],  // ยอมรับได้ตาม KPI (< 1%) — เป้าหมายจริงคือ < 0.1%
    'products_failed':                 ['rate<0.01'],
    'cart_failed':                     ['rate<0.01'],
  } : {
    'http_req_failed': ['rate<0.30'], // stress/soak: ปล่อยให้พังได้ตามจุดประสงค์ แค่กันไม่ให้ค่า error หลุดจอ
  },
  summaryTrendStats: ['avg', 'min', 'med', 'p(90)', 'p(95)', 'p(99)', 'max'],
};

const headers = () => ({
  Authorization: `Bearer ${TOKEN}`,
  'Content-Type': 'application/json',
});

function shopsUrl() {
  return `${PRODUCTS_HOST}/api/medex/companies/${COMPANY_ID}/product-lists/shops`
    + `?q=&company_page=1&company_per_page=3&catalog_per_page=6&importer_id=`;
}

function recommendUrl() {
  return `${PRODUCTS_HOST}/api/medex/companies/${COMPANY_ID}/recommend-products?limit=6&current_tab=recommend`;
}

function cartUrl() {
  return `${CART_HOST}/v3/companies/${COMPANY_ID}/arinlink/cart`;
}

function cartPayload() {
  return JSON.stringify({
    catalog_id: Number(SKU),
    quantity: 1,
    unit_id: Number(UNIT_ID),
    unit_name: UNIT_NAME,
    price: PRICE,
    quantity_of_smallest_unit: 1,
    normalPrice: PRICE,
    quantity_limited: null,
    is_quantity_limited_of_units: false,
    promotions: [],
  });
}

// ---------- WORKLOAD: ดูรายการสินค้า/Tab Nicha AI 60% · ค้นหา 10% · Add-to-cart 15% ----------
// (ยังไม่มี endpoint ยืนยันของ Tab "สินค้าปักตะกร้า"/"โปรโมชั่น"/หมวดหมู่ แยกต่างหาก — ดูหมายเหตุหัวไฟล์)
export function browseAndMaybeAddToCart() {
  group('browse (shops listing)', () => {
    const res = http.get(shopsUrl(), { headers: headers(), tags: { api: 'products' } });
    const ok = check(res, { 'shops 200': (r) => r.status === 200 });
    productsFailRate.add(!ok);
  });

  const roll = Math.random();
  if (roll < 0.25) {
    group('nicha-ai recommend tab', () => {
      const res = http.get(recommendUrl(), { headers: headers(), tags: { api: 'products' } });
      const ok = check(res, { 'recommend 200': (r) => r.status === 200 });
      productsFailRate.add(!ok);
    });
  } else if (roll < 0.40) {
    group('add to cart', () => {
      const res = http.post(cartUrl(), cartPayload(), { headers: headers(), tags: { api: 'cart' } });
      const ok = check(res, { 'cart 2xx': (r) => r.status >= 200 && r.status < 300 });
      cartFailRate.add(!ok);
    });
  }

  sleep(Math.random() * 3 + 2); // think time 2–5s ตาม Workload model ของ Test Plan
}

// ---------- PF-12/PF-13: ทุก VU ยิง Add-to-cart SKU เดียวกันพร้อมกัน + วัด API รายการสินค้าคู่กัน ----------
export function concurrentAddToCartSameSku() {
  group('concurrent add to cart (same SKU)', () => {
    const res = http.post(cartUrl(), cartPayload(), { headers: headers(), tags: { api: 'cart' } });
    const ok = check(res, {
      'cart 2xx (no deadlock/500)': (r) => r.status >= 200 && r.status < 300,
    });
    cartFailRate.add(!ok);
  });

  group('products API under concurrent write load', () => {
    const res = http.get(shopsUrl(), { headers: headers(), tags: { api: 'products' } });
    const ok = check(res, { 'shops 200': (r) => r.status === 200 });
    productsFailRate.add(!ok);
  });

  sleep(1);
}

export default browseAndMaybeAddToCart;

export function handleSummary(data) {
  const m = data.metrics;
  const g = (name, stat) => (m[name] && m[name].values[stat] != null
    ? m[name].values[stat].toFixed(0) : 'n/a');

  const lines = [
    '',
    `MedEx ProductListing — PROFILE: ${PROFILE}`,
    `total requests : ${g('http_reqs', 'count')}`,
    `throughput     : ${m.http_reqs ? m.http_reqs.values.rate.toFixed(2) : 'n/a'} req/s`,
    `products p95   : ${g('http_req_duration{api:products}', 'p(95)')}ms (KPI เป้าหมาย ≤ 800ms)`,
    `cart p95       : ${g('http_req_duration{api:cart}', 'p(95)')}ms (KPI เป้าหมาย ≤ 1000ms)`,
    `error rate     : ${m.http_req_failed ? (m.http_req_failed.values.rate * 100).toFixed(2) : 'n/a'}%`,
    '',
  ].join('\n');

  return {
    stdout: lines,
    [`perf-results/k6-medex-productlist-${PROFILE}-summary.json`]: JSON.stringify(data, null, 2),
  };
}
