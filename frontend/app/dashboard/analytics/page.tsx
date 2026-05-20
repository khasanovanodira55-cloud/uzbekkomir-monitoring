"use client";
import { useEffect, useState } from "react";
import { api, HourlyPoint, DailyPoint, SectionStat, KindCount, StatsOverview } from "@/lib/api";
import { HourlyChart, DailyChart, KindPieChart } from "@/components/AnalyticsCharts";
import { StatsCards, SecondaryStats } from "@/components/StatsCards";
import { BarChart3, MapPin } from "lucide-react";

export default function AnalyticsPage() {
  const [hourly, setHourly] = useState<HourlyPoint[]>([]);
  const [daily, setDaily] = useState<DailyPoint[]>([]);
  const [bySection, setBySection] = useState<SectionStat[]>([]);
  const [byKind, setByKind] = useState<KindCount[]>([]);
  const [stats, setStats] = useState<StatsOverview | null>(null);

  async function refresh() {
    const [s, h, d, sec, k] = await Promise.all([
      api<StatsOverview>("/api/analytics/overview"),
      api<HourlyPoint[]>("/api/analytics/hourly"),
      api<DailyPoint[]>("/api/analytics/daily?days=7"),
      api<SectionStat[]>("/api/analytics/by-section"),
      api<KindCount[]>("/api/analytics/by-kind?days=7"),
    ]);
    setStats(s); setHourly(h); setDaily(d); setBySection(sec); setByKind(k);
  }

  useEffect(() => {
    refresh();
    const t = setInterval(refresh, 30_000);
    return () => clearInterval(t);
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex items-start gap-4">
        <div className="p-3 rounded-2xl bg-gradient-to-br from-violet-500 to-fuchsia-600 text-white shadow-md">
          <BarChart3 size={26} />
        </div>
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Analitika</h1>
          <p className="text-ink-muted text-sm mt-0.5">Soatlik, kunlik va uchastkalar bo'yicha statistika</p>
        </div>
      </div>

      <StatsCards s={stats} />
      <SecondaryStats s={stats} />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <HourlyChart data={hourly} />
        <DailyChart data={daily} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <KindPieChart data={byKind} />
        <div className="card p-5">
          <div className="flex items-center gap-2 mb-3">
            <MapPin size={16} className="text-emerald-600" />
            <h3 className="font-semibold">Uchastkalar bo'yicha</h3>
            <span className="text-xs text-ink-muted ml-auto">so'nggi 7 kun</span>
          </div>
          <table className="w-full text-sm">
            <thead className="text-ink-muted text-left">
              <tr><th className="py-2">Uchastka</th><th className="py-2 text-right">Soni</th></tr>
            </thead>
            <tbody>
              {bySection.length === 0 && (
                <tr><td colSpan={2} className="py-4 text-center text-ink-muted">Ma'lumot yo'q</td></tr>
              )}
              {bySection.map((row) => (
                <tr key={row.section_id ?? "x"} className="border-t border-surface-border">
                  <td className="py-2 font-medium">{row.section_name ?? "—"}</td>
                  <td className="py-2 text-right tabular-nums font-semibold">{row.count}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
