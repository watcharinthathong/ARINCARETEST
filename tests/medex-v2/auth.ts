import fs from 'node:fs';
import { test, type Browser } from '@playwright/test';
import { MedExV2Page } from '../../pages/MedExV2Page.js';

/** storageState ร่วมของ spec V2 (ร้าน Watcharin TestTest 1469) — login ใหม่ถ้าไฟล์เก่าเกิน 30 นาที */
export const STATE = 'test-results/.medex-v2-state.json';

async function saveLogin(browser: Browser) {
  const ctx = await browser.newContext({ storageState: { cookies: [], origins: [] } });
  await new MedExV2Page(await ctx.newPage()).login();
  await ctx.storageState({ path: STATE });
  await ctx.close();
}

/** เรียกใน test.describe: login ครั้งเดียวแล้วใช้ session เดิมทุกเทส */
export function useLoggedIn() {
  test.beforeAll(async ({ browser }) => {
    if (!fs.existsSync(STATE) || Date.now() - fs.statSync(STATE).mtimeMs > 30 * 60_000) await saveLogin(browser);
  });
  test.use({ storageState: STATE });
}
