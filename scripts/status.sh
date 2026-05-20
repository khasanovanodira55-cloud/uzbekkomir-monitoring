#!/usr/bin/env bash
# Hamma servislar holati va so'nggi loglarni ko'rsatish.

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
LOG_DIR="$ROOT/logs"

printf "\n%-15s %-8s %-10s %-30s\n" "SERVIS" "PORT" "HOLAT" "PID"
printf '%.s-' {1..70}; printf "\n"

declare -a services=(
    "Backend|8000|uz.uzbekkomir.backend"
    "AI Service|9000|uz.uzbekkomir.ai"
    "Frontend|3000|uz.uzbekkomir.frontend"
)

for svc in "${services[@]}"; do
    IFS='|' read -r name port label <<< "$svc"
    pid=$(lsof -ti:$port 2>/dev/null | head -1 || echo "—")
    code=$(curl -s -o /dev/null -w "%{http_code}" "http://localhost:$port/" -m 2 || echo "000")
    if [ "$code" = "200" ] || [ "$code" = "404" ] || [ "$code" = "307" ]; then
        status="✓ ishlamoqda"
    else
        status="✗ ishlamayapti"
    fi
    printf "%-15s %-8s %-10s %-30s\n" "$name" "$port" "$status" "PID $pid"
done

printf '%.s-' {1..70}; printf "\n"

if [ -d "$LOG_DIR" ]; then
    echo ""
    echo "Log fayllar (so'nggi 5 qator):"
    for f in backend ai frontend; do
        if [ -f "$LOG_DIR/$f.err" ]; then
            errs=$(tail -n 5 "$LOG_DIR/$f.err" 2>/dev/null | grep -v '^$' || true)
            if [ -n "$errs" ]; then
                echo ""
                echo "  $LOG_DIR/$f.err :"
                echo "$errs" | sed 's/^/      /'
            fi
        fi
    done
fi
