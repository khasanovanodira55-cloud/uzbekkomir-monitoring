# Uzbekko'mir — Industrial AI Vehicle Monitoring System

Industrial-grade AI sistem: ko'mir/kon kompaniyalari uchun mashina va vagonlarni
CCTV/IP kameralar orqali real-time aniqlash, raqamini o'qish va monitoring qilish.

> **Mahalliy rejim:** Hozir Mac kompyuteringizdagi webcam'ga moslab sozlangan.
> Keyinchalik `CAMERA_SOURCE` ni RTSP linkka almashtirib, ishlab chiqarish
> tarmoq kameralariga ulasangiz, sistem qayta ishlab chiqishsiz ishlayveradi.

---

## 1. Arxitektura

```
              ┌──────────────────────┐
              │  Webcam / IP Camera  │
              │  (RTSP / USB / file) │
              └──────────┬───────────┘
                         │  raw frames
                         ▼
              ┌──────────────────────┐
              │   AI Service         │
              │   FastAPI worker     │
              │   ├─ YOLOv8 detect   │
              │   ├─ Tracker (IoU)   │
              │   ├─ EasyOCR plate   │
              │   └─ MJPEG endpoint  │
              └──────┬───────────┬───┘
        HTTP POST   │           │  MJPEG stream
       detections   │           │  (annotated)
                    ▼           ▼
        ┌────────────────────────────┐
        │   Backend (FastAPI)        │
        │   ├─ REST API              │
        │   ├─ JWT Auth + RBAC       │
        │   ├─ WebSocket /ws         │
        │   └─ Redis Pub/Sub         │
        └──────┬─────────────┬───────┘
               │             │
               ▼             ▼
        ┌──────────────┐  ┌───────┐
        │ PostgreSQL   │  │ Redis │
        │ (history)    │  │ (live)│
        └──────────────┘  └───────┘
                    ▲
                    │ WebSocket + REST
                    │
        ┌────────────────────────────┐
        │   Frontend (Next.js)       │
        │   ├─ Live MJPEG stream     │
        │   ├─ Real-time detections  │
        │   ├─ Vehicles / Cameras    │
        │   └─ Analytics & Reports   │
        └────────────────────────────┘
```

---

## 2. Tech stack

| Qatlam | Texnologiya |
|---|---|
| AI / CV | Python 3.11, OpenCV, Ultralytics YOLOv8, EasyOCR, PyTorch |
| Backend | FastAPI, SQLAlchemy 2, Pydantic v2, asyncpg, WebSocket |
| Auth | JWT (python-jose), bcrypt (passlib) |
| Database | PostgreSQL 16, Redis 7 |
| Frontend | Next.js 14 (App Router), React 18, TypeScript, Tailwind CSS, Recharts |
| Deploy | Docker, Docker Compose, Nginx (prod) |

---

## 3. Folder struktura

```
uzbekkomir-monitoring/
├── README.md
├── docker-compose.yml
├── .env.example
├── database/
│   └── init.sql                  # PostgreSQL schema + indexes
├── backend/
│   ├── Dockerfile
│   ├── requirements.txt
│   └── app/
│       ├── main.py                # FastAPI entry
│       ├── config.py              # Pydantic settings
│       ├── database.py            # SQLAlchemy engine + session
│       ├── models.py              # ORM models
│       ├── schemas.py             # Pydantic DTOs
│       ├── security.py            # JWT + password hash
│       ├── dependencies.py        # Auth + RBAC deps
│       ├── ws_manager.py          # WebSocket pool
│       ├── redis_client.py        # Redis pub/sub
│       ├── seed.py                # Initial admin + demo data
│       └── routers/
│           ├── auth.py
│           ├── users.py
│           ├── cameras.py
│           ├── sections.py
│           ├── vehicles.py
│           ├── detections.py
│           ├── analytics.py
│           └── ws.py
├── ai-service/
│   ├── Dockerfile
│   ├── requirements.txt
│   ├── main.py                    # FastAPI + worker loop
│   ├── config.py
│   ├── camera.py                  # Webcam / RTSP abstraction
│   ├── detector.py                # YOLOv8 wrapper
│   ├── ocr.py                     # EasyOCR wrapper
│   ├── tracker.py                 # Simple IoU tracker
│   └── backend_client.py          # HTTP client → backend
├── frontend/
│   ├── Dockerfile
│   ├── package.json
│   ├── next.config.js
│   ├── tsconfig.json
│   ├── tailwind.config.ts
│   ├── postcss.config.js
│   ├── app/
│   │   ├── layout.tsx
│   │   ├── globals.css
│   │   ├── page.tsx
│   │   ├── login/page.tsx
│   │   └── dashboard/
│   │       ├── layout.tsx
│   │       ├── page.tsx
│   │       ├── vehicles/page.tsx
│   │       ├── cameras/page.tsx
│   │       └── analytics/page.tsx
│   ├── components/
│   │   ├── Sidebar.tsx
│   │   ├── StatsCards.tsx
│   │   ├── LiveStream.tsx
│   │   ├── DetectionsFeed.tsx
│   │   └── AnalyticsCharts.tsx
│   └── lib/
│       ├── api.ts
│       ├── auth.ts
│       └── ws.ts
└── scripts/
    └── start-dev.sh
```

---

## 4. Tez ishga tushirish (Mac, webcam bilan)

### 4.1 Talablar

- macOS 13+
- **Homebrew** (yoki Docker Desktop alternativasi)
- **Python 3.11+**
- **Node.js 18+** (NVM ishlatsangiz `nvm use 20`)
- Webcam (qurilmaga ulangan yoki ichki kamera)

### 4.2 1-marta sozlash (brew variant — TAVSIYA)

```bash
cd /Users/akmalkhasanov/CascadeProjects/uzbekkomir-monitoring

# .env yaratish
cp .env.example .env

# Postgres + Redis + Node 20 ni native o'rnatish (Docker kerak emas)
brew install postgresql@16 redis node@20
brew services start postgresql@16
brew services start redis

# Database + user yaratish
export PATH="/opt/homebrew/opt/postgresql@16/bin:$PATH"
psql postgres -c "CREATE USER uzbekkomir WITH PASSWORD 'uzbekkomir_dev' CREATEDB;"
psql postgres -c "CREATE DATABASE uzbekkomir OWNER uzbekkomir;"
psql -U uzbekkomir -d uzbekkomir -h localhost -f database/init.sql

# Yoki Docker bilan ham mumkin:
# docker compose up -d postgres redis

# Backend venv
cd backend
python3.11 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
python -m app.seed          # admin yaratadi + demo data
cd ..

# AI service venv (alohida — torch og'ir)
cd ai-service
python3.11 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cd ..

# Frontend
cd frontend
npm install
cd ..
```

### 4.3 Har safar ishga tushirish (4 ta terminal)

```bash
# T1 — infra (brew variant)
brew services start postgresql@16
brew services start redis
# Yoki: docker compose up -d postgres redis

# T2 — backend
cd backend && source .venv/bin/activate
uvicorn app.main:app --reload --port 8000

# T3 — AI service (webcam ochadi, ruxsat so'raydi)
cd ai-service && source .venv/bin/activate
python main.py

# T4 — frontend (Node 20 talab qiladi)
export PATH="/opt/homebrew/opt/node@20/bin:$PATH"
cd frontend && npm run dev
```

Yoki bir komandada hammasini ishga tushirish/to'xtatish:

```bash
./scripts/start-dev.sh    # boshlash
./scripts/stop-dev.sh     # to'xtatish
```

Brauzerda:

- Dashboard: `http://localhost:3000`
- API docs:  `http://localhost:8000/docs`
- MJPEG:     `http://localhost:9000/stream/1`

Default admin:

```
email:    admin@uzbekkomir.uz
password: admin123
```

### 4.4 Webcam ruxsati (macOS)

Birinchi ishga tushirganda Mac kameraga ruxsat so'raydi:

```
System Settings → Privacy & Security → Camera → [dasturni yoqing] ✓
```

Qaysi dasturga ruxsat berish kerak — qaerdan AI service ishga tushirilganiga bog'liq:

| AI ishga tushirilgan joy | Ruxsat beriladigan dastur |
|---|---|
| macOS Terminal.app | **Terminal** |
| iTerm2 | **iTerm** |
| Windsurf/VSCode integrated terminal | **Windsurf** yoki **Visual Studio Code** |

Avtomatik ochish uchun:
```bash
open "x-apple.systempreferences:com.apple.preference.security?Privacy_Camera"
```

---

## 5. Kameradan RTSP'ga o'tish

`.env` faylida bitta qator o'zgartirasiz:

```env
# Webcam (default)
CAMERA_SOURCE=0

# IP kamera (RTSP) — tarmoq kameralariga ulanganda
CAMERA_SOURCE=rtsp://admin:password@192.168.1.64:554/Streaming/Channels/101
```

Bir nechta kameralarni qo'shish uchun `cameras` jadvaliga yozasiz va AI service har biri uchun alohida worker thread ishga tushiradi.

---

## 6. AI modellari

| Vazifa | Model | Holat |
|---|---|---|
| Vehicle detection | YOLOv8n (COCO: car, truck, bus) | ✅ pretrained, darhol ishlaydi |
| License plate detection | YOLOv8 custom | 🔧 keyin train qilish kerak |
| OCR (raqam o'qish) | EasyOCR (en + ru) | ✅ pretrained |
| Wagon number | YOLOv8 custom | 🔧 keyin train qilish kerak |

Custom train uchun `docs/training.md` qarang (keyinchalik qo'shamiz).

---

## 7. Xavfsizlik

- JWT access token (30 min) + refresh token (7 kun)
- Bcrypt password hashing
- Role-based access: `admin`, `operator`, `viewer`
- CORS faqat frontend originiga
- Production: HTTPS via Nginx + Let's Encrypt
- Redis va Postgres faqat ichki tarmoqda (Docker network)
- Camera stream basic auth (production'da)

---

## 8. Production deploy (Ubuntu)

`docker compose --profile prod up -d` — barcha servislarni Nginx orqada
ko'taradi. Detali `docs/deploy.md` (keyin qo'shamiz).

---

## 9. Roadmap

- [ ] Custom YOLOv8 train pipeline (license plate + wagon)
- [ ] DeepSORT tracker (hozir oddiy IoU)
- [ ] Multi-camera fan-out worker
- [ ] PDF report export
- [ ] Telegram bot notifications
- [ ] Edge inference (NVIDIA Jetson)
- [ ] WebRTC low-latency stream

---

## 10. Litsenziya

Internal — Uzbekko'mir.
