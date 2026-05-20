from datetime import datetime, timezone
from typing import Annotated, List
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from ..database import get_db
from ..models import Camera, CameraStatus, User, UserRole
from ..schemas import CameraCreate, CameraUpdate, CameraOut, CameraHeartbeat
from ..dependencies import get_current_user, require_role, require_ai_token
from ..ws_manager import ws_manager
from ..redis_client import bus, CHANNEL_CAMERA

router = APIRouter(prefix="/api/cameras", tags=["cameras"])


@router.get("", response_model=List[CameraOut])
async def list_cameras(
    _: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
):
    res = await db.execute(select(Camera).order_by(Camera.id))
    return res.scalars().all()


@router.post("", response_model=CameraOut, status_code=201)
async def create_camera(
    payload: CameraCreate,
    _: Annotated[User, Depends(require_role(UserRole.admin, UserRole.operator))],
    db: Annotated[AsyncSession, Depends(get_db)],
):
    now = datetime.now(timezone.utc)
    cam = Camera(
        name=payload.name,
        source=payload.source,
        section_id=payload.section_id,
        location=payload.location,
        notes=payload.notes,
        status=CameraStatus.offline,
        is_active=True,
        created_at=now,
        updated_at=now,
    )
    db.add(cam)
    await db.commit()
    await db.refresh(cam)
    return cam


@router.get("/{camera_id}", response_model=CameraOut)
async def get_camera(
    camera_id: int,
    _: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
):
    cam = await db.get(Camera, camera_id)
    if not cam:
        raise HTTPException(404, "Camera not found")
    return cam


@router.patch("/{camera_id}", response_model=CameraOut)
async def update_camera(
    camera_id: int,
    payload: CameraUpdate,
    _: Annotated[User, Depends(require_role(UserRole.admin, UserRole.operator))],
    db: Annotated[AsyncSession, Depends(get_db)],
):
    cam = await db.get(Camera, camera_id)
    if not cam:
        raise HTTPException(404, "Camera not found")
    data = payload.model_dump(exclude_unset=True)
    for k, v in data.items():
        setattr(cam, k, v)
    await db.commit()
    await db.refresh(cam)
    return cam


@router.delete("/{camera_id}", status_code=204)
async def delete_camera(
    camera_id: int,
    _: Annotated[User, Depends(require_role(UserRole.admin))],
    db: Annotated[AsyncSession, Depends(get_db)],
):
    cam = await db.get(Camera, camera_id)
    if not cam:
        raise HTTPException(404, "Camera not found")
    await db.delete(cam)
    await db.commit()
    return None


@router.post("/{camera_id}/heartbeat", response_model=CameraOut)
async def camera_heartbeat(
    camera_id: int,
    payload: CameraHeartbeat,
    _: Annotated[bool, Depends(require_ai_token)],
    db: Annotated[AsyncSession, Depends(get_db)],
):
    """Called by AI service every few seconds to mark camera alive."""
    cam = await db.get(Camera, camera_id)
    if not cam:
        raise HTTPException(404, "Camera not found")
    try:
        cam.status = CameraStatus(payload.status)
    except ValueError:
        cam.status = CameraStatus.online
    cam.fps = payload.fps
    cam.resolution = payload.resolution
    cam.last_seen_at = datetime.now(timezone.utc)
    await db.commit()
    await db.refresh(cam)

    event = {"id": cam.id, "status": cam.status.value, "fps": cam.fps,
             "resolution": cam.resolution, "last_seen_at": cam.last_seen_at}
    await ws_manager.broadcast("camera:status", event)
    await bus.publish(CHANNEL_CAMERA, event)
    return cam
