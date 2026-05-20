"use client";
import { VehicleManager } from "@/components/VehicleManager";

export default function FleetPage() {
  return (
    <VehicleManager
      title="Avtopark"
      subtitle="Korxonaning mashina ro'yxati — raqamlari, egalari va tegishli uchastkalar"
      defaultKind="truck"
      allowKindSelect
      kindOptions={[
        { value: "truck",   label: "Yuk mashinasi" },
        { value: "wagon",   label: "Vagon" },
        { value: "car",     label: "Yengil mashina" },
        { value: "bus",     label: "Avtobus" },
        { value: "unknown", label: "Boshqa" },
      ]}
    />
  );
}
