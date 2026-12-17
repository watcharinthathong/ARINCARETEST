// ============================================================
//  k6 Load Test — Admin Report: Marketplace Dashboard
//  https://admin-stg.arincare.com/reports/marketplace-dashboard
//
//  ✅ Endpoint ยืนยันจริงจาก Network capture (2026-11-06,
//  docs/marketplace-dashboard-perf-discovery/discover-marketplace-dashboard-api.ts)
//  หน้านี้ render ฝั่ง server ล้วน (0 xhr/fetch request) — auth คือ cookie session
//  (laravel_session/XSRF-TOKEN/jwt) ไม่ใช่ Bearer token แบบ endpoint อื่นในโปรเจกต์นี้
//
//  รัน:
//    export ADMIN_COOKIE="$(grep '^ADMIN_COOKIE=' .env | cut -d= -f2- | tr -d \\')"
//    k6 run scripts/perf/k6_marketplace_dashboard.js          # PROFILE=smoke (default)
//    PROFILE=load   k6 run scripts/perf/k6_marketplace_dashboard.js
//    PROFILE=stress k6 run scripts/perf/k6_marketplace_dashboard.js
//    PROFILE=spike  k6 run scripts/perf/k6_marketplace_dashboard.js
//    PROFILE=soak   k6 run scripts/perf/k6_marketplace_dashboard.js
//
//  ⚠️ Cookie หมดอายุได้ — ถ้า error rate พุ่งขึ้นผิดปกติทันที (ไม่ใช่ค่อยๆขึ้นตาม VU) ให้รัน
//  discover-marketplace-dashboard-api.ts ใหม่เพื่อดึง cookie สดก่อน
// ============================================================

import http from 'k6/http';
import { check } from 'k6';
import { Trend, Rate } from 'k6/metrics';

const BASE   = __ENV.ADMIN_BASE_URL || 'https://admin-stg.arincare.com';
const COOKIE = __ENV.ADMIN_COOKIE;
const PROFILE = __ENV.PROFILE || 'smoke';

if (!COOKIE) {
  throw new Error('ยังไม่ได้ตั้ง ADMIN_COOKIE — รัน docs/marketplace-dashboard-perf-discovery/'
    + 'discover-marketplace-dashboard-api.ts ก่อนเพื่อดึง cookie แล้ว export ADMIN_COOKIE จาก .env');
}

// profile scale เดียวกับ scripts/perf/k6_load.js (single-page GET, ไม่ใช่ workload หลาย action แบบ MedEx)
const profiles = {
  smoke:  { executor: 'constant-vus', vus: 1, duration: '30s' },
  load: {
    executor: 'ramping-vus', startVUs: 1,
    stages: [
      { duration: '30s', target: 5  },
      { duration: '2m',  target: 5  },
      { duration: '30s', target: 10 },
      { duration: '2m',  target: 10 },
      { duration: '30s', target: 0  },
    ],
    gracefulRampDown: '30s',
  },
  stress: {
    executor: 'ramping-vus', startVUs: 1,
    stages: [
      { duration: '1m', target: 10  },
      { duration: '1m', target: 25  },
      { duration: '1m', target: 50  },
      { duration: '1m', target: 100 },
      { duration: '1m', target: 0   },
    ],
    gracefulRampDown: '30s',
  },
  spike: {
    executor: 'ramping-vus', startVUs: 1,
    stages: [
      { duration: '10s', target: 1  },
      { duration: '10s', target: 60 },
      { duration: '1m',  target: 60 },
      { duration: '10s', target: 1  },
      { duration: '1m',  target: 1  },
    ],
    gracefulRampDown: '20s',
  },
  soak: { executor: 'constant-vus', vus: 5, duration: '30m' },
};

const ttfb     = new Trend('dashboard_ttfb', true);
const payload  = new Trend('dashboard_payload_bytes');
const failRate = new Rate('dashboard_failed');

export const options = {
  scenarios: { main: profiles[PROFILE] },
  thresholds: {
    'http_req_duration': ['p(95)<3000'],
    'dashboard_failed':  ['rate<0.01'],
    'http_req_failed':   ['rate<0.01'],
  },
  summaryTrendStats: ['avg', 'min', 'med', 'p(90)', 'p(95)', 'p(99)', 'max'],
};

const params = {
  headers: {
    accept: 'text/html,application/xhtml+xml',
    cookie: COOKIE,
    'user-agent': 'k6-perf-test/1.0',
  },
  timeout: '120s',
  tags: { endpoint: 'marketplace-dashboard' },
};

export default function () {
  const res = http.get(`${BASE}/reports/marketplace-dashboard`, params);

  ttfb.add(res.timings.waiting);
  payload.add(res.body ? res.body.length : 0);

  const ok = check(res, {
    'status 200': (r) => r.status === 200,
    'ไม่ถูกเด้งไป /login': (r) => !r.url.includes('/login'),
    'มี title dashboard': (r) => typeof r.body === 'string' && r.body.includes('Marketplace DashBoard'),
  });
  failRate.add(!ok);

  if (!ok) {
    console.error(`FAIL status=${res.status} url=${res.url} dur=${res.timings.duration}ms`);
  }
}

export function handleSummary(data) {
  const m = data.metrics;
  const g = (name, stat) => (m[name] && m[name].values[stat] != null
    ? m[name].values[stat].toFixed(0) : 'n/a');

  const lines = [
    '',
    `Marketplace Dashboard — PROFILE: ${PROFILE}`,
    `total requests : ${g('http_reqs', 'count')}`,
    `throughput     : ${m.http_reqs ? m.http_reqs.values.rate.toFixed(2) : 'n/a'} req/s`,
    `duration       : avg=${g('http_req_duration','avg')}ms  p95=${g('http_req_duration','p(95)')}ms  max=${g('http_req_duration','max')}ms`,
    `ttfb           : avg=${g('dashboard_ttfb','avg')}ms  p95=${g('dashboard_ttfb','p(95)')}ms`,
    `payload        : avg=${(Number(g('dashboard_payload_bytes','avg')) / 1024).toFixed(1)} KB`,
    `error rate     : ${m.dashboard_failed ? (m.dashboard_failed.values.rate * 100).toFixed(2) : 'n/a'}%`,
    '',
  ].join('\n');

  return {
    stdout: lines,
    [`perf-results/k6-marketplace-dashboard-${PROFILE}-summary.json`]: JSON.stringify(data, null, 2),
  };
}
