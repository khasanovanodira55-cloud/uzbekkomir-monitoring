"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard, Truck, TrainTrack, Car, Camera,
  BarChart3, Clock, MapPin, Users, UserCog, LogOut, ShieldCheck,
} from "lucide-react";
import { logout } from "@/lib/auth";
import clsx from "clsx";

const groups: { title?: string; items: { href: string; label: string; icon: any }[] }[] = [
  {
    items: [
      { href: "/dashboard", label: "Bosh sahifa", icon: LayoutDashboard },
    ],
  },
  {
    title: "Qaydlar",
    items: [
      { href: "/dashboard/trucks", label: "Yuk mashinalari", icon: Truck },
      { href: "/dashboard/wagons", label: "Vagonlar",        icon: TrainTrack },
      { href: "/dashboard/cars",   label: "Yengil mashinalar", icon: Car },
    ],
  },
  {
    title: "Boshqaruv",
    items: [
      { href: "/dashboard/cameras",  label: "Kameralar",   icon: Camera },
      { href: "/dashboard/sections", label: "Uchastkalar", icon: MapPin },
      { href: "/dashboard/shifts",   label: "Smenalar",    icon: Clock },
      { href: "/dashboard/vehicles", label: "Avtopark",    icon: Users },
      { href: "/dashboard/users",    label: "Foydalanuvchilar", icon: UserCog },
    ],
  },
  {
    title: "Hisobotlar",
    items: [
      { href: "/dashboard/analytics", label: "Analitika", icon: BarChart3 },
    ],
  },
];

export function Sidebar() {
  const path = usePathname();
  return (
    <aside className="w-64 shrink-0 bg-gradient-to-b from-slate-900 to-slate-800 text-slate-100 flex flex-col">
      <div className="px-5 py-6 flex items-center gap-3 border-b border-slate-700/60">
        <div className="p-2 rounded-xl bg-gradient-to-br from-brand to-brand-dark text-white shadow-lg">
          <ShieldCheck size={20} />
        </div>
        <div>
          <div className="font-bold leading-tight tracking-tight">Uzbekko'mir</div>
          <div className="text-xs text-slate-400">AI Monitoring Hub</div>
        </div>
      </div>

      <nav className="flex-1 p-3 space-y-4 overflow-y-auto">
        {groups.map((g, gi) => (
          <div key={gi}>
            {g.title && (
              <div className="px-3 mb-1 text-[10px] uppercase tracking-widest text-slate-500 font-semibold">
                {g.title}
              </div>
            )}
            <div className="space-y-0.5">
              {g.items.map(({ href, label, icon: Icon }) => {
                const active = path === href || (href !== "/dashboard" && path.startsWith(href));
                return (
                  <Link key={href} href={href}
                    className={clsx(
                      "flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition",
                      active
                        ? "bg-brand/15 text-white border border-brand/40 shadow-inner"
                        : "text-slate-300 hover:bg-white/5 hover:text-white"
                    )}
                  >
                    <Icon size={17} />{label}
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <button onClick={logout}
        className="m-3 flex items-center gap-2 rounded-xl px-3 py-2 text-sm text-slate-300 hover:bg-red-500/15 hover:text-red-300 border border-transparent hover:border-red-500/30 transition">
        <LogOut size={16} />Chiqish
      </button>
    </aside>
  );
}
