"use client";
import { RecordsPage } from "@/components/RecordsPage";

export default function TrucksPage() {
  return (
    <RecordsPage
      kind="truck"
      endpoint="/api/weigh/trucks"
      title="Yuk mashinalari qaydlari"
      subtitle="Tarozixonadan o'tgan yuk mashinalarining real-time ro'yxati"
      acceptedKinds={["truck"]}
    />
  );
}
