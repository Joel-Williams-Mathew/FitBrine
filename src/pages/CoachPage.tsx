import { useMemo } from "react";
import { Activity, BarChart3, Gauge, Sparkles, Target, TrendingUp } from "lucide-react";
import { useHunter } from "@/context/HunterContext";
import { buildCoachContext } from "@/domain/coach";
import { formatDateKey } from "@/lib/dates";
import { formatNumber } from "@/lib/utils";
import { PageHeader } from "@/components/ui/PageHeader";
import { CoachChat } from "@/components/hunter/CoachChat";

const CAPABILITIES = [
  { icon: BarChart3, label: "Weekly analysis", detail: "Full breakdown of any week, plus week-over-week change." },
  { icon: TrendingUp, label: "Rank outlook", detail: "Requirements, weekly rate and projected promotion." },
  { icon: Gauge, label: "Load & recovery", detail: "Acute:chronic balance and when to ease off." },
  { icon: Target, label: "Target odds", detail: "Completion probability for each weekly target." },
  { icon: Activity, label: "Data checks", detail: "Unusual entries and consistency signals." },
];

export function CoachPage() {
  const { snapshot } = useHunter();

  const context = useMemo(
    () =>
      snapshot
        ? buildCoachContext(
            snapshot.workouts,
            snapshot.stats,
            snapshot.settings.weeklyTargets,
          )
        : null,
    [snapshot],
  );

  if (!snapshot || !context) return null;

  const { progress, report, stats, lastWeek } = context;

  return (
    <div className="space-y-4 sm:space-y-5">
      <PageHeader
        eyebrow="System Intelligence"
        title="System Assistant"
        description="An on-device assistant grounded in your own training record. Ask for a weekly analysis, guidance, rank outlook or load advice. Free-form AI answers are optional; the local engine always works."
      />

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_320px]">
        <CoachChat context={context} />

        <aside className="space-y-3">
          <div className="panel p-4">
            <div className="panel-inner">
              <p className="eyebrow flex items-center gap-2">
                <Sparkles className="h-3 w-3 text-cyan/80" /> Live Context
              </p>
              <p className="mt-1 text-[10px] text-mist/55">
                What the assistant can see right now
              </p>

              <dl className="mt-3 space-y-2">
                <ContextRow
                  label="Classification"
                  value={`${progress.currentStage.mainRank}-Rank ${progress.currentStage.subrank}`}
                />
                <ContextRow
                  label="Next-stage readiness"
                  value={`${Math.floor(progress.readiness)}%`}
                />
                <ContextRow label="Current streak" value={`${stats.currentStreak} days`} />
                <ContextRow label="Active days (28)" value={formatNumber(report.load.activeDays)} />
                <ContextRow label="Load balance" value={report.load.status} />
                <ContextRow
                  label="Last week"
                  value={`${lastWeek.activeDays} active · load ${formatNumber(lastWeek.load)}`}
                />
                {stats.lastActiveDate ? (
                  <ContextRow
                    label="Last session"
                    value={formatDateKey(stats.lastActiveDate)}
                  />
                ) : null}
              </dl>
            </div>
          </div>

          <div className="panel p-4">
            <div className="panel-inner">
              <p className="eyebrow">What it can do</p>
              <ul className="mt-3 space-y-2.5">
                {CAPABILITIES.map((item) => (
                  <li key={item.label} className="flex items-start gap-2.5">
                    <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-md border border-white/[0.07] bg-white/[0.03] text-cyan/70">
                      <item.icon className="h-3 w-3" />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-[11px] font-medium text-ice">{item.label}</span>
                      <span className="mt-0.5 block text-[10px] leading-relaxed text-mist/55">
                        {item.detail}
                      </span>
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <p className="px-1 text-[9px] leading-relaxed text-mist/35">
            Privacy: the local engine reads your records on this device. If AI mode is enabled,
            only aggregate numbers — totals, weekly summaries, rank metrics and load — are sent to
            the server. Notes and record identifiers never leave the browser.
          </p>
        </aside>
      </div>
    </div>
  );
}

function ContextRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-2 text-[10px]">
      <dt className="text-mist/50">{label}</dt>
      <dd className="truncate font-display font-semibold text-ice">{value}</dd>
    </div>
  );
}
