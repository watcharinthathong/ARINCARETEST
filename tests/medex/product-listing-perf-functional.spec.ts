import { test, expect } from './fixtures.js';

/**
 * หน้ารายการสินค้า MedEx (ARINCARE SHOP) — Functional/UI subset ที่ automate ได้จริงด้วย selector
 * ที่ยืนยันแล้วจาก DOM จริง (docs/medex-cart-badge-discovery/dom-card-before-add.html)
 * อ้างอิง: docs/test-cases/Arincare_MedEx_ProductListing_PerfFunctionalUI_TestPlan.md (หัวข้อ 5.2, 6.1, 6.2)
 *
 * ⚠️ Scope ที่ตัดออกตอนนี้ (ไม่ automate):
 *  - DI-18 (Favorite): กดหัวใจเปิด modal "สร้างรายการโปรด" ต้องสร้างลิสต์ก่อนถึงเพิ่มสินค้าได้ — ซับซ้อนกว่า
 *    toggle เดียวตามที่ Test Plan สมมติไว้ ต้องสำรวจ flow จริงเพิ่มก่อนเขียนเทส
 *  - DI-07 (ตัวนับ "ขายแล้ว"): ตรวจได้แค่ "รูปแบบ" ไม่ตรวจความถูกต้องของตัวย่อ K กับยอดขายจริงใน DB
 *    (ไม่มีช่องทาง query DB จาก suite นี้) — ต้องทำคู่กับ SQL query ถ้าต้องการ coverage เต็ม
 *  - LZ-03/05 (ขนาด/ฟอร์แมตไฟล์รูป, CDN cache header), DB-03/04 (cancel request ตอนสลับ Tab/หมวดหมู่),
 *    CS-* ทั้งหมด (ต้องรอ Cache TTL จากทีม Dev ก่อน — ดู Test Plan หัวข้อ 2)
 *
 * รันเฉพาะไฟล์นี้: npx playwright test product-listing-perf-functional
 */

const P = {
  ACCIN: { name: 'ACCIN-BP 5G.', code: 'PCO00092' },
  BILAXTEN: { name: "BILAXTEN KIDS 10 MG TABLETS 10'S", code: 'PCO12190' },
};

test.describe('MedEx Product Listing: Quantity +/- boundary (DI-09, DI-10)', () => {
  test.beforeEach(async ({ loggedIn, medexPage }) => {
    await medexPage.goto();
  });

  test('DI-09 กด "+" รัวจนถึงสต็อกสูงสุด ต้องหยุดที่ค่าสูงสุดและปุ่ม + Disabled', async ({ medexPage }) => {
    const card = await medexPage.findProductBySearch(P.ACCIN.code, P.ACCIN.name);
    const qtyInput = medexPage.quantityInput(card);
    const plusBtn = medexPage.quantityPlusButton(card);

    const max = Number(await qtyInput.getAttribute('max'));
    expect(max).toBeGreaterThan(0);

    // กดเกินพอที่จะชนเพดานแน่ๆ แต่ไม่กดนับครั้งเท่ากับ max (ซึ่งอาจมากเกินจริง) — ใช้ fill ตรงเพื่อชนเพดานเร็ว
    await qtyInput.fill(String(max));
    await qtyInput.blur();
    await plusBtn.click();
    await expect(qtyInput).toHaveValue(String(max));
    await expect(plusBtn).toBeDisabled();
  });

  test('DI-10 กด "−" จาก 1 ต้องไม่ต่ำกว่าค่าต่ำสุด และปุ่ม − Disabled ที่ค่าต่ำสุด', async ({ medexPage }) => {
    const card = await medexPage.findProductBySearch(P.BILAXTEN.code, P.BILAXTEN.name);
    const qtyInput = medexPage.quantityInput(card);
    const minusBtn = medexPage.quantityMinusButton(card);

    await qtyInput.fill('1');
    await qtyInput.blur();
    for (let i = 0; i < 3; i++) {
      await minusBtn.click().catch(() => {});
    }
    const finalValue = Number(await qtyInput.inputValue());
    expect(finalValue).toBeGreaterThanOrEqual(0);
    await expect(minusBtn).toBeDisabled();
  });
});

test.describe('MedEx Product Listing: พิมพ์จำนวนเอง (DI-11)', () => {
  test.beforeEach(async ({ loggedIn, medexPage }) => {
    await medexPage.goto();
  });

  // ค่าที่ไม่ถูกต้องตาม Test Plan DI-11 — คาดหวังว่าหลัง blur ค่าสุดท้ายต้องเป็นจำนวนเต็มที่ไม่ติดลบเสมอ
  const invalidInputs: Array<{ raw: string; label: string }> = [
    { raw: '0', label: '0' },
    { raw: '-5', label: '-5' },
    { raw: '1.5', label: '1.5' },
    { raw: 'abc', label: 'abc' },
    { raw: '99999999', label: '99999999' },
    { raw: '', label: '(ว่าง)' },
    { raw: '  ', label: '(เว้นวรรค)' },
  ];

  for (const { raw, label } of invalidInputs) {
    test(`DI-11 พิมพ์ "${label}" ในช่องจำนวน ต้องไม่ปล่อยค่าที่ผิดกฎผ่านหลัง blur`, async ({ medexPage }) => {
      const card = await medexPage.findProductBySearch(P.ACCIN.code, P.ACCIN.name);
      const qtyInput = medexPage.quantityInput(card);

      // input[type=number] ปฏิเสธการ fill() ด้วย string ที่ไม่ใช่ตัวเลขถูกต้อง (เช่น "abc") ตั้งแต่ระดับ
      // browser — ใช้ pressSequentially() แทนเพื่อจำลองการพิมพ์ทีละตัวอักษรแบบผู้ใช้จริง ซึ่งตัวกรองของ
      // input type=number จะบล็อกตัวอักษรที่ไม่ใช่ตัวเลขออกไปเองตามธรรมชาติของ input ชนิดนี้
      try {
        await qtyInput.fill(raw);
      } catch {
        await qtyInput.fill('');
        await qtyInput.pressSequentially(raw);
      }
      await qtyInput.blur();

      const finalValue = (await qtyInput.inputValue()).trim();
      expect(finalValue).not.toBe('');
      const asNumber = Number(finalValue);
      expect(Number.isFinite(asNumber)).toBe(true);
      expect(Number.isInteger(asNumber)).toBe(true);
      expect(asNumber).toBeGreaterThanOrEqual(0);
    });
  }

  // ติดตามผลจาก BUG-005 (docs/test-cases/Arincare_MedEx_BugReport_2026-09.md) — ช่องจำนวนเหลือว่างเปล่า
  // หลัง blur แล้ว ยังไม่เคยยืนยันว่ากด "เพิ่มลงตะกร้า" ต่อจากสถานะนี้จะเกิดอะไรขึ้นจริง
  test('DI-11-follow-up กด "เพิ่มลงตะกร้า" ขณะช่องจำนวนว่างเปล่า ต้องไม่เพิ่มของเข้าตะกร้าด้วยจำนวนที่ไม่ถูกต้อง', async ({
    medexPage,
    trackedProducts,
  }) => {
    const card = await medexPage.findProductBySearch(P.BILAXTEN.code, P.BILAXTEN.name);
    const qtyInput = medexPage.quantityInput(card);

    await qtyInput.fill('');
    await qtyInput.blur();
    expect((await qtyInput.inputValue()).trim()).toBe(''); // ยืนยัน precondition ของ BUG-005 ก่อน

    const addBtn = card.locator('.btn-add-to-cart');
    const isDisabled = await addBtn.isDisabled().catch(() => false);

    if (isDisabled) {
      // กรณีดีที่สุด: ปุ่มถูก disable ไปด้วยเมื่อ qty ไม่ถูกต้อง — ไม่มีอะไรต้องแก้
      return;
    }

    const cartRequests: { url: string; postData: string | null }[] = [];
    const onRequest = (req: import('@playwright/test').Request) => {
      if (req.method() === 'POST' && /cart/i.test(req.url())) {
        cartRequests.push({ url: req.url(), postData: req.postData() });
      }
    };
    medexPage.page.on('request', onRequest);

    await addBtn.click();
    await medexPage.page.waitForTimeout(1500);
    medexPage.page.off('request', onRequest);

    trackedProducts.push(P.BILAXTEN.name); // เผื่อเพิ่มเข้าตะกร้าจริง ต้อง cleanup ทิ้งหลังเทส

    if (cartRequests.length === 0) {
      // ยืนยันจริงบน staging (2026-10-15, screenshot): frontend บล็อกไว้ก่อนส่ง และมี toast แจ้งเตือน
      // "กรุณาใส่จำนวนที่ต้องการสั่งซื้อ" ชัดเจน — ไม่ใช่แค่เงียบๆ ไม่มีอะไรเกิดขึ้น (แก้ความกังวลเดิมใน BUG-005)
      await expect(medexPage.page.getByText('กรุณาใส่จำนวนที่ต้องการสั่งซื้อ')).toBeVisible({ timeout: 3000 });
      return;
    }

    // ถ้ายิง API จริง ต้องไม่ใช่ค่า qty ที่เป็นค่าว่าง/NaN/0 หลุดไปถึง backend
    for (const r of cartRequests) {
      expect(r.postData ?? '').not.toMatch(/"qty"\s*:\s*(null|"")/);
      const match = r.postData?.match(/"qty"\s*:\s*(-?\d+(\.\d+)?)/);
      if (match) {
        expect(Number(match[1])).toBeGreaterThan(0);
      }
    }
  });
});

test.describe('MedEx Product Listing: Race condition / Debounce บนปุ่ม +/- (DB-01, DB-02)', () => {
  test.beforeEach(async ({ loggedIn, medexPage }) => {
    await medexPage.goto();
  });

  test('DB-01 กด "+" รัว 10 ครั้งใน 1s ต้องยิง API ไม่เกิน 1 ครั้งหลังหยุดกด', async ({ medexPage, page }) => {
    const card = await medexPage.findProductBySearch(P.BILAXTEN.code, P.BILAXTEN.name);
    const plusBtn = medexPage.quantityPlusButton(card);

    const apiRequests: string[] = [];
    const onRequest = (req: import('@playwright/test').Request) => {
      if (['xhr', 'fetch'].includes(req.resourceType())) apiRequests.push(req.url());
    };
    page.on('request', onRequest);

    for (let i = 0; i < 10; i++) {
      await plusBtn.click();
    }
    // รอให้ debounce (300–500ms ตาม spec) จบรอบแล้วค่อยเช็ค
    await page.waitForTimeout(1500);
    page.off('request', onRequest);

    expect(apiRequests.length, `requests ที่ยิงระหว่างกด:\n${apiRequests.join('\n')}`).toBeLessThanOrEqual(1);
  });

  test('DB-02 กด +,−,+,− สลับกันเร็ว ๆ ค่าสุดท้ายต้องตรงกับผลสุทธิของการกดจริง', async ({ medexPage }) => {
    const card = await medexPage.findProductBySearch(P.ACCIN.code, P.ACCIN.name);
    const qtyInput = medexPage.quantityInput(card);
    const plusBtn = medexPage.quantityPlusButton(card);
    const minusBtn = medexPage.quantityMinusButton(card);

    await qtyInput.fill('5');
    await qtyInput.blur();

    const sequence = [plusBtn, minusBtn, plusBtn, minusBtn, plusBtn]; // net +1 จาก baseline
    for (const btn of sequence) {
      await btn.click();
    }

    await expect(qtyInput).toHaveValue('6');
  });
});

test.describe('MedEx Product Listing: Lazy Loading (LZ-01, LZ-02)', () => {
  test.beforeEach(async ({ loggedIn, medexPage }) => {
    await medexPage.goto();
  });

  test('LZ-02 รูปการ์ดใบแรก (LCP candidate) ต้องไม่ถูก lazy-load', async ({ medexPage }) => {
    const firstCard = medexPage.page.locator('.link-product').first();
    const img = firstCard.locator('.img-container img').first();
    await expect(img).toBeVisible();
    const loadingAttr = await img.getAttribute('loading');
    expect(loadingAttr).not.toBe('lazy');
  });

  test('LZ-01 รูปการ์ดที่อยู่ไกลเกินจอแรก (below-the-fold) ควรใช้ loading="lazy"', async ({ medexPage }) => {
    const cards = medexPage.page.locator('.link-product');
    const count = await cards.count();
    // การ์ดลำดับท้ายๆ ของหน้าแรก ถือว่าอยู่ below-the-fold แน่นอนบนความสูงจอปกติ
    const belowFoldCard = cards.nth(Math.min(count - 1, 11));
    const img = belowFoldCard.locator('.img-container img').first();
    await img.scrollIntoViewIfNeeded();
    const loadingAttr = await img.getAttribute('loading');
    expect(loadingAttr).toBe('lazy');
  });
});
