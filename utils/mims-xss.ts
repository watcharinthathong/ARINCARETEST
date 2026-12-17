/**
 * NF-03 Stored XSS — ฉีด payload เข้า response ของ API /mims (ตัวเดียวกับที่ MedEx + POS ใช้) แล้วตรวจว่า
 * หน้าเว็บ render เนื้อหาโดยไม่รันสคริปต์ / ไม่เหลือ attribute อันตราย
 * ทดสอบฝั่ง client (ด่านสุดท้าย) — ฝั่ง server ที่ strip style อยู่แล้วต้องทดสอบด้วยข้อมูลใน DB (รอ Dev)
 */
import type { Page, Locator } from '@playwright/test';
import { xssPayloads } from '../data/mims-druginfo.testdata.js';

export const XSS_PAYLOADS = [
  ...xssPayloads,
  '<svg onload="window.__mimsXss=1"></svg>',
  '<iframe srcdoc="<script>parent.__mimsXss=1</script>"></iframe>',
  '<details open ontoggle="window.__mimsXss=1"><summary>x</summary></details>',
];
/** payload ติดป้ายชื่อช่อง — รู้ว่ารั่วจากช่องไหน */
const tagged = (field: string) => `<img src=x onerror="window.__mimsXss=1;(window.__mimsXssHits=window.__mimsXssHits||[]).push('${field}')">`;

/** route /mims → ดึงของจริงแล้วแทรก payload ในทุก section + field ข้อความ */
export async function injectMimsXss(page: Page) {
  await page.route(/\/arinlink\/products\/[^/]+\/mims(\?|$)/, async (route) => {
    const res = await route.fetch();
    const json = await res.json();
    const d = json.data;
    for (const k of ['name', 'generic_drug', 'mims_class', 'pregnancy_category', 'atc_code', 'disclaimer'])
      if (k in d) d[k] = `${d[k] ?? ''}${tagged(k)}`;
    d.common_indications = `${d.common_indications ?? ''}${tagged('common_indications')}${XSS_PAYLOADS.join('')}`;
    for (const tab of d.tabs ?? []) {
      tab.label = `${tab.label}${tagged('tab.label')}`;
      for (const s of tab.sections ?? []) {
        s.heading = `${s.heading}${tagged('section.heading')}`;
        s.body = `${s.body}${tagged('section.body')}${XSS_PAYLOADS.join('')}`;
      }
    }
    await route.fulfill({ response: res, json });
  });
}

/** คลิกทุก tab ให้ payload ทุกตัว render แล้วเก็บผล */
export async function collectXssResult(page: Page, modal: Locator) {
  const tabs = modal.getByRole('tab');
  for (let i = 0; i < (await tabs.count()); i++) {
    await tabs.nth(i).click();
    await page.waitForTimeout(300);
  }
  await page.waitForTimeout(1000); // ให้ onerror/onload ที่ async ทำงานก่อน
  return {
    executed: await page.evaluate(() => (window as unknown as { __mimsXss?: number }).__mimsXss === 1),
    fields: await page.evaluate(() => [...new Set((window as unknown as { __mimsXssHits?: string[] }).__mimsXssHits ?? [])]),
    dangerous: await modal.evaluate((m) => [...m.querySelectorAll('*')].flatMap((e) => {
      const bad = [...e.attributes].filter((a) => /^on/i.test(a.name) || /^\s*javascript:/i.test(a.value) || (a.name === 'srcdoc'));
      return bad.length || ['SCRIPT', 'IFRAME'].includes(e.tagName) ? [`<${e.tagName.toLowerCase()} ${bad.map((a) => a.name).join(' ')}>`] : [];
    }).filter((x, i, a) => a.indexOf(x) === i)),
    rawShown: (await modal.innerText()).includes('onerror='), // แสดงเป็นข้อความ (escape) = ปลอดภัย แต่จอเลอะ
  };
}
