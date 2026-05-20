"use client";
import { useEffect, useMemo, useState } from "react";
import { api, LiveDetection, Section, WorkShift } from "@/lib/api";
import { wsClient } from "@/lib/ws";
import { RecordsFeed } from "@/components/RecordsFeed";
import { Search, Filter, Truck, TrainTrack, Car, RotateCcw, Download } from "lucide-react";
import { recordsToCsv, downloadCsv } from "@/lib/csv";

interface Props {
  kind: "truck" | "wagon" | "car";
  endpoint: string;
  title: string;
  subtitle: string;
  acceptedKinds: string[];
}

export function RecordsPage({ kind, endpoint, title, subtitle, acceptedKinds }: Props) {
  const [items, setItems] = useState<LiveDetection[]>([]);
  const [sections, setSections] = useState<Section[]>([]);
  const [shifts, setShifts] = useState<WorkShift[]>([]);
  const [q, setQ] = useState("");
  const [sectionId, setSectionId] = useState<number | "">("");
  const [shiftId, setShiftId] = useState<number | "">("");
  const [onlyRepeats, setOnlyRepeats] = useState(false);
  const [loading, setLoading] = useState(true);

  async function refresh() {
    const params = new URLSearchParams();
    if (q) params.set("plate", q);
    if (sectionId) params.set("section_id", String(sectionId));
    if (shiftId) params.set("shift_id", String(shiftId));
    params.set("since_hours", "168");
    params.set("limit", "300");
    const data = await api<LiveDetection[]>(`${endpoint}?${params.toString()}`);
    setItems(data);
    setLoading(false);
  }

  useEffect(() => {
    (async () => {
      try {
        const [s, sh] = await Promise.all([
          api<Section[]>("/api/sections?include_inactive=false"),
          api<WorkShift[]>("/api/shifts"),
        ]);
        setSections(s);
        setShifts(sh);
      } catch {}
      await refresh();
    })();
    const off = wsClient.on((event, data) => {
      if (event === "detection:new") {
        const ev = data as LiveDetection;
        if (acceptedKinds.includes(ev.vehicle_kind ?? "")) {
          setItems((prev) => [ev, ...prev].slice(0, 300));
        }
      }
    });
    return () => { off(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const t = setTimeout(refresh, 250);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, sectionId, shiftId]);

  const filtered = useMemo(
    () => onlyRepeats ? items.filter((i) => i.is_repeat) : items,
    [items, onlyRepeats],
  );

  const todayCount = useMemo(() => {
    const startOfDay = new Date(); startOfDay.setHours(0, 0, 0, 0);
    return items.filter((i) => new Date(i.detected_at) >= startOfDay).length;
  }, [items]);
  const repeatsTodayCount = useMemo(() => {
    const startOfDay = new Date(); startOfDay.setHours(0, 0, 0, 0);
    return items.filter((i) => i.is_repeat && new Date(i.detected_at) >= startOfDay).length;
  }, [items]);

  const Icon = kind === "wagon" ? TrainTrack : kind === "car" ? Car : Truck;

  function onExport() {
    const csv = recordsToCsv(filtered);
    const stamp = new Date().toISOString().slice(0, 10);
    downloadCsv(`uzbekkomir-${kind}-${stamp}.csv`, csv);
  }

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div className="flex items-start gap-4">
          <div className={`p-3 rounded-2xl shadow-md text-white ${
            kind === "wagon" ? "bg-gradient-to-br from-indigo-500 to-purple-600" :
            kind === "car"   ? "bg-gradient-to-br from-sky-500 to-cyan-600" :
                               "bg-gradient-to-br from-amber-500 to-orange-600"
          }`}>
            <Icon size={26} />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
            <p className="text-ink-muted text-sm mt-0.5">{subtitle}</p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 min-w-[280px]">
          <div className="card p-3">
            <div className="text-xs text-ink-muted">Bugun</div>
            <div className="text-2xl font-bold tabular-nums">{todayCount}</div>
          </div>
          <div className="card p-3">
            <div className="text-xs text-ink-muted flex items-center gap-1">
              <RotateCcw size={11} /> Takroriy
            </div>
            <div className="text-2xl font-bold tabular-nums text-amber-600">{repeatsTodayCount}</div>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="card p-4 flex items-center gap-3 flex-wrap">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted" size={16} />
          <input className="input pl-9 w-full" placeholder="Raqam bo'yicha qidirish…"
            value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <div className="flex items-center gap-2 text-sm text-ink-muted">
          <Filter size={15} />
          <select className="input"
            value={sectionId}
            onChange={(e) => setSectionId(e.target.value ? Number(e.target.value) : "")}>
            <option value="">Barcha uchastkalar</option>
            {sections.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
          <select className="input"
            value={shiftId}
            onChange={(e) => setShiftId(e.target.value ? Number(e.target.value) : "")}>
            <option value="">Barcha smenalar</option>
            {shifts.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </div>
        <label className="flex items-center gap-2 text-sm cursor-pointer select-none">
          <input type="checkbox" className="accent-amber-500"
            checked={onlyRepeats} onChange={(e) => setOnlyRepeats(e.target.checked)} />
          Faqat takroriy
        </label>
        <button onClick={onExport} disabled={filtered.length === 0}
          className="ml-auto inline-flex items-center gap-2 rounded-xl bg-emerald-600 text-white px-3 py-2 text-sm font-medium hover:bg-emerald-700 disabled:opacity-50 shadow">
          <Download size={15} /> Excel export
        </button>
      </div>

      {/* Feed */}
      {loading ? (
        <div className="text-center text-ink-muted py-8">Yuklanmoqda…</div>
      ) : (
        <RecordsFeed items={filtered} kind={kind} />
      )}
    </div>
  );
}
