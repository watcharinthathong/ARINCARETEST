// สรุปผล nightly → <dir>/summary.md (+ copy screenshot เคสที่ล้ม) และพิมพ์ข้อความสั้นสำหรับ notification
import fs from 'node:fs';
import path from 'node:path';

const [dir, healthExit] = process.argv.slice(2);
const strip = (s = '') => s.replace(/\x1b\[[0-9;]*m/g, '');
const fails = [];
let pass = 0;
try {
  const rep = JSON.parse(fs.readFileSync(path.join(dir, 'smoke.json'), 'utf8'));
  const walk = (s) => {
    for (const spec of s.specs ?? []) for (const t of spec.tests) {
      const r = t.results.at(-1) ?? {};
      if (r.status === 'passed') { pass++; continue; }
      const shot = r.attachments?.find((a) => a.contentType === 'image/png' && a.path && fs.existsSync(a.path));
      const id = spec.title.split(' ')[0];
      if (shot) fs.copyFileSync(shot.path, path.join(dir, `${id}.png`));
      fails.push({ id, title: spec.title, err: strip(r.error?.message).split('\n').find((l) => l.trim()) ?? r.status, shot: !!shot });
    }
    (s.suites ?? []).forEach(walk);
  };
  rep.suites.forEach(walk);
} catch (e) {
  fails.push({ id: 'RUNNER', title: 'อ่านผล Playwright ไม่ได้', err: `${e.message} — ดู smoke.err` });
}

const health = fs.readFileSync(path.join(dir, 'health.txt'), 'utf8');
const md = [
  `# QA Nightly ${path.basename(dir)}`, '',
  `**Health:** ${healthExit === '0' ? '✅ ทุกระบบเข้าถึงได้' : '❌ มีระบบล่ม'} · **Login smoke:** ${pass} ผ่าน / ${fails.length} ล้ม`, '',
  ...(fails.length ? ['## เคสที่ล้ม', ...fails.map((f) => `- **${f.title}** — ${f.err}${f.shot ? ` ([screenshot](${f.id}.png))` : ''}`), ''] : []),
  '## Health check', '```', strip(health).trim(), '```',
].join('\n');
fs.writeFileSync(path.join(dir, 'summary.md'), md);
console.log(fails.length || healthExit !== '0'
  ? `ล้ม: ${fails.map((f) => f.id).join(', ') || 'health'}`.slice(0, 180)
  : `ผ่านครบ ${pass} ระบบ`);
