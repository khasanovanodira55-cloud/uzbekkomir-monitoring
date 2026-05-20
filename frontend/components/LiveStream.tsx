"use client";
import { MJPEG_URL } from "@/lib/api";
import { useState, useEffect } from "react";

export function LiveStream({ cameraId, name }: { cameraId: number; name: string }) {
  const [bust, setBust] = useState(Date.now());

  // Reload stream every ~60s to recover from intermittent disconnects
  useEffect(() => {
    const t = setInterval(() => setBust(Date.now()), 60_000);
    return () => clearInterval(t);
  }, []);

  return (
    <div className="card p-4">
      <div className="flex items-center justify-between mb-3">
        <div>
          <div className="text-sm text-ink-muted">Jonli oqim</div>
          <div className="font-semibold">{name}</div>
        </div>
        <span className="badge-on">LIVE</span>
      </div>
      <div className="aspect-video bg-black rounded-xl overflow-hidden flex items-center justify-center">
        {/* MJPEG <img> works in every browser without any extra JS */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          key={bust}
          src={`${MJPEG_URL}/stream/${cameraId}?t=${bust}`}
          alt={`Camera ${cameraId} live`}
          className="w-full h-full object-contain"
          onError={(e) => {
            (e.currentTarget as HTMLImageElement).style.opacity = "0.3";
          }}
        />
      </div>
      <p className="mt-2 text-xs text-ink-muted">
        AI service: <code>{MJPEG_URL}/stream/{cameraId}</code>
      </p>
    </div>
  );
}
