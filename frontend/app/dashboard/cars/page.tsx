"use client";
import { RecordsPage } from "@/components/RecordsPage";

export default function CarsPage() {
  return (
    <RecordsPage
      kind="car"
      endpoint="/api/weigh/cars"
      title="Yengil mashinalar qaydlari"
      subtitle="Yengil avtomobillar va avtobuslar — yuk mashinalari va vagonlardan alohida hisob"
      acceptedKinds={["car", "bus"]}
    />
  );
}
