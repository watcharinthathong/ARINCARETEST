import { expect, type Page } from '@playwright/test';

/** MedEx React V2 (Next.js) บน medex-stg — selector จาก docs/medex-v2-discovery/ */
export const MEDEX_V2_URL = process.env.MEDEX_BASE_URL ?? 'https://medex-stg.arincare.com';

export class MedExV2Page {
  constructor(readonly page: Page) {}

  url(path = '/') {
    return MEDEX_V2_URL + path;
  }

  async goto(path = '/') {
    await this.page.goto(this.url(path));
    await this.page.waitForLoadState('networkidle').catch(() => {});
  }

  // ---------- login ----------
  readonly email = () => this.page.locator('#login-email');
  readonly password = () => this.page.locator('#login-password');
  readonly loginButton = () => this.page.getByRole('button', { name: 'เข้าสู่ระบบ' });

  async login(user = process.env.TEST_USERNAME ?? '', pass = process.env.TEST_PASSWORD ?? '') {
    await this.page.goto(this.url('/login'), { waitUntil: 'networkidle' });
    await this.email().fill(user);
    await this.password().fill(pass);
    await this.loginButton().click();
    await this.page.waitForURL((u) => !u.pathname.includes('login'), { timeout: 30_000 });
  }

  // ---------- header ----------
  readonly header = () => this.page.getByRole('banner');
  readonly shipTo = () => this.page.getByRole('region', { name: 'ข้อมูลการจัดส่ง' });
  readonly logo = () => this.page.getByRole('link', { name: 'MedEx หน้าแรก' });
  readonly searchBox = () => this.page.getByRole('combobox', { name: /ค้นหา/ });
  readonly searchButton = () => this.header().getByRole('button', { name: 'ค้นหา' });
  readonly suggestions = () => this.page.getByRole('listbox', { name: 'คำแนะนำการค้นหา' });
  readonly rewardsChip = () => this.header().getByRole('link', { name: /^MedEx .+ · [\d,.]+ pt$/ });
  readonly buyAgain = () => this.header().getByRole('link', { name: 'ซื้ออีกครั้ง' });
  readonly accountButton = () => this.page.getByRole('button', { name: 'บัญชีผู้ใช้งาน' });
  readonly cartLink = () => this.header().getByRole('link', { name: /^ตะกร้าสินค้า( \d+ รายการ)?$/ /* ตะกร้าว่างไม่มีจำนวน */ });
  readonly categoryNav = () => this.page.getByRole('navigation', { name: 'หมวดหมู่สินค้า' });
  readonly megaMenuButton = () => this.categoryNav().getByRole('button', { name: 'หมวดหมู่' });
  readonly megaMenu = () => this.page.getByRole('region', { name: 'เมนูหมวดหมู่สินค้า' });
  readonly footer = () => this.page.getByRole('contentinfo');

  async search(q: string) {
    await this.searchBox().fill(q);
    await this.searchBox().press('Enter');
    await this.page.waitForLoadState('networkidle').catch(() => {});
  }

  // ---------- ผลค้นหา ----------
  readonly resultHeading = () => this.page.getByRole('heading', { level: 1, name: /^ผลการค้นหา/ });
  readonly resultCount = () => this.page.getByText(/^\d+ รายการ$/).first();
  readonly filterGroup = (name: 'หมวดหมู่สินค้า' | 'กลุ่มยา' | 'ผู้ผลิต') =>
    this.page.getByRole('button', { name, exact: true });
  readonly pager = () => this.page.getByRole('navigation', { name: 'แบ่งหน้าผลการค้นหา' });
  readonly addToCartButtons = () => this.page.getByRole('button', { name: 'ใส่ตะกร้า' });

  /** ตัวเลขท้าย label ของ checkbox ตัวกรอง เช่น "อาหารเสริม1" → 1 */
  async filterCount(box: import('@playwright/test').Locator): Promise<number> {
    const text = await box.evaluate((e) => (e.closest('label') ?? e.parentElement)?.textContent ?? '');
    return Number(text.match(/(\d+)\s*$/)?.[1]);
  }

  async resultTotal(): Promise<number> {
    return Number((await this.resultCount().innerText()).replace(/\D/g, ''));
  }

  async expectNoHorizontalScroll() {
    const overflow = await this.page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow, 'ไม่ควรมี scroll แนวนอน').toBeLessThanOrEqual(1);
  }
}
