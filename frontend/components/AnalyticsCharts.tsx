"use client";
import {
  LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer,
  BarChart, Bar, CartesianGrid, Legend, PieChart, Pie, Cell,
} from "recharts";
import type { HourlyPoint, DailyPoint, KindCount } from "@/lib/api";

const KIND_COLORS: Record<string, string> = {
  truck: "#F59E0B",
  bus:   "#FB923C",
  wagon: "#7C3AED",
  car:   "#0EA5E9",
  unknown: "#94A3B8",
};

const KIND_LABELS: Record<string, string> = {
  truck: "Yuk mashinasi",
  bus:   "Avtobus",
  wagon: "Vagon",
  car:   "Yengil mashina",
  unknown: "Noma'lum",
};

export function HourlyChart({ data }: { data: HourlyPoint[] }) {
  return (
    <div className="card p-5">
      <h3 className="font-semibold mb-3">Bugungi soatlik aniqlashlar</h3>
      <div className="h-72">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data}>
            <CartesianGrid stroke="#E2E8F0" strokeDasharray="3 3" />
            <XAxis dataKey="hour" tick={{ fill: "#64748B", fontSize: 12 }} />
            <YAxis tick={{ fill: "#64748B", fontSize: 12 }} allowDecimals={false} />
            <Tooltip />
            <Line type="monotone" dataKey="count" stroke="#0EA5A4" strokeWidth={2}
                  dot={{ r: 3 }} activeDot={{ r: 6 }} />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

export function DailyChart({ data }: { data: DailyPoint[] }) {
  return (
    <div className="card p-5">
      <h3 className="font-semibold mb-3">So'nggi kunlar</h3>
      <div className="h-72">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data}>
            <CartesianGrid stroke="#E2E8F0" strokeDasharray="3 3" />
            <XAxis dataKey="day" tick={{ fill: "#64748B", fontSize: 12 }} />
            <YAxis tick={{ fill: "#64748B", fontSize: 12 }} allowDecimals={false} />
            <Tooltip />
            <Legend />
            <Bar dataKey="count" name="Aniqlashlar" fill="#0F766E" radius={[8, 8, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

export function KindPieChart({ data }: { data: KindCount[] }) {
  const filled = data.map((d) => ({
    ...d, label: KIND_LABELS[d.kind] ?? d.kind,
    color: KIND_COLORS[d.kind] ?? "#94A3B8",
  }));
  return (
    <div className="card p-5">
      <h3 className="font-semibold mb-3">Mashina turlari taqsimoti (7 kun)</h3>
      <div className="h-72">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie data={filled} dataKey="count" nameKey="label" outerRadius={90}
              innerRadius={50} paddingAngle={2}>
              {filled.map((d, i) => <Cell key={i} fill={d.color} />)}
            </Pie>
            <Tooltip />
            <Legend />
          </PieChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
