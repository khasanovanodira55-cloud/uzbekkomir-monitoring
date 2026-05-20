"use client";
import { useEffect, useState } from "react";
import { wsClient } from "@/lib/ws";
import { LiveDetection } from "@/lib/api";
import { Truck, TrainTrack, Car, RotateCcw, X, Hash } from "lucide-react";
import clsx from "clsx";

interface Toast {
  id: string;
  kind: "truck" | "wagon" | "car" | "info";
  title: string;
  detail?: string;
  is_repeat?: boolean;
}

const KIND_TO_ICON = {
  truck: Truck,
  wagon: TrainTrack,
  car: Car,
};

export function Toaster() {
  const [toasts, setToasts] = useState<Toast[]>([]);

  useEffect(() => {
    const off = wsClient.on((event, data) => {
      if (event !== "detection:new") return;
      const ev = data as LiveDetection;
      const k = ev.vehicle_kind;
      if (k !== "truck" && k !== "bus" && k !== "wagon" && k !== "car") return;
      const kind: "truck" | "wagon" | "car" =
        k === "wagon" ? "wagon"
        : (k === "car" || k === "bus") ? "car"
        : "truck";
      const id = `${ev.id}-${Date.now()}`;
      const title = ev.plate_text ?? "Raqam aniqlanmadi";
      const parts: string[] = [];
      if (ev.section_name) parts.push(ev.section_name);
      if (ev.shift_name) parts.push(ev.shift_name);
      const toast: Toast = {
        id,
        kind,
        title,
        detail: parts.join(" · "),
        is_repeat: ev.is_repeat,
      };
      setToasts((p) => [toast, ...p].slice(0, 5));
      setTimeout(() => {
        setToasts((p) => p.filter((t) => t.id !== id));
      }, 6000);
    });
    return () => { off(); };
  }, []);

  return (
    <div className="fixed bottom-6 right-6 z-50 flex flex-col gap-2 pointer-events-none">
      {toasts.map((t) => {
        const Icon = (KIND_TO_ICON as any)[t.kind] ?? Hash;
        const accent =
          t.kind === "wagon" ? "from-indigo-500 to-purple-600" :
          t.kind === "car"   ? "from-sky-500 to-cyan-600" :
                               "from-amber-500 to-orange-600";
        return (
          <div key={t.id}
            className={clsx(
              "pointer-events-auto rounded-xl bg-white shadow-xl border border-surface-border min-w-[280px] max-w-sm overflow-hidden animate-slide-in",
              t.is_repeat ? "ring-2 ring-amber-300" : ""
            )}>
            <div className="flex items-stretch">
              <div className={`w-1.5 bg-gradient-to-b ${accent}`} />
              <div className="flex-1 p-3 pr-2">
                <div className="flex items-start gap-3">
                  <div className={`p-2 rounded-lg bg-gradient-to-br ${accent} text-white`}>
                    <Icon size={16} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold text-base tracking-tight truncate">{t.title}</span>
                      {t.is_repeat && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 text-amber-800 px-1.5 py-0.5 text-[10px] font-semibold">
                          <RotateCcw size={10} /> takroriy
                        </span>
                      )}
                    </div>
                    {t.detail && <div className="text-xs text-ink-muted mt-0.5 truncate">{t.detail}</div>}
                  </div>
                  <button
                    onClick={() => setToasts((p) => p.filter((x) => x.id !== t.id))}
                    className="p-1 rounded hover:bg-surface-alt text-ink-muted">
                    <X size={14} />
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
