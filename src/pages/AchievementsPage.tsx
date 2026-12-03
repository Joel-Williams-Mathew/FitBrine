import { useMemo, useState } from "react";
import {
  Filter,
  Lock,
  Search,
  ShieldCheck,
  Sparkles,
  Trophy,
  X,
} from "lucide-react";
import { useHunter } from "@/context/HunterContext";
import {
  ACHIEVEMENTS,
  ACHIEVEMENT_CATEGORIES,
  RARITIES,
  RARITY_ORDER,
  type AchievementCategory,
  type AchievementRarity,
} from "@/domain/achievements";
import {
  achievementTotals,
  evaluateAllAchievements,
  type AchievementState,
} from "@/domain/achievementEngine";
import { calculateRankIndex } from "@/domain/rankEngine";
import { getTripleThreatDates } from "@/domain/stats";
import { formatNumber } from "@/lib/utils";
import { PageHeader } from "@/components/ui/PageHeader";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { ProgressRing } from "@/components/ui/ProgressRing";
import { EmptyState } from "@/components/ui/EmptyState";
import { Input, Select } from "@/components/ui/Field";
import { AchievementCard } from "@/components/achievements/AchievementCard";
import { AchievementDetailModal } from "@/components/achievements/AchievementDetailModal";

type StatusFilter = "all" | "unlocked" | "locked";

export function AchievementsPage() {
  const { snapshot } = useHunter();
  const [status, setStatus] = useState<StatusFilter>("all");
  const [category, setCategory] = useState<"all" | AchievementCategory>("all");
  const [rarity, setRarity] = useState<"all" | AchievementRarity>("all");
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const states = useMemo<AchievementState[]>(() => {
    if (!snapshot) return [];
    const unlockedMap = new Map(
      snapshot.userAchievements.map((entry) => [entry.achievementId, entry.unlockedAt]),
    );
    return evaluateAllAchievements(
      ACHIEVEMENTS,
      {
        stats: snapshot.stats,
        rankIndex: calculateRankIndex(snapshot.stats),
        tripleThreatDates: getTripleThreatDates(snapshot.workouts),
      },
      unlockedMap,
    );
  }, [snapshot]);

  const totals = useMemo(() => achievementTotals(states), [states]);
  const selected = useMemo(
    () => states.find((state) => state.def.id === selectedId) ?? null,
    [states, selectedId],
  );

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return states
      .filter((state) => {
        if (status === "unlocked" && !state.unlocked) return false;
        if (status === "locked" && state.unlocked) return false;
        if (category !== "all" && state.def.category !== category) return false;
        if (rarity !== "all" && state.def.rarity !== rarity) return false;
        if (query) {
          const secretLocked = state.def.secret && !state.unlocked;
          const haystack = secretLocked
            ? "sealed record classified hidden"
            : `${state.def.name} ${state.def.description} ${state.def.flavor}`.toLowerCase();
          if (!haystack.includes(query)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (a.unlocked !== b.unlocked) return a.unlocked ? -1 : 1;
        if (a.unlocked && b.unlocked) {
          return (b.unlockedAt ?? "").localeCompare(a.unlockedAt ?? "");
        }
        if (b.percent !== a.percent) return b.percent - a.percent;
        return RARITIES[a.def.rarity].order - RARITIES[b.def.rarity].order;
      });
  }, [states, status, category, rarity, search]);

  if (!snapshot) return null;

  const hasFilters = status !== "all" || category !== "all" || rarity !== "all" || search !== "";
  const visibleTotal = ACHIEVEMENTS.filter((definition) => !definition.secret).length;
  const sealedTotal = ACHIEVEMENTS.length - visibleTotal;
  const sealedUnlocked = states.filter((state) => state.def.secret && state.unlocked).length;

  const clearFilters = () => {
    setStatus("all");
    setCategory("all");
    setRarity("all");
    setSearch("");
  };

  return (
    <div className="space-y-4 sm:space-y-5">
      <PageHeader
        eyebrow="Hunter Archive"
        title="Achievements"
        description="Permanent records of discipline, strength and consistency. Every acquisition is written once and never removed. Achievements are cosmetic honours and never influence Hunter rank."
        actions={
          <span className="inline-flex items-center gap-2 rounded-lg border border-white/[0.07] bg-white/[0.02] px-3 py-2 text-[10px] uppercase tracking-[0.12em] text-mist">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-400/80" />
            {totals.unlocked} / {totals.total} acquired
          </span>
        }
      />

      <div className="panel p-4 sm:p-5">
        <div className="panel-inner grid gap-5 lg:grid-cols-[auto_1fr] lg:items-center">
          <div className="flex items-center gap-5">
            <ProgressRing value={totals.percent} size={132} strokeWidth={7} color="#EAB308">
              <div className="text-center">
                <p className="font-display text-2xl font-bold leading-none text-ice">
                  {Math.floor(totals.percent)}%
                </p>
                <p className="mt-1 text-[8px] uppercase tracking-[0.16em] text-mist/60">complete</p>
              </div>
            </ProgressRing>
            <div className="min-w-0">
              <p className="eyebrow">Archive Completion</p>
              <p className="mt-1.5 font-display text-lg font-semibold text-ice">
                {totals.unlocked} <span className="text-mist/40">of</span> {totals.total}
              </p>
              <p className="mt-1 text-[11px] leading-relaxed text-mist/70">
                {visibleTotal} measurable records · {sealedTotal} sealed
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                <span className="hud-chip">{totals.total - totals.unlocked} remaining</span>
                <span className="hud-chip">{sealedUnlocked} sealed revealed</span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-x-4 gap-y-2.5 sm:grid-cols-3 xl:grid-cols-4">
            {RARITY_ORDER.map((key) => {
              const meta = RARITIES[key];
              const bucket = totals.byRarity[key] ?? { unlocked: 0, total: 0 };
              const percent = bucket.total === 0 ? 0 : (bucket.unlocked / bucket.total) * 100;
              return (
                <div key={key} className="min-w-0">
                  <div className="flex items-center justify-between gap-2 text-[9px] uppercase tracking-[0.1em]">
                    <span className="truncate" style={{ color: meta.color }}>
                      {meta.label}
                    </span>
                    <span className="shrink-0 text-mist/45">
                      {bucket.unlocked}/{bucket.total}
                    </span>
                  </div>
                  <ProgressBar
                    value={percent}
                    color={meta.color}
                    height="xs"
                    className="mt-1.5"
                    showShimmer={false}
                    label={`${meta.label} collection progress`}
                  />
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <div className="panel p-4 sm:p-5">
        <div className="panel-inner">
          <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="mr-1 hidden items-center gap-1.5 text-[10px] uppercase tracking-[0.14em] text-mist/50 sm:flex">
                <Filter className="h-3 w-3" /> Status
              </span>
              <StatusPill active={status === "all"} onClick={() => setStatus("all")}>
                All records
              </StatusPill>
              <StatusPill
                active={status === "unlocked"}
                onClick={() => setStatus("unlocked")}
                color="#22C55E"
              >
                Unlocked
              </StatusPill>
              <StatusPill
                active={status === "locked"}
                onClick={() => setStatus("locked")}
                color="#94A3B8"
              >
                Locked
              </StatusPill>
            </div>

            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <div className="relative min-w-0 sm:w-52">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-mist/40" />
                <Input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search archive"
                  className="h-9 py-0 pl-9 text-xs"
                  aria-label="Search achievements"
                />
              </div>
              <Select
                value={category}
                onChange={(event) =>
                  setCategory(event.target.value as "all" | AchievementCategory)
                }
                className="h-9 py-0 text-xs sm:w-[150px]"
                aria-label="Filter by category"
              >
                <option value="all">All categories</option>
                {ACHIEVEMENT_CATEGORIES.map((entry) => (
                  <option key={entry.key} value={entry.key}>
                    {entry.label}
                  </option>
                ))}
              </Select>
              <Select
                value={rarity}
                onChange={(event) => setRarity(event.target.value as "all" | AchievementRarity)}
                className="h-9 py-0 text-xs sm:w-[142px]"
                aria-label="Filter by rarity"
              >
                <option value="all">All rarities</option>
                {RARITY_ORDER.map((key) => (
                  <option key={key} value={key}>
                    {RARITIES[key].label}
                  </option>
                ))}
              </Select>
              {hasFilters ? (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="focus-ring inline-flex h-9 items-center justify-center gap-1 rounded-md border border-white/10 px-2.5 text-[10px] uppercase tracking-[0.1em] text-mist transition hover:text-ice"
                >
                  <X className="h-3 w-3" /> Clear
                </button>
              ) : null}
            </div>
          </div>

          <div className="mt-4 hud-divider" />

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[10px] uppercase tracking-[0.12em] text-mist/45">
            <span>
              Showing {filtered.length} of {states.length} records
            </span>
            <span className="flex items-center gap-1.5">
              <Sparkles className="h-3 w-3 text-violet/70" /> Achievements never affect rank
            </span>
          </div>

          {filtered.length === 0 ? (
            <EmptyState
              icon={hasFilters ? Search : Trophy}
              title={hasFilters ? "No records match" : "The archive is silent"}
              description={
                hasFilters
                  ? "Adjust the status, category, rarity or search text to reveal more records."
                  : "Train, log and ascend. Your first achievement appears the moment a threshold is crossed."
              }
              action={
                hasFilters ? (
                  <button
                    type="button"
                    onClick={clearFilters}
                    className="focus-ring rounded-md border border-white/10 px-3 py-2 text-[11px] text-mist transition hover:text-ice"
                  >
                    Reset archive filters
                  </button>
                ) : undefined
              }
              className="mt-5"
            />
          ) : (
            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
              {filtered.map((state) => (
                <AchievementCard
                  key={state.def.id}
                  state={state}
                  onClick={() => setSelectedId(state.def.id)}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="flex flex-col gap-2 rounded-xl border border-white/[0.05] bg-white/[0.015] px-4 py-3 text-[10px] uppercase tracking-[0.12em] text-mist/45 sm:flex-row sm:items-center sm:justify-between">
        <span className="flex items-center gap-2">
          <Lock className="h-3 w-3 text-violet/70" /> Sealed records reveal nothing until acquired
        </span>
        <span className="flex items-center gap-2">
          <Trophy className="h-3 w-3 text-gold/70" /> Collection
          <span className="text-mist/70">{formatNumber(totals.unlocked)}</span> /{" "}
          {formatNumber(totals.total)}
        </span>
      </div>

      <AchievementDetailModal state={selected} onClose={() => setSelectedId(null)} />
    </div>
  );
}

function StatusPill({
  active,
  onClick,
  children,
  color = "#38BDF8",
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
  color?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className="focus-ring rounded-full border px-3 py-1.5 text-[10px] font-medium uppercase tracking-[0.1em] transition"
      style={{
        borderColor: active ? `${color}55` : "rgba(148,163,184,0.1)",
        background: active ? `${color}12` : "transparent",
        color: active ? color : "#8491A5",
      }}
    >
      {children}
    </button>
  );
}
