"""Weigh records API — one row per vehicle pass-through.

Each kind of vehicle has its own filtered endpoint so the dashboard pages
(`/dashboard/trucks`, `/dashboard/wagons`, `/dashboard/cars`) never mix.
"""
from datetime import datetime, timezone, timedelta
from typing import Annotated, List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, desc

from ..database import get_db
from ..models import (
    WeighRecord, MiningSection, WorkShift, Detection, VehicleKind, User,
)
from ..schemas import LiveDetectionEvent
from ..dependencies import get_current_user

router = APIRouter(prefix="/api/weigh", tags=["weigh"])


async def _to_event(db: AsyncSession, w: WeighRecord,
                    section_name: Optional[str],
                    shift_name: Optional[str]) -> LiveDetectionEvent:
    det = await db.get(Detection, w.detection_id) if w.detection_id else None
    return LiveDetectionEvent(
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
    )


async def _query(db: AsyncSession, kinds: List[VehicleKind],
                 since_hours: int, limit: int,
                 plate: Optional[str] = None,
                 section_id: Optional[int] = None,
                 shift_id: Optional[int] = None) -> List[LiveDetectionEvent]:
    since = datetime.now(timezone.utc) - timedelta(hours=since_hours)

    stmt = (
        select(
            WeighRecord,
            MiningSection.name.label("section_name"),
            WorkShift.name.label("shift_name"),
        )
        .outerjoin(MiningSection, WeighRecord.section_id == MiningSection.id)
        .outerjoin(WorkShift, WeighRecord.shift_id == WorkShift.id)
        .where(WeighRecord.detected_at >= since)
        .where(WeighRecord.vehicle_kind.in_(kinds))
    )
    if plate:
        stmt = stmt.where(WeighRecord.plate_number.ilike(f"%{plate}%"))
    if section_id is not None:
        stmt = stmt.where(WeighRecord.section_id == section_id)
    if shift_id is not None:
        stmt = stmt.where(WeighRecord.shift_id == shift_id)
    stmt = stmt.order_by(desc(WeighRecord.detected_at)).limit(limit)

    rows = (await db.execute(stmt)).all()
    return [await _to_event(db, w, section_name, shift_name)
            for w, section_name, shift_name in rows]


# ----------------------------------------------------------------------
# Per-kind endpoints — never mix the three feeds.
# ----------------------------------------------------------------------
@router.get("/trucks", response_model=List[LiveDetectionEvent])
async def list_trucks(
    _: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
    plate: Optional[str] = None,
    section_id: Optional[int] = None,
    shift_id: Optional[int] = None,
    since_hours: int = Query(168, ge=1, le=24 * 30),
    limit: int = Query(100, ge=1, le=1000),
):
    """Yuk mashinalari (faqat truck)."""
    return await _query(
        db, [VehicleKind.truck],
        since_hours, limit, plate, section_id, shift_id,
    )


@router.get("/wagons", response_model=List[LiveDetectionEvent])
async def list_wagons(
    _: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
    plate: Optional[str] = None,
    section_id: Optional[int] = None,
    shift_id: Optional[int] = None,
    since_hours: int = Query(168, ge=1, le=24 * 30),
    limit: int = Query(100, ge=1, le=1000),
):
    """Faqat vagonlar."""
    return await _query(
        db, [VehicleKind.wagon],
        since_hours, limit, plate, section_id, shift_id,
    )


@router.get("/cars", response_model=List[LiveDetectionEvent])
async def list_cars(
    _: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
    plate: Optional[str] = None,
    section_id: Optional[int] = None,
    shift_id: Optional[int] = None,
    since_hours: int = Query(168, ge=1, le=24 * 30),
    limit: int = Query(100, ge=1, le=1000),
):
    """Yengil mashinalar va avtobuslar — yuk va vagonlardan to'liq alohida."""
    return await _query(
        db, [VehicleKind.car, VehicleKind.bus],
        since_hours, limit, plate, section_id, shift_id,
    )
