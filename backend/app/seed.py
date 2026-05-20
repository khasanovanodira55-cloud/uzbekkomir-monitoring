"""
Seed initial admin user, a default mining section, and a local webcam.
Run:
    cd backend && source .venv/bin/activate
    python -m app.seed
"""
import asyncio
import logging
from datetime import datetime, timezone, time as dt_time
from sqlalchemy import select

from .database import AsyncSessionLocal, engine, Base
from .models import (
    User, UserRole, MiningSection, Camera, CameraStatus,
    Vehicle, VehicleKind, WorkShift, ShiftType,
)
from .security import hash_password
from .config import get_settings

logging.basicConfig(level=logging.INFO)
log = logging.getLogger("seed")
settings = get_settings()


async def seed():
    # NOTE: schema is created by database/init.sql via docker-compose.
    # We don't run create_all to avoid double-creating enums.
    async with AsyncSessionLocal() as db:
        now = datetime.now(timezone.utc)

        # ---------- Admin ----------
        res = await db.execute(select(User).where(User.email == settings.admin_email))
        admin = res.scalar_one_or_none()
        if not admin:
            admin = User(
                email=settings.admin_email,
                full_name=settings.admin_full_name,
                password_hash=hash_password(settings.admin_password),
                role=UserRole.admin,
                is_active=True,
                created_at=now,
                updated_at=now,
            )
            db.add(admin)
            log.info("Created admin: %s", settings.admin_email)
        else:
            log.info("Admin already exists.")

        # ---------- Default section ----------
        res = await db.execute(select(MiningSection).where(MiningSection.code == "MAIN"))
        section = res.scalar_one_or_none()
        if not section:
            section = MiningSection(
                code="MAIN",
                name="Asosiy tarozixona",
                description="Default mining section (local dev)",
                location="Toshkent",
                is_active=True,
                created_at=now,
            )
            db.add(section)
            await db.flush()
            log.info("Created section MAIN")

        # ---------- Local webcam camera ----------
        res = await db.execute(select(Camera).where(Camera.id == 1))
        cam = res.scalar_one_or_none()
        if not cam:
            cam = Camera(
                name="Mac webcam (local)",
                source="0",  # cv2.VideoCapture(0)
                section_id=section.id,
                location="Local development",
                status=CameraStatus.offline,
                is_active=True,
                created_at=now,
                updated_at=now,
            )
            db.add(cam)
            log.info("Created camera #1 (local webcam)")

        # ---------- Sample vehicles ----------
        sample_vehicles = [
            ("01A123BC", VehicleKind.truck, "Karim Ahmadov",   25000),
            ("01B456DE", VehicleKind.truck, "Bobur Yusupov",   30000),
            ("01C789FG", VehicleKind.truck, "Sardor Rashidov", 28000),
            ("80A111BB", VehicleKind.truck, "Akmal Nazarov",   35000),
            ("80B222CC", VehicleKind.wagon, "Vagon-101",       60000),
            ("80C333DD", VehicleKind.wagon, "Vagon-102",       60000),
            ("01D555HH", VehicleKind.car,   "Mehmon mashina",   None),
        ]
        for plate, kind, owner, cap in sample_vehicles:
            res = await db.execute(select(Vehicle).where(Vehicle.plate_number == plate))
            if res.scalar_one_or_none():
                continue
            v = Vehicle(
                plate_number=plate,
                kind=kind,
                owner_name=owner,
                section_id=section.id,
                capacity_kg=cap,
                is_active=True,
                created_at=now,
                updated_at=now,
            )
            db.add(v)
            log.info("Created vehicle: %s (%s)", plate, kind.value)

        # ---------- Default work shifts (kunduzgi/kechki) ----------
        default_shifts = [
            ("Kunduzgi smena", ShiftType.day,   dt_time(8, 0),  dt_time(20, 0)),
            ("Kechki smena",   ShiftType.night, dt_time(20, 0), dt_time(8, 0)),
        ]
        for name, stype, start, end in default_shifts:
            res = await db.execute(select(WorkShift).where(WorkShift.name == name))
            if res.scalar_one_or_none():
                continue
            s = WorkShift(
                name=name,
                shift_type=stype,
                start_time=start,
                end_time=end,
                is_active=True,
                created_at=now,
                updated_at=now,
            )
            db.add(s)
            log.info("Created shift: %s (%s) %s-%s", name, stype.value, start, end)

        await db.commit()

    await engine.dispose()
    log.info("Seed complete.")


if __name__ == "__main__":
    asyncio.run(seed())
