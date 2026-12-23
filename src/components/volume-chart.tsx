"use client";

import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatXlm } from "@/lib/format";
import type { SplitRecord, SplitRule } from "@/lib/types";

export function VolumeChart({
  rules,
  splits,
}: {
  rules: SplitRule[];
  splits: SplitRecord[];
}) {
  const ordered = [...splits].sort((a, b) => a.timestamp - b.timestamp);
  const days = new Set(
    ordered.map((split) => {
      const date = split.timestamp
        ? new Date(split.timestamp * (split.timestamp < 1e12 ? 1000 : 1))
        : new Date();
      return date.toDateString();
    }),
  );
  const timeline = ordered.reduce<Array<{ name: string; volume: number; cumulative: number }>>(
    (rows, split, index) => {
      const volume = Number(split.amount) / 10_000_000;
      const previous = rows[index - 1]?.cumulative ?? 0;
      const date = split.timestamp
        ? new Date(split.timestamp * (split.timestamp < 1e12 ? 1000 : 1))
        : new Date();
      const name =
        days.size > 1
          ? date.toLocaleDateString("en-US", { month: "short", day: "numeric" })
          : date.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
      rows.push({
        name,
        volume,
        cumulative: previous + volume,
      });
      return rows;
    },
    [],
  );

  const breakdown = rules.map((rule) => ({
    name: rule.label.replace(" Revenue", "").replace(" Metering", "").replace(" Marketplace", ""),
    volume: Number(rule.total_routed) / 10_000_000,
  }));

  const series = timeline.length ? timeline : [{ name: "Now", volume: 0, cumulative: 0 }];

  return (
    <div className="grid gap-4 lg:grid-cols-[1.2fr_0.8fr]">
      <div className="h-[240px] min-w-0">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={series} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
            <defs>
              <linearGradient id="volumeFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#2DD4BF" stopOpacity={0.35} />
                <stop offset="100%" stopColor="#2DD4BF" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid stroke="rgba(255,255,255,0.06)" vertical={false} />
            <XAxis dataKey="name" tick={{ fill: "#93A0B8", fontSize: 10 }} axisLine={false} tickLine={false} interval="preserveStartEnd" />
            <YAxis tick={{ fill: "#93A0B8", fontSize: 11 }} axisLine={false} tickLine={false} width={36} />
            <Tooltip
              contentStyle={{
                background: "#0B1120",
                border: "1px solid rgba(255,255,255,0.08)",
                borderRadius: 12,
                color: "#F4F7FB",
              }}
              formatter={(value) => [`${Number(value).toFixed(2)} XLM`, "Settled"]}
            />
            <Area type="monotone" dataKey="cumulative" stroke="#2DD4BF" fill="url(#volumeFill)" strokeWidth={2} />
          </AreaChart>
        </ResponsiveContainer>
      </div>
      <div className="h-[240px] min-w-0">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={breakdown} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
            <CartesianGrid stroke="rgba(255,255,255,0.06)" vertical={false} />
            <XAxis dataKey="name" tick={{ fill: "#93A0B8", fontSize: 11 }} axisLine={false} tickLine={false} />
            <YAxis tick={{ fill: "#93A0B8", fontSize: 11 }} axisLine={false} tickLine={false} width={36} />
            <Tooltip
              contentStyle={{
                background: "#0B1120",
                border: "1px solid rgba(255,255,255,0.08)",
                borderRadius: 12,
                color: "#F4F7FB",
              }}
              formatter={(value) => [`${formatXlm(Number(value) * 10_000_000)} XLM`, "Routed"]}
            />
            <Bar dataKey="volume" fill="#6366F1" radius={[8, 8, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
