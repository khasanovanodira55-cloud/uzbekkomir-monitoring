"use client";
import { Info } from "lucide-react";
import { DEMO_MODE } from "@/lib/demo";

export function DemoBanner() {
  if (!DEMO_MODE) return null;
  return (
    <div className="bg-amber-50 border-b border-amber-200 px-4 py-2 flex items-center gap-2 text-xs text-amber-800">
      <Info size={14} />
      <span>
        <strong>Demo rejim</strong> — bu interfeysni internet orqali ko'rsatish uchun. Real ma'lumotlar uchun korxonaning serverida ishlamoqda. Hech qanday narsani saqlamaydi.
      </span>
    </div>
  );
}
