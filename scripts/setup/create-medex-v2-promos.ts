import 'dotenv/config';
// สร้างโปร QA-MXV2-PR-* บน "บริษัททดสอบการซื้อสินค้า B (MKPv2)" (1354 / FcHqAvszFm) สำหรับ medex-v2.toml โมดูล 24–26
// payload เดียวกับที่ UI link-stg ส่ง (ดู scripts/setup/create-crossday-promos.ts) — ข้ามโค้ดที่มีอยู่แล้ว
//   npx tsx scripts/setup/create-medex-v2-promos.ts [--dry]
// cleanup: ปิดใช้งาน/ลบใน link-stg → รายการโปรโมชั่น (ค้น QA-MXV2-PR)
const API = 'https://api-stg.arincare.com';
const CO = 'FcHqAvszFm';
const FROM = '2026-12-24';
const TO = '2027-01-31';

// [catalog_id, product_id, unit_id, name] — จาก link_catalogs/link_catalog_prices (24/12/2026)
const P = {
  STERON: [1220, 305348, 37, "STERON 5 MG TABLETS 10'S"],
  PROP: [1222, 305350, 37, 'PROPRANOLOL GPO 10 MG TABLETS'],
  CEE: [1223, 305351, 16, "CEE-500 SWEETLETS 10'S"],
  GOLDEN: [1221, 305349, 37, 'GOLDEN CUP BRAND INHALANT'],
  VITC: [2472, 5464, 15, 'VITAMIN C PINEAPPLE (PATAR)'],
  TIFFY: [1219, 305347, 4, 'TIFFY DEY SYRUP 60 ML'],
  ASMA: [2804, 336, 37, "ASMASOLONE 10'S."],
  ASPI: [2806, 338, 37, "ASPILETS 81MG. 10'S"],
  CAR1: [3332, 864, 37, "CARDURA 1MG.10'S."],
  CAR2: [3333, 865, 37, "CARDURA 2MG.10'S."],
  CAR4: [3334, 866, 37, "CARDURA 4MG.10'S."],
  CARXL: [3335, 867, 37, "CARDURA-XL 4MG.10'S."],
} as const;
type K = keyof typeof P;
const ref = (k: K) => ({ catalog_id: P[k][0], product_id: P[k][1], unit_id: P[k][2] });
const gift = (k: K, amount = 1) => ({ ...ref(k), product_name: P[k][3], amount: String(amount), state: 'create' });
const general = (code: string, name: string, listId: number, slug: string, active = true, withCoupon = true) =>
  ({ promotion_name: `${code} ${name}`, promotion_code: code, from_date: FROM, to_date: TO, active, is_apply_with_rebate_coupon: withCoupon, note: name, slug, promotions_list_id: listId, max_amount: '' });
const prodDisc = (k: K, orderType: 'product_amount' | 'product_value', orderValue: number, type: 'baht' | 'percentage', value: number, max = 10000) =>
  ({ ...ref(k), order_type: orderType, order_value: String(orderValue), discount_type: type, discount_value: value, max_amount: max });

const promos = [
  { general: general('QA-MXV2-PR-ORDB', 'ลดท้ายบิล 100 บาท ขั้นต่ำ 1,000', 1, 'ORDER_PROMO_DISCOUNT'), description: { min_amount: 1000, max_amount: 100, discount_type: 'baht', discount_value: 100 } },
  // ⚠️ API สร้างไม่สน active:false (ได้ active=1) — ปิดต่อด้วย PUT /promotions/:id/update หรือ UI แก้ไข → เอาติ๊ก "เปิดใช้งานโปรโมชั่น" ออก
  // ปิดไว้ — เปิดเฉพาะตอนเทส TC-249/260 (ไม่ให้ซ้อนกับ ORDB ในเคสอื่น)
  { general: general('QA-MXV2-PR-ORDP', 'ลดท้ายบิล 10% สูงสุด 200 ขั้นต่ำ 1,000', 1, 'ORDER_PROMO_DISCOUNT', false), description: { min_amount: 1000, max_amount: 200, discount_type: 'percentage', discount_value: 10 } },
  { general: general('QA-MXV2-PR-AMTB', 'STERON ครบ 3 ลด 20 บาท', 3, 'PRODUCT_PROMO_DISCOUNT'), description: prodDisc('STERON', 'product_amount', 3, 'baht', 20) },
  { general: general('QA-MXV2-PR-AMTP', 'PROPRANOLOL ครบ 3 ลด 5%', 3, 'PRODUCT_PROMO_DISCOUNT'), description: prodDisc('PROP', 'product_amount', 3, 'percentage', 5) },
  { general: general('QA-MXV2-PR-VALB', 'CEE-500 ครบ 1,000 ลด 50 บาท', 3, 'PRODUCT_PROMO_DISCOUNT'), description: prodDisc('CEE', 'product_value', 1000, 'baht', 50) },
  // ใช้ร่วมคูปองไม่ได้ (is_apply_with_rebate_coupon=false)
  { general: general('QA-MXV2-PR-VALP', 'GOLDEN CUP ครบ 1,000 ลด 7% สูงสุด 100 (ห้ามใช้ร่วมคูปอง)', 3, 'PRODUCT_PROMO_DISCOUNT', true, false), description: prodDisc('GOLDEN', 'product_value', 1000, 'percentage', 7, 100) },
  { general: general('QA-MXV2-PR-GORD', 'ครบ 2,000 แถม ASMASOLONE 1', 2, 'ORDER_PROMO_FREE_ITEMS'), description: { min_amount: 2000, is_step_tier: false, items: [gift('ASMA')] } },
  { general: general('QA-MXV2-PR-GITEM', 'VITAMIN C ครบ 3 แถม ASPILETS 1', 4, 'PRODUCT_PROMO_FREE_ITEMS'), description: { ...ref('VITC'), amount: 3, is_step_tier: false, items: [gift('ASPI')] } },
  { general: general('QA-MXV2-PR-GSTEP', 'TIFFY SYRUP ทุก 2 แถม CARDURA 1MG 1 (ทวีคูณ)', 4, 'PRODUCT_PROMO_FREE_ITEMS'), description: { ...ref('TIFFY'), amount: 2, is_step_tier: true, items: [gift('CAR1')] } },
  {
    general: general('QA-MXV2-PR-MIX', 'คละ CARDURA (2MG บังคับ) ครบ 300 แถม CARDURA 1MG 1', 5, 'PRODUCT_COMBINATION_PROMO_FREE_ITEMS'),
    description: {
      min_amount: 300, is_step_tier: false,
      condition_products: (['CAR2', 'CAR4', 'CARXL'] as K[]).map((k, i) => ({ catalog_id: P[k][0], product_id: P[k][1], product_name: P[k][3], unit_id: null, is_mandatory: i === 0, state: 'create' })),
      items: [gift('CAR1')],
    },
  },
];

(async () => {
  const login = await (await fetch(`${API}/v1/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: process.env.ARINLINK_EMAIL, password: process.env.ARINLINK_PASSWORD }) })).json();
  const token = login.token ?? login.data?.token ?? login.access_token ?? login.data?.access_token;
  if (!token) throw new Error('login failed');
  const h = { authorization: `Bearer ${token}`, 'content-type': 'application/json' };
  const list = await (await fetch(`${API}/v3/companies/${CO}/arinlink/promotions?status=&page=1&limit=300`, { headers: h })).json().catch(() => null);
  const existing = new Set<string>((list?.data ?? list?.results?.data ?? []).map((p: any) => p.promotion_code));
  for (const p of promos) {
    const code = p.general.promotion_code;
    if (existing.has(code)) { console.log(code, 'มีอยู่แล้ว ข้าม'); continue; }
    if (process.argv[2] === '--dry') { console.log('DRY', code, JSON.stringify(p.description)); continue; }
    const r = await fetch(`${API}/v3/companies/${CO}/arinlink/promotions`, { method: 'POST', headers: h, body: JSON.stringify(p) });
    console.log(code, r.status, (await r.text()).slice(0, 160));
  }
})();
