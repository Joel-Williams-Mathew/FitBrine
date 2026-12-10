import { useMemo, useState } from "react";
import {
  Activity,
  BarChart3,
  BrainCircuit,
  Dumbbell,
  Gauge,
  Plug,
  Sparkles,
  Target,
  TrendingUp,
  WifiOff,
} from "lucide-react";
import { useHunter } from "@/context/HunterContext";
import { buildCoachContext } from "@/domain/coach";
import {
  COACH_PROVIDERS,
  clearCoachAiConfig,
  isCoachAiConfigured,
  isCoachAiDisabled,
  readCoachAiConfig,
  saveCoachAiConfig,
  type CoachAiConfig,
} from "@/lib/coachClient";
import { formatDateKey } from "@/lib/dates";
import { formatNumber } from "@/lib/utils";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/Button";
import { CoachChat } from "@/components/hunter/CoachChat";
import { CoachAiDialog } from "@/components/hunter/CoachAiDialog";

const CAPABILITIES = [
  { icon: BarChart3, label: "Weekly analysis", detail: "Full breakdown of any week, plus week-over-week change." },
  { icon: TrendingUp, label: "Rank outlook", detail: "Requirements, weekly rate and projected promotion." },
  { icon: Dumbbell, label: "Workout programming", detail: "Push, pull, legs, arms and full-body templates." },
  { icon: Gauge, label: "Load & recovery", detail: "Acute:chronic balance and when to ease off." },
  { icon: Target, label: "Target odds", detail: "Completion probability for each weekly target." },
  { icon: Activity, label: "Data checks", detail: "Unusual entries and consistency signals." },
];

export function CoachPage() {
  const { snapshot } = useHunter();
  const [aiConfig, setAiConfig] = useState<CoachAiConfig | null>(() => readCoachAiConfig());
  const [aiDisabled, setAiDisabled] = useState<boolean>(() => isCoachAiDisabled());
  const [aiDialogOpen, setAiDialogOpen] = useState(false);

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
  const aiConfigured = isCoachAiConfigured(aiConfig);
  const aiEnabled = !aiDisabled;
  const providerLabel = aiConfig
    ? aiConfig.provider === "free"
      ? "Free model"
      : COACH_PROVIDERS[aiConfig.provider].label
    : null;
  const connectionLabel = aiConfigured
    ? providerLabel === "Free model"
      ? "Free model connected"
      : "AI connected"
    : aiDisabled
      ? "AI off · local only"
      : "Free model on standby";

  const handleSaveAi = (config: CoachAiConfig) => {
    saveCoachAiConfig(config);
    setAiConfig(config);
    setAiDisabled(false);
  };

  const handleClearAi = () => {
    clearCoachAiConfig();
    setAiConfig(null);
    setAiDisabled(true);
  };

  return (
    <div className="space-y-4 sm:space-y-5">
      <PageHeader
        eyebrow="System Intelligence"
        title="System Assistant"
        description="Ask anything about your training. A free hosted model answers by default, grounded in your own stats, with your own API key optional for higher quality. The local engine keeps working offline."
      />

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_320px]">
        <CoachChat
          context={context}
          aiConfig={aiConfig}
          aiEnabled={aiEnabled}
          onOpenAiSettings={() => setAiDialogOpen(true)}
        />

        <aside className="space-y-3">
          <div className="panel p-4">
            <div className="panel-inner">
              <p className="eyebrow flex items-center gap-2">
                <BrainCircuit className="h-3 w-3 text-violet" /> Brain
              </p>
              <div className="mt-2 flex items-center justify-between gap-2">
                <span
                  className={
                    aiEnabled
                      ? "inline-flex items-center gap-1.5 rounded-full border border-cyan/30 bg-cyan/[0.08] px-2.5 py-1 text-[10px] font-semibold text-cyan"
                      : "inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.03] px-2.5 py-1 text-[10px] font-semibold text-mist/65"
                  }
                >
                  {aiEnabled ? (
                    <span className="h-1.5 w-1.5 rounded-full bg-current" />
                  ) : (
                    <WifiOff className="h-3 w-3" />
                  )}
                  {connectionLabel}
                </span>
              </div>
              <p className="mt-2 text-[10px] leading-relaxed text-mist/55">
                {aiConfigured && providerLabel
                  ? `${providerLabel}${aiConfig?.model ? ` · ${aiConfig.model}` : ""}. Open-ended questions reach your model directly; only aggregate numbers are sent.`
                  : aiDisabled
                    ? "AI is turned off. The local engine still analyses your data and builds workout plans offline."
                    : "The free hosted model is used automatically with no key. Connect your own key for higher quality and reliability."}
              </p>
              <Button
                type="button"
                size="sm"
                variant={aiEnabled ? "secondary" : "outline"}
                onClick={() => setAiDialogOpen(true)}
                className="mt-3 w-full"
              >
                <Plug className="h-3.5 w-3.5" />
                {aiConfigured ? "Manage connection" : aiDisabled ? "Turn AI on" : "AI settings"}
              </Button>
            </div>
          </div>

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
            Privacy: the local engine reads your records on this device. In-app AI calls go directly
            from your browser to the provider you choose, sending only aggregate numbers — totals,
            weekly summaries, rank metrics and load. Notes and record identifiers never leave the
            browser.
          </p>
        </aside>
      </div>

      <CoachAiDialog
        open={aiDialogOpen}
        onClose={() => setAiDialogOpen(false)}
        config={aiConfig}
        onSave={handleSaveAi}
        onClear={handleClearAi}
      />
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
