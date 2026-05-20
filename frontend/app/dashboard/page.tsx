"use client";
import { useEffect, useState } from "react";
import { api, LiveDetection, StatsOverview, Camera, WorkShift } from "@/lib/api";
import { wsClient } from "@/lib/ws";
import { StatsCards, SecondaryStats } from "@/components/StatsCards";
import { LiveStream } from "@/components/LiveStream";
import { RecordsFeed } from "@/components/RecordsFeed";
import { Truck, TrainTrack, Car, ArrowRight, Sun, Moon, Activity } from "lucide-react";
import Link from "next/link";

export default function DashboardHome() {
  const [stats, setStats] = useState<StatsOverview | null>(null);
  const [trucks, setTrucks] = useState<LiveDetection[]>([]);
  const [wagons, setWagons] = useState<LiveDetection[]>([]);
  const [cars, setCars] = useState<LiveDetection[]>([]);
  const [camera, setCamera] = useState<Camera | null>(null);
  const [shift, setShift] = useState<WorkShift | null>(null);
  const [now, setNow] = useState(new Date());

  async function refresh() {
    try {
      const [s, t, w, c, cams, sh] = await Promise.all([
        api<StatsOverview>("/api/analytics/overview"),
        api<LiveDetection[]>("/api/weigh/trucks?since_hours=24&limit=20"),
        api<LiveDetection[]>("/api/weigh/wagons?since_hours=24&limit=20"),
        api<LiveDetection[]>("/api/weigh/cars?since_hours=24&limit=20"),
        api<Camera[]>("/api/cameras"),
        api<WorkShift | null>("/api/shifts/current"),
      ]);
      setStats(s); setTrucks(t); setWagons(w); setCars(c); setShift(sh);
      setCamera(cams.find((c) => c.is_active && c.status === "online") || cams.find((c) => c.is_active) || cams[0] || null);
    } catch (e) {
      console.error(e);
    }
  }

  useEffect(() => {
    refresh();
    const off = wsClient.on((event, data) => {
      if (event === "detection:new") {
        const ev = data as LiveDetection;
        const k = ev.vehicle_kind;
        if (k === "truck") setTrucks((p) => [ev, ...p].slice(0, 20));
        else if (k === "wagon") setWagons((p) => [ev, ...p].slice(0, 20));
        else if (k === "car" || k === "bus") setCars((p) => [ev, ...p].slice(0, 20));
        // bump stats optimistically
        setStats((p) => p ? {
          ...p,
          total_detections_today: p.total_detections_today + 1,
          total_vehicles_today: p.total_vehicles_today + 1,
          total_trucks_today: k === "truck" ? p.total_trucks_today + 1 : p.total_trucks_today,
          total_wagons_today: k === "wagon" ? p.total_wagons_today + 1 : p.total_wagons_today,
          total_cars_today: (k === "car" || k === "bus") ? p.total_cars_today + 1 : p.total_cars_today,
          repeats_today: ev.is_repeat ? p.repeats_today + 1 : p.repeats_today,
        } : p);
      }
      if (event === "camera:status") {
        setCamera((c) => (c && c.id === data.id ? { ...c, ...data } : c));
      }
    });
    const t = setInterval(refresh, 30_000);
    const tick = setInterval(() => setNow(new Date()), 1000);
    return () => { off(); clearInterval(t); clearInterval(tick); };
  }, []);

  return (
    <div className="space-y-6">
      {/* Hero header */}
      <div className="rounded-2xl p-6 bg-gradient-to-br from-slate-900 via-slate-800 to-brand-dark text-white shadow-xl">
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div>
            <div className="text-xs uppercase tracking-widest text-slate-300/80">Tarozixona Monitoringi</div>
            <h1 className="text-3xl font-bold mt-1">Bosh sahifa</h1>
            <p className="text-slate-300 mt-1 text-sm">Real-time vagon va mashina o'tkazish nazorati</p>
          </div>
          <div className="flex items-center gap-3 flex-wrap">
            {shift && (
              <div className="rounded-xl bg-white/10 backdrop-blur px-4 py-2 flex items-center gap-3 border border-white/10">
                <div className="p-1.5 rounded-lg bg-white/15">
                  {shift.shift_type === "night" ? <Moon size={16} /> : <Sun size={16} />}
                </div>
                <div>
                  <div className="text-xs text-slate-300">Hozirgi smena</div>
                  <div className="font-semibold leading-tight">{shift.name}</div>
                </div>
              </div>
            )}
            <div className="rounded-xl bg-white/10 backdrop-blur px-5 py-2 border border-white/10 text-center">
              <div className="text-xs text-slate-300">Vaqt</div>
              <div className="font-mono text-2xl font-semibold tabular-nums">
                {now.toLocaleTimeString("uz-UZ", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}
              </div>
            </div>
          </div>
        </div>
      </div>

      <StatsCards s={stats} />
      <SecondaryStats s={stats} />

      {/* Camera + most-recent of all kinds */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          {camera ? (
            <LiveStream cameraId={camera.id} name={camera.name} />
          ) : (
            <div className="card p-8 text-center text-ink-muted">
              <Activity className="mx-auto mb-2 opacity-40" />
              Faol kamera yo'q. <Link href="/dashboard/cameras" className="text-brand">Qo'shish →</Link>
            </div>
          )}
        </div>
        <div className="card p-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-semibold">So'nggi 5 ta umumiy</h3>
            <Activity size={16} className="text-ink-muted" />
          </div>
          <div className="space-y-2 max-h-[420px] overflow-y-auto">
            {[...trucks, ...wagons, ...cars]
              .sort((a, b) => +new Date(b.detected_at) - +new Date(a.detected_at))
              .slice(0, 5)
              .map((d) => (
                <div key={`${d.id}-${d.detected_at}-${d.vehicle_kind}`}
                  className="flex items-center gap-2 text-sm border-b border-surface-border pb-2 last:border-0">
                  {d.vehicle_kind === "wagon" ? <TrainTrack size={14} className="text-indigo-600" /> :
                   d.vehicle_kind === "car" ? <Car size={14} className="text-sky-600" /> :
                   <Truck size={14} className="text-amber-600" />}
                  <span className="font-mono font-semibold">{d.plate_text ?? "—"}</span>
                  {d.is_repeat && <span className="text-[10px] bg-amber-100 text-amber-800 px-1.5 py-0.5 rounded font-semibold">×{d.repeat_count}</span>}
                  <span className="ml-auto text-xs text-ink-muted">
                    {new Date(d.detected_at).toLocaleTimeString("uz-UZ", { hour: "2-digit", minute: "2-digit" })}
                  </span>
                </div>
              ))}
            {trucks.length + wagons.length + cars.length === 0 && (
              <div className="text-sm text-ink-muted py-8 text-center">Hozircha qaydlar yo'q</div>
            )}
          </div>
        </div>
      </div>

      {/* Three separate feed columns */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <FeedColumn
          title="Yuk mashinalari" Icon={Truck}
          gradient="from-amber-500 to-orange-600"
          items={trucks} kind="truck" href="/dashboard/trucks" />
        <FeedColumn
          title="Vagonlar" Icon={TrainTrack}
          gradient="from-indigo-500 to-purple-600"
          items={wagons} kind="wagon" href="/dashboard/wagons" />
        <FeedColumn
          title="Yengil mashinalar" Icon={Car}
          gradient="from-sky-500 to-cyan-600"
          items={cars} kind="car" href="/dashboard/cars" />
      </div>
    </div>
  );
}

function FeedColumn({
  title, Icon, gradient, items, kind, href,
}: {
  title: string; Icon: any; gradient: string;
  items: LiveDetection[]; kind: "truck" | "wagon" | "car"; href: string;
}) {
  return (
    <div className="card p-5">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-3">
          <div className={`p-2 rounded-xl bg-gradient-to-br ${gradient} text-white shadow`}>
            <Icon size={18} />
          </div>
          <div>
            <h3 className="font-semibold leading-tight">{title}</h3>
            <div className="text-xs text-ink-muted">{items.length} ta so'nggi 24s</div>
          </div>
        </div>
        <Link href={href}
          className="text-xs text-brand hover:text-brand-dark inline-flex items-center gap-1">
          Hammasi <ArrowRight size={12} />
        </Link>
      </div>
      <div className="max-h-[460px] overflow-y-auto pr-1">
        <RecordsFeed items={items.slice(0, 8)} kind={kind} emptyText="Bu turdan qaydlar yo'q" />
      </div>
    </div>
  );
}
