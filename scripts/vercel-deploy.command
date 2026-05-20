#!/usr/bin/env bash
# Frontend'ni Vercel'ga deploy qilish.
# IMPORTANT: Node 20 ni PATH'ning birinchisiga qo'yamiz, chunki Vercel CLI
# Node 18+ talab qiladi va default Node 16 bilan ishlamaydi.

export PATH="/opt/homebrew/opt/node@20/bin:$PATH"

cd "$(dirname "$0")/../frontend"

clear
echo "================================================="
echo "  Uzbekkomir Frontend -> Vercel deploy"
echo "================================================="
echo ""
echo "Node:   $(node --version)"
echo "Vercel: $(vercel --version 2>&1 | head -1)"
echo ""

# 1) Login bo'lganligini tekshirish
if ! vercel whoami >/dev/null 2>&1; then
    echo "==> Vercel'ga login bo'lish kerak"
    echo "    > 'Continue with GitHub' tanlang"
    echo "    > Brauzerda 'Authorize Vercel' tugmasini bosing"
    echo ""
    vercel login
    if ! vercel whoami >/dev/null 2>&1; then
        echo ""
        echo "[!] Login amalga oshmadi."
        read -p "Yopish uchun Enter bosing..."
        exit 1
    fi
    echo ""
fi

USER=$(vercel whoami 2>&1)
echo "==> Login: $USER"
echo ""
echo "==> Production deploy boshlandi (1-3 daqiqa kuting)..."
echo ""

# 2) Production deploy with demo mode
vercel --prod --yes \
    --build-env NEXT_PUBLIC_DEMO_MODE=true \
    --env NEXT_PUBLIC_DEMO_MODE=true

echo ""
echo "================================================="
echo "  Tayyor! Yuqoridagi 'Production: ...' havolasini"
echo "  brauzerda oching va menga yuboring."
echo "================================================="
read -p "Yopish uchun Enter bosing..."
