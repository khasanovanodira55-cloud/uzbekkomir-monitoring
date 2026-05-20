# Mac'da loyihani ishga tushirish — bosqichma-bosqich (UZ)

Bu hujjat **toza Mac**da loyihani 1-marta ishga tushirish uchun.
Tavsiya etiladigan yo'l — **Homebrew bilan native o'rnatish** (Docker shart emas).

## 0) Talab qilinadigan dasturlar

```bash
# Homebrew (agar yo'q bo'lsa)
/bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"

# Hammasi bitta komandada
brew install postgresql@16 redis node@20 python@3.11
```

## 1) Servislarni ishga tushirish

```bash
brew services start postgresql@16
brew services start redis
```

Tekshirish:
```bash
brew services list
# postgresql@16 — started
# redis         — started
```

## 2) Database + user

```bash
export PATH="/opt/homebrew/opt/postgresql@16/bin:$PATH"

psql postgres -c "CREATE USER uzbekkomir WITH PASSWORD 'uzbekkomir_dev' CREATEDB;"
psql postgres -c "CREATE DATABASE uzbekkomir OWNER uzbekkomir;"

# Schema yuklash
cd /Users/akmalkhasanov/CascadeProjects/uzbekkomir-monitoring
psql -U uzbekkomir -d uzbekkomir -h localhost -f database/init.sql
```

## 3) `.env` yaratish

```bash
cp .env.example .env
```

Default qiymatlar Mac'ga moslangan (`CAMERA_SOURCE=0` ichki webcam'ga).

## 4) Backend o'rnatish

```bash
cd backend
python3.11 -m venv .venv
source .venv/bin/activate
pip install --upgrade pip
pip install -r requirements.txt

# Admin user + default kamera yaratish
python -m app.seed
cd ..
```

**Eslatma:** `requirements.txt`'da `greenlet` va `email-validator` mavjud — ARM Mac'da SQLAlchemy async ishlashi uchun zarur.

## 5) AI Service o'rnatish (~10 daqiqa, ~1GB)

```bash
cd ai-service
python3.11 -m venv .venv
source .venv/bin/activate
pip install --upgrade pip
pip install -r requirements.txt
cd ..
```

PyTorch, EasyOCR, Ultralytics og'ir paketlar — birinchi marta ~1GB yuklanadi.

Birinchi ishga tushganda:
- YOLOv8n modeli (6 MB) avtomatik yuklanadi
- EasyOCR weights (~100 MB) ham yuklanadi

## 6) Frontend o'rnatish

```bash
# Agar NVM ishlatsangiz, Node 20 ga o'ting:
export PATH="/opt/homebrew/opt/node@20/bin:$PATH"
# Yoki: nvm install 20 && nvm use 20

cd frontend
npm install
cd ..
```

## 7) Har safar ishga tushirish

### Avtomatik (4 tab macOS Terminal'da)
```bash
./scripts/start-dev.sh
```

### Yoki qo'lda — 4 ta terminal tab

**Tab 1 — Postgres + Redis (faqat ishlamayotgan bo'lsa):**
```bash
brew services start postgresql@16
brew services start redis
```

**Tab 2 — Backend (port 8000):**
```bash
cd /Users/akmalkhasanov/CascadeProjects/uzbekkomir-monitoring/backend
source .venv/bin/activate
uvicorn app.main:app --reload --port 8000
```

**Tab 3 — AI Service (port 9000, webcam):**
```bash
cd /Users/akmalkhasanov/CascadeProjects/uzbekkomir-monitoring/ai-service
source .venv/bin/activate
python main.py
```

**Tab 4 — Frontend (port 3000):**
```bash
export PATH="/opt/homebrew/opt/node@20/bin:$PATH"
cd /Users/akmalkhasanov/CascadeProjects/uzbekkomir-monitoring/frontend
npm run dev
```

## 8) Webcam ruxsati (MUHIM)

Birinchi marta AI service ishga tushganda macOS **kamera ruxsati** so'raydi.

Avtomatik ochish:
```bash
open "x-apple.systempreferences:com.apple.preference.security?Privacy_Camera"
```

Quyidagi dasturlardan birini yoqing (qaerdan ishga tushirganingizga qarab):

| Ishga tushirilgan joy | Yoqish kerak |
|---|---|
| macOS Terminal.app | **Terminal** |
| iTerm2 | **iTerm** |
| Windsurf / VSCode | **Windsurf** yoki **Visual Studio Code** |

Ruxsat bergandan keyin AI service'ni qayta ishga tushiring:
```bash
./scripts/stop-dev.sh
./scripts/start-dev.sh
```

## 9) Brauzerda ochish

| Xizmat | URL |
|---|---|
| Dashboard | http://localhost:3000 |
| API docs (Swagger) | http://localhost:8000/docs |
| AI service status | http://localhost:9000 |
| Webcam jonli oqim | http://localhost:9000/stream/1 |
| Snapshot (bitta kadr) | http://localhost:9000/snapshot.jpg |

**Default kirish:**
- email: `admin@uzbekkomir.uz`
- parol: `admin123`

## 10) Sinov: webcam oldida mashina raqami ushlab turing

- Telefoningizda mashina rasmi (Google → "car license plate") oching
- Yoki haqiqiy mashina raqami qog'oziga olib boring
- AI service avtomatik aniqlaydi (~5-10 soniya CPU'da)
- Dashboard'ning o'ng tomonida "Real-time aniqlashlar" da yangi yozuv chiqadi

## 11) Keyinroq — IP kameraga o'tish

`.env` faylida bitta qator o'zgartirasiz:

```env
# Eski (webcam):
# CAMERA_SOURCE=0

# Yangi (IP kamera):
CAMERA_SOURCE=rtsp://admin:parol@192.168.1.64:554/Streaming/Channels/101
```

AI service'ni qayta ishga tushirasiz. **Kod o'zgarmaydi** — faqat config.

## 12) Korxonaning datasetini qo'shish (keyinchalik)

```bash
cd ai-service && source .venv/bin/activate

# Dataset config yarating (data.yaml):
# path: /path/to/uzbekkomir_dataset
# train: images/train
# val: images/val
# nc: 4
# names: ['coal_truck', 'empty_wagon', 'loaded_wagon', 'service_car']

# Trening (M2/M3 GPU)
yolo train data=data.yaml model=yolov8n.pt epochs=100 imgsz=640 device=mps
```

Keyin `.env` ni yangilang:
```env
YOLO_MODEL=runs/detect/train/weights/best.pt
DETECT_CLASSES=0,1,2,3
```

AI service qayta ishga tushiring — kod o'zgarmaydi.

## Tez-tez uchraydigan xatolar

### "Camera could not be opened" / "not authorized to capture video"
macOS kamera ruxsati berilmagan. Yuqorida #8 bo'limga qarang.

### "ModuleNotFoundError: greenlet"
SQLAlchemy async ARM Mac'da `greenlet` ni avtomatik o'rnatmaydi:
```bash
pip install greenlet==3.1.1
```

### "ImportError: email-validator is not installed"
```bash
pip install email-validator==2.2.0
```

### "address already in use" (port band)
Eski jarayonlar ushlab turibdi:
```bash
./scripts/stop-dev.sh
# Yoki qo'lda:
lsof -ti:8000 | xargs kill -9
lsof -ti:9000 | xargs kill -9
lsof -ti:3000 | xargs kill -9
```

### "Failed to fetch" frontend'da
Backend CORS yoki ishlamayapti:
```bash
curl http://localhost:8000/health
# {"status":"healthy"} bo'lishi kerak
```

### Backend Postgres'ga ulanmayapti
```bash
brew services list
# postgresql@16 — started bo'lishi kerak

# Tekshirish:
psql -U uzbekkomir -d uzbekkomir -h localhost -c "SELECT 1;"
```

### Frontend "next: command not found" yoki npm xato
Node 16 eski. Node 20 ishlatishingiz kerak:
```bash
export PATH="/opt/homebrew/opt/node@20/bin:$PATH"
node --version   # v20.x bo'lishi kerak
```

### Performance sekin (AI service)
- Apple Silicon (M1/M2/M3): `.env` da `YOLO_DEVICE=mps` qiling — MPS GPU
- `FRAME_FPS=10` ga tushirib ko'ring
- `YOLO_MODEL=yolov8n.pt` — eng kichik (default), kattaroq modellar sekinroq

### "Address already in use" hech qaytmas
```bash
sudo lsof -ti:PORT | xargs sudo kill -9
```

## Servislarni butunlay to'xtatish

```bash
./scripts/stop-dev.sh        # backend/AI/frontend
brew services stop postgresql@16
brew services stop redis
```
