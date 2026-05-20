"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Sidebar } from "@/components/Sidebar";
import { Toaster } from "@/components/Toaster";
import { DemoBanner } from "@/components/DemoBanner";
import { me, logout } from "@/lib/auth";
import { api, WorkShift } from "@/lib/api";
import { wsClient } from "@/lib/ws";
import { Sun, Moon, Bell, User as UserIcon, ChevronDown, LogOut } from "lucide-react";

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [user, setUser] = useState<{ full_name: string; role: string; email: string } | null>(null);
  const [shift, setShift] = useState<WorkShift | null>(null);
  const [now, setNow] = useState(new Date());
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const u = await me();
        setUser({ full_name: u.full_name, role: u.role, email: u.email });
        wsClient.connect();
        try { setShift(await api<WorkShift | null>("/api/shifts/current")); } catch {}
        setReady(true);
      } catch {
        router.replace("/login");
      }
    })();
    const tick = setInterval(() => setNow(new Date()), 1000);
    const refreshShift = setInterval(async () => {
      try { setShift(await api<WorkShift | null>("/api/shifts/current")); } catch {}
    }, 60_000);
    return () => { wsClient.close(); clearInterval(tick); clearInterval(refreshShift); };
  }, [router]);

  if (!ready)
    return <div className="flex h-screen items-center justify-center text-ink-muted">Yuklanmoqda…</div>;

  return (
    <div className="flex h-screen">
      <Sidebar />
      <main className="flex-1 overflow-y-auto bg-surface-alt">
        <DemoBanner />
        <header className="sticky top-0 z-30 bg-white/80 backdrop-blur border-b border-surface-border px-6 py-3 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            {shift ? (
              <div className="flex items-center gap-2 rounded-xl bg-surface-alt px-3 py-1.5 text-sm border border-surface-border">
                <div className={`p-1 rounded ${shift.shift_type === "night" ? "bg-indigo-100 text-indigo-700" : "bg-amber-100 text-amber-700"}`}>
                  {shift.shift_type === "night" ? <Moon size={13} /> : <Sun size={13} />}
                </div>
                <span className="font-medium">{shift.name}</span>
                <span className="text-ink-muted text-xs">{shift.start_time.slice(0, 5)}–{shift.end_time.slice(0, 5)}</span>
              </div>
            ) : (
              <div className="text-xs text-ink-muted">Faol smena yo'q</div>
            )}
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden md:block font-mono text-sm text-ink-soft tabular-nums">
              {now.toLocaleString("uz-UZ", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", second: "2-digit" })}
            </div>

            <div className="relative">
              <button onClick={() => setMenuOpen((v) => !v)}
                className="flex items-center gap-2 rounded-xl border border-surface-border bg-white px-3 py-1.5 text-sm hover:bg-surface-alt">
                <div className="p-1 rounded-full bg-brand text-white"><UserIcon size={14} /></div>
                <div className="text-left">
                  <div className="font-medium leading-tight">{user?.full_name}</div>
                  <div className="text-[10px] text-ink-muted uppercase">{user?.role}</div>
                </div>
                <ChevronDown size={14} className="text-ink-muted" />
              </button>
              {menuOpen && (
                <div className="absolute right-0 mt-2 w-56 rounded-xl bg-white shadow-xl border border-surface-border overflow-hidden">
                  <div className="px-4 py-3 border-b border-surface-border">
                    <div className="font-medium">{user?.full_name}</div>
                    <div className="text-xs text-ink-muted">{user?.email}</div>
                  </div>
                  <button onClick={() => logout()}
                    className="w-full text-left px-4 py-2 text-sm hover:bg-red-50 text-danger flex items-center gap-2">
                    <LogOut size={14} /> Chiqish
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>
        <div className="p-6">{children}</div>
      </main>
      <Toaster />
    </div>
  );
}
