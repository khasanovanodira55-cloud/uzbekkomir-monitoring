#!/usr/bin/env bash
# Production servislarni avtoyuklashdan o'chirish va to'xtatish.

set -e
LAUNCH_DIR="$HOME/Library/LaunchAgents"

for label in uz.uzbekkomir.backend uz.uzbekkomir.ai uz.uzbekkomir.frontend; do
    plist="$LAUNCH_DIR/$label.plist"
    if [ -f "$plist" ]; then
        launchctl unload "$plist" 2>/dev/null || true
        rm -f "$plist"
        echo "    -  $label  o'chirildi"
    fi
done

# Just in case some processes survived
lsof -ti:8000 2>/dev/null | xargs -r kill -9 2>/dev/null || true
lsof -ti:9000 2>/dev/null | xargs -r kill -9 2>/dev/null || true
lsof -ti:3000 2>/dev/null | xargs -r kill -9 2>/dev/null || true

echo ""
echo "Hamma servislar to'xtatildi va avtoyuklashdan o'chirildi."
