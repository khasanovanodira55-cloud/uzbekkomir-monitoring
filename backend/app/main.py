import logging
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from .config import get_settings
from .redis_client import bus
from .routers import auth, users, sections, cameras, vehicles, detections, analytics, shifts, weigh, ws

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s | %(levelname)-7s | %(name)s | %(message)s",
)
log = logging.getLogger("backend")
settings = get_settings()


@asynccontextmanager
async def lifespan(app: FastAPI):
    log.info("Starting Uzbekkomir backend…")
    await bus.connect()
    yield
    log.info("Shutting down…")
    await bus.close()


app = FastAPI(
    title="Uzbekko'mir AI Monitoring API",
    version="1.0.0",
    description="Industrial AI vehicle/wagon monitoring backend.",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_list,
    allow_origin_regex=r"^https?://(localhost|127\.0\.0\.1)(:\d+)?$",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/", tags=["root"])
async def root():
    return {"service": "uzbekkomir-backend", "version": "1.0.0", "status": "ok"}


@app.get("/health", tags=["root"])
async def health():
    return JSONResponse({"status": "healthy"})


app.include_router(auth.router)
app.include_router(users.router)
app.include_router(sections.router)
app.include_router(cameras.router)
app.include_router(vehicles.router)
app.include_router(detections.router)
app.include_router(analytics.router)
app.include_router(shifts.router)
app.include_router(weigh.router)
app.include_router(ws.router)
