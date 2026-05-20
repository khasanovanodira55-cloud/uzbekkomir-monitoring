from datetime import datetime, timezone, timedelta, date
from typing import Annotated, List
from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func

from ..database import get_db
from ..models import (
    Detection, Camera, CameraStatus, MiningSection, User,
    WeighRecord, VehicleKind,
)
from ..schemas import StatsOverview, HourlyPoint, DailyPoint, SectionStat
from ..dependencies import get_current_user

router = APIRouter(prefix="/api/analytics", tags=["analytics"])


def _today_range() -> tuple[datetime, datetime]:
    now = datetime.now(timezone.utc)
    start = now.replace(hour=0, minute=0, second=0, microsecond=0)
    return start, now


@router.get("/overview", response_model=StatsOverview)
async def overview(
    _: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
):
    start, end = _today_range()

    total_detections = await db.scalar(
        select(func.count(Detection.id)).where(Detection.detected_at.between(start, end))
    ) or 0

    # Counts by kind from the WeighRecord table (one row per pass-through).
    async def _kind_count(kind: VehicleKind) -> int:
        v = await db.scalar(
            select(func.count(WeighRecord.id)).where(
                WeighRecord.detected_at.between(start, end),
                WeighRecord.vehicle_kind == kind,
            )
        )
        return int(v or 0)

    total_trucks = await _kind_count(VehicleKind.truck)
    # Yengil mashinalar bo'limida avtobuslar ham hisoblansin (frontend'da
    # /dashboard/cars sahifasi car + bus ni birga ko'rsatadi).
    total_cars = await db.scalar(
        select(func.count(WeighRecord.id)).where(
            WeighRecord.detected_at.between(start, end),
            WeighRecord.vehicle_kind.in_([VehicleKind.car, VehicleKind.bus]),
        )
    ) or 0
    total_cars = int(total_cars)
    total_wagons = await _kind_count(VehicleKind.wagon)

    total_vehicles = await db.scalar(
        select(func.count(WeighRecord.id)).where(
            WeighRecord.detected_at.between(start, end),
        )
    ) or 0

    repeats = await db.scalar(
        select(func.count(WeighRecord.id)).where(
            WeighRecord.detected_at.between(start, end),
            WeighRecord.is_repeat.is_(True),
        )
    ) or 0

    online = await db.scalar(
        select(func.count(Camera.id)).where(Camera.status == CameraStatus.online)
    ) or 0
    total_cams = await db.scalar(select(func.count(Camera.id))) or 0

    return StatsOverview(
        total_vehicles_today=int(total_vehicles),
        total_trucks_today=int(total_trucks),
        total_cars_today=int(total_cars),
        total_wagons_today=int(total_wagons),
        total_detections_today=int(total_detections),
        online_cameras=int(online),
        total_cameras=int(total_cams),
        repeats_today=int(repeats),
    )


@router.get("/hourly", response_model=List[HourlyPoint])
async def hourly(
    _: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
):
    start, end = _today_range()
    hour_expr = func.extract("hour", WeighRecord.detected_at).label("h")
    stmt = (
        select(hour_expr, func.count(WeighRecord.id))
        .where(WeighRecord.detected_at.between(start, end))
        .group_by(hour_expr)
        .order_by(hour_expr)
    )
    res = await db.execute(stmt)
    rows = res.all()
    counts = {int(h): c for h, c in rows}
    return [HourlyPoint(hour=h, count=counts.get(h, 0)) for h in range(24)]


@router.get("/daily", response_model=List[DailyPoint])
async def daily(
    _: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
    days: int = 7,
):
    end = datetime.now(timezone.utc)
    start = end - timedelta(days=days)
    day_expr = func.date(WeighRecord.detected_at).label("d")
    stmt = (
        select(day_expr, func.count(WeighRecord.id))
        .where(WeighRecord.detected_at.between(start, end))
        .group_by(day_expr)
        .order_by(day_expr)
    )
    res = await db.execute(stmt)
    return [DailyPoint(day=d, count=c) for d, c in res.all()]


@router.get("/by-section", response_model=List[SectionStat])
async def by_section(
    _: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
):
    """Per-section pass-through count over the last 7 days."""
    start = datetime.now(timezone.utc) - timedelta(days=7)
    stmt = (
        select(MiningSection.id, MiningSection.name, func.count(WeighRecord.id))
        .outerjoin(WeighRecord,
                   (WeighRecord.section_id == MiningSection.id) &
                   (WeighRecord.detected_at >= start))
        .group_by(MiningSection.id, MiningSection.name)
        .order_by(func.count(WeighRecord.id).desc())
    )
    res = await db.execute(stmt)
    return [SectionStat(section_id=sid, section_name=name, count=c) for sid, name, c in res.all()]


@router.get("/by-kind")
async def by_kind(
    _: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
    days: int = 7,
):
    """Distribution of detections by vehicle kind for the last N days.

    Returns: [{kind: "truck", count: 42}, ...]
    Useful for the pie/bar chart on the analytics page.
    """
    start = datetime.now(timezone.utc) - timedelta(days=days)
    stmt = (
        select(WeighRecord.vehicle_kind, func.count(WeighRecord.id))
        .where(WeighRecord.detected_at >= start)
        .group_by(WeighRecord.vehicle_kind)
        .order_by(func.count(WeighRecord.id).desc())
    )
    res = await db.execute(stmt)
    return [{"kind": k.value, "count": int(c)} for k, c in res.all()]
