"""Work shifts (Smenalar) — kunduzgi/kechki ish vaqti boshqaruvi."""
from datetime import datetime, timezone, time as dt_time
from typing import Annotated, List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from ..database import get_db
from ..models import WorkShift, ShiftType, User, UserRole
from ..schemas import WorkShiftCreate, WorkShiftUpdate, WorkShiftOut
from ..dependencies import get_current_user, require_role

router = APIRouter(prefix="/api/shifts", tags=["shifts"])


@router.get("", response_model=List[WorkShiftOut])
async def list_shifts(
    _: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
    shift_type: Optional[str] = Query(None, pattern="^(day|night)$"),
):
    stmt = select(WorkShift).order_by(WorkShift.shift_type, WorkShift.start_time)
    if shift_type:
        stmt = stmt.where(WorkShift.shift_type == ShiftType(shift_type))
    res = await db.execute(stmt)
    return res.scalars().all()


@router.get("/current", response_model=Optional[WorkShiftOut])
async def current_shift(
    _: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
):
    """Hozirgi vaqtda faol smena (None — agar hech qaysi smena mos kelmasa)."""
    now_t = datetime.now().time()
    res = await db.execute(select(WorkShift).where(WorkShift.is_active.is_(True)))
    for s in res.scalars().all():
        if _is_within(now_t, s.start_time, s.end_time):
            return s
    return None


def _is_within(t: dt_time, start: dt_time, end: dt_time) -> bool:
    """Agar smena tunda o'tib ketsa (masalan 20:00 - 08:00) — to'g'ri hisoblash."""
    if start <= end:
        return start <= t < end
    return t >= start or t < end


@router.post("", response_model=WorkShiftOut, status_code=201)
async def create_shift(
    payload: WorkShiftCreate,
    _: Annotated[User, Depends(require_role(UserRole.admin, UserRole.operator))],
    db: Annotated[AsyncSession, Depends(get_db)],
):
    now = datetime.now(timezone.utc)
    shift = WorkShift(
        name=payload.name,
        shift_type=ShiftType(payload.shift_type),
        start_time=payload.start_time,
        end_time=payload.end_time,
        notes=payload.notes,
        is_active=True,
        created_at=now,
        updated_at=now,
    )
    db.add(shift)
    await db.commit()
    await db.refresh(shift)
    return shift


@router.patch("/{shift_id}", response_model=WorkShiftOut)
async def update_shift(
    shift_id: int,
    payload: WorkShiftUpdate,
    _: Annotated[User, Depends(require_role(UserRole.admin, UserRole.operator))],
    db: Annotated[AsyncSession, Depends(get_db)],
):
    shift = await db.get(WorkShift, shift_id)
    if not shift:
        raise HTTPException(404, "Shift not found")
    data = payload.model_dump(exclude_unset=True)
    if "shift_type" in data:
        data["shift_type"] = ShiftType(data["shift_type"])
    for k, v in data.items():
        setattr(shift, k, v)
    await db.commit()
    await db.refresh(shift)
    return shift


@router.delete("/{shift_id}", status_code=204)
async def delete_shift(
    shift_id: int,
    _: Annotated[User, Depends(require_role(UserRole.admin))],
    db: Annotated[AsyncSession, Depends(get_db)],
):
    shift = await db.get(WorkShift, shift_id)
    if not shift:
        raise HTTPException(404, "Shift not found")
    await db.delete(shift)
    await db.commit()
    return None
