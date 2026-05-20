#!/usr/bin/env bash
# Bu skript ikki marta bosib ishga tushirsangiz, Terminal'da AI service'ni
# ochadi va kamerangizdan rasm ola boshlaydi.
# Sababi: launchd Camera ruxsatiga ega emas, lekin Terminal ega.

cd "$(dirname "$0")/../ai-service"

# AI service'ning launchd nusxasini to'xtatish (port 9000 bandligi uchun)
launchctl unload ~/Library/LaunchAgents/uz.uzbekkomir.ai.plist 2>/dev/null || true
sleep 1

echo "==> AI service Terminal ostida ishga tushmoqda..."
echo "    Bu oynani yopmang — Mac qayta yoqilganda yana shu skriptni ishga tushiring."
echo ""
exec ./.venv/bin/python main.py
