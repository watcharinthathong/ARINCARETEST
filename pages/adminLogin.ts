import { Page } from '@playwright/test';

/**
 * Shared login sequence for the Admin panel (admin-stg.arincare.com) — a separate
 * Laravel app from the customer site, with its own login form (`input[type="password"]`,
 * not `input[name="password"]`).
 */
export async function adminLogin(page: Page, baseUrl: string, email: string, password: string) {
  await page.goto(`${baseUrl}/login`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#preloader', { state: 'hidden', timeout: 15000 }).catch(() => {});
  await page.locator('input[name="email"]').fill(email);
  await page.locator('input[type="password"]').fill(password);
  await page.locator('#login-btn').click();
  await page.waitForLoadState('networkidle').catch(() => {});
}

/**
 * ภาพหลักฐานรายเคส → results/ocr-gr/admin-shots/<TC-ID>.png (ไม่อยู่ใน git — มีข้อมูลบริษัทอื่นบน staging)
 * ปิดทับ (mask) ทุกช่องที่มี URL Gemini / API key (BUG-OCR-36) ก่อนบันทึก
 */
export async function adminShot(page: Page, title: string) {
  const id = title.match(/TC-[A-Z]+-\d+\w*/)?.[0];
  if (!id || page.isClosed()) return;
  const fs = await import('fs');
  const dir = new URL('../results/ocr-gr/admin-shots/', import.meta.url).pathname;
  fs.mkdirSync(dir, { recursive: true });
  const secret = page.locator('td, pre, code, textarea, dd, li').filter({ hasText: /generativelanguage|[?&]key=/ });
  await page.screenshot({ path: `${dir}${id}.png`, mask: [secret], maskColor: '#222' }).catch(() => {});
}
