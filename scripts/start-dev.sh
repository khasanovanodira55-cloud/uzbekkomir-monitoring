#!/usr/bin/env bash
# Mac uchun barcha xizmatlarni avtomatik ishga tushirish.
# Postgres + Redis brew background'da, qolganlari macOS Terminal tab'larida.

set -e
ROOT="$(cd "$(dirname "$0")/.." && pwd)"

# ---------- Postgres + Redis ----------
echo ">> [1/4] Postgres + Redis (brew services)…"
if command -v brew >/dev/null 2>&1; then
    brew services start postgresql@16 >/dev/null 2>&1 || true
    brew services start redis >/dev/null 2>&1 || true
elif command -v docker >/dev/null 2>&1; then
    (cd "$ROOT" && docker compose up -d postgres redis)
else
    echo "ERROR: brew yoki docker o'rnatilmagan!"
    exit 1
fi
sleep 2

# ---------- Backend ----------
echo ">> [2/4] Backend (port 8000)…"
osascript <<EOF
tell application "Terminal"
    do script "cd $ROOT/backend && source .venv/bin/activate && uvicorn app.main:app --reload --port 8000"
end tell
EOF

# ---------- AI Service ----------
echo ">> [3/4] AI Service (port 9000) — webcam ruxsati kerak…"
osascript <<EOF
tell application "Terminal"
    do script "cd $ROOT/ai-service && source .venv/bin/activate && python main.py"
end tell
EOF

# ---------- Frontend ----------
echo ">> [4/4] Frontend (port 3000) — Node 20…"
osascript <<EOF
tell application "Terminal"
    do script "export PATH='/opt/homebrew/opt/node@20/bin:\$PATH' && cd $ROOT/frontend && npm run dev"
end tell
EOF

echo ""
echo "Hammasi ishga tushdi. ~15 soniya kuting va brauzerda oching:"
echo "  Dashboard: http://localhost:3000"
echo "  API docs:  http://localhost:8000/docs"
echo "  MJPEG:     http://localhost:9000/stream/1"
echo ""
echo "To'xtatish: ./scripts/stop-dev.sh"
