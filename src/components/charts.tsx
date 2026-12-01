"use client";

import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { money, moneyShort } from "@/lib/format";

const tooltipStyle = {
  borderRadius: 10,
  border: "1px solid #DCE4E7",
  boxShadow: "0 8px 24px rgba(7,26,34,0.12)",
  fontSize: 12.5,
  padding: "8px 12px",
};

export function DonutChart({ data, centerLabel, centerValue }: { data: { name: string; value: number; color: string }[]; centerLabel: string; centerValue: string }) {
  return (
    <div className="relative h-[176px] w-[176px] shrink-0">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie data={data} dataKey="value" nameKey="name" innerRadius={60} outerRadius={84} paddingAngle={data.filter((d) => d.value > 0).length > 1 ? 1.5 : 0} stroke="none" startAngle={90} endAngle={-270} isAnimationActive={false}>
            {data.map((d) => (
              <Cell key={d.name} fill={d.color} />
            ))}
          </Pie>
          <Tooltip contentStyle={tooltipStyle} formatter={(v) => money(Number(v))} />
        </PieChart>
      </ResponsiveContainer>
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="tnum text-[17px] font-semibold text-ink">{centerValue}</span>
        <span className="text-[11.5px] text-muted">{centerLabel}</span>
      </div>
    </div>
  );
}

export function TrendArea({ data, height = 190 }: { data: { label: string; value: number; full: string }[]; height?: number }) {
  return (
    <div className="w-full min-w-0 overflow-hidden">
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
        <defs>
          <linearGradient id="area-g" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#087F65" stopOpacity={0.28} />
            <stop offset="100%" stopColor="#087F65" stopOpacity={0.02} />
          </linearGradient>
        </defs>
        <CartesianGrid stroke="#EAF0F2" vertical={false} />
        <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fontSize: 11.5, fill: "#6B7D84" }} />
        <YAxis tickLine={false} axisLine={false} width={64} tick={{ fontSize: 11, fill: "#6B7D84" }} tickFormatter={(v) => moneyShort(Number(v))} domain={["auto", "auto"]} />
        <Tooltip contentStyle={tooltipStyle} formatter={(v) => [money(Number(v)), "Saldo de capital"]} labelFormatter={(_, p) => (p?.[0]?.payload as { full?: string })?.full ?? ""} />
        <Area type="monotone" dataKey="value" stroke="#087F65" strokeWidth={2.2} fill="url(#area-g)" dot={{ r: 3.5, fill: "#fff", stroke: "#087F65", strokeWidth: 2 }} activeDot={{ r: 5 }} isAnimationActive={false} />
      </AreaChart>
    </ResponsiveContainer>
    </div>
  );
}

export function Bars({ data, height = 200, seriesLabel = "Cobrado", color = "#087F65" }: { data: { label: string; value: number; full?: string }[]; height?: number; seriesLabel?: string; color?: string }) {
  return (
    <div className="w-full min-w-0 overflow-hidden">
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={{ top: 8, right: 4, left: 0, bottom: 0 }}>
        <defs>
          <linearGradient id="bar-g" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity={0.95} />
            <stop offset="100%" stopColor={color} stopOpacity={0.55} />
          </linearGradient>
        </defs>
        <CartesianGrid stroke="#EAF0F2" vertical={false} />
        <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "#6B7D84" }} interval="preserveStartEnd" />
        <YAxis tickLine={false} axisLine={false} width={56} tick={{ fontSize: 11, fill: "#6B7D84" }} tickFormatter={(v) => moneyShort(Number(v))} />
        <Tooltip cursor={{ fill: "rgba(8,127,101,0.06)" }} contentStyle={tooltipStyle} formatter={(v) => [money(Number(v)), seriesLabel]} labelFormatter={(l, p) => (p?.[0]?.payload as { full?: string })?.full ?? String(l)} />
        <Bar dataKey="value" fill="url(#bar-g)" radius={[4, 4, 0, 0]} maxBarSize={28} isAnimationActive={false} />
      </BarChart>
    </ResponsiveContainer>
    </div>
  );
}

/** Barras agrupadas de dos series (p. ej. entradas vs. salidas, APSARA vs. ASHIR). */
export function PairBars({ data, height = 200, a, b }: { data: { label: string; a: number; b: number; full?: string }[]; height?: number; a: { name: string; color: string }; b: { name: string; color: string } }) {
  return (
    <div className="w-full min-w-0 overflow-hidden">
      <ResponsiveContainer width="100%" height={height}>
        <BarChart data={data} margin={{ top: 8, right: 4, left: 0, bottom: 0 }}>
          <CartesianGrid stroke="#EAF0F2" vertical={false} />
          <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "#6B7D84" }} interval="preserveStartEnd" />
          <YAxis tickLine={false} axisLine={false} width={56} tick={{ fontSize: 11, fill: "#6B7D84" }} tickFormatter={(v) => moneyShort(Number(v))} />
          <Tooltip cursor={{ fill: "rgba(8,127,101,0.06)" }} contentStyle={tooltipStyle} formatter={(v, n) => [money(Number(v)), n === "a" ? a.name : b.name]} labelFormatter={(l, p) => (p?.[0]?.payload as { full?: string })?.full ?? String(l)} />
          <Bar dataKey="a" name="a" fill={a.color} radius={[3, 3, 0, 0]} maxBarSize={18} isAnimationActive={false} />
          <Bar dataKey="b" name="b" fill={b.color} radius={[3, 3, 0, 0]} maxBarSize={18} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
