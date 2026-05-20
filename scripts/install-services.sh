#!/usr/bin/env bash
# Production rejimda 3 ta servisni macOS launchd ostiga joylashtirish.
# Ishga tushirilgandan keyin Mac qayta yoqilganda hammasi avtomatik ishlaydi.
#
# Foydalanish:
#     ./scripts/install-services.sh    # avtoyuklashga qo'shish + ishga tushirish
#     ./scripts/uninstall-services.sh  # o'chirish

set -e
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
LAUNCH_DIR="$HOME/Library/LaunchAgents"
LOG_DIR="$ROOT/logs"
mkdir -p "$LAUNCH_DIR" "$LOG_DIR"

echo "==> Production launchd plistlarini o'rnatish..."
echo "    Workspace: $ROOT"
echo "    Logs:      $LOG_DIR"
echo ""

# ----------- BACKEND -----------
cat > "$LAUNCH_DIR/uz.uzbekkomir.backend.plist" <<EOF
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN"
  "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
    <key>Label</key>
    <string>uz.uzbekkomir.backend</string>
    <key>ProgramArguments</key>
    <array>
        <string>$ROOT/backend/.venv/bin/uvicorn</string>
        <string>app.main:app</string>
        <string>--host</string><string>0.0.0.0</string>
        <string>--port</string><string>8000</string>
    </array>
    <key>WorkingDirectory</key>
    <string>$ROOT/backend</string>
    <key>RunAtLoad</key><true/>
    <key>KeepAlive</key><true/>
    <key>StandardOutPath</key>
    <string>$LOG_DIR/backend.log</string>
    <key>StandardErrorPath</key>
    <string>$LOG_DIR/backend.err</string>
    <key>EnvironmentVariables</key>
    <dict>
        <key>PATH</key>
        <string>/usr/local/bin:/opt/homebrew/bin:/usr/bin:/bin</string>
    </dict>
</dict>
</plist>
EOF

# ----------- AI SERVICE -----------
cat > "$LAUNCH_DIR/uz.uzbekkomir.ai.plist" <<EOF
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN"
  "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
    <key>Label</key>
    <string>uz.uzbekkomir.ai</string>
    <key>ProgramArguments</key>
    <array>
        <string>$ROOT/ai-service/.venv/bin/python</string>
        <string>main.py</string>
    </array>
    <key>WorkingDirectory</key>
    <string>$ROOT/ai-service</string>
    <key>RunAtLoad</key><true/>
    <key>KeepAlive</key><true/>
    <key>StandardOutPath</key>
    <string>$LOG_DIR/ai.log</string>
    <key>StandardErrorPath</key>
    <string>$LOG_DIR/ai.err</string>
    <key>EnvironmentVariables</key>
    <dict>
        <key>PATH</key>
        <string>/usr/local/bin:/opt/homebrew/bin:/usr/bin:/bin</string>
    </dict>
</dict>
</plist>
EOF

# ----------- FRONTEND (production) -----------
cat > "$LAUNCH_DIR/uz.uzbekkomir.frontend.plist" <<EOF
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN"
  "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
    <key>Label</key>
    <string>uz.uzbekkomir.frontend</string>
    <key>ProgramArguments</key>
    <array>
        <string>/opt/homebrew/opt/node@20/bin/node</string>
        <string>$ROOT/frontend/node_modules/next/dist/bin/next</string>
        <string>start</string>
        <string>--port</string><string>3000</string>
    </array>
    <key>WorkingDirectory</key>
    <string>$ROOT/frontend</string>
    <key>RunAtLoad</key><true/>
    <key>KeepAlive</key><true/>
    <key>StandardOutPath</key>
    <string>$LOG_DIR/frontend.log</string>
    <key>StandardErrorPath</key>
    <string>$LOG_DIR/frontend.err</string>
    <key>EnvironmentVariables</key>
    <dict>
        <key>PATH</key>
        <string>/opt/homebrew/opt/node@20/bin:/usr/local/bin:/opt/homebrew/bin:/usr/bin:/bin</string>
        <key>NODE_ENV</key>
        <string>production</string>
    </dict>
</dict>
</plist>
EOF

echo "==> Eski jarayonlarni to'xtatish (agar ishlayotgan bo'lsa)..."
lsof -ti:8000 2>/dev/null | xargs -r kill -9 2>/dev/null || true
lsof -ti:9000 2>/dev/null | xargs -r kill -9 2>/dev/null || true
lsof -ti:3000 2>/dev/null | xargs -r kill -9 2>/dev/null || true
sleep 1

echo "==> launchd ga yuklash..."
for label in uz.uzbekkomir.backend uz.uzbekkomir.ai uz.uzbekkomir.frontend; do
    launchctl unload "$LAUNCH_DIR/$label.plist" 2>/dev/null || true
    launchctl load -w "$LAUNCH_DIR/$label.plist"
    echo "    +  $label"
done

echo ""
echo "==> 10 soniya kuting (servislarni yuklash)..."
sleep 10

echo ""
echo "==> Servislar holati:"
for port in 8000 9000 3000; do
    code=$(curl -s -o /dev/null -w "%{http_code}" "http://localhost:$port/" -m 2 || echo "000")
    name="?"
    case $port in
        8000) name="Backend  " ;;
        9000) name="AI       " ;;
        3000) name="Frontend " ;;
    esac
    if [ "$code" = "200" ] || [ "$code" = "404" ] || [ "$code" = "307" ]; then
        echo "    [OK]  $name (port $port)  HTTP $code"
    else
        echo "    [!!]  $name (port $port)  HTTP $code (qarang $LOG_DIR/$name.err)"
    fi
done

echo ""
echo "===================================================="
echo "  OK! Servislar avtoyuklashga qo'shildi."
echo "  Mac qayta yoqilsa ham hammasi o'zi ishga tushadi."
echo ""
echo "  Dashboard:  http://localhost:3000"
echo "  API docs:   http://localhost:8000/docs"
echo "  Loglar:     $LOG_DIR/"
echo ""
echo "  Holat:      ./scripts/status.sh"
echo "  Toxtatish:  ./scripts/uninstall-services.sh"
echo "===================================================="
