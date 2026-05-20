"""
AI Service — runs YOLOv8 on a camera source, tracks vehicles,
runs OCR on cropped regions and POSTs detections to backend.
Also exposes an MJPEG stream of annotated frames at /stream/{camera_id}.

Note: COCO class set used by default YOLOv8n covers car/bus/truck/motorcycle.
When testing with a vehicle photo on a phone screen YOLO often labels the
phone itself as 'cell phone'. We treat that as a vehicle proxy so OCR still
gets a chance to read the plate from the photo.
"""
import asyncio
import logging
import time
from contextlib import asynccontextmanager
from typing import Optional

import cv2
import numpy as np
from fastapi import FastAPI, HTTPException, Response
from fastapi.responses import StreamingResponse

from config import get_ai_settings
from camera import CameraSource
from detector import VehicleDetector, Detection
from ocr import PlateOCR
from tracker import IoUTracker, Track
from backend_client import BackendClient


logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s | %(levelname)-7s | %(name)s | %(message)s",
)
log = logging.getLogger("ai")
settings = get_ai_settings()

# ===================== OCR voting params =====================
# OCR_INTERVAL: run OCR every N frames per track (spread CPU work).
# OCR_MAX_ATTEMPTS: stop trying after this many reads — pick best so far.
# OCR_LOCK_SCORE: once cumulative confidence for a plate exceeds this we lock.
# OCR_MIN_VOTES: require at least this many separate frames to confirm a plate.
# OCR_GRACE_FRAMES: report a confirmed track even without plate after this
#   many frames since confirmation (so vehicles never get lost).
# OCR_QUEUE_MAXSIZE: cap pending OCR jobs so we drop work instead of stalling.
OCR_INTERVAL = 3            # try OCR every 3 frames per track
OCR_MAX_ATTEMPTS = 8        # try up to 8 frames before giving up
OCR_LOCK_SCORE = 1.6        # ≈ 3 reads at score 0.55 each
OCR_MIN_VOTES = 2           # winning plate must appear in ≥ 2 frames
OCR_GRACE_FRAMES = 45       # ~3-5 sec — must report by then
OCR_QUEUE_MAXSIZE = 6       # bigger queue, but still bounded
PLATE_CROP_PAD = 0.05


# ===================== Shared state =====================
class WorkerState:
    def __init__(self) -> None:
        self.latest_jpeg: Optional[bytes] = None
        self.lock = asyncio.Lock()
        self.running = False
        self.fps: float = 0.0
        self.frame_count = 0
        self.last_status_push = 0.0
        self.camera_active: bool = True       # backend'dan keladi (is_active)
        self.paused_frame: Optional[bytes] = None  # "Kamera o'chirilgan" matnli statik kadr
        # Background OCR pipeline — main loop pushes jobs, worker drains
        self.ocr_queue: asyncio.Queue = asyncio.Queue(maxsize=OCR_QUEUE_MAXSIZE)
        self.ocr_worker_task: Optional[asyncio.Task] = None


state = WorkerState()
backend: Optional[BackendClient] = None
detector: Optional[VehicleDetector] = None
ocr: Optional[PlateOCR] = None
tracker: Optional[IoUTracker] = None
camera: Optional[CameraSource] = None


async def ocr_worker_loop():
    """Background task: drains state.ocr_queue and runs EasyOCR off the main
    frame loop, so the live stream never freezes when a vehicle appears.
    Updates Track.plate_votes / best_plate / plate_locked when results arrive."""
    log.info("OCR worker started.")
    while True:
        try:
            crop, track = await state.ocr_queue.get()
        except asyncio.CancelledError:
            log.info("OCR worker cancelled.")
            return
        try:
            if track.reported or track.plate_locked or ocr is None:
                continue
            try:
                candidates = await asyncio.to_thread(ocr.read_candidates, crop)
            except Exception as e:
                log.warning("OCR call failed: %s", e)
                candidates = []

            if candidates:
                log.info("OCR track #%d crop=%dx%d → candidates: %s",
                         track.track_id, crop.shape[1], crop.shape[0],
                         ", ".join(f"{p}({s:.2f})" for p, s in candidates[:3]))
            else:
                log.info("OCR track #%d crop=%dx%d → no plate-shaped candidates",
                         track.track_id, crop.shape[1], crop.shape[0])

            # Each frame contributes votes for plates it produced.
            # We track BOTH cumulative score AND number of distinct frames
            # that voted — the lock requires both (high score & ≥ MIN_VOTES).
            seen_in_this_frame: set[str] = set()
            for plate, score in candidates:
                if plate in seen_in_this_frame:
                    continue  # only count once per frame
                seen_in_this_frame.add(plate)
                track.plate_votes[plate] = track.plate_votes.get(plate, 0.0) + score
                track.plate_frame_count[plate] = track.plate_frame_count.get(plate, 0) + 1
            if track.plate_votes:
                top = max(track.plate_votes.items(), key=lambda kv: kv[1])
                track.best_plate, track.best_plate_conf = top
                # Lock only if the winner has both high score AND multiple frames
                votes_for_winner = track.plate_frame_count.get(track.best_plate, 0)
                if (track.best_plate_conf >= OCR_LOCK_SCORE
                        and votes_for_winner >= OCR_MIN_VOTES):
                    track.plate_locked = True
        finally:
            track.ocr_attempts += 1
            track.ocr_pending = max(0, track.ocr_pending - 1)
            state.ocr_queue.task_done()


def _safe_crop(frame: np.ndarray, t: "Track") -> Optional[np.ndarray]:
    """Return the FULL vehicle bbox with safe padding. The new OCR pipeline
    locates the plate rectangle inside the vehicle crop on its own, so we no
    longer try to guess where the plate is here — that was unreliable for
    angled/partial views. Returns None for tiny boxes that won't yield OCR.
    """
    H, W = frame.shape[:2]

    pad_x = int(t.w * PLATE_CROP_PAD)
    pad_y = int(t.h * PLATE_CROP_PAD)
    x0 = max(0, t.x - pad_x)
    y0 = max(0, t.y - pad_y)
    x1 = min(W, t.x + t.w + pad_x)
    y1 = min(H, t.y + t.h + pad_y)

    if x1 - x0 < 80 or y1 - y0 < 60:
        return None
    return frame[y0:y1, x0:x1]


def annotate(frame: np.ndarray, tracks: list[Track], dets: list[Detection]) -> np.ndarray:
    out = frame.copy()
    # boxes
    for d in dets:
        cv2.rectangle(out, (d.x, d.y), (d.x + d.w, d.y + d.h), (0, 220, 120), 2)
        label = f"{d.cls_name} {d.confidence:.2f}"
        cv2.putText(out, label, (d.x, max(0, d.y - 8)),
                    cv2.FONT_HERSHEY_SIMPLEX, 0.5, (0, 220, 120), 2, cv2.LINE_AA)
    # tracks
    for t in tracks:
        if not t.confirmed:
            continue
        label_parts = [f"ID {t.track_id}"]
        if t.best_plate:
            lock_mark = "*" if t.plate_locked else "?"
            label_parts.append(f"{t.best_plate}{lock_mark}")
        label = " | ".join(label_parts)
        # Background pill for readability
        (tw, th), _ = cv2.getTextSize(label, cv2.FONT_HERSHEY_SIMPLEX, 0.6, 2)
        ly = t.y + t.h + 24
        cv2.rectangle(out, (t.x - 2, ly - th - 6), (t.x + tw + 6, ly + 4),
                      (0, 0, 0), -1)
        color = (40, 220, 255) if t.plate_locked else (60, 180, 255)
        cv2.putText(out, label, (t.x + 2, ly),
                    cv2.FONT_HERSHEY_SIMPLEX, 0.6, color, 2, cv2.LINE_AA)
    # HUD
    cv2.putText(out, f"CAM {settings.camera_id} | FPS {state.fps:.1f}",
                (12, 28), cv2.FONT_HERSHEY_SIMPLEX, 0.7, (255, 255, 255), 2, cv2.LINE_AA)
    return out


def make_paused_frame(width: int, height: int) -> bytes:
    """Statik 'Kamera o`chirilgan' rasmini yaratadi.
    Note: OpenCV Hershey fonts ASCII bilan ishlaydi, shuning uchun o' o'rniga `
    ishlatamiz yoki sof inglizcha matn ishlatamiz."""
    img = np.zeros((height, width, 3), dtype=np.uint8)
    img[:] = (40, 40, 40)
    # Simbol icon (yopiq doira ichida X)
    cx, cy = width // 2, height // 2 - 70
    cv2.circle(img, (cx, cy), 45, (200, 80, 80), 3)
    cv2.line(img, (cx - 25, cy - 25), (cx + 25, cy + 25), (200, 80, 80), 3)
    cv2.line(img, (cx + 25, cy - 25), (cx - 25, cy + 25), (200, 80, 80), 3)
    # Main text (ASCII safe)
    cv2.putText(img, "CAMERA DISABLED", (width // 2 - 200, height // 2 + 20),
                cv2.FONT_HERSHEY_SIMPLEX, 1.1, (240, 240, 240), 2, cv2.LINE_AA)
    cv2.putText(img, "Kamera ochirilgan", (width // 2 - 175, height // 2 + 60),
                cv2.FONT_HERSHEY_SIMPLEX, 0.7, (160, 160, 160), 1, cv2.LINE_AA)
    cv2.putText(img, "Dashboard -> Kameralar -> ON tugmasi", (width // 2 - 235, height // 2 + 110),
                cv2.FONT_HERSHEY_SIMPLEX, 0.55, (120, 120, 120), 1, cv2.LINE_AA)
    ok, jpg = cv2.imencode(".jpg", img, [cv2.IMWRITE_JPEG_QUALITY, 75])
    return jpg.tobytes() if ok else b""


async def worker_loop():
    """Captures frames, runs detection + OCR, POSTs to backend, exposes MJPEG.
    If backend marks camera as is_active=False — pauses processing and shows
    a static 'Camera disabled' frame, but keeps sending heartbeats to detect
    re-activation."""
    global camera, detector, ocr, tracker, backend
    assert camera and detector and tracker and backend

    # Pre-build the paused/disabled placeholder frame
    state.paused_frame = make_paused_frame(settings.frame_width, settings.frame_height)

    # Try to open camera with retries — first time on macOS often fails while
    # the user is granting Camera permission in System Settings.
    open_attempts = 0
    while not camera.open():
        open_attempts += 1
        log.warning("Camera open failed (attempt %d). Retrying in 3s…",
                    open_attempts)
        async with state.lock:
            state.latest_jpeg = state.paused_frame
        await asyncio.sleep(3)
        if not state.running:
            return

    state.running = True
    fps_window = 0
    fps_start = time.time()
    was_active = True

    while state.running:
        now = time.time()

        # ---------- DISABLED branch ----------
        if not state.camera_active:
            if was_active:
                log.info("Camera marked is_active=false — pausing detection.")
                was_active = False
                # Release physical camera to free webcam for other apps / save CPU
                camera.release()
            async with state.lock:
                state.latest_jpeg = state.paused_frame

            # Continue sending heartbeats so backend knows AI is alive
            # and so we receive the latest is_active flag.
            if now - state.last_status_push > 3.0:
                cam_state = await backend.heartbeat(
                    camera_id=settings.camera_id,
                    status="disabled",
                    fps=0,
                    resolution=f"{settings.frame_width}x{settings.frame_height}",
                )
                if cam_state is not None:
                    state.camera_active = bool(cam_state.get("is_active", True))
                state.last_status_push = now

            await asyncio.sleep(0.5)
            continue

        # ---------- Just re-activated: reopen camera ----------
        if not was_active:
            log.info("Camera re-activated — reopening source.")
            if not camera.open():
                log.error("Failed to reopen camera, will retry in 3s.")
                await asyncio.sleep(3)
                continue
            was_active = True
            tracker.reset() if hasattr(tracker, "reset") else None

        # ---------- ACTIVE branch ----------
        ok, frame = camera.read()
        if not ok or frame is None:
            await asyncio.sleep(0.1)
            continue

        # Run detection
        dets = await asyncio.to_thread(detector.detect, frame)
        tracks = tracker.update(dets)

        # Periodic debug log: how many objects we see per ~5 sec
        if state.frame_count % 50 == 0 and state.frame_count > 0:
            log.info(
                "Frame #%d | dets=%d | tracks=%d | confirmed=%d | reported=%d",
                state.frame_count, len(dets), len(tracks),
                sum(1 for t in tracks if t.confirmed),
                sum(1 for t in tracks if t.reported),
            )
            if dets:
                log.info("  Detection classes: %s",
                         ", ".join(f"{d.cls_name}({d.confidence:.2f})" for d in dets[:5]))

        # ---------- Async OCR dispatch + reporting ----------
        # The frame loop NEVER waits for OCR — it only enqueues crops for
        # the background worker. Reports are sent based on what's already
        # in track.plate_votes when one of the report conditions triggers.
        for t in tracks:
            if not t.confirmed or t.reported:
                continue

            # Mark first frame this track was confirmed (used for grace period)
            if t.confirmed_at_frame < 0:
                t.confirmed_at_frame = state.frame_count

            # ---- Dispatch OCR (non-blocking) ----
            ocr_useful = (
                ocr is not None and ocr.enabled
                and not t.plate_locked
                and t.ocr_attempts + t.ocr_pending < OCR_MAX_ATTEMPTS
                and state.frame_count - t.last_ocr_frame >= OCR_INTERVAL
            )
            if ocr_useful:
                crop = _safe_crop(frame, t)
                if crop is not None and crop.size > 0:
                    try:
                        # Copy because background worker may run after frame is recycled.
                        state.ocr_queue.put_nowait((crop.copy(), t))
                        t.ocr_pending += 1
                        t.last_ocr_frame = state.frame_count
                    except asyncio.QueueFull:
                        pass  # OCR backed up — drop this attempt, try later

            # ---- Decide whether to report ----
            frames_since_confirm = state.frame_count - t.confirmed_at_frame
            no_more_ocr_coming = (
                t.ocr_attempts + t.ocr_pending >= OCR_MAX_ATTEMPTS
                and t.ocr_pending == 0
            )
            ocr_disabled = ocr is None or not ocr.enabled
            report_now = (
                t.plate_locked                       # confident winner
                or no_more_ocr_coming                # done trying
                or ocr_disabled                      # no OCR at all
                or frames_since_confirm >= OCR_GRACE_FRAMES  # grace timeout
            )
            if not report_now:
                continue

            plate_text = t.best_plate or None
            plate_conf = round(min(t.best_plate_conf, 1.0), 3) if plate_text else None

            conf = next((d.confidence for d in dets
                         if abs(d.x - t.x) < 5 and abs(d.y - t.y) < 5), 0.9)

            try:
                await backend.post_detection(
                    camera_id=settings.camera_id,
                    class_name=t.cls_name,
                    confidence=conf,
                    bbox=(t.x, t.y, t.w, t.h),
                    track_id=t.track_id,
                    plate_text=plate_text,
                    plate_conf=plate_conf,
                )
                t.reported = True
                log.info(
                    "Track #%d reported: %s | plate=%s (%.2f, votes=%d, attempts=%d, frames=%d)",
                    t.track_id, t.cls_name, plate_text or "—",
                    plate_conf or 0.0, len(t.plate_votes),
                    t.ocr_attempts, frames_since_confirm,
                )
            except Exception as e:
                log.warning("Failed to POST detection for track #%d: %s", t.track_id, e)

        # Annotate and store latest jpeg
        annotated = annotate(frame, tracks, dets)
        ok, jpg = cv2.imencode(".jpg", annotated, [cv2.IMWRITE_JPEG_QUALITY, 80])
        if ok:
            async with state.lock:
                state.latest_jpeg = jpg.tobytes()

        # FPS
        state.frame_count += 1
        fps_window += 1
        if now - fps_start >= 1.0:
            state.fps = fps_window / (now - fps_start)
            fps_window = 0
            fps_start = now

        # Heartbeat every 3s — also reads is_active from response
        if now - state.last_status_push > 3.0:
            cam_state = await backend.heartbeat(
                camera_id=settings.camera_id,
                status="online",
                fps=int(state.fps),
                resolution=f"{settings.frame_width}x{settings.frame_height}",
            )
            if cam_state is not None:
                state.camera_active = bool(cam_state.get("is_active", True))
            state.last_status_push = now

        await asyncio.sleep(0)  # yield

    camera.release()


# ===================== FastAPI =====================
@asynccontextmanager
async def lifespan(app: FastAPI):
    global backend, detector, ocr, tracker, camera
    log.info("=== AI Service starting ===")
    log.info("Camera source: %s | model: %s | device: %s",
             settings.camera_source, settings.yolo_model, settings.yolo_device)

    backend = BackendClient(settings.backend_url, settings.ai_service_token)
    detector = VehicleDetector(
        model_path=settings.yolo_model,
        device=settings.yolo_device,
        conf=settings.yolo_confidence,
        class_filter=settings.class_filter,
    )
    ocr = PlateOCR(langs=settings.ocr_lang_list, enabled=settings.ocr_enabled)
    tracker = IoUTracker()
    camera = CameraSource(
        source=settings.camera_source,
        width=settings.frame_width,
        height=settings.frame_height,
        fps=settings.frame_fps,
    )

    task = asyncio.create_task(worker_loop())
    state.ocr_worker_task = asyncio.create_task(ocr_worker_loop())
    yield

    state.running = False
    await asyncio.sleep(0.2)
    task.cancel()
    if state.ocr_worker_task:
        state.ocr_worker_task.cancel()
    if backend:
        await backend.close()
    log.info("=== AI Service stopped ===")


app = FastAPI(title="Uzbekko'mir AI Service", version="1.0.0", lifespan=lifespan)


@app.get("/")
async def root():
    return {
        "service": "uzbekkomir-ai",
        "camera_id": settings.camera_id,
        "source": settings.camera_source,
        "fps": round(state.fps, 1),
        "frames": state.frame_count,
        "model": settings.yolo_model,
        "device": settings.yolo_device,
    }


@app.get("/snapshot.jpg")
async def snapshot():
    async with state.lock:
        data = state.latest_jpeg
    if not data:
        raise HTTPException(503, "No frame yet")
    return Response(content=data, media_type="image/jpeg")


@app.get("/stream/{camera_id}")
async def mjpeg_stream(camera_id: int):
    if camera_id != settings.camera_id:
        raise HTTPException(404, "Camera not handled by this worker")

    boundary = "frame"

    async def gen():
        try:
            while True:
                async with state.lock:
                    data = state.latest_jpeg
                if data:
                    yield (
                        f"--{boundary}\r\n"
                        f"Content-Type: image/jpeg\r\n"
                        f"Content-Length: {len(data)}\r\n\r\n"
                    ).encode() + data + b"\r\n"
                await asyncio.sleep(1.0 / max(1, settings.frame_fps))
        except asyncio.CancelledError:
            return

    return StreamingResponse(gen(), media_type=f"multipart/x-mixed-replace; boundary={boundary}")


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host=settings.ai_host, port=settings.ai_port, log_level="info")
