-- =========================================================
-- Uzbekko'mir AI Monitoring — PostgreSQL schema
-- =========================================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ---------- ENUMS ----------
DO $$ BEGIN
    CREATE TYPE user_role AS ENUM ('admin', 'operator', 'viewer');
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
    CREATE TYPE camera_status AS ENUM ('online', 'offline', 'error', 'disabled');
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
    CREATE TYPE vehicle_kind AS ENUM ('truck', 'wagon', 'car', 'bus', 'unknown');
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
    CREATE TYPE direction AS ENUM ('in', 'out', 'unknown');
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
    CREATE TYPE shift_type AS ENUM ('day', 'night');
EXCEPTION WHEN duplicate_object THEN null; END $$;

-- ---------- USERS ----------
CREATE TABLE IF NOT EXISTS users (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    email           VARCHAR(255) UNIQUE NOT NULL,
    full_name       VARCHAR(255) NOT NULL,
    password_hash   VARCHAR(255) NOT NULL,
    role            user_role NOT NULL DEFAULT 'viewer',
    is_active       BOOLEAN NOT NULL DEFAULT TRUE,
    last_login_at   TIMESTAMPTZ,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
CREATE INDEX IF NOT EXISTS idx_users_role  ON users(role);

-- ---------- MINING SECTIONS ----------
CREATE TABLE IF NOT EXISTS mining_sections (
    id              SERIAL PRIMARY KEY,
    code            VARCHAR(32) UNIQUE NOT NULL,
    name            VARCHAR(255) NOT NULL,
    description     TEXT,
    location        VARCHAR(255),
    is_active       BOOLEAN NOT NULL DEFAULT TRUE,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_sections_code ON mining_sections(code);

-- ---------- CAMERAS ----------
CREATE TABLE IF NOT EXISTS cameras (
    id              SERIAL PRIMARY KEY,
    name            VARCHAR(255) NOT NULL,
    source          TEXT NOT NULL,                     -- rtsp/usb index/file
    section_id      INT REFERENCES mining_sections(id) ON DELETE SET NULL,
    location        VARCHAR(255),
    status          camera_status NOT NULL DEFAULT 'offline',
    is_active       BOOLEAN NOT NULL DEFAULT TRUE,
    last_seen_at    TIMESTAMPTZ,
    fps             INT,
    resolution      VARCHAR(32),                       -- e.g. 1280x720
    notes           TEXT,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_cameras_section ON cameras(section_id);
CREATE INDEX IF NOT EXISTS idx_cameras_status  ON cameras(status);

-- ---------- VEHICLES (registry) ----------
CREATE TABLE IF NOT EXISTS vehicles (
    id              SERIAL PRIMARY KEY,
    plate_number    VARCHAR(32) UNIQUE NOT NULL,
    kind            vehicle_kind NOT NULL DEFAULT 'unknown',
    owner_name      VARCHAR(255),
    section_id      INT REFERENCES mining_sections(id) ON DELETE SET NULL,
    capacity_kg     INT,
    notes           TEXT,
    is_active       BOOLEAN NOT NULL DEFAULT TRUE,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_vehicles_plate   ON vehicles(plate_number);
CREATE INDEX IF NOT EXISTS idx_vehicles_section ON vehicles(section_id);

-- ---------- WAGON RECORDS (cargo transport events) ----------
CREATE TABLE IF NOT EXISTS wagon_records (
    id              BIGSERIAL PRIMARY KEY,
    vehicle_id      INT REFERENCES vehicles(id) ON DELETE SET NULL,
    plate_number    VARCHAR(32),
    section_id      INT REFERENCES mining_sections(id) ON DELETE SET NULL,
    direction       direction NOT NULL DEFAULT 'unknown',
    weight_kg       NUMERIC(10,2),                     -- when scale integration
    cargo_type      VARCHAR(64),
    detected_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_wagon_records_vehicle ON wagon_records(vehicle_id);
CREATE INDEX IF NOT EXISTS idx_wagon_records_section ON wagon_records(section_id);
CREATE INDEX IF NOT EXISTS idx_wagon_records_detected ON wagon_records(detected_at DESC);

-- ---------- WEIGH RECORDS (one row per vehicle pass-through) ----------
-- Aggregated per-vehicle, per-shift event. Marks repeat visits within shift.
CREATE TABLE IF NOT EXISTS weigh_records (
    id              BIGSERIAL PRIMARY KEY,
    detection_id    BIGINT REFERENCES detections(id) ON DELETE SET NULL,
    vehicle_id      INT REFERENCES vehicles(id) ON DELETE SET NULL,
    plate_number    VARCHAR(32),
    vehicle_kind    vehicle_kind NOT NULL DEFAULT 'unknown',
    section_id      INT REFERENCES mining_sections(id) ON DELETE SET NULL,
    shift_id        INT REFERENCES work_shifts(id) ON DELETE SET NULL,
    is_repeat       BOOLEAN NOT NULL DEFAULT FALSE,
    repeat_count    INT NOT NULL DEFAULT 1,
    detected_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_weigh_plate    ON weigh_records(plate_number);
CREATE INDEX IF NOT EXISTS idx_weigh_kind     ON weigh_records(vehicle_kind);
CREATE INDEX IF NOT EXISTS idx_weigh_shift    ON weigh_records(shift_id);
CREATE INDEX IF NOT EXISTS idx_weigh_detected ON weigh_records(detected_at DESC);

-- ---------- DETECTIONS (raw AI events) ----------
CREATE TABLE IF NOT EXISTS detections (
    id              BIGSERIAL PRIMARY KEY,
    camera_id       INT NOT NULL REFERENCES cameras(id) ON DELETE CASCADE,
    track_id        INT,                                -- multi-frame track id
    class_name      VARCHAR(32) NOT NULL,               -- car/truck/bus
    confidence      REAL NOT NULL,
    bbox_x          INT NOT NULL,
    bbox_y          INT NOT NULL,
    bbox_w          INT NOT NULL,
    bbox_h          INT NOT NULL,
    plate_text      VARCHAR(64),
    plate_conf      REAL,
    vehicle_id      INT REFERENCES vehicles(id) ON DELETE SET NULL,
    image_path      TEXT,
    detected_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_detections_camera   ON detections(camera_id);
CREATE INDEX IF NOT EXISTS idx_detections_track    ON detections(track_id);
CREATE INDEX IF NOT EXISTS idx_detections_detected ON detections(detected_at DESC);
CREATE INDEX IF NOT EXISTS idx_detections_plate    ON detections(plate_text);

-- ---------- LOGS (system audit) ----------
CREATE TABLE IF NOT EXISTS logs (
    id              BIGSERIAL PRIMARY KEY,
    level           VARCHAR(16) NOT NULL,
    source          VARCHAR(64) NOT NULL,
    message         TEXT NOT NULL,
    meta            JSONB,
    user_id         UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_logs_created ON logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_logs_level   ON logs(level);

-- ---------- REPORTS (saved exports) ----------
CREATE TABLE IF NOT EXISTS reports (
    id              SERIAL PRIMARY KEY,
    title           VARCHAR(255) NOT NULL,
    kind            VARCHAR(32) NOT NULL,               -- daily | monthly | custom
    period_from     DATE NOT NULL,
    period_to       DATE NOT NULL,
    payload         JSONB NOT NULL,
    created_by      UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ---------- WORK SHIFTS ----------
CREATE TABLE IF NOT EXISTS work_shifts (
    id              SERIAL PRIMARY KEY,
    name            VARCHAR(64) NOT NULL,
    shift_type      shift_type NOT NULL,
    start_time      TIME NOT NULL,
    end_time        TIME NOT NULL,
    is_active       BOOLEAN NOT NULL DEFAULT TRUE,
    notes           TEXT,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_workshifts_type ON work_shifts(shift_type);

-- ---------- ANALYTICS (pre-aggregated daily) ----------
CREATE TABLE IF NOT EXISTS analytics_daily (
    id              BIGSERIAL PRIMARY KEY,
    section_id      INT REFERENCES mining_sections(id) ON DELETE SET NULL,
    camera_id       INT REFERENCES cameras(id) ON DELETE SET NULL,
    day             DATE NOT NULL,
    total_vehicles  INT NOT NULL DEFAULT 0,
    total_trucks    INT NOT NULL DEFAULT 0,
    total_wagons    INT NOT NULL DEFAULT 0,
    total_weight_kg NUMERIC(14,2) NOT NULL DEFAULT 0,
    UNIQUE (section_id, camera_id, day)
);
CREATE INDEX IF NOT EXISTS idx_analytics_day ON analytics_daily(day DESC);

-- ---------- updated_at triggers ----------
CREATE OR REPLACE FUNCTION trg_set_updated_at() RETURNS TRIGGER AS $$
BEGIN NEW.updated_at = NOW(); RETURN NEW; END $$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_users_uat   ON users;
CREATE TRIGGER trg_users_uat   BEFORE UPDATE ON users   FOR EACH ROW EXECUTE FUNCTION trg_set_updated_at();
DROP TRIGGER IF EXISTS trg_cameras_uat ON cameras;
CREATE TRIGGER trg_cameras_uat BEFORE UPDATE ON cameras FOR EACH ROW EXECUTE FUNCTION trg_set_updated_at();
DROP TRIGGER IF EXISTS trg_vehicles_uat ON vehicles;
CREATE TRIGGER trg_vehicles_uat BEFORE UPDATE ON vehicles FOR EACH ROW EXECUTE FUNCTION trg_set_updated_at();
DROP TRIGGER IF EXISTS trg_workshifts_uat ON work_shifts;
CREATE TRIGGER trg_workshifts_uat BEFORE UPDATE ON work_shifts FOR EACH ROW EXECUTE FUNCTION trg_set_updated_at();
