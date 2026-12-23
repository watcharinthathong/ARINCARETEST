#!/bin/zsh
# ติดตั้ง/ถอน launchd job รัน scripts/nightly/run.sh จันทร์–ศุกร์ 07:30 (เครื่องหลับ = รันตอนตื่น)
#   scripts/nightly/install.sh            ติดตั้ง
#   scripts/nightly/install.sh uninstall  ถอน
LABEL=com.arincare.qa-nightly
PLIST=~/Library/LaunchAgents/$LABEL.plist
launchctl bootout gui/$UID/$LABEL 2>/dev/null
APP=~/Applications/"QA Nightly.app"
[[ $1 == uninstall ]] && { rm -rf $PLIST $APP; echo "ถอนแล้ว"; exit 0; }
ROOT=${0:A:h:h:h}
# launchd อ่าน ~/Documents ไม่ได้ (macOS TCC) → ห่อเป็น app ที่ขอสิทธิ์ "โฟลเดอร์ Documents" ครั้งแรกครั้งเดียว
mkdir -p ~/Applications && rm -rf $APP
osacompile -o $APP -e "do shell script \"/bin/zsh '$ROOT/scripts/nightly/run.sh' >> '$ROOT/results/nightly/launchd.log' 2>&1\""
DAYS=""; for d in 1 2 3 4 5; do DAYS+="<dict><key>Weekday</key><integer>$d</integer><key>Hour</key><integer>7</integer><key>Minute</key><integer>30</integer></dict>"; done
cat > $PLIST <<XML
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>Label</key><string>$LABEL</string>
  <key>ProgramArguments</key><array><string>/usr/bin/open</string><string>-W</string><string>$APP</string></array>
  <key>StartCalendarInterval</key><array>$DAYS</array>
</dict></plist>
XML
mkdir -p $ROOT/results/nightly
launchctl bootstrap gui/$UID $PLIST && echo "ติดตั้งแล้ว: จ–ศ 07:30 → $ROOT/results/nightly/ (ทดสอบทันที: launchctl kickstart gui/$UID/$LABEL — ครั้งแรกกด Allow ให้ \"QA Nightly\" เข้าถึง Documents)"
