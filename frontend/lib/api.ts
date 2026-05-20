export const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";
export const WS_URL  = process.env.NEXT_PUBLIC_WS_URL  || "ws://localhost:8000/ws";
export const MJPEG_URL = process.env.NEXT_PUBLIC_MJPEG_URL || "http://localhost:9000";

import { DEMO_MODE, demoResponse } from "./demo";

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

function getToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem("uk_access_token");
}

export async function api<T = any>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  // ---- Demo mode: serve fixtures, never hit network ----
  if (DEMO_MODE) {
    const mock = demoResponse(path, options);
    if (mock !== undefined) {
      // Tiny artificial delay so loading states still flash
      await new Promise((r) => setTimeout(r, 80));
      return mock as T;
    }
    // Unknown endpoints in demo mode → empty array (safe default)
    return [] as unknown as T;
  }

  const token = getToken();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(options.headers as Record<string, string> | undefined),
  };
  if (token) headers["Authorization"] = `Bearer ${token}`;

  const res = await fetch(`${API_URL}${path}`, { ...options, headers });
  if (!res.ok) {
    let detail = res.statusText;
    try {
      const j = await res.json();
      detail = j.detail || JSON.stringify(j);
    } catch {}
    throw new ApiError(res.status, detail);
  }
  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}

// ---------------- typed endpoints ----------------
export interface User {
  id: string;
  email: string;
  full_name: string;
  role: string;
  is_active: boolean;
  last_login_at?: string | null;
  created_at: string;
}
export interface TokenPair {
  access_token: string;
  refresh_token: string;
  token_type: string;
}
export interface Camera {
  id: number;
  name: string;
  source: string;
  section_id?: number | null;
  location?: string | null;
  status: "online" | "offline" | "error" | "disabled";
  is_active: boolean;
  last_seen_at?: string | null;
  fps?: number | null;
  resolution?: string | null;
}
export interface Vehicle {
  id: number;
  plate_number: string;
  kind: string;
  owner_name?: string | null;
  section_id?: number | null;
  capacity_kg?: number | null;
  is_active: boolean;
}
export interface Detection {
  id: number;
  camera_id: number;
  track_id?: number | null;
  class_name: string;
  confidence: number;
  bbox_x: number; bbox_y: number; bbox_w: number; bbox_h: number;
  plate_text?: string | null;
  plate_conf?: number | null;
  vehicle_id?: number | null;
  detected_at: string;
}

/** Augmented detection from /api/weigh/* and WS event "detection:new".
 *  Carries section, shift and repeat metadata. */
export interface LiveDetection {
  id: number;
  camera_id: number;
  track_id?: number | null;
  class_name: string;
  confidence: number;
  plate_text?: string | null;
  plate_conf?: number | null;
  vehicle_id?: number | null;
  vehicle_kind?: string | null;
  section_id?: number | null;
  section_name?: string | null;
  shift_id?: number | null;
  shift_name?: string | null;
  is_repeat: boolean;
  repeat_count: number;
  detected_at: string;
}

export interface StatsOverview {
  total_vehicles_today: number;
  total_trucks_today: number;
  total_cars_today: number;
  total_wagons_today: number;
  total_detections_today: number;
  online_cameras: number;
  total_cameras: number;
  repeats_today: number;
}

export interface HourlyPoint { hour: number; count: number; }
export interface DailyPoint  { day: string; count: number; }
export interface SectionStat { section_id: number|null; section_name: string|null; count: number; }
export interface KindCount   { kind: string; count: number; }

export interface WorkShift {
  id: number;
  name: string;
  shift_type: "day" | "night";
  start_time: string;
  end_time: string;
  is_active: boolean;
  notes?: string | null;
  created_at: string;
  updated_at: string;
}
export interface Section {
  id: number;
  code: string;
  name: string;
  description?: string | null;
  location?: string | null;
  is_active: boolean;
}
