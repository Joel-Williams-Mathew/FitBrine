import { Link } from "react-router-dom";
import { Anchor, ChevronRight, Dumbbell, PersonStanding, ShieldCheck } from "lucide-react";
import type { RankMetricKey, RankProgress } from "@/domain/rankEngine";
import { formatNumber } from "@/lib/utils";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { cn } from "@/lib/utils";

const METRIC_ICONS: Record<RankMetricKey, typeof Dumbbell> = {
  pushups: PersonStanding,
  pullups: Anchor,
  gymDays: Dumbbell,
};

const METRIC_COLORS: Record<RankMetricKey, string> = {
  pushups: "#38BDF8",
  pullups: "#A78BFA",
  gymDays: "#22C55E",
};

interface MetricProgressPanelProps {
  progress: RankProgress;
  className?: string;
  compact?: boolean;
}

export function MetricProgressPanel({ progress, className, compact = false }: MetricProgressPanelProps) {
  const stage = progress.currentStage;

  return (
    <div className={cn("panel p-4 sm:p-5", className)}>
      <div className="panel-inner">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="eyebrow">Ascension Requirements</p>
            <p className="mt-1 text-[11px] text-mist">
              {progress.isMax ? (
                "All measured thresholds complete."
              ) : (
                <>
                  Target: <span className="text-ice">{progress.nextStage?.mainRank}-Rank {progress.nextStage?.subrank}</span>
                </>
              )}
            </p>
          </div>
          <Link
            to="/rank"
            className="focus-ring inline-flex items-center gap-1 rounded-md px-1 py-0.5 text-[10px] font-medium uppercase tracking-[0.1em] text-mist transition hover:text-cyan"
          >
            Matrix <ChevronRight className="h-3 w-3" />
          </Link>
        </div>

        <div className={cn("mt-4 space-y-4", compact && "space-y-3")}>
          {progress.metrics.map((metric) => {
            const Icon = METRIC_ICONS[metric.key];
            const color = METRIC_COLORS[metric.key];
            return (
              <div key={metric.key}>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className="grid h-6 w-6 place-items-center rounded-md border"
                      style={{ borderColor: `${color}2b`, background: `${color}0d`, color }}
                    >
                      <Icon className="h-3.5 w-3.5" strokeWidth={1.8} />
                    </span>
                    <span className="text-[11px] font-medium text-ice">{metric.label}</span>
                  </div>
                  <div className="flex items-baseline gap-1.5">
                    <span className="font-display text-[11px] font-semibold text-ice">
                      {formatNumber(metric.value)}
                    </span>
                    <span className="text-[10px] text-mist/50">/ {formatNumber(metric.target)}</span>
                  </div>
                </div>
                <ProgressBar value={metric.percent} color={color} height="sm" className="mt-1.5" label={metric.label} />
                <div className="mt-1 flex items-center justify-between text-[9px] uppercase tracking-[0.1em]">
                  <span style={{ color: metric.met ? color : undefined }} className={metric.met ? "" : "text-mist/45"}>
                    {metric.met ? "Requirement met" : "Incomplete"}
                  </span>
                  <span className="text-mist/45">
                    {metric.met ? "100%" : `${formatNumber(metric.remaining)} remaining`}
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        <div className="mt-4 flex items-start gap-2 rounded-lg border border-white/[0.05] bg-white/[0.02] px-3 py-2.5">
          <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0" style={{ color: stage.color }} />
          <p className="text-[10px] leading-relaxed text-mist/65">
            Promotion requires <span className="text-ice">all three</span> requirements simultaneously.
            Lifetime totals never reset. Gym days count once per date and earn 30 XP per session.
          </p>
        </div>
      </div>
    </div>
  );
}
