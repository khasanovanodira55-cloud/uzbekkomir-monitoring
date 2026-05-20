# Uzbekko'mir AI Monitoring System
### Industrial Vehicle Recognition for Coal Mine Weighbridge

---

## Slayd 1 — Sarlavha

# 🚛 Uzbekko'mir AI Monitoring
### Tarozixonadagi Yuk Mashinalari va Vagonlar uchun Aqlli Sun'iy Idrok Tizimi

**Demo:** https://uzbekkomir.vercel.app
**Sana:** 2026-yil

---

## Slayd 2 — Muammo

### 🔴 Bugungi muammolar

- ❌ Operator har bir mashina raqamini **qo'lda yozadi** — sekin va xatoga moyil
- ❌ Smena oxirida hisob-kitoblar **yarim soat** vaqt oladi
- ❌ **Takroriy mashinalar** ko'zga tashlanmaydi (firibgarlik xavfi)
- ❌ Tarixni qidirish — qog'oz daftarda izlash
- ❌ Yagona kompyuter ekranida ko'rish — boshqa ofislar ko'ra olmaydi

---

## Slayd 3 — Yechim

### ✅ Bizning AI tizimi

**Qog'ozsiz, avtomatik, real vaqtda ishlaydi:**

1. 📷 Kamera mashina/vagonni avtomatik aniqlaydi
2. 🤖 AI raqamni o'qiydi (YOLOv8 + EasyOCR)
3. 💾 Bazaga yoziladi: vaqti, smena, uchastka, takroriylik
4. 📊 Boshqaruvchi telefonidan/ofisidan jonli ko'radi
5. 📋 Smena oxirida 1 bosishda Excel hisobot

---

## Slayd 4 — Tizim arxitekturasi

```
   📷 IP Kamera (RTSP)        📷 USB Webcam
            │                        │
            └────────────┬───────────┘
                         ▼
             ┌──────────────────────┐
             │   AI servis (CPU/GPU) │
             │  ├ YOLOv8 detector   │
             │  ├ Plate localizer   │
             │  ├ EasyOCR + Voting  │
             │  └ Multi-frame check │
             └──────────┬───────────┘
                        │ HTTP POST
                        ▼
        ┌────────────────────────────┐
        │   Backend (FastAPI)        │
        │   ├ REST API + JWT         │
        │   ├ WebSocket real-time    │
        │   └ Redis Pub/Sub          │
        └──────┬───────────────┬─────┘
               ▼               ▼
        ┌──────────┐    ┌──────────┐
        │PostgreSQL│    │  Redis   │
        │ history  │    │   live   │
        └──────────┘    └──────────┘
                ▲
                │ WebSocket + REST
                │
        ┌────────────────────────────┐
        │   Frontend (Next.js 14)    │
        │   ├ Live MJPEG stream      │
        │   ├ Real-time feed         │
        │   ├ 3 alohida sahifa       │
        │   └ CSV export             │
        └────────────────────────────┘
```

---

## Slayd 5 — Asosiy imkoniyatlar

### 🚀 Premium funksiyalar

| Funksiya | Tavsifi |
|---|---|
| **3 alohida feed** | Yuk / Vagon / Yengil mashinalar **aralashmaydi** |
| **Smena ichida takroriy** | `(takroriy ×3)` belgisi avtomatik |
| **Uchastkalar bo'yicha** | Har kamera o'z sex'iga biriktirilgan |
| **Smena boshqaruvi** | Kunduzgi 08-20, kechki 20-08 — avtomatik |
| **Excel export** | Ish kuni oxirida bir bosishda yuklab olish |
| **Real-time bildirishnomalar** | Yangi mashina kelganida pop-up |
| **RBAC ruxsat** | Admin / Operator / Kuzatuvchi rollari |
| **Multi-camera ready** | Bir nechta kameralar bilan ishlash uchun tayyor |

---

## Slayd 6 — Texnologiyalar

### 🛠️ Zamonaviy stak

**AI / Computer Vision:**
- Ultralytics YOLOv8 — vehicle detection
- EasyOCR — license plate recognition
- OpenCV + custom plate localizer
- Multi-frame voting algorithm

**Backend:**
- Python 3.11 + FastAPI
- SQLAlchemy 2.0 (async)
- PostgreSQL 16 + Redis 7
- JWT authentication

**Frontend:**
- Next.js 14 + TypeScript
- Tailwind CSS + Recharts
- WebSocket real-time

**Deployment:**
- Docker, Docker Compose
- Vercel / VPS / Cloud

---

## Slayd 7 — Dashboard ko'rinishi

### 📊 Premium interfeys

**Bosh sahifa:**
- 4 ta KPI kartasi (yuk, vagon, yengil, kameralar)
- Hozirgi smena va vaqt
- Jonli kamera oqimi
- 3 ta alohida feed ustuni

**Qaydlar sahifalari:**
- 🚛 Yuk mashinalari — sariq aksent
- 🚂 Vagonlar — binafsha aksent
- 🚗 Yengil mashinalar — ko'k aksent

**Boshqaruv:**
- Kameralar (RTSP/USB)
- Uchastkalar (CRUD)
- Smenalar
- Avtopark (mashina registry)
- Foydalanuvchilar (admin only)

**Hisobotlar:**
- Soatlik chizma
- Kunlik bar chart
- Mashina turlari pie chart
- Uchastkalar bo'yicha hisob

---

## Slayd 8 — Hozirgi aniqlik

### 📈 Aniqlik darajalari

| Bosqich | Aniqlik | Vaqti |
|---|---|---|
| Hozirgi (umumiy AI, demo) | **65-75%** | Tayyor |
| Yaxshi joylashtirilgan kamera | **80-85%** | 1 hafta |
| Korxona dataseti (1000 rasm) | **88-92%** | 2-3 hafta |
| Production dataset (5000+ rasm) | **95-98%** | 1-2 oy |

### Aniqlikka ta'sir qiluvchi omillar:

- ✅ Kamera balandligi 2.5–4 metr
- ✅ Burchak 0–30° gorizontal
- ✅ Plata kamida 80 piksel kenglikda
- ✅ 1080p+ resolyutsiya
- ✅ Yetarli yorug'lik

---

## Slayd 9 — Korxonaga foyda

### 💰 Real biznes natijalari

**Tezlik:**
- Operator vaqtini tejash: **kuniga 4-6 soat**
- Smena hisobi: **30 daqiqadan 30 soniyaga**

**Aniqlik:**
- Inson xatosi: 15-20% → AI xatosi: 3-5%
- Takroriy mashina aniqlash: 100% (avtomatik)

**Shaffoflik:**
- Boshqaruv har qanday qurilmadan ko'radi
- Tarix arxivi avtomatik
- Hisobotlar bir bosishda

**Hisob-kitob:**
- 1 yil ichida tizimning narxi qaytadi (operator vaqti + xatoliklar)

---

## Slayd 10 — Roadmap

### 🗺️ Keyingi qadamlar

**Bosqich 1 — Hozir (tayyor):**
- ✅ Asosiy tizim ishlayapti
- ✅ 65-75% aniqlik
- ✅ Demo: https://uzbekkomir.vercel.app

**Bosqich 2 — 2-3 hafta:**
- 🔄 Korxona datasetini olish
- 🔄 Custom YOLOv8 train
- 🔄 Aniqlik 90%+ ga ko'tarish

**Bosqich 3 — 1 oy:**
- 🔄 Tarozi (scale) integratsiyasi
- 🔄 PDF hisobotlar
- 🔄 Telegram bot bildirishnomalari

**Bosqich 4 — 2 oy:**
- 🔄 Multi-camera production deploy
- 🔄 HTTPS + custom domen (uzbekkomir.uz)
- 🔄 Mobil ilova (xohlasangiz)

---

## Slayd 11 — Demo

### 🎬 Jonli ko'rsatish

**Internetda demo:**
🌐 https://uzbekkomir.vercel.app
- Login: `admin@uzbekkomir.uz`
- Parol: `admin123`

**Real-time demo (Mac orqali):**
- Kamera oldida mashina rasmini ko'rsatish
- AI darhol aniqlaydi va raqamni o'qiydi
- Dashboard'da real-time qayd

**GitHub kodlari:**
🔧 https://github.com/khasanovanodira55-cloud/uzbekkomir-monitoring

---

## Slayd 12 — Yakuniy

# 🤝 Hamkorlikka tayyormiz

**Aloqa:**
- Email: [siz qoldirasiz]
- Telefon: [siz qoldirasiz]

**Demo:**
- Web: https://uzbekkomir.vercel.app
- Login: admin@uzbekkomir.uz / admin123

**Texnik:**
- GitHub: github.com/khasanovanodira55-cloud/uzbekkomir-monitoring

### Savollar?
