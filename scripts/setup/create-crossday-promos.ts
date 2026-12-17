import 'dotenv/config';
// สร้างโปร QA-XD-* ที่เหลือผ่าน API (payload เดียวกับที่ UI link-stg ส่ง — ดัก 2026-11-18 ดู docs/po-crossday-setup/ui-*-reqs.json)
// QA-XD-XA / QA-XD-XO / QA-XD-FOLD สร้างผ่าน UI แล้ว (scripts/discovery/create-link-promo-ui*.ts)
const API = 'https://api-stg.arincare.com';
const CO = 'FcHqAvszFm';
const TODAY = process.env.XD_DAY1 ?? '2026-11-18';
const TOMORROW = process.env.XD_DAY2 ?? '2026-11-19';
const END = '2026-11-30';

(async () => {
  const login = await (await fetch(`${API}/v1/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: process.env.ARINLINK_EMAIL, password: process.env.ARINLINK_PASSWORD }) })).json();
  const token = login.token ?? login.data?.token ?? login.access_token ?? login.data?.access_token;
  if (!token) throw new Error('no token: ' + JSON.stringify(Object.keys(login)) + JSON.stringify(login).slice(0, 300));
  const h = { authorization: `Bearer ${token}`, 'content-type': 'application/json' };
  const cat = async (q: string) => {
    const r = await (await fetch(`${API}/v3/companies/${CO}/arinlink/catalog?q=${encodeURIComponent(q)}&is_quantity_required=0`, { headers: h })).json();
    const d = r.results.data[0];
    return { catalog_id: d.id, product_id: d.product_id, unit_id: d.catalog_prices[0].unit.id, name: d.product.name };
  };
  const A = await cat('PCO00102');
  const C = await cat('PCO00100');
  const GNEW = await cat('PCO01058');
  console.log('A', A, 'C', C, 'GNEW', GNEW);
  if (process.argv[2] === '--dry') return;

  const general = (code: string, name: string, from: string, to: string, slug: string, listId: number) =>
    ({ promotion_name: name, promotion_code: code, from_date: from, to_date: to, active: true, is_apply_with_rebate_coupon: true, note: name, slug, promotions_list_id: listId, max_amount: '' });
  const prodDisc = (p: typeof A, pct: number) =>
    ({ catalog_id: p.catalog_id, product_id: p.product_id, unit_id: p.unit_id, order_type: 'product_value', order_value: '1', discount_type: 'percentage', discount_value: pct, max_amount: 10000 });
  const promos = [
    { general: general('QA-XD-YA', 'QA-XD-YA ลด PERFORMA 7% (เริ่ม 19/11)', TOMORROW, END, 'PRODUCT_PROMO_DISCOUNT', 3), description: prodDisc(A, 7) },
    { general: general('QA-XD-XC', 'QA-XD-XC ลด MULTICLIX 4% (หมดอายุ 18/11)', TODAY, TODAY, 'PRODUCT_PROMO_DISCOUNT', 3), description: prodDisc(C, 4) },
    { general: general('QA-XD-YC', 'QA-XD-YC ลด MULTICLIX 8% (เริ่ม 19/11)', TOMORROW, END, 'PRODUCT_PROMO_DISCOUNT', 3), description: prodDisc(C, 8) },
    { general: general('QA-XD-YO', 'QA-XD-YO ลดท้ายบิล 70 บาท (เริ่ม 19/11)', TOMORROW, END, 'ORDER_PROMO_DISCOUNT', 1), description: { min_amount: 1, max_amount: 70, discount_type: 'baht', discount_value: 70 } },
    {
      general: general('QA-XD-FNEW', 'QA-XD-FNEW แถม CO-APROVEL (เริ่ม 19/11)', TOMORROW, END, 'PRODUCT_PROMO_FREE_ITEMS', 4),
      description: {
        catalog_id: A.catalog_id, product_id: A.product_id, amount: 1, unit_id: A.unit_id, is_step_tier: false,
        items: [{ catalog_id: GNEW.catalog_id, product_id: GNEW.product_id, product_name: GNEW.name, amount: '1', unit_id: GNEW.unit_id, state: 'create' }],
      },
    },
  ];
  for (const p of promos) {
    const r = await fetch(`${API}/v3/companies/${CO}/arinlink/promotions`, { method: 'POST', headers: h, body: JSON.stringify(p) });
    console.log(p.general.promotion_code, r.status, (await r.text()).slice(0, 200));
  }
})();
