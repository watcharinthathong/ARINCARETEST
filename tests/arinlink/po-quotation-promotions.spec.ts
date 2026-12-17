import { test, expect } from '@playwright/test';
import fs from 'fs';
import { AdminQuotationPage } from '../../pages/AdminQuotationPage.js';

/**
 * Admin: สร้างใบเสนอราคา (PO) หลายออเดอร์ — แต่ละออเดอร์ใช้สินค้าที่มีโปรโมชั่นต่างประเภทกัน
 * โปรโมชั่นจริงของ "บริษัททดสอบการซื้อสินค้า B (MKPv2)": link-stg.arincare.com/companies/FcHqAvszFm/product/promotion/list
 * (active ถึง 2026-11-30 — ดึงจริง 2026-11-17 ดู docs/po-promo-discovery/active-promotions.json)
 * ⚠️ ค้นหาสินค้าในแถว PO ด้วยรหัส PCO ได้ผลลัพธ์ตัวเดียวตรงตัว (ยืนยัน 2026-11-17)
 * ⚠️ โปรระดับ Order เช็คเงื่อนไขจาก net_amount ("ยอดสุทธิ") ไม่ใช่ราคารวม และ PROMO-B-001–004 stack กันได้ (BUG-001)
 */

const ADMIN_BASE_URL = process.env.ADMIN_BASE_URL ?? 'https://admin-stg.arincare.com';
const ADMIN_EMAIL = process.env.ADMIN_EMAIL ?? '';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD ?? '';

type Line = { code: string; name: string; qty: number; unit: string };
type Order = { id: string; title: string; lines: Line[]; expectText: string[]; notExpectText?: string[] };

// ⚠️ ราคา staging (2026-11-17) ต่ำกว่าที่เอกสาร test plan ระบุมาก — qty คำนวณจากราคาจริงต่อหน่วย:
// APROVEL แผง 10/กล่อง 20 | ACCU-CHEK ACTIVE ชุด 200 | ATORVASTATIN BX 30 | ACCUPRIL แผง 321 | PCO00097 เครื่อง 759
const ORDERS: Order[] = [
  {
    id: 'TC-PO-PROMO-001',
    // ⚠️ ไม่ใส่ CYMBALTA (B-008): staging ขึ้น "จำกัดจำนวน 0 แผง" + ราคาแผง 10 บาท ไม่มีทางถึง 3,500 (2026-11-17)
    // ⚠️ B-007 ผูกกับหน่วย "แผง" เท่านั้น — ซื้อหน่วยกล่อง 4,000 บาทก็ไม่ได้ส่วนลด (ยืนยันจริง 2026-11-17)
    title: 'Product discount ตามมูลค่า — APROVEL แผง×200 = 2,000 พอดี threshold (B-007)',
    lines: [{ code: 'PCO00300', name: 'APROVEL', qty: 200, unit: 'แผง' }],
    expectText: ['ลด APROVEL 5% ตามมูลค่า'],
  },
  {
    id: 'TC-PO-PROMO-002',
    title: 'Product discount ตามจำนวน — ACCU-CHEK ACTIVE ×5 (B-009) + ATORVASTATIN BX×12 (B-010)',
    lines: [
      { code: 'PCO00094', name: 'ACCU-CHEK ACTIVE', qty: 5, unit: 'ชุด' },
      { code: 'PCO00351', name: 'ATORVASTATIN', qty: 12, unit: 'BX' },
    ],
    expectText: ['ลด ACCU-CHEK ACTIVE 5% ครบ 5 กล่อง', 'ลด ATORVASTATIN 7% ครบ 12 กล่อง'],
  },
  {
    id: 'TC-PO-PROMO-003',
    title: 'Product แถมสินค้าตามจำนวน — ACCUPRIL ×12 แถม CARDURA (B-012)',
    lines: [{ code: 'PCO00108', name: 'ACCUPRIL', qty: 12, unit: 'แผง' }],
    expectText: ['แถม CARDURA เมื่อซื้อ ACCUPRIL ครบจำนวน', 'PCO00865'],
  },
  {
    id: 'TC-PO-PROMO-004',
    title: "Product combination — 1×PCO00094 + 9×PCO00097 แถม ACCU-CHEK ADVANTAGE 50'S (B-013) + Order แถม (B-005/006)",
    lines: [
      { code: 'PCO00094', name: 'ACCU-CHEK ACTIVE', qty: 1, unit: 'ชุด' },
      { code: 'PCO00097', name: 'ACCU-CHEK', qty: 9, unit: 'เครื่อง' },
    ],
    expectText: ['PCO00099', 'PCO01126', 'PCO01208'],
  },
  {
    id: 'TC-PO-PROMO-005',
    title: 'Order-level discount อย่างเดียว — ACCUPRIL ×4 = 1,284 (B-001/B-003, ไม่ถึง 12 ของ B-012)',
    lines: [{ code: 'PCO00108', name: 'ACCUPRIL', qty: 4, unit: 'แผง' }],
    expectText: ['ลดออเดอร์ 5% เมื่อครบ 1,000.-', 'ลดออเดอร์ 50 บาท เมื่อครบ 1,000.-'],
    notExpectText: ['PCO00865'],
  },
];

test.describe('Admin: สร้างใบเสนอราคา — สินค้าที่มีโปรโมชั่นหลากหลาย', () => {
  for (const order of ORDERS) {
    test(`${order.id} — ${order.title}`, async ({ page }, testInfo) => {
      const po = new AdminQuotationPage(page);
      await po.login(ADMIN_BASE_URL, ADMIN_EMAIL, ADMIN_PASSWORD);
      await po.gotoCreatePO(ADMIN_BASE_URL);
      await po.selectSaleZone();
      await po.searchCustomer('ARC1258');
      await po.searchSupplier('บริษัททดสอบการซื้อสินค้า B');

      for (const line of order.lines) await po.addProduct(line.code, line.name, line.qty, line.unit);
      await po.save();
      await expect(po.saveSuccessMessage).toBeVisible();

      const s = {
        ราคารวม: await po.summaryValue('ราคารวม'),
        ส่วนลดโปรโมชั่น: await po.summaryValue('ส่วนลดโปรโมชั่น'),
        คูปอง: await po.summaryValue('โค้ดคูปองส่วนลด'),
        ค่าส่ง: await po.summaryValue('ค่าส่ง'),
        ราคาก่อนภาษี: await po.summaryValue('ราคาก่อนภาษี'),
        ภาษี: await po.summaryValue('ภาษี'),
        ยอดสุทธิ: await po.summaryValue('ยอดสุทธิ'),
      };
      const poNo = await po.headerValue('PO No');
      const bodyText = await page.locator('body').innerText();
      await testInfo.attach('summary', { body: JSON.stringify({ poNo, url: page.url(), ...s }, null, 2), contentType: 'application/json' });
      await testInfo.attach('body-text', { body: bodyText, contentType: 'text/plain' });
      fs.writeFileSync(testInfo.outputPath('body.txt'), JSON.stringify(s) + '\n' + bodyText);
      await page.screenshot({ path: testInfo.outputPath(`${order.id}.png`), fullPage: true });

      expect(s.ราคารวม).toBeGreaterThan(0);
      expect(s.ส่วนลดโปรโมชั่น).toBeGreaterThan(0); // ทุกออเดอร์ต้องเข้าเงื่อนไขโปรอย่างน้อย 1 ตัว
      // reconciliation — Admin แสดงส่วนลดเป็นค่าบวก (magnitude)
      expect(Math.abs(s.ราคารวม - s.ส่วนลดโปรโมชั่น - s.คูปอง + s.ค่าส่ง - s.ยอดสุทธิ)).toBeLessThanOrEqual(2);
      expect(Math.abs(s.ราคาก่อนภาษี + s.ภาษี - s.ยอดสุทธิ)).toBeLessThanOrEqual(2);
      for (const t of order.expectText) expect.soft(bodyText, `ต้องมี "${t}"`).toContain(t);
      for (const t of order.notExpectText ?? []) expect.soft(bodyText, `ต้องไม่มี "${t}"`).not.toContain(t);
    });
  }
});
