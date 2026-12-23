#!/bin/zsh
# Nightly QA: health check 8 ระบบ + login smoke → สรุปที่ results/nightly/<วันที่>/ + แจ้งเตือน macOS
# รันเอง: scripts/nightly/run.sh · ตั้งเวลา: scripts/nightly/install.sh
cd "${0:A:h}/../.." || exit 1
export PATH=/opt/homebrew/bin:/usr/local/bin:$PATH
D=results/nightly/$(date +%F); mkdir -p $D

npm run -s health > $D/health.txt 2>&1; H=$?
# HEADLESS=false: api-stg บล็อก UA HeadlessChrome (ดู tests/smoke/nightly-login.spec.ts)
HEADLESS=false npx playwright test tests/smoke/nightly-login.spec.ts --project=chromium --reporter=json \
  > $D/smoke.json 2> $D/smoke.err; T=$?

MSG=$(node scripts/nightly/summary.mjs $D $H)
osascript -e "display notification \"$MSG\" with title \"QA Nightly $( [[ $H$T == 00 ]] && echo ✅ || echo ❌ )\" sound name \"Glass\""
[[ $H$T == 00 ]] || open $D/summary.md
