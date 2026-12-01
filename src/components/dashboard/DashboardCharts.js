"use client";

import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import { formatINR } from "@/lib/utils/format";

function ChartTooltip({ active, payload, label }) {
  if (!active || !payload || payload.length === 0) return null;
  const item = payload[0];
  return (
    <div className="rounded-xl bg-white border border-[#E2E8F0] px-3 py-2 shadow-md text-xs">
      <p className="font-semibold text-[#0F172A]">{label || item.name}</p>
      <p className="text-[#2563EB] font-bold tabular-nums mt-0.5">
        {formatINR(item.value)}
      </p>
    </div>
  );
}

export function SpendingTrendChart({ view, series }) {
  const data =
    view === "weekly"
      ? series.weeklySeries
      : view === "monthly"
        ? series.monthlySeries
        : series.dailySeries;

  return (
    <div className="h-60 w-full">
      <ResponsiveContainer width="100%" height="100%">
        {view === "monthly" ? (
          <AreaChart data={data} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
            <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#64748B" }} />
            <YAxis tick={{ fontSize: 11, fill: "#64748B" }} />
            <Tooltip content={<ChartTooltip />} />
            <Area
              type="monotone"
              dataKey="amount"
              stroke="#2563EB"
              strokeWidth={2}
              fill="#EFF6FF"
            />
          </AreaChart>
        ) : (
          <BarChart data={data} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
            <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#64748B" }} />
            <YAxis tick={{ fontSize: 11, fill: "#64748B" }} />
            <Tooltip content={<ChartTooltip />} />
            <Bar dataKey="amount" fill="#2563EB" radius={[6, 6, 0, 0]} maxBarSize={36} />
          </BarChart>
        )}
      </ResponsiveContainer>
    </div>
  );
}

const FALLBACK_COLORS = [
  "#2563EB",
  "#EA580C",
  "#16A34A",
  "#7C3AED",
  "#0891B2",
  "#DB2777",
  "#64748B",
];

export function CategoryPieChart({ categories }) {
  const data = categories.slice(0, 7).map((cat, idx) => ({
    name: cat.name,
    value: cat.total,
    color: FALLBACK_COLORS[idx % FALLBACK_COLORS.length],
  }));

  return (
    <div className="h-44 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={data}
            dataKey="value"
            nameKey="name"
            innerRadius={38}
            outerRadius={66}
            paddingAngle={2}
          >
            {data.map((entry) => (
              <Cell key={entry.name} fill={entry.color} />
            ))}
          </Pie>
          <Tooltip content={<ChartTooltip />} />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
}
