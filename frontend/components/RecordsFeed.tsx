"use client";
import { LiveDetection } from "@/lib/api";
import {
  Hash, MapPin, Clock, Truck, TrainTrack, Car, RotateCcw, AlertCircle,
} from "lucide-react";
import clsx from "clsx";

interface Props {
  items: LiveDetection[];
  /** "truck" | "wagon" | "car" — controls icon and accent color */
  kind: "truck" | "wagon" | "car";
  showPagination?: boolean;
  emptyText?: string;
}

const KIND_META = {
  truck: { Icon: Truck, accent: "from-amber-500 to-orange-600", soft: "bg-amber-50 text-amber-700", label: "Yuk mashinasi" },
  wagon: { Icon: TrainTrack, accent: "from-indigo-500 to-purple-600", soft: "bg-indigo-50 text-indigo-700", label: "Vagon" },
  car:   { Icon: Car, accent: "from-sky-500 to-cyan-600", soft: "bg-sky-50 text-sky-700", label: "Yengil mashina" },
};

export function RecordsFeed({ items, kind, emptyText }: Props) {
  const { Icon, accent, soft } = KIND_META[kind];

  if (items.length === 0) {
    return (
      <div className="rounded-2xl border-2 border-dashed border-surface-border p-12 text-center text-ink-muted">
        <Icon size={36} className="mx-auto mb-3 opacity-40" />
        <div className="font-medium">{emptyText ?? "Hozircha qaydlar yo'q"}</div>
        <div className="text-sm mt-1">Aniqlash bo'lganda bu yerda jonli ko'rinadi.</div>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {items.map((d) => {
        const repeat = d.is_repeat;
        const date = new Date(d.detected_at);
        return (
          <div key={`${d.id}-${d.detected_at}`}
            className={clsx(
              "rounded-2xl border bg-white shadow-sm hover:shadow-md transition overflow-hidden",
              repeat ? "border-amber-300/70" : "border-surface-border",
            )}>
            <div className="flex items-stretch">
              <div className={clsx("w-1.5 shrink-0 bg-gradient-to-b", accent)} />
              <div className="flex-1 px-4 py-3 flex items-center gap-4">
                <div className={clsx("p-2.5 rounded-xl", soft)}>
                  <Icon size={20} />
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    {d.plate_text ? (
                      <span className="font-mono font-bold text-lg tracking-tight text-ink">
                        {d.plate_text}
                      </span>
                    ) : (
                      <span className="text-ink-muted text-sm flex items-center gap-1">
                        <AlertCircle size={14} /> raqam aniqlanmagan
                      </span>
                    )}
                    {repeat && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 text-amber-800 px-2 py-0.5 text-xs font-semibold">
                        <RotateCcw size={11} /> takroriy ({d.repeat_count}-marta)
                      </span>
                    )}
                  </div>
                  <div className="mt-1 flex items-center gap-3 text-xs text-ink-muted flex-wrap">
                    {d.section_name && (
                      <span className="inline-flex items-center gap-1">
                        <MapPin size={12} /> {d.section_name}
                      </span>
                    )}
                    {d.shift_name && (
                      <span className="inline-flex items-center gap-1">
                        <Clock size={12} /> {d.shift_name}
                      </span>
                    )}
                    {d.confidence > 0 && (
                      <span className="inline-flex items-center gap-1">
                        <Hash size={12} /> ishonch {(d.confidence * 100).toFixed(0)}%
                      </span>
                    )}
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <div className="text-sm font-medium tabular-nums">
                    {date.toLocaleTimeString("uz-UZ", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}
                  </div>
                  <div className="text-xs text-ink-muted tabular-nums">
                    {date.toLocaleDateString("uz-UZ", { day: "2-digit", month: "2-digit", year: "numeric" })}
                  </div>
                </div>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
