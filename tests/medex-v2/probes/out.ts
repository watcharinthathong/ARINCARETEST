import { mkdirSync } from 'node:fs';
import { join } from 'node:path';

/** โฟลเดอร์เก็บไฟล์ที่ probe เขียน (aria .yml / รูป) — เปลี่ยนได้ด้วย PROBE_OUT */
const ROOT = process.env.PROBE_OUT ?? '/private/tmp/claude-501/s/661455087745/scratchpad';
export function out(sub: string): string {
  const dir = join(ROOT, sub) + '/';
  mkdirSync(dir, { recursive: true });
  return dir;
}
