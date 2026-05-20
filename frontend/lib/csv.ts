import { LiveDetection } from "./api";

/** Convert a list of LiveDetection rows to CSV with Excel-friendly UTF-8 BOM. */
export function recordsToCsv(items: LiveDetection[]): string {
  const headers = [
    "Sana", "Vaqt", "Raqam", "Turi", "Uchastka", "Smena",
    "Takroriy", "Marta", "Ishonch (%)",
  ];
  const lines = [headers.join(",")];
  for (const r of items) {
    const d = new Date(r.detected_at);
    const cells = [
      d.toLocaleDateString("uz-UZ"),
      d.toLocaleTimeString("uz-UZ", { hour: "2-digit", minute: "2-digit", second: "2-digit" }),
      r.plate_text ?? "",
      r.vehicle_kind ?? "",
      r.section_name ?? "",
      r.shift_name ?? "",
      r.is_repeat ? "ha" : "yo'q",
      String(r.repeat_count),
      Math.round((r.confidence ?? 0) * 100).toString(),
    ];
    lines.push(cells.map(escape).join(","));
  }
  return "\uFEFF" + lines.join("\n");
}

function escape(v: string): string {
  if (/[",\n]/.test(v)) return `"${v.replace(/"/g, '""')}"`;
  return v;
}

export function downloadCsv(filename: string, csv: string) {
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
