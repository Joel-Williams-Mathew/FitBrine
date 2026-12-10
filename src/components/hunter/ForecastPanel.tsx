import { useMemo } from "react";
import {
  Activity,
  AlertTriangle,
  Gauge,
  Sparkles,
  Target,
  TrendingUp,
} from "lucide-react";
import {
  buildForecastReport,
  type BacktestResult,
  type ForecastConfidence,
  type LoadBand,
  type LoadModel,
  type RankForecast,
  type RankMetricForecast,
  type TargetProbability,
  type WorkoutAnomaly,
} from "@/domain/forecast";
import type { FitnessStats, WeeklyTargets, Workout } from "@/domain/types";
import { formatDateKey } from "@/lib/dates";
import { cn, formatNumber } from "@/lib/utils";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { ProgressRing } from "@/components/ui/ProgressRing";

interface ForecastPanelProps {
  workouts: Workout[];
  stats: FitnessStats;
  targets: WeeklyTargets;
}

const LOAD_BAND_META: Record<LoadBand, { label: string; color: string }> = {
  building: { label: "Building", color: "#8491A5" },
  detraining: { label: "Below baseline", color: "#38BDF8" },
  balanced: { label: "Balanced", color: "#22C55E" },
  strained: { label: "Above baseline", color: "#F59E0B" },
  high: { label: "High load", color: "#F87171" },
};

const CONFIDENCE_META: Record<ForecastConfidence, { label: string; color: string }> = {
  none: { label: "No", color: "#8491A5" },
  low: { label: "Low", color: "#F59E0B" },
  medium: { label: "Medium", color: "#38BDF8" },
  high: { label: "High", color: "#22C55E" },
};

function dateWindowLabel(earliest: string | null, latest: string | null): string {
  if (!earliest || !latest) return "No reliable date window yet";
  if (earliest === latest) return formatDateKey(latest);
  return `${formatDateKey(earliest)} – ${formatDateKey(latest)}`;
}

export function ForecastPanel({ workouts, stats, targets }: ForecastPanelProps) {
  const report = useMemo(
    () => buildForecastReport(workouts, stats, targets),
    [workouts, stats, targets],
  );

  return (
    <div className="panel p-4 sm:p-5">
      <div className="panel-inner">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <p className="eyebrow flex items-center gap-2">
              <Sparkles className="h-3 w-3 text-violet" /> System Forecast
            </p>
            <p className="mt-1 max-w-2xl text-[11px] leading-relaxed text-mist">
              On-device statistical models estimate training-load balance, rank timelines,
              weekly target odds and unusual entries.
            </p>
          </div>
          <span className="hud-chip">Local model · self-reported data</span>
        </div>

        <div className="mt-4 grid gap-3 xl:grid-cols-[1fr_1.15fr]">
          <LoadCard load={report.load} />
          <RankCard rank={report.rank} />
        </div>

        <div className="mt-3 grid gap-3 lg:grid-cols-2">
          <TargetOddsCard targets={report.targets} />
          <AnomalyCard anomalies={report.anomalies} />
        </div>

        <BacktestCard backtests={report.backtests} />

        <p className="mt-3 text-[9px] leading-relaxed text-mist/35">
          Every estimate is computed from your own workout records on this device. These models
          describe patterns in self-reported training; they are not medical advice and do not
          predict injury.
        </p>
      </div>
    </div>
  );
}

function LoadCard({ load }: { load: LoadModel }) {
  const meta = LOAD_BAND_META[load.band];

  return (
    <div className="rounded-xl border border-white/[0.06] bg-white/[0.015] p-3.5">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="eyebrow flex items-center gap-2">
            <Gauge className="h-3 w-3 text-cyan/80" /> Load Balance
          </p>
          <p className="mt-1 text-[10px] text-mist/60">EWMA 7-day vs 28-day</p>
        </div>
        <span
          className="rounded-full border px-2 py-0.5 text-[9px] font-semibold uppercase tracking-[0.1em]"
          style={{
            color: meta.color,
            borderColor: `${meta.color}55`,
            background: `${meta.color}14`,
          }}
        >
          {meta.label}
        </span>
      </div>

      <div className="mt-3 flex items-center gap-4">
        <ProgressRing
          value={load.balanceScore ?? 0}
          size={92}
          strokeWidth={7}
          color={meta.color}
        >
          <div className="text-center">
            <p className="font-display text-[20px] font-semibold text-ice">
              {load.balanceScore ?? "—"}
            </p>
            <p className="text-[7px] uppercase tracking-[0.14em] text-mist/50">score</p>
          </div>
        </ProgressRing>

        <div className="min-w-0 flex-1 space-y-1.5">
          <MetricRow
            label="ACWR"
            value={load.acwr === null ? "—" : load.acwr.toFixed(2)}
            accent={meta.color}
          />
          <MetricRow label="7-day load" value={formatNumber(load.weeklyLoad)} />
          <MetricRow label="4-week avg" value={formatNumber(load.chronicWeeklyLoad)} />
          <MetricRow
            label="Monotony"
            value={load.monotony === null ? "—" : load.monotony.toFixed(2)}
          />
        </div>
      </div>

      <p className="mt-3 text-[11px] leading-relaxed text-mist/70">{load.insight}</p>
      <p className="mt-1 text-[9px] text-mist/40">
        {load.activeDays} active days in 28 · {load.historyDays} days of history
      </p>
    </div>
  );
}

function MetricRow({
  label,
  value,
  accent,
}: {
  label: string;
  value: string;
  accent?: string;
}) {
  return (
    <div className="flex items-center justify-between gap-2 text-[10px]">
      <span className="text-mist/55">{label}</span>
      <span className="font-display font-semibold" style={{ color: accent ?? "#E5E7EB" }}>
        {value}
      </span>
    </div>
  );
}

function RankCard({ rank }: { rank: RankForecast }) {
  const binding = rank.metrics.find((metric) => metric.key === rank.bindingKey) ?? null;
  const confidence = CONFIDENCE_META[rank.confidence];

  return (
    <div className="rounded-xl border border-white/[0.06] bg-white/[0.015] p-3.5">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="eyebrow flex items-center gap-2">
            <TrendingUp className="h-3 w-3 text-violet/80" /> Rank Timeline
          </p>
          <p className="mt-1 text-[10px] text-mist/60">8-week average · t interval</p>
        </div>
        <span
          className="rounded-full border px-2 py-0.5 text-[9px] font-semibold uppercase tracking-[0.1em]"
          style={{
            color: confidence.color,
            borderColor: `${confidence.color}55`,
            background: `${confidence.color}14`,
          }}
        >
          {confidence.label} confidence
        </span>
      </div>

      {rank.isMax ? (
        <p className="mt-4 text-[12px] text-ice">
          Maximum stage reached. The ladder is complete.
        </p>
      ) : rank.allMet ? (
        <p className="mt-4 text-[12px] text-ice">
          All requirements for the next stage are met.
        </p>
      ) : (
        <>
          <div className="mt-3 flex flex-wrap items-end justify-between gap-2">
            <div>
              <p className="text-[8px] uppercase tracking-[0.14em] text-mist/45">
                Projected promotion
              </p>
              <p
                className="mt-0.5 font-display text-[18px] font-semibold"
                style={{ color: rank.possible ? "#38BDF8" : "#F59E0B" }}
              >
                {rank.projectedDate ? formatDateKey(rank.projectedDate) : "Not yet predictable"}
              </p>
              <p className="mt-0.5 text-[10px] text-mist/55">
                {dateWindowLabel(rank.earliestDate, rank.latestDate)}
              </p>
            </div>
            {binding ? (
              <span className="rounded-full border border-white/10 bg-white/[0.03] px-2 py-1 text-[9px] text-mist/70">
                Binding: {binding.label}
              </span>
            ) : null}
          </div>

          <div className="mt-3 space-y-2.5">
            {rank.metrics.map((metric) => (
              <RankMetricRow key={metric.key} metric={metric} />
            ))}
          </div>
        </>
      )}

      {!rank.possible && !rank.allMet ? (
        <p className="mt-3 rounded-lg border border-amber-400/20 bg-amber-400/[0.05] px-3 py-2 text-[10px] leading-relaxed text-amber-100/80">
          {binding && binding.historyWeeks < 3
            ? `${binding.label} has only ${binding.historyWeeks} completed week${
                binding.historyWeeks === 1 ? "" : "s"
              } of history. The model needs 3 completed weeks before it can project a date.`
            : "One requirement has no recent output, so there is no weekly rate to project from. Log that activity for a few weeks to unlock a date."}
        </p>
      ) : null}
    </div>
  );
}

function RankMetricRow({ metric }: { metric: RankMetricForecast }) {
  const percent =
    metric.target <= 0 ? 100 : Math.min(100, (metric.current / metric.target) * 100);

  return (
    <div>
      <div className="flex items-center justify-between gap-2 text-[10px]">
        <span className="font-medium text-ice">{metric.label}</span>
        <span className="text-mist/55">
          {formatNumber(metric.current)} / {formatNumber(metric.target)}
        </span>
      </div>
      <div className="mt-1">
        <ProgressBar
          value={percent}
          height="xs"
          color={metric.met ? "#22C55E" : "#38BDF8"}
          label={`${metric.label} rank progress`}
        />
      </div>
      <div className="mt-1 flex items-center justify-between gap-2 text-[9px] text-mist/45">
        <span>
          {metric.met
            ? "Requirement met"
            : `${formatNumber(metric.remaining)} remaining · ${
                metric.weeklyRate > 0 ? `${formatNumber(metric.weeklyRate)}/wk` : "no rate yet"
              }`}
        </span>
        <span className="flex items-center gap-1.5">
          {!metric.met && metric.trend !== "steady" ? (
            <span style={{ color: metric.trend === "rising" ? "#22C55E" : "#F59E0B" }}>
              {metric.trend === "rising" ? "↑ rising" : "↓ falling"}
            </span>
          ) : null}
          <span>
            {metric.met
              ? "—"
              : metric.projectedDate
                ? formatDateKey(metric.projectedDate)
                : metric.historyWeeks < 3
                  ? `Need ${3 - metric.historyWeeks} more wk`
                  : metric.stalled
                    ? "No rate yet"
                    : "Need data"}
          </span>
        </span>
      </div>
    </div>
  );
}

function TargetOddsCard({ targets }: { targets: TargetProbability[] }) {
  return (
    <div className="rounded-xl border border-white/[0.06] bg-white/[0.015] p-3.5">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="eyebrow flex items-center gap-2">
            <Target className="h-3 w-3 text-cyan/80" /> Weekly Target Odds
          </p>
          <p className="mt-1 text-[10px] text-mist/60">Bootstrap of the last 28 days</p>
        </div>
        <span className="hud-chip">{targets.length} active</span>
      </div>

      {targets.length === 0 ? (
        <p className="mt-4 text-[11px] text-mist/60">
          Set weekly targets in Settings to see completion odds.
        </p>
      ) : (
        <div className="mt-3 space-y-3">
          {targets.map((entry) => {
            const percent = Math.round(entry.probability * 100);
            return (
              <div key={entry.key}>
                <div className="flex items-center justify-between gap-2 text-[10px]">
                  <span className="font-medium text-ice">{entry.label}</span>
                  <span
                    className="font-display font-semibold"
                    style={{ color: entry.color }}
                  >
                    {percent}%
                  </span>
                </div>
                <div className="mt-1">
                  <ProgressBar
                    value={percent}
                    height="xs"
                    color={entry.color}
                    label={`${entry.label} completion odds`}
                  />
                </div>
                <div className="mt-1 flex items-center justify-between gap-2 text-[9px] text-mist/45">
                  <span>
                    {formatNumber(entry.value)} / {formatNumber(entry.target)} {entry.unitShort} ·{" "}
                    {entry.daysLeft} day{entry.daysLeft === 1 ? "" : "s"} left
                  </span>
                  <span>
                    {entry.remaining <= 0
                      ? "Complete"
                      : entry.reliable
                        ? "Empirical"
                        : "Thin data"}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <p className="mt-3 text-[9px] leading-relaxed text-mist/35">
        Odds resample your recent daily output across the remaining days. They are estimates,
        not guarantees.
      </p>
    </div>
  );
}

function AnomalyCard({ anomalies }: { anomalies: WorkoutAnomaly[] }) {
  return (
    <div className="rounded-xl border border-white/[0.06] bg-white/[0.015] p-3.5">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="eyebrow flex items-center gap-2">
            <AlertTriangle className="h-3 w-3 text-amber-300/80" /> Anomaly Watch
          </p>
          <p className="mt-1 text-[10px] text-mist/60">Modified z-score · last 30 days</p>
        </div>
        <span className="hud-chip">{anomalies.length} flagged</span>
      </div>

      {anomalies.length === 0 ? (
        <p className="mt-4 flex items-center gap-2 text-[11px] text-mist/60">
          <Activity className="h-4 w-4 text-mist/35" /> No unusual entries in the last 30 days.
        </p>
      ) : (
        <div className="mt-3 space-y-2">
          {anomalies.map((entry) => (
            <div
              key={entry.id}
              className="flex items-start justify-between gap-2 rounded-lg border border-white/[0.05] bg-black/15 px-2.5 py-2"
            >
              <div className="min-w-0">
                <p className="truncate text-[11px] font-medium text-ice">
                  {entry.exerciseName}
                </p>
                <p className="mt-0.5 text-[9px] text-mist/50">
                  {formatDateKey(entry.date)} · {formatNumber(entry.value)} {entry.unit}
                </p>
              </div>
              <span
                className={cn(
                  "shrink-0 rounded-full border px-2 py-0.5 text-[8px] font-semibold uppercase tracking-[0.1em]",
                  entry.direction === "high"
                    ? "border-amber-400/25 bg-amber-400/[0.07] text-amber-200"
                    : "border-cyan/25 bg-cyan/[0.07] text-cyan",
                )}
              >
                {entry.direction === "high" ? "High" : "Low"} z {entry.score}
              </span>
            </div>
          ))}
        </div>
      )}

      <p className="mt-3 text-[9px] leading-relaxed text-mist/35">
        Data-quality hints only. A flagged entry is not necessarily wrong.
      </p>
    </div>
  );
}

function BacktestCard({ backtests }: { backtests: BacktestResult[] }) {
  return (
    <div className="mt-3 rounded-xl border border-white/[0.06] bg-white/[0.015] p-3.5">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="eyebrow flex items-center gap-2">
            <Sparkles className="h-3 w-3 text-violet/80" /> Model Check
          </p>
          <p className="mt-1 text-[10px] text-mist/60">
            Rolling backtest of the weekly-rate model
          </p>
        </div>
        <span className="hud-chip">
          {backtests.length > 0
            ? `${Math.max(...backtests.map((result) => result.holdout))} held-out weeks`
            : "Needs 5+ weeks"}
        </span>
      </div>

      {backtests.length === 0 ? (
        <p className="mt-4 text-[11px] text-mist/60">
          Log at least five completed weeks to backtest the forecast.
        </p>
      ) : (
        <>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[420px] text-left text-[10px]">
              <thead>
                <tr className="text-[8px] uppercase tracking-[0.12em] text-mist/40">
                  <th className="pb-1.5 font-medium">Metric</th>
                  <th className="pb-1.5 text-right font-medium">MAE</th>
                  <th className="pb-1.5 text-right font-medium">MAPE</th>
                  <th className="pb-1.5 text-right font-medium">95% coverage</th>
                  <th className="pb-1.5 text-right font-medium">Weeks</th>
                </tr>
              </thead>
              <tbody>
                {backtests.map((result) => (
                  <tr key={result.key} className="border-t border-white/[0.05]">
                    <td className="py-1.5 font-medium text-ice">{result.label}</td>
                    <td className="py-1.5 text-right text-mist">{result.mae.toFixed(1)}</td>
                    <td className="py-1.5 text-right text-mist">
                      {result.mape === null ? "—" : `${result.mape.toFixed(1)}%`}
                    </td>
                    <td
                      className="py-1.5 text-right"
                      style={{ color: result.coverage >= 75 ? "#22C55E" : "#F59E0B" }}
                    >
                      {result.coverage}%
                    </td>
                    <td className="py-1.5 text-right text-mist">{result.holdout}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-2 text-[9px] leading-relaxed text-mist/35">
            MAE is the average weekly miss. Coverage is the share of held-out weeks inside the 95%
            interval (95% is ideal). Small samples make these estimates noisy.
          </p>
        </>
      )}
    </div>
  );
}
