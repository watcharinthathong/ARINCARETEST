import { test, expect, type Page } from '@playwright/test';
import { MedExV2Page } from '../../pages/MedExV2Page.js';
import { useLoggedIn } from './auth.js';

/**
 * MedEx React V2 — โมดูล 14–15 ที่แก้ข้อมูลร้าน Watcharin TestTest (1469) แล้วคืนค่าเดิม
 * - รายการโปรด: สร้าง/ลบเฉพาะรายการชื่อ QA-MXV2-* (ไม่แตะ "PrC", "ทดสอบ Auto GR 300 รายการ")
 * - ที่อยู่: เพิ่มที่อยู่ QA-MXV2 แล้วลบ, ย้ายป้ายหลัก/วางบิล/ใบกำกับแล้วคืนที่เดิม
 * - ใบกำกับภาษี: แก้แล้วคืนค่าเดิม
 * ไม่หยิบลงตะกร้า / ไม่กด "ข้าม" (LC-261223-LIJLU)
 * รัน: HEADLESS=false npx playwright test tests/medex-v2/account-write.spec.ts --project=chromium
 */
const QA = 'QA-MXV2-';
const SHIP_HOME = '12 เลียบทางด่วนดาวคะนอง c'; // ที่อยู่จัดส่งหลัก + วางบิล เดิม
const TAX_HOME = '66 tower'; // ที่อยู่ใบกำกับภาษีเดิม
const SPARE = 'fff แขวงคลองเตย'; // ที่อยู่สำรองที่ลบ/แก้ได้

test.describe.configure({ mode: 'serial' });

// ---------- รายการโปรด ----------
const favHeading = (page: Page) => page.getByRole('heading', { level: 2, name: /^รายการโปรดของฉัน \(\d+\/5\)$/ });
async function favCount(page: Page) {
  return Number((await favHeading(page).innerText()).match(/\((\d+)\/5\)/)![1]);
}
async function createList(page: Page, name: string) {
  await page.getByRole('button', { name: 'สร้างรายการ' }).click();
  const dlg = page.getByRole('dialog', { name: 'สร้างรายการโปรดใหม่' });
  await dlg.getByRole('textbox', { name: 'ชื่อรายการ' }).fill(name);
  await dlg.getByRole('button', { name: 'บันทึก' }).click();
  // รอบันทึกเสร็จ: dialog ปิด หรือกลับมากดได้ (validate ไม่ผ่าน)
  await expect
    .poll(async () => !(await dlg.isVisible()) || (await dlg.getByRole('button', { name: 'ยกเลิก' }).isEnabled()), { timeout: 15_000 })
    .toBe(true);
  return dlg;
}
async function deleteList(page: Page, name: string) {
  await page.getByRole('button', { name: `ลบรายการ ${name}`, exact: true }).click();
  const confirm = page.getByRole('dialog').or(page.getByRole('alertdialog')).last();
  if (await confirm.isVisible({ timeout: 3000 }).catch(() => false))
    await confirm.getByRole('button', { name: /^(ลบ|ยืนยัน|ลบรายการ)$/ }).click();
  await expect(page.getByRole('button', { name: `ลบรายการ ${name}`, exact: true })).toHaveCount(0, { timeout: 15_000 });
}
/** ลบรายการ QA-MXV2-* ที่ค้างจากรอบก่อน */
async function cleanupLists(page: Page) {
  const v2 = new MedExV2Page(page);
  await v2.goto('/favorite-product-list');
  for (;;) {
    const left = page.getByRole('button', { name: new RegExp(`^ลบรายการ ${QA}`) });
    if (!(await left.count())) break;
    const name = (await left.first().getAttribute('aria-label'))!.replace(/^ลบรายการ /, '');
    await deleteList(page, name);
    await expect(page.getByRole('button', { name: `ลบรายการ ${name}`, exact: true })).toHaveCount(0);
  }
}

test.describe('MedEx V2 · รายการโปรด (แก้ข้อมูล)', () => {
  useLoggedIn();
  test.afterEach(async ({ page }) => cleanupLists(page));

  test('TC-MXV2-155 สร้าง / แก้ชื่อ / ลบ รายการโปรด', async ({ page }) => {
    await cleanupLists(page);
    const n = await favCount(page);
    await createList(page, `${QA}LIST`);
    await expect(page.getByText(new RegExp(`สร้างรายการ.*${QA}LIST.*แล้ว`)).first()).toBeVisible();
    await expect.poll(() => favCount(page)).toBe(n + 1);

    await page.getByRole('button', { name: `แก้ชื่อรายการ ${QA}LIST`, exact: true }).click();
    const dlg = page.getByRole('dialog', { name: 'แก้ชื่อรายการ' });
    await dlg.getByRole('textbox', { name: 'ชื่อรายการ' }).fill(`${QA}LIST2`);
    await dlg.getByRole('button', { name: 'บันทึก' }).click();
    await expect(page.getByText(new RegExp(`เปลี่ยนชื่อรายการเป็น.*${QA}LIST2.*แล้ว`)).first()).toBeVisible();

    await deleteList(page, `${QA}LIST2`);
    await expect(page.getByText(new RegExp(`ลบรายการ.*${QA}LIST2.*แล้ว`)).first()).toBeVisible();
    await expect.poll(() => favCount(page)).toBe(n);
  });

  test('TC-MXV2-156 รายการโปรดครบ 5 สร้างเพิ่มไม่ได้ + validate ชื่อ', async ({ page }) => {
    await cleanupLists(page);
    const msgs: string[] = [];
    // ชื่อว่าง
    let dlg = await createList(page, '');
    await expect(dlg, 'ชื่อว่างต้องไม่ปิด dialog').toBeVisible();
    await dlg.getByRole('button', { name: 'ยกเลิก' }).click();
    // ชื่อซ้ำกับรายการที่มีอยู่
    dlg = await createList(page, 'PrC');
    if (!(await dlg.isVisible().catch(() => false))) msgs.push('ชื่อซ้ำ "PrC" สร้างได้');
    else await dlg.getByRole('button', { name: 'ยกเลิก' }).click();
    // ชื่อยาวมาก
    dlg = await createList(page, `${QA}${'ย'.repeat(200)}`);
    if (!(await dlg.isVisible().catch(() => false))) {
      const saved = page.getByRole('button', { name: new RegExp(`^ลบรายการ ${QA}ย+$`) });
      const len = ((await saved.first().getAttribute('aria-label')) ?? '').replace(/^ลบรายการ /, '').length;
      if (len > 100) msgs.push(`ชื่อยาว ${len} ตัวอักษรบันทึกได้`);
    } else await dlg.getByRole('button', { name: 'ยกเลิก' }).click();
    await cleanupLists(page);

    // สร้างจนครบ 5
    for (let k = (await favCount(page)) + 1; k <= 5; k++) {
      await createList(page, `${QA}L${k}`);
      await expect.poll(() => favCount(page)).toBe(k);
    }
    const create = page.getByRole('button', { name: 'สร้างรายการ' });
    if (await create.isEnabled()) {
      dlg = await createList(page, `${QA}L6`);
      await expect(page.getByText(/สูงสุด 5|ครบ 5|ไม่สามารถสร้าง/).last(), 'ครบ 5 แล้วต้องมีข้อความ').toBeVisible();
      await expect.poll(() => favCount(page), 'ครบ 5 แล้วสร้างไม่ได้').toBe(5);
      if (await dlg.isVisible().catch(() => false)) await dlg.getByRole('button', { name: 'ยกเลิก' }).click();
    }
    expect(msgs, 'validate ชื่อรายการ').toEqual([]);
  });

  test('TC-MXV2-158 ♥ บนการ์ด: เพิ่ม / เปลี่ยนรายการ / กดซ้ำลบออก', async ({ page }) => {
    await cleanupLists(page);
    await createList(page, `${QA}FAV`);
    await expect(page.getByRole('button', { name: `ลบรายการ ${QA}FAV`, exact: true })).toBeVisible();

    const v2 = new MedExV2Page(page);
    await v2.goto('/?q=para');
    // แถวผลค้นหาไม่มี heading — ยึดแถวจากลิงก์ "ดูรายละเอียด <ชื่อสินค้า>" (ชื่อปุ่ม ♥ เปลี่ยนหลังกด)
    const first = page.getByRole('main').getByRole('button', { name: 'เพิ่มในรายการโปรด' }).first();
    const product = (await first.evaluate((b) => {
      let e: Element | null = b;
      while (e && !e.querySelector('a[aria-label^="ดูรายละเอียด "]')) e = e.parentElement;
      return e!.querySelector('a[aria-label^="ดูรายละเอียด "]')!.getAttribute('aria-label')!;
    })).replace(/^ดูรายละเอียด /, '');
    const row = page.getByRole('main').locator('div')
      .filter({ has: page.getByRole('link', { name: `ดูรายละเอียด ${product}`, exact: true }) })
      .filter({ has: page.getByRole('textbox', { name: `จำนวน ${product}`, exact: true }) })
      .last();
    const heart = row.getByRole('button', { name: 'เพิ่มในรายการโปรด' });
    const pressed = row.getByRole('button', { name: 'จัดการรายการโปรด' });
    const pick = page.getByRole('dialog', { name: 'เลือกรายการโปรด' });
    const toggle = async (name: string, on: boolean) => {
      const box = pick.getByRole('checkbox', { name, exact: true });
      if ((await box.isChecked()) !== on) await box.click(); // บันทึกทันทีฝั่ง server — รอสถานะเปลี่ยน
      await expect(box, `${name} → ${on}`).toBeChecked({ checked: on });
    };
    try {
      // 1) กด ♥ → เข้ารายการหลัก, กดซ้ำ → ลบออก
      await heart.click();
      await expect(page.getByRole('status').filter({ hasText: 'เพิ่มในรายการโปรดแล้ว' })).toBeVisible();
      await pressed.click();
      await expect(page.getByRole('status').filter({ hasText: 'ลบออกจากรายการโปรดแล้ว' })).toBeVisible();
      await expect(heart).toBeVisible();

      // 2) กด ♥ แล้ว "เปลี่ยน" ย้ายไปรายการ QA (ระบบจริง: dialog checklist เลือกได้หลายรายการ)
      await heart.click();
      const toast = page.getByRole('status').filter({ hasText: 'เพิ่มในรายการโปรดแล้ว' });
      await toast.getByRole('button', { name: 'เปลี่ยน' }).click();
      await expect(pick.getByRole('checkbox', { name: 'รายการโปรด หลัก' })).toBeChecked();
      await toggle(`${QA}FAV`, true);
      await toggle('รายการโปรด หลัก', false);
      await pick.getByRole('button', { name: 'ปิดหน้าต่าง' }).click();
      await expect(pressed, 'อยู่ในรายการ QA → ♥ ยัง active').toBeVisible();
      await new MedExV2Page(page).goto('/favorite-product-list');
      await expect(page.getByRole('button', { name: new RegExp(`^${QA}FAV 1 รายการ`) }), 'ย้ายเข้ารายการ QA').toBeVisible();

      // 3) สินค้าไม่อยู่รายการหลัก: กด ♥ เปิด dialog จัดการ → เอาออกจากรายการ QA
      await new MedExV2Page(page).goto('/?q=para');
      await pressed.click();
      await expect(pick).toBeVisible();
      await toggle(`${QA}FAV`, false);
      await pick.getByRole('button', { name: 'ปิดหน้าต่าง' }).click();
      await expect(heart, product).toBeVisible();
    } finally {
      await new MedExV2Page(page).goto('/?q=para');
      if (await pressed.count()) {
        await pressed.click();
        if (await pick.isVisible({ timeout: 2000 }).catch(() => false)) {
          for (const box of await pick.getByRole('checkbox', { checked: true }).all()) {
            await box.click();
            await expect(box).not.toBeChecked();
          }
          await pick.getByRole('button', { name: 'ปิดหน้าต่าง' }).click();
        }
      }
      await page.reload();
      await expect(heart, 'คืนสถานะ: ไม่อยู่ในรายการโปรด').toBeVisible();
    }
  });

  test('TC-MXV2-159 รายการโปรด 1,337 รายการโหลดเร็ว', async ({ page }) => {
    const v2 = new MedExV2Page(page);
    await v2.goto('/favorite-product-list');
    const name = 'ทดสอบ Auto GR 300 รายการ';
    const t0 = Date.now();
    await page.getByRole('button', { name: `ขยายรายการ ${name}`, exact: true }).click();
    const rows = page.getByRole('row', { name: /^เลือกสินค้า / });
    await expect.poll(() => rows.count(), { timeout: 5000, message: 'โหลดได้ภายใน 5 วิ' }).toBeGreaterThan(12);
    const ms = Date.now() - t0;
    expect(ms, `ขยายรายการใช้ ${ms} ms`).toBeLessThan(5000);
    // เลื่อนลงสุดไม่ค้าง
    const t1 = Date.now();
    await page.keyboard.press('End');
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => r(null))));
    expect(Date.now() - t1, 'scroll ลื่น').toBeLessThan(2000);
  });
});

// ---------- ที่อยู่ ----------
const addrItem = (page: Page, text: string) => page.getByRole('main').getByRole('listitem').filter({ hasText: text });

async function fillAddress(dlg: import('@playwright/test').Locator, line1: string, phone: string) {
  await dlg.getByRole('combobox', { name: 'จังหวัด' }).selectOption({ label: 'กรุงเทพมหานคร' });
  const amphoe = dlg.getByRole('combobox', { name: 'เขต/อำเภอ' });
  await expect(amphoe).toBeEnabled();
  await amphoe.selectOption({ index: 1 });
  const tambon = dlg.getByRole('combobox', { name: 'แขวง/ตำบล' });
  await expect(tambon).toBeEnabled();
  await tambon.selectOption({ index: 1 });
  await typePhone(dlg, phone);
  await dlg.getByRole('textbox', { name: /^ที่อยู่ 1/ }).fill(line1);
}

/** ช่องเบอร์เป็น input มี mask — fill() ไม่ติด ต้องพิมพ์ทีละตัว */
async function typePhone(dlg: import('@playwright/test').Locator, phone: string) {
  const box = dlg.getByRole('textbox', { name: 'เบอร์โทรศัพท์' });
  await box.click();
  await box.press('ControlOrMeta+A');
  await box.press('Backspace');
  await box.pressSequentially(phone, { delay: 30 });
  await expect(box).toHaveValue(new RegExp(phone.split('').join('\\D*')));
}

async function setRole(page: Page, text: string, role: 'ตั้งเป็นที่อยู่จัดส่งหลัก' | 'ตั้งเป็นที่อยู่วางบิล' | 'ตั้งเป็นที่อยู่ใบกำกับภาษี') {
  const btn = addrItem(page, text).getByRole('button', { name: role });
  if (await btn.count()) {
    await btn.click();
    await expect(btn).toHaveCount(0);
  }
}

test.describe('MedEx V2 · ที่อยู่ & ใบกำกับภาษี (แก้ข้อมูลแล้วคืนค่า)', () => {
  useLoggedIn();

  test('TC-MXV2-161 เพิ่มที่อยู่ ย้ายป้ายหลัก/วางบิล/ใบกำกับ แล้วลบ', async ({ page }) => {
    const v2 = new MedExV2Page(page);
    const line1 = `${QA}ADDR ทดสอบ`;
    await v2.goto('/address');
    try {
      await page.getByRole('button', { name: 'เพิ่มที่อยู่' }).click();
      const dlg = page.getByRole('dialog', { name: 'เพิ่มที่อยู่' });
      await fillAddress(dlg, line1, '0900000000');
      await dlg.getByRole('button', { name: 'บันทึก' }).click();
      await expect(dlg).toBeHidden();
      await expect(addrItem(page, line1)).toBeVisible();

      await setRole(page, line1, 'ตั้งเป็นที่อยู่จัดส่งหลัก');
      await expect(addrItem(page, line1)).toContainText('ที่อยู่จัดส่งหลัก');
      await page.reload();
      await expect(v2.shipTo(), 'แถบ "จัดส่งที่" บน header เปลี่ยน').toContainText(line1);
      await setRole(page, line1, 'ตั้งเป็นที่อยู่วางบิล');
      await expect(addrItem(page, line1)).toContainText('ที่อยู่วางบิล');
      await setRole(page, line1, 'ตั้งเป็นที่อยู่ใบกำกับภาษี');
      await expect(addrItem(page, line1)).toContainText('ที่อยู่ใบกำกับภาษี');
      // ที่อยู่ที่เป็นหลักอยู่ต้องลบไม่ได้
      await expect(addrItem(page, line1).getByRole('button', { name: /^ลบที่อยู่/ }), 'ที่อยู่หลักไม่มีปุ่มลบ').toHaveCount(0);
    } finally {
      await v2.goto('/address');
      await setRole(page, SHIP_HOME, 'ตั้งเป็นที่อยู่จัดส่งหลัก');
      await setRole(page, SHIP_HOME, 'ตั้งเป็นที่อยู่วางบิล');
      await setRole(page, TAX_HOME, 'ตั้งเป็นที่อยู่ใบกำกับภาษี');
      const del = addrItem(page, line1).getByRole('button', { name: /^ลบที่อยู่/ });
      // ลบใช้ native confirm "ลบที่อยู่นี้?" (Playwright กดยกเลิกเองถ้าไม่ดัก)
      const accept = (d: import('@playwright/test').Dialog) => d.accept();
      page.on('dialog', accept);
      for (let k = await del.count(); k > 0; k = await del.count()) {
        await del.first().click();
        await expect(del).toHaveCount(k - 1, { timeout: 15_000 });
      }
      page.off('dialog', accept);
    }
    await page.reload();
    await expect(addrItem(page, SPARE), 'รายการที่อยู่โหลดครบ').toBeVisible();
    await expect(addrItem(page, SHIP_HOME)).toContainText('ที่อยู่จัดส่งหลัก');
    await expect(addrItem(page, SHIP_HOME)).toContainText('ที่อยู่วางบิล');
    await expect(addrItem(page, TAX_HOME)).toContainText('ที่อยู่ใบกำกับภาษี');
    await expect(addrItem(page, line1)).toHaveCount(0);
  });

  test('TC-MXV2-162 ฟอร์มที่อยู่ validate ช่องว่าง/ยาวเกิน/เบอร์ไม่ครบ', async ({ page }) => {
    const v2 = new MedExV2Page(page);
    await v2.goto('/address');
    const before = await page.getByRole('main').getByRole('listitem').count();
    await page.getByRole('button', { name: 'เพิ่มที่อยู่' }).click();
    const dlg = page.getByRole('dialog', { name: 'เพิ่มที่อยู่' });
    await dlg.getByRole('button', { name: 'บันทึก' }).click();
    await expect(dlg, 'ไม่กรอกแล้วกดบันทึก ต้องไม่ปิด').toBeVisible();

    const line1 = dlg.getByRole('textbox', { name: /^ที่อยู่ 1/ });
    await line1.fill('ก'.repeat(60));
    expect((await line1.inputValue()).length, 'ที่อยู่ 1 จำกัด 50').toBeLessThanOrEqual(50);
    await expect(dlg.getByText(/\((50|60)\/50\)/), 'ตัวนับทำงาน').toBeVisible();
    await typePhone(dlg, '09123');
    await dlg.getByRole('button', { name: 'บันทึก' }).click();
    await expect(dlg, 'เบอร์ไม่ครบ/ไม่เลือกจังหวัด ต้องไม่บันทึก').toBeVisible();
    await dlg.getByRole('button', { name: 'ยกเลิก' }).click();
    await page.reload();
    await expect(page.getByRole('main').getByRole('listitem')).toHaveCount(before);
  });

  test('TC-MXV2-163 แก้เบอร์ที่อยู่ คงอยู่หลัง refresh แล้วคืนค่า', async ({ page }) => {
    const v2 = new MedExV2Page(page);
    await v2.goto('/address');
    const item = addrItem(page, SPARE);
    const old = (await item.getByText(/^0\d{9}$/).innerText()).trim();
    const edit = async (phone: string) => {
      await item.getByRole('button', { name: /^แก้ไขที่อยู่/ }).click();
      const dlg = page.getByRole('dialog').last();
      await typePhone(dlg, phone);
      await dlg.getByRole('button', { name: 'บันทึก' }).click();
      await expect(dlg).toBeHidden();
    };
    try {
      await edit('0900000009');
      await page.reload();
      await expect(item).toContainText('0900000009');
    } finally {
      await v2.goto('/address');
      if (!(await item.innerText()).includes(old)) await edit(old);
    }
    await page.reload();
    await expect(item).toContainText(old);
  });

  // ---------- ใบกำกับภาษี ----------
  // TC-MXV2-165 (แก้ชื่อ/เลขผู้เสียภาษีแล้วคืนค่า) ไม่ทำ automation: ค่าเดิมของร้าน 1469 ว่าง และฟอร์มไม่ยอมบันทึกค่าว่าง → คืนค่าเดิมผ่าน UI ไม่ได้
  test('TC-MXV2-164 เลขผู้เสียภาษีไม่ถูกต้องต้องไม่บันทึก และแจ้งที่ช่องเลขผู้เสียภาษี', async ({ page }) => {
    const v2 = new MedExV2Page(page);
    await v2.goto('/tax-invoice');
    const idDef = page.getByRole('main').getByRole('definition').nth(1);
    const before = await idDef.innerText();
    const bad: string[] = [];
    for (const v of ['123', '1234567890123', 'ABCDEFGHIJKLM']) {
      await page.getByRole('button', { name: 'แก้ไขข้อมูล' }).click();
      const dlg = page.getByRole('dialog', { name: /ใบกำกับภาษี/ });
      await dlg.getByRole('textbox', { name: 'เลขประจำตัวผู้เสียภาษี' }).fill(v); // ไม่แตะช่องอื่น
      await dlg.getByRole('button', { name: 'บันทึก' }).click();
      await page.waitForTimeout(1500);
      if (!(await dlg.isVisible())) { bad.push(`"${v}" บันทึกได้`); await page.reload(); continue; }
      const msg = (await dlg.innerText()).split('\n').filter((l) => /กรุณา|ต้อง|ไม่ถูก|หลัก$/.test(l) && !/^เขต/.test(l)).join(' / ');
      if (!/13 หลัก|เลข(ประจำตัว)?ผู้เสียภาษี/.test(msg)) bad.push(`"${v}" ไม่ได้บันทึก แต่ข้อความไม่ระบุช่องเลขผู้เสียภาษี: ${msg || '(ไม่มีข้อความ)'}`);
      await dlg.getByRole('button', { name: 'ยกเลิก' }).click();
    }
    await page.reload();
    await expect(idDef, 'ข้อมูลเดิมไม่เปลี่ยน').toHaveText(before);
    expect(bad).toEqual([]);
  });
});
