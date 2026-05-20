"use client";
import { useEffect, useState } from "react";
import { api, ApiError, Vehicle, Section, Detection } from "@/lib/api";
import { Modal } from "@/components/Modal";
import { Plus, Pencil, Trash2, Search, Truck } from "lucide-react";

interface VehicleManagerProps {
  /** Sarlavha (h1) */
  title: string;
  /** Pastki tavsif */
  subtitle: string;
  /** Asosiy filtr "kind" — agar berilgan bo'lsa, faqat shu turdagilar */
  kindFilter?: string;
  /** Yangi qo'shganda default kind */
  defaultKind: string;
  /** Form'da kind o'zgartirishga ruxsat */
  allowKindSelect?: boolean;
  /** Ko'rinadigan kind turlari (default: all) */
  kindOptions?: { value: string; label: string }[];
}

type Form = {
  id?: number;
  plate_number: string;
  kind: string;
  owner_name: string;
  section_id: number | null;
  capacity_kg: string;
  notes: string;
  is_active: boolean;
};

function buildEmpty(kind: string): Form {
  return {
    plate_number: "",
    kind,
    owner_name: "",
    section_id: null,
    capacity_kg: "",
    notes: "",
    is_active: true,
  };
}

export function VehicleManager(props: VehicleManagerProps) {
  const { title, subtitle, kindFilter, defaultKind, allowKindSelect = false } = props;
  const kindOpts = props.kindOptions ?? [
    { value: "truck", label: "Yuk mashinasi" },
    { value: "wagon", label: "Vagon" },
    { value: "car",   label: "Yengil mashina" },
    { value: "bus",   label: "Avtobus" },
    { value: "unknown", label: "Boshqa" },
  ];

  const [list, setList] = useState<Vehicle[]>([]);
  const [sections, setSections] = useState<Section[]>([]);
  const [recent, setRecent] = useState<Detection[]>([]);
  const [q, setQ] = useState("");

  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState<Form>(buildEmpty(defaultKind));
  const [error, setError] = useState<string>("");
  const [submitting, setSubmitting] = useState(false);
  const isEdit = form.id !== undefined;

  async function refresh() {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (kindFilter) params.set("kind", kindFilter);
    const [v, s, d] = await Promise.all([
      api<Vehicle[]>(`/api/vehicles${params.toString() ? "?" + params.toString() : ""}`),
      api<Section[]>("/api/sections"),
      api<Detection[]>("/api/detections?since_hours=168&limit=100"),
    ]);
    setList(v);
    setSections(s);
    setRecent(d);
  }

  useEffect(() => { refresh(); /* eslint-disable-next-line */ }, [kindFilter]);
  useEffect(() => {
    const t = setTimeout(refresh, 300);
    return () => clearTimeout(t);
    /* eslint-disable-next-line */
  }, [q]);

  function openAdd() {
    setForm(buildEmpty(defaultKind));
    setError("");
    setModalOpen(true);
  }
  function openEdit(v: Vehicle) {
    setForm({
      id: v.id,
      plate_number: v.plate_number,
      kind: v.kind,
      owner_name: v.owner_name ?? "",
      section_id: v.section_id ?? null,
      capacity_kg: v.capacity_kg?.toString() ?? "",
      notes: "",
      is_active: v.is_active,
    });
    setError("");
    setModalOpen(true);
  }

  async function save() {
    setError("");
    if (!form.plate_number.trim()) {
      setError("Raqami majburiy.");
      return;
    }
    setSubmitting(true);
    try {
      const body: any = {
        plate_number: form.plate_number.trim().toUpperCase(),
        kind: form.kind,
        owner_name: form.owner_name.trim() || null,
        section_id: form.section_id ?? null,
        capacity_kg: form.capacity_kg ? Number(form.capacity_kg) : null,
        notes: form.notes.trim() || null,
      };
      if (isEdit) body.is_active = form.is_active;
      if (isEdit) {
        await api(`/api/vehicles/${form.id}`, { method: "PATCH", body: JSON.stringify(body) });
      } else {
        await api("/api/vehicles", { method: "POST", body: JSON.stringify(body) });
      }
      setModalOpen(false);
      await refresh();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Xato");
    } finally {
      setSubmitting(false);
    }
  }

  async function remove(v: Vehicle) {
    if (!confirm(`"${v.plate_number}" raqamli yozuvni o'chirilsinmi?`)) return;
    try {
      await api(`/api/vehicles/${v.id}`, { method: "DELETE" });
      await refresh();
    } catch (e) {
      alert(e instanceof ApiError ? e.message : "Xato");
    }
  }

  const kindLabel = (k: string) => kindOpts.find((o) => o.value === k)?.label ?? k;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-semibold">{title}</h1>
          <p className="text-ink-muted text-sm">{subtitle}</p>
        </div>
        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted" size={16} />
            <input className="input pl-9 w-64" placeholder="Raqam yoki egasi…"
              value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <button onClick={openAdd}
            className="inline-flex items-center gap-2 rounded-xl bg-brand text-white px-4 py-2 text-sm font-medium hover:bg-brand-dark">
            <Plus size={16} /> Qo'shish
          </button>
        </div>
      </div>

      <div className="card overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-surface-alt text-left text-ink-muted">
            <tr>
              <th className="p-3">Raqam</th>
              <th className="p-3">Turi</th>
              <th className="p-3">Egasi</th>
              <th className="p-3">Sig'imi</th>
              <th className="p-3">Holat</th>
              <th className="p-3 w-24 text-right">Amallar</th>
            </tr>
          </thead>
          <tbody>
            {list.length === 0 && (
              <tr><td colSpan={6} className="p-12 text-center text-ink-muted">
                <Truck className="mx-auto mb-3 text-ink-muted" size={32} />
                Ro'yxat bo'sh. <button onClick={openAdd} className="text-brand hover:underline">Birinchisini qo'shing</button>.
              </td></tr>
            )}
            {list.map((v) => (
              <tr key={v.id} className="border-t border-surface-border hover:bg-surface-alt/40">
                <td className="p-3 font-medium">{v.plate_number}</td>
                <td className="p-3">{kindLabel(v.kind)}</td>
                <td className="p-3">{v.owner_name ?? "—"}</td>
                <td className="p-3">{v.capacity_kg ? `${v.capacity_kg.toLocaleString()} kg` : "—"}</td>
                <td className="p-3">
                  <span className={v.is_active ? "badge-on" : "badge-off"}>
                    {v.is_active ? "Faol" : "Faolsiz"}
                  </span>
                </td>
                <td className="p-3 text-right">
                  <button onClick={() => openEdit(v)} className="p-1.5 rounded hover:bg-surface-alt text-ink-muted" title="Tahrirlash">
                    <Pencil size={15} />
                  </button>
                  <button onClick={() => remove(v)} className="p-1.5 rounded hover:bg-red-50 text-danger ml-1" title="O'chirish">
                    <Trash2 size={15} />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="card p-5">
        <h3 className="font-semibold mb-3">So'nggi aniqlashlar (7 kun)</h3>
        <div className="space-y-2 max-h-96 overflow-y-auto">
          {recent.length === 0 && (
            <div className="text-sm text-ink-muted">Hozircha aniqlashlar yo'q.</div>
          )}
          {recent.map((d) => (
            <div key={d.id} className="flex items-center justify-between text-sm border-b border-surface-border py-2">
              <div className="flex gap-3">
                <span className="font-medium">{d.plate_text ?? "—"}</span>
                <span className="text-ink-muted">{d.class_name}</span>
              </div>
              <div className="text-ink-muted text-xs">
                {new Date(d.detected_at).toLocaleString("uz-UZ")}
              </div>
            </div>
          ))}
        </div>
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={isEdit ? `Tahrirlash: ${form.plate_number}` : `Yangi ${kindLabel(defaultKind).toLowerCase()}`}
        footer={
          <>
            <button onClick={() => setModalOpen(false)}
              className="px-4 py-2 rounded-xl text-sm font-medium text-ink-soft hover:bg-white border border-surface-border">
              Bekor qilish
            </button>
            <button onClick={save} disabled={submitting}
              className="px-4 py-2 rounded-xl text-sm font-medium bg-brand text-white hover:bg-brand-dark disabled:opacity-50">
              {submitting ? "Saqlanmoqda…" : "Saqlash"}
            </button>
          </>
        }
      >
        <div className="space-y-4">
          <div>
            <label className="text-sm font-medium block mb-1">Raqam *</label>
            <input className="input w-full font-mono uppercase" value={form.plate_number}
              onChange={(e) => setForm({ ...form, plate_number: e.target.value })}
              placeholder="01A123BC" />
          </div>

          {allowKindSelect && (
            <div>
              <label className="text-sm font-medium block mb-1">Turi</label>
              <select className="input w-full" value={form.kind}
                onChange={(e) => setForm({ ...form, kind: e.target.value })}>
                {kindOpts.map((k) => <option key={k.value} value={k.value}>{k.label}</option>)}
              </select>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-sm font-medium block mb-1">Egasi / Mas'ul</label>
              <input className="input w-full" value={form.owner_name}
                onChange={(e) => setForm({ ...form, owner_name: e.target.value })}
                placeholder="Karim Ahmadov" />
            </div>
            <div>
              <label className="text-sm font-medium block mb-1">Sig'imi (kg)</label>
              <input className="input w-full" type="number" min="0" value={form.capacity_kg}
                onChange={(e) => setForm({ ...form, capacity_kg: e.target.value })}
                placeholder="25000" />
            </div>
          </div>

          <div>
            <label className="text-sm font-medium block mb-1">Bo'lim (Section)</label>
            <select className="input w-full" value={form.section_id ?? ""}
              onChange={(e) => setForm({ ...form, section_id: e.target.value ? Number(e.target.value) : null })}>
              <option value="">— belgilanmagan —</option>
              {sections.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.code})</option>)}
            </select>
          </div>

          <div>
            <label className="text-sm font-medium block mb-1">Izoh</label>
            <textarea className="input w-full min-h-[60px]" value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              placeholder="Qo'shimcha ma'lumot…" />
          </div>

          {isEdit && (
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={form.is_active}
                onChange={(e) => setForm({ ...form, is_active: e.target.checked })} />
              Faol
            </label>
          )}

          {error && (
            <div className="text-sm rounded-xl bg-red-50 text-danger px-3 py-2">{error}</div>
          )}
        </div>
      </Modal>
    </div>
  );
}
