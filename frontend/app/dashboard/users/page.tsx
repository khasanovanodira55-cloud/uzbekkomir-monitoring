"use client";
import { useEffect, useState } from "react";
import { api, ApiError, User } from "@/lib/api";
import { Modal } from "@/components/Modal";
import { Plus, Users as UsersIcon, ShieldCheck } from "lucide-react";

type Form = { email: string; full_name: string; password: string; role: string };
const EMPTY: Form = { email: "", full_name: "", password: "", role: "viewer" };

export default function UsersPage() {
  const [list, setList] = useState<User[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState<Form>(EMPTY);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [forbidden, setForbidden] = useState(false);

  async function refresh() {
    try {
      setList(await api<User[]>("/api/users"));
      setForbidden(false);
    } catch (e) {
      if (e instanceof ApiError && e.status === 403) setForbidden(true);
    }
  }
  useEffect(() => { refresh(); }, []);

  async function save() {
    setError("");
    if (!form.email || !form.full_name || form.password.length < 6) {
      setError("Email, F.I.Sh va kamida 6 belgili parol majburiy.");
      return;
    }
    setSubmitting(true);
    try {
      await api("/api/users", { method: "POST", body: JSON.stringify(form) });
      setModalOpen(false); setForm(EMPTY);
      await refresh();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Xato");
    } finally {
      setSubmitting(false);
    }
  }

  if (forbidden) {
    return (
      <div className="card p-8 text-center text-ink-muted">
        <ShieldCheck className="mx-auto mb-2 text-amber-500" />
        Bu sahifaga faqat <strong>admin</strong> kira oladi.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div className="flex items-start gap-4">
          <div className="p-3 rounded-2xl bg-gradient-to-br from-rose-500 to-pink-600 text-white shadow-md">
            <UsersIcon size={26} />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Foydalanuvchilar</h1>
            <p className="text-ink-muted text-sm mt-0.5">Tizim foydalanuvchilari va rollarini boshqarish</p>
          </div>
        </div>
        <button onClick={() => { setForm(EMPTY); setError(""); setModalOpen(true); }}
          className="inline-flex items-center gap-2 rounded-xl bg-brand text-white px-4 py-2 text-sm font-medium hover:bg-brand-dark shadow">
          <Plus size={16} /> Foydalanuvchi qo'shish
        </button>
      </div>

      <div className="card overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-surface-alt text-left text-ink-muted">
            <tr>
              <th className="p-3">F.I.Sh</th>
              <th className="p-3">Email</th>
              <th className="p-3">Rol</th>
              <th className="p-3">Holat</th>
              <th className="p-3">Yaratilgan</th>
            </tr>
          </thead>
          <tbody>
            {list.map((u) => (
              <tr key={u.id} className="border-t border-surface-border hover:bg-surface-alt/40">
                <td className="p-3 font-medium">{u.full_name}</td>
                <td className="p-3 text-ink-soft">{u.email}</td>
                <td className="p-3">
                  <span className="badge bg-slate-100 text-slate-700 uppercase">{u.role}</span>
                </td>
                <td className="p-3">
                  <span className={u.is_active ? "badge-on" : "badge-off"}>
                    {u.is_active ? "Faol" : "Faolsiz"}
                  </span>
                </td>
                <td className="p-3 text-ink-muted">{new Date(u.created_at).toLocaleDateString("uz-UZ")}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)}
        title="Yangi foydalanuvchi"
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
          <div>
            <label className="text-sm font-medium block mb-1">F.I.Sh *</label>
            <input className="input w-full" value={form.full_name}
              onChange={(e) => setForm({ ...form, full_name: e.target.value })} />
          </div>
          <div>
            <label className="text-sm font-medium block mb-1">Email *</label>
            <input type="email" className="input w-full" value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })} />
          </div>
          <div>
            <label className="text-sm font-medium block mb-1">Parol * (6+ belgi)</label>
            <input type="password" className="input w-full" value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })} />
          </div>
          <div>
            <label className="text-sm font-medium block mb-1">Rol</label>
            <select className="input w-full" value={form.role}
              onChange={(e) => setForm({ ...form, role: e.target.value })}>
              <option value="admin">Admin (to'liq huquq)</option>
              <option value="operator">Operator (qo'shish/tahrirlash)</option>
              <option value="viewer">Kuzatuvchi (faqat ko'rish)</option>
            </select>
          </div>
          {error && <div className="text-sm rounded-xl bg-red-50 text-danger px-3 py-2">{error}</div>}
        </div>
      </Modal>
    </div>
  );
}
