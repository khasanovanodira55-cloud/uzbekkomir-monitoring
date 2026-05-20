from datetime import datetime, timezone
from typing import Annotated, List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, or_

from ..database import get_db
from ..models import Vehicle, VehicleKind, User, UserRole
from ..schemas import VehicleCreate, VehicleUpdate, VehicleOut
from ..dependencies import get_current_user, require_role

router = APIRouter(prefix="/api/vehicles", tags=["vehicles"])


@router.get("", response_model=List[VehicleOut])
async def list_vehicles(
    _: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
    q: Optional[str] = Query(None, description="Search plate or owner"),
    kind: Optional[str] = Query(None, description="Filter by kind (truck/wagon/car/bus)"),
    limit: int = 100,
):
    stmt = select(Vehicle)
    if q:
        like = f"%{q}%"
        stmt = stmt.where(or_(Vehicle.plate_number.ilike(like), Vehicle.owner_name.ilike(like)))
    if kind:
        try:
            stmt = stmt.where(Vehicle.kind == VehicleKind(kind))
        except ValueError:
            raise HTTPException(400, f"Invalid kind: {kind}")
    stmt = stmt.order_by(Vehicle.created_at.desc()).limit(limit)
    res = await db.execute(stmt)
    return res.scalars().all()


@router.post("", response_model=VehicleOut, status_code=201)
async def create_vehicle(
    payload: VehicleCreate,
    _: Annotated[User, Depends(require_role(UserRole.admin, UserRole.operator))],
    db: Annotated[AsyncSession, Depends(get_db)],
):
    exists = await db.execute(select(Vehicle).where(Vehicle.plate_number == payload.plate_number))
    if exists.scalar_one_or_none():
        raise HTTPException(409, "Plate already exists")
    now = datetime.now(timezone.utc)
    v = Vehicle(
        plate_number=payload.plate_number.upper(),
        kind=VehicleKind(payload.kind),
        owner_name=payload.owner_name,
        section_id=payload.section_id,
        capacity_kg=payload.capacity_kg,
        notes=payload.notes,
        is_active=True,
        created_at=now,
        updated_at=now,
    )
    db.add(v)
    await db.commit()
    await db.refresh(v)
    return v


@router.patch("/{vehicle_id}", response_model=VehicleOut)
async def update_vehicle(
    vehicle_id: int,
    payload: VehicleUpdate,
    _: Annotated[User, Depends(require_role(UserRole.admin, UserRole.operator))],
    db: Annotated[AsyncSession, Depends(get_db)],
):
    v = await db.get(Vehicle, vehicle_id)
    if not v:
        raise HTTPException(404, "Vehicle not found")
    data = payload.model_dump(exclude_unset=True)
    if "plate_number" in data:
        data["plate_number"] = data["plate_number"].upper()
    if "kind" in data:
        try:
            data["kind"] = VehicleKind(data["kind"])
        except ValueError:
            raise HTTPException(400, f"Invalid kind: {data['kind']}")
    for k, val in data.items():
        setattr(v, k, val)
    await db.commit()
    await db.refresh(v)
    return v


@router.delete("/{vehicle_id}", status_code=204)
async def delete_vehicle(
    vehicle_id: int,
    _: Annotated[User, Depends(require_role(UserRole.admin))],
    db: Annotated[AsyncSession, Depends(get_db)],
):
    v = await db.get(Vehicle, vehicle_id)
    if not v:
        raise HTTPException(404, "Vehicle not found")
    await db.delete(v)
    await db.commit()
    return None
