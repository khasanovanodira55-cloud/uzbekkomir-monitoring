#!/usr/bin/env python3
"""Mock AI service: post realistic detections so the dashboard has data to show.

Usage:
    backend/.venv/bin/python scripts/seed_detections.py
"""
import time
import random
from datetime import datetime, timezone, timedelta
import requests

BACKEND = "http://localhost:8000"
AI_TOKEN = "ai-service-internal-token-change-me"  # matches .env default
HEADERS = {"X-AI-Token": AI_TOKEN, "Content-Type": "application/json"}

# (plate, class_name, label) — covers all 3 categories
SAMPLES = [
    ("01A123BC", "truck", "yuk-1"),
    ("01B456DE", "truck", "yuk-2"),
    ("80B222CC", "truck", "vagon-1"),     # registered as wagon in DB
    ("80C333DD", "truck", "vagon-2"),
    ("01D555HH", "car",   "yengil-1"),
    ("99X999XX", "car",   "yengil-noma'lum"),
    ("01A123BC", "truck", "TAKRORIY"),    # ⚠️ same shift repeat
]

now = datetime.now(timezone.utc)

for i, (plate, cls, label) in enumerate(SAMPLES):
    payload = {
        "camera_id": 1,
        "track_id": 100 + i,
        "class_name": cls,
        "confidence": round(random.uniform(0.75, 0.96), 2),
        "bbox_x": random.randint(100, 400),
        "bbox_y": random.randint(100, 300),
        "bbox_w": random.randint(200, 400),
        "bbox_h": random.randint(150, 300),
        "plate_text": plate,
        "plate_conf": round(random.uniform(0.75, 0.95), 2),
        "detected_at": (now - timedelta(seconds=(len(SAMPLES) - i) * 30)).isoformat(),
    }
    r = requests.post(f"{BACKEND}/api/detections", json=payload, headers=HEADERS, timeout=10)
    if r.ok:
        d = r.json()
        print(f"  + {label:20s} plate={plate}  detection_id={d['id']}")
    else:
        print(f"  ! {label}: HTTP {r.status_code} {r.text[:200]}")
    time.sleep(0.2)

print("\nDone. Reload http://localhost:3000/dashboard")
