"use client";
import { useEffect, useState } from "react";
import { api, ApiError, Section } from "@/lib/api";
import { Modal } from "@/components/Modal";
import { Plus, Pencil, Trash2, MapPin } from "lucide-react";

type Form = {
  id?: number;
  code: string;
  name: string;
  description: string;
  location: string;
  is_active: boolean;
};

const EMPTY: Form = {
  code: "",
  name: "",
  description: "",
  location: "",
  is_active: true,
};

export default function SectionsPage() {
  const [list, setList] = useState<Section[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState<Form>(EMPTY);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const isEdit = form.id !== undefined;

  async function refresh() {
    const data = await api<Section[]>("/api/sections?include_inactive=true");
    setList(data);
  }

  useEffect(() => { refresh(); }, []);

  function openAdd() { setForm(EMPTY); setError(""); setModalOpen(true); }
  function openEdit(s: Section) {
    setForm({
      id: s.id,
      code: s.code,
      name: s.name,
      description: s.description ?? "",
      location: s.location ?? "",
      is_active: s.is_active,
    });
    setError(""); setModalOpen(true);
  }

  async function save() {
    setError("");
    if (!form.code.trim() || !form.name.trim()) {
      setError("Kod va nomi majburiy.");
      return;
    }
    setSubmitting(true);
    try {
      const body: any = {
        code: form.code.trim().toUpperCase(),
        name: form.name.trim(),
        description: form.description.trim() || null,
        location: form.location.trim() || null,
      };
      if (isEdit) body.is_active = form.is_active;
      if (isEdit) {
        await api(`/api/sections/${form.id}`, { method: "PATCH", body: JSON.stringify(body) });
      } else {
        await api("/api/sections", { method: "POST", body: JSON.stringify(body) });
      }
      setModalOpen(false);
      await refresh();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Xato");
    } finally {
      setSubmitting(false);
    }
  }

  async function remove(s: Section) {
    if (!confirm(`"${s.name}" uchastkasini o'chirilsinmi?`)) return;
    try {
      await api(`/api/sections/${s.id}`, { method: "DELETE" });
      await refresh();
    } catch (e) {
      alert(e instanceof ApiError ? e.message : "Xato");
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div className="flex items-start gap-4">
          <div className="p-3 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-md">
            <MapPin size={26} />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Uchastkalar</h1>
            <p className="text-ink-muted text-sm mt-0.5">
              Konning ish uchastkalari — har bir kamera va avtopark elementi shu uchastkalarga biriktiriladi
            </p>
          </div>
        </div>
        <button onClick={openAdd}
          className="inline-flex items-center gap-2 rounded-xl bg-brand text-white px-4 py-2 text-sm font-medium hover:bg-brand-dark shadow">
          <Plus size={16} /> Uchastka qo'shish
        </button>
      </div>

      <div className="card overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-surface-alt text-left text-ink-muted">
            <tr>
              <th className="p-3">Kod</th>
              <th className="p-3">Nomi</th>
              <th className="p-3">Joylashuv</th>
              <th className="p-3">Tavsifi</th>
              <th className="p-3">Holat</th>
              <th className="p-3 w-28 text-right">Amallar</th>
            </tr>
          </thead>
          <tbody>
            {list.length === 0 && (
              <tr><td colSpan={6} className="p-12 text-center text-ink-muted">
                <MapPin className="mx-auto mb-3 opacity-40" size={32} />
                Uchastkalar yo'q. <button onClick={openAdd} className="text-brand hover:underline">Birinchisini qo'shing</button>.
              </td></tr>
            )}
            {list.map((s) => (
              <tr key={s.id} className="border-t border-surface-border hover:bg-surface-alt/40">
                <td className="p-3 font-mono font-medium">{s.code}</td>
                <td className="p-3 font-medium">{s.name}</td>
                <td className="p-3">{s.location ?? "—"}</td>
                <td className="p-3 text-ink-muted">{s.description ?? "—"}</td>
                <td className="p-3">
                  <span className={s.is_active ? "badge-on" : "badge-off"}>
                    {s.is_active ? "Faol" : "Faolsiz"}
                  </span>
                </td>
                <td className="p-3 text-right">
                  <button onClick={() => openEdit(s)} className="p-1.5 rounded hover:bg-surface-alt text-ink-muted">
                    <Pencil size={15} />
                  </button>
                  <button onClick={() => remove(s)} className="p-1.5 rounded hover:bg-red-50 text-danger ml-1">
                    <Trash2 size={15} />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)}
        title={isEdit ? "Uchastkani tahrirlash" : "Yangi uchastka"}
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
        }>
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-sm font-medium block mb-1">Kod *</label>
              <input className="input w-full font-mono uppercase" value={form.code}
                onChange={(e) => setForm({ ...form, code: e.target.value })}
                placeholder="MAIN" />
            </div>
            <div>
              <label className="text-sm font-medium block mb-1">Joylashuv</label>
              <input className="input w-full" value={form.location}
                onChange={(e) => setForm({ ...form, location: e.target.value })}
                placeholder="Toshkent vil." />
            </div>
          </div>
          <div>
            <label className="text-sm font-medium block mb-1">Nomi *</label>
            <input className="input w-full" value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="Asosiy tarozixona" />
          </div>
          <div>
            <label className="text-sm font-medium block mb-1">Tavsifi</label>
            <textarea className="input w-full min-h-[60px]" value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Qisqa izoh…" />
          </div>
          {isEdit && (
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={form.is_active}
                onChange={(e) => setForm({ ...form, is_active: e.target.checked })} />
              Faol
            </label>
          )}
          {error && <div className="text-sm rounded-xl bg-red-50 text-danger px-3 py-2">{error}</div>}
        </div>
      </Modal>
    </div>
  );
}
