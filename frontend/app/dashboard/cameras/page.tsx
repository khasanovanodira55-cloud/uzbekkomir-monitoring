"use client";
import { useEffect, useState } from "react";
import { api, ApiError, Camera, Section } from "@/lib/api";
import { wsClient } from "@/lib/ws";
import { LiveStream } from "@/components/LiveStream";
import { Modal } from "@/components/Modal";
import { Plus, Pencil, Trash2, Camera as CameraIcon, Power, PowerOff } from "lucide-react";

type CameraForm = {
  id?: number;
  name: string;
  source: string;
  section_id: number | null;
  location: string;
  notes: string;
  is_active: boolean;
};

const EMPTY_FORM: CameraForm = {
  name: "",
  source: "",
  section_id: null,
  location: "",
  notes: "",
  is_active: true,
};

export default function CamerasPage() {
  const [cams, setCams] = useState<Camera[]>([]);
  const [sections, setSections] = useState<Section[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState<CameraForm>(EMPTY_FORM);
  const [error, setError] = useState<string>("");
  const [submitting, setSubmitting] = useState(false);
  const isEdit = form.id !== undefined;

  async function refresh() {
    const [c, s] = await Promise.all([
      api<Camera[]>("/api/cameras"),
      api<Section[]>("/api/sections"),
    ]);
    setCams(c);
    setSections(s);
  }

  useEffect(() => {
    refresh();
    const off = wsClient.on((event, data) => {
      if (event === "camera:status") {
        setCams((prev) => prev.map((c) => c.id === data.id ? { ...c, ...data } : c));
      }
    });
    return () => { off(); };
  }, []);

  function openAdd() {
    setForm(EMPTY_FORM);
    setError("");
    setModalOpen(true);
  }
  function openEdit(c: Camera) {
    setForm({
      id: c.id,
      name: c.name,
      source: c.source,
      section_id: c.section_id ?? null,
      location: c.location ?? "",
      notes: "",
      is_active: c.is_active,
    });
    setError("");
    setModalOpen(true);
  }

  async function save() {
    setError("");
    if (!form.name.trim() || !form.source.trim()) {
      setError("Nomi va manbasi (source) majburiy.");
      return;
    }
    setSubmitting(true);
    try {
      const body = {
        name: form.name.trim(),
        source: form.source.trim(),
        section_id: form.section_id ?? null,
        location: form.location.trim() || null,
        notes: form.notes.trim() || null,
        ...(isEdit ? { is_active: form.is_active } : {}),
      };
      if (isEdit) {
        await api(`/api/cameras/${form.id}`, { method: "PATCH", body: JSON.stringify(body) });
      } else {
        await api("/api/cameras", { method: "POST", body: JSON.stringify(body) });
      }
      setModalOpen(false);
      await refresh();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Xatolik yuz berdi");
    } finally {
      setSubmitting(false);
    }
  }

  async function remove(c: Camera) {
    if (!confirm(`"${c.name}" kamerasini o'chirilsinmi? Aniqlashlar tarixi ham yo'qoladi.`)) return;
    try {
      await api(`/api/cameras/${c.id}`, { method: "DELETE" });
      await refresh();
    } catch (e) {
      alert(e instanceof ApiError ? e.message : "Xato");
    }
  }

  async function toggleActive(c: Camera) {
    try {
      await api(`/api/cameras/${c.id}`, {
        method: "PATCH",
        body: JSON.stringify({ is_active: !c.is_active }),
      });
      await refresh();
    } catch (e) {
      alert(e instanceof ApiError ? e.message : "Xato");
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">Kameralar</h1>
          <p className="text-ink-muted text-sm">Tarmoq (RTSP), USB va integratsiya kameralari</p>
        </div>
        <button onClick={openAdd}
          className="inline-flex items-center gap-2 rounded-xl bg-brand text-white px-4 py-2 text-sm font-medium hover:bg-brand-dark">
          <Plus size={16} /> Kamera qo'shish
        </button>
      </div>

      {cams.length === 0 ? (
        <div className="card p-12 text-center text-ink-muted">
          <CameraIcon className="mx-auto mb-3 text-ink-muted" size={40} />
          <div className="font-medium mb-1">Hech qanday kamera yo'q</div>
          <div className="text-sm">Yangi kamera qo'shish uchun yuqoridagi tugmani bosing.</div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {cams.map((c) => {
            const disabled = !c.is_active;
            return (
              <div key={c.id} className={`card p-4 space-y-3 transition ${disabled ? "opacity-60" : ""}`}>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-semibold">{c.name}</div>
                    <div className="text-xs text-ink-muted">{c.location ?? "—"}</div>
                  </div>
                  <div className="flex items-center gap-2">
                    {disabled
                      ? <span className="badge bg-slate-100 text-ink-muted">o'chirilgan</span>
                      : <span className={c.status === "online" ? "badge-on" : "badge-off"}>{c.status}</span>}
                    <button onClick={() => toggleActive(c)}
                      className={`p-1.5 rounded transition ${disabled ? "text-ink-muted hover:bg-green-50 hover:text-success" : "text-success hover:bg-red-50 hover:text-danger"}`}
                      title={disabled ? "Yoqish" : "O'chirish"}>
                      {disabled ? <PowerOff size={15} /> : <Power size={15} />}
                    </button>
                    <button onClick={() => openEdit(c)} className="p-1.5 rounded hover:bg-surface-alt text-ink-muted" title="Tahrirlash">
                      <Pencil size={15} />
                    </button>
                    <button onClick={() => remove(c)} className="p-1.5 rounded hover:bg-red-50 text-danger" title="To'liq o'chirish">
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
                <div className="text-xs text-ink-muted break-all">source: <code>{c.source}</code></div>
                <div className="text-xs text-ink-muted">FPS: {c.fps ?? "—"} · Res: {c.resolution ?? "—"}</div>
                {!disabled && c.status === "online" && <LiveStream cameraId={c.id} name={c.name} />}
                {disabled && (
                  <div className="rounded-xl bg-surface-alt p-4 text-center text-sm text-ink-muted flex items-center justify-center gap-2">
                    <PowerOff size={16} /> Kamera o'chirilgan — yoqish uchun yashil tugmani bosing
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={isEdit ? "Kamerani tahrirlash" : "Yangi kamera qo'shish"}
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
            <label className="text-sm font-medium block mb-1">Kamera nomi *</label>
            <input className="input w-full" value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="Asosiy kirish darvozasi" />
          </div>

          <div>
            <label className="text-sm font-medium block mb-1">Manba (Source) *</label>
            <input className="input w-full font-mono text-sm" value={form.source}
              onChange={(e) => setForm({ ...form, source: e.target.value })}
              placeholder="rtsp://admin:parol@192.168.1.100:554/Streaming/Channels/101" />
            <div className="mt-1 text-xs text-ink-muted">
              <strong>Misollar:</strong>
              <ul className="ml-4 mt-1 space-y-0.5 list-disc">
                <li><code>0</code> — Mac webcam</li>
                <li><code>rtsp://admin:pass@192.168.1.100:554/Streaming/Channels/101</code> — HikVision</li>
                <li><code>rtsp://admin:pass@192.168.1.100:554/cam/realmonitor?channel=1&subtype=0</code> — Dahua/XMEye</li>
                <li><code>rtsp://admin:pass@192.168.1.100:554/onvif1</code> — Generic ONVIF</li>
              </ul>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-sm font-medium block mb-1">Bo'lim (Section)</label>
              <select className="input w-full" value={form.section_id ?? ""}
                onChange={(e) => setForm({ ...form, section_id: e.target.value ? Number(e.target.value) : null })}>
                <option value="">— belgilanmagan —</option>
                {sections.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.code})</option>)}
              </select>
            </div>
            <div>
              <label className="text-sm font-medium block mb-1">Joylashuv</label>
              <input className="input w-full" value={form.location}
                onChange={(e) => setForm({ ...form, location: e.target.value })}
                placeholder="Asosiy kirish" />
            </div>
          </div>

          <div>
            <label className="text-sm font-medium block mb-1">Izoh</label>
            <textarea className="input w-full min-h-[60px]" value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              placeholder="Qo'shimcha ma'lumotlar…" />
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
