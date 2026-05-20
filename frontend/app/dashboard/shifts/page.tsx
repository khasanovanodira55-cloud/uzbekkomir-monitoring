"use client";
import { useEffect, useState } from "react";
import { api, ApiError, WorkShift } from "@/lib/api";
import { Modal } from "@/components/Modal";
import { Plus, Pencil, Trash2, Sun, Moon, Clock, CheckCircle2 } from "lucide-react";

type Form = {
  id?: number;
  name: string;
  shift_type: "day" | "night";
  start_time: string;     // "HH:MM"
  end_time: string;
  notes: string;
  is_active: boolean;
};

const EMPTY: Form = {
  name: "",
  shift_type: "day",
  start_time: "08:00",
  end_time: "20:00",
  notes: "",
  is_active: true,
};

function toHM(t: string): string {
  // Backend can return "HH:MM:SS" or "HH:MM" — frontend uses "HH:MM" for input
  if (!t) return "";
  return t.slice(0, 5);
}

export default function ShiftsPage() {
  const [shifts, setShifts] = useState<WorkShift[]>([]);
  const [current, setCurrent] = useState<WorkShift | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState<Form>(EMPTY);
  const [error, setError] = useState<string>("");
  const [submitting, setSubmitting] = useState(false);
  const isEdit = form.id !== undefined;

  async function refresh() {
    const [list, cur] = await Promise.all([
      api<WorkShift[]>("/api/shifts"),
      api<WorkShift | null>("/api/shifts/current"),
    ]);
    setShifts(list);
    setCurrent(cur);
  }
  useEffect(() => {
    refresh();
    const t = setInterval(refresh, 60_000);   // hozirgi smenani har daqiqa yangilash
    return () => clearInterval(t);
  }, []);

  function openAdd() {
    setForm(EMPTY);
    setError("");
    setModalOpen(true);
  }
  function openEdit(s: WorkShift) {
    setForm({
      id: s.id,
      name: s.name,
      shift_type: s.shift_type,
      start_time: toHM(s.start_time),
      end_time: toHM(s.end_time),
      notes: s.notes ?? "",
      is_active: s.is_active,
    });
    setError("");
    setModalOpen(true);
  }

  async function save() {
    setError("");
    if (!form.name.trim() || !form.start_time || !form.end_time) {
      setError("Nom va vaqtlar majburiy.");
      return;
    }
    setSubmitting(true);
    try {
      // Add ":00" seconds for backend Time field
      const body: any = {
        name: form.name.trim(),
        shift_type: form.shift_type,
        start_time: form.start_time + ":00",
        end_time: form.end_time + ":00",
        notes: form.notes.trim() || null,
      };
      if (isEdit) body.is_active = form.is_active;
      if (isEdit) {
        await api(`/api/shifts/${form.id}`, { method: "PATCH", body: JSON.stringify(body) });
      } else {
        await api("/api/shifts", { method: "POST", body: JSON.stringify(body) });
      }
      setModalOpen(false);
      await refresh();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Xato");
    } finally {
      setSubmitting(false);
    }
  }

  async function remove(s: WorkShift) {
    if (!confirm(`"${s.name}" smenasini o'chirilsinmi?`)) return;
    try {
      await api(`/api/shifts/${s.id}`, { method: "DELETE" });
      await refresh();
    } catch (e) {
      alert(e instanceof ApiError ? e.message : "Xato");
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-semibold">Smenalar</h1>
          <p className="text-ink-muted text-sm">Kunduzgi va kechki ish vaqtlari boshqaruvi</p>
        </div>
        <button onClick={openAdd}
          className="inline-flex items-center gap-2 rounded-xl bg-brand text-white px-4 py-2 text-sm font-medium hover:bg-brand-dark">
          <Plus size={16} /> Smena qo'shish
        </button>
      </div>

      {/* Hozirgi faol smena */}
      <div className="card p-5 flex items-center gap-4 bg-gradient-to-br from-brand/5 to-brand/10 border-brand/20">
        <div className="p-3 rounded-xl bg-brand text-white">
          {current?.shift_type === "night" ? <Moon size={24} /> : <Sun size={24} />}
        </div>
        <div className="flex-1">
          <div className="text-xs text-ink-muted">Hozirgi smena</div>
          {current ? (
            <>
              <div className="text-xl font-semibold">{current.name}</div>
              <div className="text-sm text-ink-muted">
                {toHM(current.start_time)} – {toHM(current.end_time)}
                <span className="ml-2 inline-flex items-center gap-1 text-success">
                  <CheckCircle2 size={14} /> faol
                </span>
              </div>
            </>
          ) : (
            <>
              <div className="text-xl font-semibold text-ink-muted">Hech qaysi smena faol emas</div>
              <div className="text-sm text-ink-muted">Hozirgi vaqt biror smenaga kirmaydi</div>
            </>
          )}
        </div>
        <div className="text-3xl font-mono text-ink-soft tabular-nums">
          {new Date().toLocaleTimeString("uz-UZ", { hour: "2-digit", minute: "2-digit" })}
        </div>
      </div>

      {/* Smenalar ro'yxati */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {shifts.length === 0 && (
          <div className="card p-12 text-center text-ink-muted col-span-full">
            <Clock className="mx-auto mb-3 text-ink-muted" size={40} />
            <div className="font-medium mb-1">Smenalar yo'q</div>
            <div className="text-sm">Yangi smena qo'shish uchun yuqoridagi tugmani bosing.</div>
          </div>
        )}
        {shifts.map((s) => {
          const isCurrent = current?.id === s.id;
          return (
            <div key={s.id}
              className={`card p-5 space-y-3 ${isCurrent ? "ring-2 ring-brand" : ""}`}>
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-3">
                  <div className={`p-2 rounded-xl ${s.shift_type === "night" ? "bg-indigo-50 text-indigo-600" : "bg-amber-50 text-amber-600"}`}>
                    {s.shift_type === "night" ? <Moon size={20} /> : <Sun size={20} />}
                  </div>
                  <div>
                    <div className="font-semibold flex items-center gap-2">
                      {s.name}
                      {isCurrent && <span className="badge-on">hozir</span>}
                    </div>
                    <div className="text-xs text-ink-muted">
                      {s.shift_type === "day" ? "Kunduzgi" : "Kechki"} smena
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  <button onClick={() => openEdit(s)} className="p-1.5 rounded hover:bg-surface-alt text-ink-muted">
                    <Pencil size={15} />
                  </button>
                  <button onClick={() => remove(s)} className="p-1.5 rounded hover:bg-red-50 text-danger">
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>

              <div className="flex items-center gap-4 text-sm">
                <div>
                  <div className="text-xs text-ink-muted">Boshlanish</div>
                  <div className="font-mono text-lg">{toHM(s.start_time)}</div>
                </div>
                <div className="text-ink-muted">→</div>
                <div>
                  <div className="text-xs text-ink-muted">Tugash</div>
                  <div className="font-mono text-lg">{toHM(s.end_time)}</div>
                </div>
                <div className="ml-auto">
                  <span className={s.is_active ? "badge-on" : "badge-off"}>
                    {s.is_active ? "Faol" : "Faolsiz"}
                  </span>
                </div>
              </div>

              {s.notes && <div className="text-sm text-ink-muted border-t border-surface-border pt-2">{s.notes}</div>}
            </div>
          );
        })}
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={isEdit ? "Smenani tahrirlash" : "Yangi smena qo'shish"}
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
            <label className="text-sm font-medium block mb-1">Smena nomi *</label>
            <input className="input w-full" value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="Kunduzgi smena" />
          </div>

          <div>
            <label className="text-sm font-medium block mb-2">Turi</label>
            <div className="grid grid-cols-2 gap-2">
              <button type="button"
                onClick={() => setForm({ ...form, shift_type: "day" })}
                className={`flex items-center justify-center gap-2 rounded-xl p-3 border ${form.shift_type === "day" ? "border-brand bg-brand/5 text-brand-dark" : "border-surface-border hover:bg-surface-alt"}`}>
                <Sun size={18} /> Kunduzgi
              </button>
              <button type="button"
                onClick={() => setForm({ ...form, shift_type: "night" })}
                className={`flex items-center justify-center gap-2 rounded-xl p-3 border ${form.shift_type === "night" ? "border-brand bg-brand/5 text-brand-dark" : "border-surface-border hover:bg-surface-alt"}`}>
                <Moon size={18} /> Kechki
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-sm font-medium block mb-1">Boshlanish vaqti *</label>
              <input type="time" className="input w-full" value={form.start_time}
                onChange={(e) => setForm({ ...form, start_time: e.target.value })} />
            </div>
            <div>
              <label className="text-sm font-medium block mb-1">Tugash vaqti *</label>
              <input type="time" className="input w-full" value={form.end_time}
                onChange={(e) => setForm({ ...form, end_time: e.target.value })} />
            </div>
          </div>
          {form.start_time && form.end_time && form.start_time > form.end_time && (
            <div className="text-xs text-ink-muted bg-amber-50 rounded-xl p-2">
              ℹ️ Bu smena keyingi kunga o'tib ketadi (masalan 20:00 dan 08:00 gacha) — bu normal kechki smena uchun.
            </div>
          )}

          <div>
            <label className="text-sm font-medium block mb-1">Izoh</label>
            <textarea className="input w-full min-h-[60px]" value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              placeholder="Ish vaqti haqida qo'shimcha ma'lumot…" />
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
