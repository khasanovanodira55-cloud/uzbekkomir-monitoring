/**
 * Demo mode — yoqilgan bo'lsa, frontend backend o'rniga statik namuna
 * ma'lumotlarni qaytaradi. Vercel'ga deploy qilingan internetdagi nusxa
 * uchun ishlatiladi (chunki backend localhostda turadi va
 * vercel.app dan unga ulana olmaydi).
 */
import {
  StatsOverview, LiveDetection, Section, WorkShift, Camera, Vehicle,
  HourlyPoint, DailyPoint, SectionStat, KindCount, User, TokenPair,
} from "./api";

export const DEMO_MODE =
  typeof window !== "undefined" &&
  process.env.NEXT_PUBLIC_DEMO_MODE === "true";

const NOW = new Date();

function isoMinAgo(min: number): string {
  return new Date(NOW.getTime() - min * 60 * 1000).toISOString();
}

const DEMO_SECTIONS: Section[] = [
  { id: 1, code: "MAIN", name: "Asosiy tarozixona", description: "Asosiy ish maydoni", location: "Toshkent", is_active: true },
  { id: 2, code: "WEST", name: "G'arbiy uchastka",  description: "Yon tomon kirish",  location: "Toshkent", is_active: true },
  { id: 3, code: "EAST", name: "Sharqiy uchastka", description: "Sharq tarafdan kirish", location: "Toshkent", is_active: true },
];

const DEMO_SHIFTS: WorkShift[] = [
  {
    id: 1, name: "Kunduzgi smena", shift_type: "day",
    start_time: "08:00:00", end_time: "20:00:00",
    is_active: true, notes: null,
    created_at: isoMinAgo(60 * 24 * 30), updated_at: isoMinAgo(60 * 24),
  },
  {
    id: 2, name: "Kechki smena", shift_type: "night",
    start_time: "20:00:00", end_time: "08:00:00",
    is_active: true, notes: null,
    created_at: isoMinAgo(60 * 24 * 30), updated_at: isoMinAgo(60 * 24),
  },
];

const DEMO_CAMERAS: Camera[] = [
  {
    id: 1, name: "Kirish darvozasi", source: "rtsp://192.168.1.171:554/...",
    section_id: 1, location: "Asosiy kirish", status: "online",
    is_active: true, last_seen_at: isoMinAgo(0),
    fps: 12, resolution: "1280x720",
  },
  {
    id: 2, name: "Chiqish darvozasi", source: "rtsp://192.168.1.172:554/...",
    section_id: 1, location: "Tarozi chiqishi", status: "online",
    is_active: true, last_seen_at: isoMinAgo(0),
    fps: 12, resolution: "1280x720",
  },
];

const DEMO_VEHICLES: Vehicle[] = [
  { id: 1, plate_number: "01A123BC", kind: "truck", owner_name: "Karim Ahmadov",   section_id: 1, capacity_kg: 25000, is_active: true },
  { id: 2, plate_number: "01B456DE", kind: "truck", owner_name: "Bobur Yusupov",   section_id: 1, capacity_kg: 30000, is_active: true },
  { id: 3, plate_number: "01C789FG", kind: "truck", owner_name: "Sardor Rashidov", section_id: 2, capacity_kg: 28000, is_active: true },
  { id: 4, plate_number: "80B222CC", kind: "wagon", owner_name: "Vagon-101",       section_id: 1, capacity_kg: 60000, is_active: true },
  { id: 5, plate_number: "80C333DD", kind: "wagon", owner_name: "Vagon-102",       section_id: 1, capacity_kg: 60000, is_active: true },
  { id: 6, plate_number: "01D555HH", kind: "car",   owner_name: "Mehmon mashina",  section_id: 1, capacity_kg: null,  is_active: true },
];

function makeRow(
  id: number, plate: string, kind: string, minAgo: number,
  is_repeat = false, repeat_count = 1,
  section_id: number | null = 1, shift_id: number | null = 1,
): LiveDetection {
  return {
    id, camera_id: 1, track_id: 100 + id,
    class_name: kind, confidence: 0.85 + Math.random() * 0.13,
    plate_text: plate, plate_conf: 0.80 + Math.random() * 0.15,
    vehicle_id: null, vehicle_kind: kind,
    section_id,
    section_name: DEMO_SECTIONS.find((s) => s.id === section_id)?.name ?? null,
    shift_id,
    shift_name: DEMO_SHIFTS.find((s) => s.id === shift_id)?.name ?? null,
    is_repeat, repeat_count,
    detected_at: isoMinAgo(minAgo),
  };
}

const DEMO_TRUCKS: LiveDetection[] = [
  makeRow(1, "01A123BC", "truck", 5),
  makeRow(2, "01B456DE", "truck", 22, false, 1, 1, 1),
  makeRow(3, "01C789FG", "truck", 47, false, 1, 2, 1),
  makeRow(4, "80A111BB", "truck", 75, false, 1, 1, 1),
  makeRow(5, "01A123BC", "truck", 105, true, 2, 1, 1),
  makeRow(6, "01B456DE", "truck", 180, false, 1, 1, 1),
];

const DEMO_WAGONS: LiveDetection[] = [
  makeRow(20, "80B222CC", "wagon", 12),
  makeRow(21, "80C333DD", "wagon", 35),
  makeRow(22, "80D444EE", "wagon", 60),
  makeRow(23, "80B222CC", "wagon", 130, true, 2, 1, 1),
];

const DEMO_CARS: LiveDetection[] = [
  makeRow(30, "01D555HH", "car", 18),
  makeRow(31, "10F999KK", "car", 50),
  makeRow(32, "01D555HH", "car", 90, true, 2, 1, 1),
];

const DEMO_STATS: StatsOverview = {
  total_vehicles_today: DEMO_TRUCKS.length + DEMO_WAGONS.length + DEMO_CARS.length,
  total_trucks_today: DEMO_TRUCKS.length,
  total_cars_today: DEMO_CARS.length,
  total_wagons_today: DEMO_WAGONS.length,
  total_detections_today: 47,
  online_cameras: DEMO_CAMERAS.filter((c) => c.status === "online").length,
  total_cameras: DEMO_CAMERAS.length,
  repeats_today: [...DEMO_TRUCKS, ...DEMO_WAGONS, ...DEMO_CARS].filter((r) => r.is_repeat).length,
};

const DEMO_HOURLY: HourlyPoint[] = Array.from({ length: 24 }, (_, h) => ({
  hour: h,
  count: h < 6 ? Math.floor(Math.random() * 3) :
         h < 22 ? 3 + Math.floor(Math.random() * 12) :
                  Math.floor(Math.random() * 5),
}));

const DEMO_DAILY: DailyPoint[] = Array.from({ length: 7 }, (_, i) => {
  const d = new Date();
  d.setDate(d.getDate() - (6 - i));
  return { day: d.toISOString().slice(0, 10), count: 30 + Math.floor(Math.random() * 50) };
});

const DEMO_BY_SECTION: SectionStat[] = [
  { section_id: 1, section_name: "Asosiy tarozixona", count: 87 },
  { section_id: 2, section_name: "G'arbiy uchastka",  count: 34 },
  { section_id: 3, section_name: "Sharqiy uchastka", count: 19 },
];

const DEMO_BY_KIND: KindCount[] = [
  { kind: "truck", count: DEMO_TRUCKS.length * 6 },
  { kind: "wagon", count: DEMO_WAGONS.length * 6 },
  { kind: "car",   count: DEMO_CARS.length * 6 },
];

const DEMO_USER: User = {
  id: "00000000-0000-0000-0000-000000000001",
  email: "admin@uzbekkomir.uz",
  full_name: "Demo Administrator",
  role: "admin", is_active: true,
  last_login_at: isoMinAgo(0),
  created_at: isoMinAgo(60 * 24 * 30),
};

const DEMO_TOKEN: TokenPair = {
  access_token: "demo-access-token",
  refresh_token: "demo-refresh-token",
  token_type: "bearer",
};

/**
 * Map endpoint paths to mock data. Returns undefined when no mock exists,
 * letting callers fall through to the real fetch.
 */
export function demoResponse(path: string, options: RequestInit = {}): any {
  const method = (options.method ?? "GET").toUpperCase();
  const [pure] = path.split("?");

  // ----- Auth -----
  if (pure === "/api/auth/login" && method === "POST") return DEMO_TOKEN;
  if (pure === "/api/auth/me") return DEMO_USER;

  // ----- Stats -----
  if (pure === "/api/analytics/overview") return DEMO_STATS;
  if (pure === "/api/analytics/hourly")   return DEMO_HOURLY;
  if (pure === "/api/analytics/daily")    return DEMO_DAILY;
  if (pure === "/api/analytics/by-section") return DEMO_BY_SECTION;
  if (pure === "/api/analytics/by-kind")  return DEMO_BY_KIND;

  // ----- Cameras / sections / shifts / vehicles -----
  if (pure === "/api/cameras")  return DEMO_CAMERAS;
  if (pure === "/api/sections") return DEMO_SECTIONS;
  if (pure === "/api/shifts")   return DEMO_SHIFTS;
  if (pure === "/api/shifts/current") return DEMO_SHIFTS[0];
  if (pure === "/api/vehicles") return DEMO_VEHICLES;
  if (pure === "/api/users")    return [DEMO_USER];

  // ----- Weigh feeds -----
  if (pure === "/api/weigh/trucks") return DEMO_TRUCKS;
  if (pure === "/api/weigh/wagons") return DEMO_WAGONS;
  if (pure === "/api/weigh/cars")   return DEMO_CARS;
  if (pure === "/api/detections")   return DEMO_TRUCKS.slice(0, 3);

  // Mutations: pretend they succeeded
  if (method !== "GET") return { ok: true };

  return undefined;
}
