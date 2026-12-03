import { useId } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { Workout } from "@/domain/types";
import { buildMonthlySeries } from "@/domain/stats";
import { formatCompact, formatNumber } from "@/lib/utils";

interface ProgressionChartProps {
  workouts: Workout[];
  months?: number;
}

export function ProgressionChart({ workouts, months = 6 }: ProgressionChartProps) {
  const id = useId().replace(/:/g, "");
  const data = buildMonthlySeries(workouts, months);
  const hasData = data.some((point) => point.pushups > 0 || point.pullups > 0 || point.activeDays > 0);
  const totalVolume = data.reduce((sum, point) => sum + point.pushups + point.pullups, 0);

  return (
    <div className="w-full">
      <div className="relative h-[218px] w-full sm:h-[234px]">
        {!hasData ? (
          <div className="absolute inset-0 z-10 grid place-items-center">
            <div className="text-center">
              <p className="font-display text-[10px] uppercase tracking-[0.2em] text-mist/60">
                No progression data
              </p>
              <p className="mt-1 text-[10px] text-mist/40">
                Record pushups, pullups or gym days to generate your curve.
              </p>
            </div>
          </div>
        ) : null}
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 10, right: 6, left: -18, bottom: 0 }}>
            <defs>
              <linearGradient id={`push-${id}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#38BDF8" stopOpacity={0.35} />
                <stop offset="100%" stopColor="#38BDF8" stopOpacity={0.01} />
              </linearGradient>
              <linearGradient id={`pull-${id}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#A78BFA" stopOpacity={0.28} />
                <stop offset="100%" stopColor="#A78BFA" stopOpacity={0.01} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 6" stroke="rgba(148,163,184,0.08)" vertical={false} />
            <XAxis
              dataKey="label"
              axisLine={false}
              tickLine={false}
              padding={{ left: 0, right: 14 }}
              tick={{ fill: "#8491A5", fontSize: 10, fontFamily: "Inter Variable" }}
              dy={8}
            />
            <YAxis
              axisLine={false}
              tickLine={false}
              tick={{ fill: "#8491A5", fontSize: 9.5, fontFamily: "Inter Variable" }}
              tickFormatter={(value: number) => formatCompact(value)}
              width={54}
            />
            <Tooltip
              cursor={{ stroke: "rgba(56,189,248,0.25)", strokeDasharray: "3 3" }}
              content={({ active, payload, label }) => {
                if (!active || !payload || payload.length === 0) return null;
                return (
                  <div className="rounded-lg border border-cyan/20 bg-[#090E18]/95 px-3 py-2 shadow-2xl backdrop-blur-xl">
                    <p className="font-display text-[9px] uppercase tracking-[0.16em] text-mist">
                      {label}
                    </p>
                    <div className="mt-1.5 space-y-1">
                      {payload.map((entry) => (
                        <p key={String(entry.dataKey)} className="flex items-center gap-2 text-[11px]">
                          <span
                            className="h-1.5 w-1.5 rounded-full"
                            style={{ background: entry.color ?? "#38BDF8" }}
                          />
                          <span className="text-mist">{entry.name}</span>
                          <span className="ml-auto font-display font-semibold text-ice">
                            {formatNumber(Number(entry.value ?? 0))}
                          </span>
                        </p>
                      ))}
                    </div>
                  </div>
                );
              }}
            />
            <Area
              type="monotone"
              dataKey="pushups"
              name="Pushups"
              stroke="#38BDF8"
              strokeWidth={2}
              fill={`url(#push-${id})`}
              isAnimationActive={false}
              activeDot={{ r: 3.5, fill: "#38BDF8", stroke: "#080B12", strokeWidth: 2 }}
            />
            <Area
              type="monotone"
              dataKey="pullups"
              name="Pullups"
              stroke="#A78BFA"
              strokeWidth={1.8}
              fill={`url(#pull-${id})`}
              isAnimationActive={false}
              activeDot={{ r: 3.5, fill: "#A78BFA", stroke: "#080B12", strokeWidth: 2 }}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
      <div className="mt-1 flex items-center gap-4 pl-10 text-[9px] uppercase tracking-[0.12em] text-mist/55">
        <span className="flex items-center gap-1.5">
          <span className="h-1.5 w-3 rounded-full bg-cyan" /> Pushups
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-1.5 w-3 rounded-full bg-[#A78BFA]" /> Pullups
        </span>
        <span className="hidden text-mist/35 sm:block">
          {formatNumber(totalVolume)} total reps
        </span>
      </div>
    </div>
  );
}
