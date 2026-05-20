from datetime import datetime, timezone
from typing import Annotated, List
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from ..database import get_db
from ..models import MiningSection, User, UserRole
from ..schemas import SectionCreate, SectionUpdate, SectionOut
from ..dependencies import get_current_user, require_role

router = APIRouter(prefix="/api/sections", tags=["sections"])


@router.get("", response_model=List[SectionOut])
async def list_sections(
    _: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
    include_inactive: bool = False,
):
    stmt = select(MiningSection).order_by(MiningSection.code)
    if not include_inactive:
        stmt = stmt.where(MiningSection.is_active.is_(True))
    res = await db.execute(stmt)
    return res.scalars().all()


@router.post("", response_model=SectionOut, status_code=201)
async def create_section(
    payload: SectionCreate,
    _: Annotated[User, Depends(require_role(UserRole.admin, UserRole.operator))],
    db: Annotated[AsyncSession, Depends(get_db)],
):
    exists = await db.execute(select(MiningSection).where(MiningSection.code == payload.code))
    if exists.scalar_one_or_none():
        raise HTTPException(409, "Section code already exists")
    sec = MiningSection(
        code=payload.code,
        name=payload.name,
        description=payload.description,
        location=payload.location,
        is_active=True,
        created_at=datetime.now(timezone.utc),
    )
    db.add(sec)
    await db.commit()
    await db.refresh(sec)
    return sec


@router.patch("/{section_id}", response_model=SectionOut)
async def update_section(
    section_id: int,
    payload: SectionUpdate,
    _: Annotated[User, Depends(require_role(UserRole.admin, UserRole.operator))],
    db: Annotated[AsyncSession, Depends(get_db)],
):
    sec = await db.get(MiningSection, section_id)
    if not sec:
        raise HTTPException(404, "Section not found")
    data = payload.model_dump(exclude_unset=True)
    if "code" in data and data["code"] != sec.code:
        # Make sure new code is unique
        exists = await db.execute(
            select(MiningSection).where(MiningSection.code == data["code"])
        )
        if exists.scalar_one_or_none():
            raise HTTPException(409, "Section code already exists")
    for k, v in data.items():
        setattr(sec, k, v)
    await db.commit()
    await db.refresh(sec)
    return sec


@router.delete("/{section_id}", status_code=204)
async def delete_section(
    section_id: int,
    _: Annotated[User, Depends(require_role(UserRole.admin))],
    db: Annotated[AsyncSession, Depends(get_db)],
):
    sec = await db.get(MiningSection, section_id)
    if not sec:
        raise HTTPException(404, "Section not found")
    await db.delete(sec)
    await db.commit()
    return None
