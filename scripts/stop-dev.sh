#!/usr/bin/env bash
# Barcha dev xizmatlarini to'xtatish
set -e

echo ">> Backend (port 8000) to'xtatilmoqda…"
lsof -ti:8000 2>/dev/null | xargs -r kill -9 2>/dev/null || true
pkill -9 -f "uvicorn app.main:app" 2>/dev/null || true

echo ">> AI Service (port 9000) to'xtatilmoqda…"
lsof -ti:9000 2>/dev/null | xargs -r kill -9 2>/dev/null || true
pkill -9 -f "python main.py" 2>/dev/null || true

echo ">> Frontend (port 3000) to'xtatilmoqda…"
lsof -ti:3000 2>/dev/null | xargs -r kill -9 2>/dev/null || true
pkill -9 -f "next dev" 2>/dev/null || true

sleep 1

echo ""
echo ">> Holat:"
for port in 3000 8000 9000; do
    if lsof -ti:$port >/dev/null 2>&1; then
        echo "  Port $port — hali ishlamoqda ⚠️"
    else
        echo "  Port $port — to'xtatildi ✓"
    fi
done

echo ""
echo "Postgres + Redis tegmadi (ular doimo background'da turishi mumkin)."
echo "Agar ularni ham to'xtatmoqchi bo'lsangiz:"
echo "  brew services stop postgresql@16"
echo "  brew services stop redis"
