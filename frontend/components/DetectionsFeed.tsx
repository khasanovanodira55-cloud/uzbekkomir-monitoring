"use client";
import type { Detection } from "@/lib/api";
import { Truck, Hash } from "lucide-react";

export function DetectionsFeed({ items }: { items: Detection[] }) {
  return (
    <div className="card p-4">
      <div className="flex items-center justify-between mb-3">
        <h3 className="font-semibold">Real-time aniqlashlar</h3>
        <span className="text-xs text-ink-muted">{items.length} ta</span>
      </div>
      <div className="space-y-2 max-h-[480px] overflow-y-auto pr-1">
        {items.length === 0 && (
          <div className="text-sm text-ink-muted py-12 text-center">
            Hozircha aniqlashlar yo'q. AI service ishlasa, bu yerda jonli ko'rinadi.
          </div>
        )}
        {items.map((d) => (
          <div key={d.id} className="flex items-center justify-between rounded-xl border border-surface-border p-3">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-brand-soft text-brand-dark"><Truck size={16} /></div>
              <div>
                <div className="text-sm font-medium">
                  {d.class_name}
                  <span className="ml-2 text-xs text-ink-muted">#{d.track_id ?? "—"}</span>
                </div>
                <div className="text-xs text-ink-muted">
                  {new Date(d.detected_at).toLocaleString("uz-UZ")}
                </div>
              </div>
            </div>
            <div className="flex flex-col items-end gap-1">
              {d.plate_text ? (
                <span className="badge bg-amber-50 text-amber-700">
                  <Hash size={12} /> {d.plate_text}
                </span>
              ) : (
                <span className="text-xs text-ink-muted">raqam aniqlanmadi</span>
              )}
              <span className="text-xs text-ink-muted">
                {(d.confidence * 100).toFixed(0)}%
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
