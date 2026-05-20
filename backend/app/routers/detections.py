from datetime import datetime, timezone, timedelta, time as dt_time
from typing import Annotated, List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, desc, func, and_

from ..database import get_db
from ..models import (
    Detection, Vehicle, VehicleKind, User, Camera, MiningSection,
    WorkShift, ShiftType, WeighRecord,
)
from ..schemas import DetectionIn, DetectionOut, LiveDetectionEvent
from ..dependencies import get_current_user, require_ai_token
from ..ws_manager import ws_manager
from ..redis_client import bus, CHANNEL_DETECTIONS

router = APIRouter(prefix="/api/detections", tags=["detections"])


# ----------------------------------------------------------------------
# Helpers
# ----------------------------------------------------------------------
def _is_within(t: dt_time, start: dt_time, end: dt_time) -> bool:
    """Cross-midnight aware time-range check."""
    if start <= end:
        return start <= t < end
    return t >= start or t < end


async def _resolve_current_shift(db: AsyncSession, when: datetime) -> Optional[WorkShift]:
    """Return the WorkShift active at the given datetime (local time)."""
    res = await db.execute(select(WorkShift).where(WorkShift.is_active.is_(True)))
    now_t = when.astimezone().time()
    for s in res.scalars().all():
        if _is_within(now_t, s.start_time, s.end_time):
            return s
    return None


async def _shift_window(db: AsyncSession, shift: WorkShift, ref: datetime) -> tuple[datetime, datetime]:
    """Calculate the (start, end) UTC datetime window of `shift` containing `ref`.
    Handles cross-midnight shifts correctly (e.g., 20:00–08:00).
    """
    local = ref.astimezone()
    start_t = shift.start_time
    end_t = shift.end_time

    # Find the most recent start_t that is <= local
    candidate_start = local.replace(
        hour=start_t.hour, minute=start_t.minute, second=0, microsecond=0,
    )
    if candidate_start > local:
        candidate_start -= timedelta(days=1)

    if start_t <= end_t:
        # Same-day shift
        candidate_end = candidate_start.replace(
            hour=end_t.hour, minute=end_t.minute, second=0, microsecond=0,
        )
    else:
        # Cross-midnight: end is on the next day
        candidate_end = (candidate_start + timedelta(days=1)).replace(
            hour=end_t.hour, minute=end_t.minute, second=0, microsecond=0,
        )

    return candidate_start.astimezone(timezone.utc), candidate_end.astimezone(timezone.utc)


# ----------------------------------------------------------------------
# AI service → backend
# ----------------------------------------------------------------------
@router.post("", response_model=DetectionOut, status_code=201)
async def create_detection(
    payload: DetectionIn,
    _: Annotated[bool, Depends(require_ai_token)],
    db: Annotated[AsyncSession, Depends(get_db)],
):
    """Called by AI service for each new detection.

    Side-effects:
      * Resolves vehicle by plate (if known).
      * Determines current shift and section (via camera).
      * Creates a WeighRecord row, marking is_repeat / repeat_count
        if the same plate has already been seen in this shift.
      * Broadcasts a LiveDetectionEvent over WebSocket and Redis pub/sub.
    """
    when = payload.detected_at or datetime.now(timezone.utc)

    # 1) Resolve vehicle
    vehicle: Optional[Vehicle] = None
    plate_clean: Optional[str] = None
    if payload.plate_text:
        plate_clean = payload.plate_text.upper().strip()
        res = await db.execute(select(Vehicle).where(Vehicle.plate_number == plate_clean))
        vehicle = res.scalar_one_or_none()

    # 2) Insert raw Detection row
    det = Detection(
        camera_id=payload.camera_id,
        track_id=payload.track_id,
        class_name=payload.class_name,
        confidence=payload.confidence,
        bbox_x=payload.bbox_x,
        bbox_y=payload.bbox_y,
        bbox_w=payload.bbox_w,
        bbox_h=payload.bbox_h,
        plate_text=plate_clean,
        plate_conf=payload.plate_conf,
        vehicle_id=vehicle.id if vehicle else None,
        image_path=payload.image_path,
        detected_at=when,
    )
    db.add(det)
    await db.flush()  # populate det.id without full commit

    # 3) Look up camera → section, and determine shift
    cam = await db.get(Camera, payload.camera_id)
    section: Optional[MiningSection] = None
    if cam and cam.section_id:
        section = await db.get(MiningSection, cam.section_id)

    shift = await _resolve_current_shift(db, when)

    # 4) Decide vehicle_kind — prefer registry, fall back to YOLO class.
    if vehicle:
        kind = vehicle.kind
    else:
        kind_map = {
            "truck": VehicleKind.truck,
            "bus": VehicleKind.bus,
            "car": VehicleKind.car,
            "motorcycle": VehicleKind.unknown,
            "wagon": VehicleKind.wagon,
        }
        kind = kind_map.get(payload.class_name, VehicleKind.unknown)

    # 5) Detect repeat within current shift (only when we have a real plate)
    is_repeat = False
    repeat_count = 1
    if plate_clean and shift:
        win_start, win_end = await _shift_window(db, shift, when)
        # Count previous weigh records with the same plate inside the same shift window
        prev_count = await db.scalar(
            select(func.count(WeighRecord.id)).where(
                WeighRecord.plate_number == plate_clean,
                WeighRecord.shift_id == shift.id,
                WeighRecord.detected_at >= win_start,
                WeighRecord.detected_at < win_end,
                WeighRecord.detected_at < when,
            )
        ) or 0
        if prev_count > 0:
            is_repeat = True
            repeat_count = int(prev_count) + 1

    # 6) Insert WeighRecord row (always — even if plate is missing,
    #    so the dashboard reflects every pass).
    weigh = WeighRecord(
        detection_id=det.id,
        vehicle_id=vehicle.id if vehicle else None,
        plate_number=plate_clean,
        vehicle_kind=kind,
        section_id=section.id if section else None,
        shift_id=shift.id if shift else None,
        is_repeat=is_repeat,
        repeat_count=repeat_count,
        detected_at=when,
        created_at=datetime.now(timezone.utc),
    )
    db.add(weigh)

    await db.commit()
    await db.refresh(det)

    # 7) Broadcast augmented event to clients
    event = LiveDetectionEvent(
        id=det.id,
        camera_id=det.camera_id,
        track_id=det.track_id,
        class_name=det.class_name,
        confidence=det.confidence,
        plate_text=det.plate_text,
        plate_conf=det.plate_conf,
        vehicle_id=det.vehicle_id,
        vehicle_kind=kind.value,
        section_id=section.id if section else None,
        section_name=section.name if section else None,
        shift_id=shift.id if shift else None,
        shift_name=shift.name if shift else None,
        is_repeat=is_repeat,
        repeat_count=repeat_count,
        detected_at=when,
    ).model_dump(mode="json")

    await ws_manager.broadcast("detection:new", event)
    await bus.publish(CHANNEL_DETECTIONS, event)
    return det


# ----------------------------------------------------------------------
# Frontend → backend (read-only feed)
# ----------------------------------------------------------------------
@router.get("", response_model=List[DetectionOut])
async def list_detections(
    _: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
    camera_id: Optional[int] = None,
    plate: Optional[str] = None,
    since_hours: int = Query(24, ge=1, le=24 * 30),
    limit: int = Query(100, ge=1, le=1000),
):
    since = datetime.now(timezone.utc) - timedelta(hours=since_hours)
    stmt = select(Detection).where(Detection.detected_at >= since)
    if camera_id is not None:
        stmt = stmt.where(Detection.camera_id == camera_id)
    if plate:
        stmt = stmt.where(Detection.plate_text.ilike(f"%{plate}%"))
    stmt = stmt.order_by(desc(Detection.detected_at)).limit(limit)
    res = await db.execute(stmt)
    return res.scalars().all()


@router.get("/feed", response_model=List[LiveDetectionEvent])
async def list_feed(
    _: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
    kind: Optional[str] = Query(None, description="truck | car | bus | wagon"),
    since_hours: int = Query(24, ge=1, le=24 * 30),
    limit: int = Query(100, ge=1, le=1000),
):
    """Augmented feed combining WeighRecord + Detection.

    Each row carries section / shift / repeat metadata so the dashboard does
    not need to do client-side joins.
    """
    since = datetime.now(timezone.utc) - timedelta(hours=since_hours)

    SectionAlias = MiningSection
    ShiftAlias = WorkShift

    stmt = (
        select(
            WeighRecord,
            SectionAlias.name.label("section_name"),
            ShiftAlias.name.label("shift_name"),
        )
        .outerjoin(SectionAlias, WeighRecord.section_id == SectionAlias.id)
        .outerjoin(ShiftAlias, WeighRecord.shift_id == ShiftAlias.id)
        .where(WeighRecord.detected_at >= since)
    )
    if kind:
        try:
            stmt = stmt.where(WeighRecord.vehicle_kind == VehicleKind(kind))
        except ValueError:
            raise HTTPException(400, f"Invalid kind: {kind}")
    stmt = stmt.order_by(desc(WeighRecord.detected_at)).limit(limit)

    rows = (await db.execute(stmt)).all()
    out: List[LiveDetectionEvent] = []
    for w, section_name, shift_name in rows:
        det = await db.get(Detection, w.detection_id) if w.detection_id else None
        out.append(LiveDetectionEvent(
            id=det.id if det else w.id,
            camera_id=det.camera_id if det else 0,
            track_id=det.track_id if det else None,
            class_name=det.class_name if det else w.vehicle_kind.value,
            confidence=det.confidence if det else 1.0,
            plate_text=w.plate_number,
            plate_conf=det.plate_conf if det else None,
            vehicle_id=w.vehicle_id,
            vehicle_kind=w.vehicle_kind.value,
            section_id=w.section_id,
            section_name=section_name,
            shift_id=w.shift_id,
            shift_name=shift_name,
            is_repeat=w.is_repeat,
            repeat_count=w.repeat_count,
            detected_at=w.detected_at,
        ))
    return out
