"use client";
import { RecordsPage } from "@/components/RecordsPage";

export default function WagonsPage() {
  return (
    <RecordsPage
      kind="wagon"
      endpoint="/api/weigh/wagons"
      title="Vagonlar qaydlari"
      subtitle="Vagonlar tarozixonadan o'tish jurnali — uchastka va smena bo'yicha"
      acceptedKinds={["wagon"]}
    />
  );
}
