"use client";

import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";
import { formatINR } from "@/lib/utils/format";

function ReportTooltip({ active, payload, label }) {
  if (!active || !payload || payload.length === 0) return null;
  return (
    <div className="rounded-xl bg-white border border-[#E2E8F0] px-3 py-2 shadow-md text-xs space-y-1">
      <p className="font-semibold text-[#0F172A]">{label}</p>
      {payload.map((entry) => (
        <p key={entry.dataKey} style={{ color: entry.color }} className="tabular-nums font-medium">
          {entry.name}: {formatINR(entry.value)}
        </p>
      ))}
    </div>
  );
}

export function DailyReportChart({ dailySeries }) {
  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={dailySeries} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
          <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#64748B" }} />
          <YAxis tick={{ fontSize: 11, fill: "#64748B" }} />
          <Tooltip content={<ReportTooltip />} />
          <Bar
            dataKey="amount"
            name="Daily spending"
            fill="#2563EB"
            radius={[6, 6, 0, 0]}
            maxBarSize={32}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function CategoryComparisonChart({ categoryAnalysis }) {
  const topCategories = categoryAnalysis.slice(0, 8);

  return (
    <div className="h-72 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={topCategories}
          margin={{ top: 8, right: 8, left: -12, bottom: 16 }}
        >
          <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
          <XAxis
            dataKey="name"
            tick={{ fontSize: 10, fill: "#64748B" }}
            interval={0}
            angle={-15}
            textAnchor="end"
          />
          <YAxis tick={{ fontSize: 11, fill: "#64748B" }} />
          <Tooltip content={<ReportTooltip />} />
          <Legend wrapperStyle={{ fontSize: "12px" }} />
          <Bar
            dataKey="total"
            name="Selected period"
            fill="#2563EB"
            radius={[6, 6, 0, 0]}
            maxBarSize={26}
          />
          <Bar
            dataKey="previousTotal"
            name="Previous month"
            fill="#94A3B8"
            radius={[6, 6, 0, 0]}
            maxBarSize={26}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
