"use client";
import { Activity, Camera, Truck, TrainTrack, Car, RotateCcw } from "lucide-react";
import type { StatsOverview } from "@/lib/api";

interface CardProps {
  label: string;
  value: string | number;
  Icon: any;
  gradient: string;
  hint?: string;
}

function StatCard({ label, value, Icon, gradient, hint }: CardProps) {
  return (
    <div className="card p-5 relative overflow-hidden">
      <div className={`absolute -right-6 -top-6 w-24 h-24 rounded-full opacity-10 ${gradient}`} />
      <div className="flex items-start justify-between gap-3 relative">
        <div>
          <div className="text-xs font-medium uppercase tracking-wider text-ink-muted">{label}</div>
          <div className="mt-1 text-3xl font-bold tabular-nums tracking-tight">{value}</div>
          {hint && <div className="mt-1 text-xs text-ink-muted">{hint}</div>}
        </div>
        <div className={`p-3 rounded-xl text-white shadow-md ${gradient}`}>
          <Icon size={20} />
        </div>
      </div>
    </div>
  );
}

export function StatsCards({ s }: { s: StatsOverview | null }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      <StatCard
        label="Yuk mashinalari (bugun)"
        value={s?.total_trucks_today ?? "—"}
        Icon={Truck}
        gradient="bg-gradient-to-br from-amber-500 to-orange-600"
      />
      <StatCard
        label="Vagonlar (bugun)"
        value={s?.total_wagons_today ?? "—"}
        Icon={TrainTrack}
        gradient="bg-gradient-to-br from-indigo-500 to-purple-600"
      />
      <StatCard
        label="Yengil mashinalar"
        value={s?.total_cars_today ?? "—"}
        Icon={Car}
        gradient="bg-gradient-to-br from-sky-500 to-cyan-600"
      />
      <StatCard
        label="Onlayn kameralar"
        value={s ? `${s.online_cameras}/${s.total_cameras}` : "—"}
        Icon={Camera}
        gradient="bg-gradient-to-br from-emerald-500 to-teal-600"
      />
    </div>
  );
}

/** Secondary row showing repeat counts and total events. */
export function SecondaryStats({ s }: { s: StatsOverview | null }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
      <div className="card p-4 flex items-center gap-4">
        <div className="p-2.5 rounded-xl bg-amber-50 text-amber-700">
          <RotateCcw size={18} />
        </div>
        <div className="flex-1">
          <div className="text-xs text-ink-muted">Smena ichida takroriy kelishlar</div>
          <div className="text-xl font-semibold tabular-nums">{s?.repeats_today ?? 0}</div>
        </div>
      </div>
      <div className="card p-4 flex items-center gap-4">
        <div className="p-2.5 rounded-xl bg-slate-100 text-slate-700">
          <Activity size={18} />
        </div>
        <div className="flex-1">
          <div className="text-xs text-ink-muted">Bugungi jami AI aniqlashlari</div>
          <div className="text-xl font-semibold tabular-nums">{s?.total_detections_today ?? 0}</div>
        </div>
      </div>
    </div>
  );
}
