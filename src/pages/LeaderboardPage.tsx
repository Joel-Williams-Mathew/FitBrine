import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Copy,
  Crown,
  Medal,
  RefreshCw,
  ShieldQuestion,
  Trophy,
  Users,
  WifiOff,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useHunter } from "@/context/HunterContext";
import { useToast } from "@/context/ToastContext";
import {
  LEADERBOARD_METRICS,
  leaderboardValue,
  sortLeaderboard,
  type LeaderboardEntry,
  type LeaderboardMetric,
} from "@/domain/leaderboard";
import { getRankStage } from "@/domain/ranks";
import { cn, formatNumber } from "@/lib/utils";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/Button";
import { Avatar } from "@/components/ui/Avatar";
import { EmptyState } from "@/components/ui/EmptyState";
import { ListSkeleton } from "@/components/ui/Skeleton";

const MEDAL_COLORS = ["#FBBF24", "#CBD5E1", "#F59E0B"];

function metricCaption(metric: LeaderboardMetric): string {
  switch (metric) {
    case "rank":
      return "RANK";
    case "xp":
      return "XP";
    case "pushups":
    case "pullups":
      return "REPS";
    case "gym":
    case "streak":
      return "DAYS";
  }
}

function formatMetric(entry: LeaderboardEntry, metric: LeaderboardMetric): string {
  if (metric === "rank") {
    const stage = getRankStage(entry.stageIndex);
    return `${stage.mainRank}-${stage.subrank}`;
  }
  return formatNumber(leaderboardValue(entry, metric));
}

export function LeaderboardPage() {
  const { snapshot, isLocal, getLeaderboard } = useHunter();
  const { toast } = useToast();

  const [entries, setEntries] = useState<LeaderboardEntry[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [metric, setMetric] = useState<LeaderboardMetric>("rank");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setEntries(await getLeaderboard());
    } catch (loadError) {
      setEntries([]);
      setError(
        loadError instanceof Error
          ? loadError.message
          : "The System could not load the leaderboard.",
      );
    } finally {
      setLoading(false);
    }
  }, [getLeaderboard]);

  useEffect(() => {
    void load();
  }, [load]);

  const sorted = useMemo(() => sortLeaderboard(entries ?? [], metric), [entries, metric]);
  const myUsername = snapshot?.profile.username.trim().toLowerCase() ?? "";
  const myIndex = useMemo(
    () => sorted.findIndex((entry) => entry.username.toLowerCase() === myUsername),
    [sorted, myUsername],
  );
  const top = sorted[0];
  const topStage = top ? getRankStage(top.stageIndex) : null;
  const myStage = myIndex >= 0 ? getRankStage(sorted[myIndex]!.stageIndex) : null;
  const activeMetric =
    LEADERBOARD_METRICS.find((item) => item.key === metric) ?? LEADERBOARD_METRICS[0]!;
  const inviteUrl =
    typeof window !== "undefined" ? window.location.origin : "https://fitbrine.vercel.app";

  const copyInvite = async () => {
    try {
      await navigator.clipboard.writeText(inviteUrl);
      toast({
        kind: "success",
        title: "Link copied",
        message: "Share FITBRINE with another Hunter.",
      });
    } catch {
      toast({ kind: "error", title: "Copy failed", message: inviteUrl });
    }
  };

  return (
    <div className="space-y-4 sm:space-y-5">
      <PageHeader
        eyebrow="Global Census · Hunter Rankings"
        title="Leaderboard"
        description="Every Hunter, ranked by what they have actually logged. Rank is earned from pushups, pullups and gym days — never purchased."
        actions={
          <Button variant="secondary" size="sm" onClick={() => void load()} loading={loading}>
            <RefreshCw className="h-3.5 w-3.5" /> Refresh
          </Button>
        }
      />

      {isLocal ? (
        <div className="flex items-start gap-2.5 rounded-xl border border-amber-400/20 bg-amber-400/[0.05] px-3.5 py-3">
          <WifiOff className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
          <p className="text-[11px] leading-relaxed text-amber-100/80">
            <span className="font-semibold text-amber-200">Local Hunter Mode.</span> This board only
            ranks accounts saved in this browser. Connect Supabase to see the real global census.
          </p>
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <BoardStat
          icon={Users}
          label="Hunters ranked"
          value={entries === null ? "—" : formatNumber(sorted.length)}
          hint={isLocal ? "Accounts in this browser" : "Registered across the System"}
          accent="#38BDF8"
        />
        <BoardStat
          icon={Trophy}
          label="Your position"
          value={myIndex >= 0 ? `#${myIndex + 1}` : "—"}
          hint={
            myIndex >= 0
              ? `of ${sorted.length} · ${activeMetric.label} board`
              : "Record a workout to enter the board"
          }
          accent="#C4B5FD"
        />
        <BoardStat
          icon={Crown}
          label="Top Hunter"
          value={top?.username ?? "—"}
          hint={topStage ? `${topStage.mainRank}-Rank ${topStage.subrank}` : "No Hunters ranked yet"}
          accent="#FBBF24"
        />
      </div>

      <div className="panel p-3.5 sm:p-4">
        <div className="panel-inner">
          <div className="flex flex-col gap-2.5 xl:flex-row xl:items-center xl:justify-between">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="mr-1 hidden text-[10px] uppercase tracking-[0.14em] text-mist/50 sm:inline">
                Rank by
              </span>
              {LEADERBOARD_METRICS.map((item) => {
                const active = item.key === metric;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => setMetric(item.key)}
                    aria-pressed={active}
                    className={cn(
                      "focus-ring rounded-full border px-3 py-1.5 text-[9.5px] font-semibold uppercase tracking-[0.12em] transition",
                      active
                        ? "text-ice"
                        : "border-white/[0.08] bg-white/[0.025] text-mist/60 hover:border-white/15 hover:text-ice",
                    )}
                    style={
                      active
                        ? {
                            borderColor: `${item.color}55`,
                            background: `${item.color}14`,
                            color: item.color,
                          }
                        : undefined
                    }
                  >
                    {item.short}
                  </button>
                );
              })}
            </div>
            <p className="text-[10px] leading-relaxed text-mist/50">{activeMetric.description}</p>
          </div>
        </div>
      </div>

      {error ? (
        <div className="panel border-red-400/20 bg-red-500/[0.04] p-4 sm:p-5">
          <div className="panel-inner flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-2.5">
              <ShieldQuestion className="mt-0.5 h-4 w-4 shrink-0 text-red-300" />
              <div>
                <p className="text-[12px] font-semibold text-red-200">Leaderboard unavailable</p>
                <p className="mt-0.5 text-[11px] leading-relaxed text-mist">{error}</p>
              </div>
            </div>
            <Button variant="secondary" size="sm" onClick={() => void load()} className="shrink-0">
              <RefreshCw className="h-3.5 w-3.5" /> Retry
            </Button>
          </div>
        </div>
      ) : loading || entries === null ? (
        <ListSkeleton rows={6} />
      ) : sorted.length === 0 ? (
        <EmptyState
          icon={Users}
          title="The census is empty"
          description="No Hunter records are visible yet. Record a workout or invite another Hunter to begin the ranking."
          action={
            <Button size="sm" onClick={() => void copyInvite()}>
              <Copy className="h-3.5 w-3.5" /> Copy invite link
            </Button>
          }
        />
      ) : (
        <div className="space-y-2">
          {sorted.map((entry, index) => (
            <LeaderboardRow
              key={entry.username}
              entry={entry}
              index={index}
              metric={metric}
              isMe={entry.username.toLowerCase() === myUsername}
            />
          ))}
        </div>
      )}

      {!error && !loading && sorted.length > 0 && sorted.length < 3 ? (
        <div className="panel p-4 sm:p-5">
          <div className="panel-inner flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-2.5">
              <Users className="mt-0.5 h-4 w-4 shrink-0 text-cyan" />
              <div>
                <p className="eyebrow">Grow the census</p>
                <p className="mt-1 max-w-xl text-[11px] leading-relaxed text-mist">
                  Rankings get interesting with more Hunters. Share the System and compare real
                  training totals.
                </p>
              </div>
            </div>
            <Button variant="secondary" size="sm" onClick={() => void copyInvite()} className="shrink-0">
              <Copy className="h-3.5 w-3.5" /> Copy invite link
            </Button>
          </div>
        </div>
      ) : null}

      <p className="px-1 pb-1 text-[10px] leading-relaxed text-mist/40">
        Shared on this board: Hunter name, avatar, rank and training totals. Email, bio, age and body
        metrics remain private. {myStage ? `Your classification: ${myStage.mainRank}-Rank ${myStage.subrank}.` : ""}
      </p>
    </div>
  );
}

function BoardStat({
  icon: Icon,
  label,
  value,
  hint,
  accent,
}: {
  icon: LucideIcon;
  label: string;
  value: string;
  hint: string;
  accent: string;
}) {
  return (
    <div className="panel relative overflow-hidden p-4">
      <div
        className="pointer-events-none absolute -right-8 -top-10 h-24 w-24 rounded-full opacity-[0.14] blur-2xl"
        style={{ background: accent }}
      />
      <div className="panel-inner">
        <div className="flex items-center justify-between gap-2">
          <p className="muted-label">{label}</p>
          <Icon className="h-4 w-4 shrink-0" style={{ color: accent }} strokeWidth={1.8} />
        </div>
        <p className="mt-2.5 truncate font-display text-[22px] font-semibold leading-none text-ice">
          {value}
        </p>
        <p className="mt-1.5 truncate text-[10px] text-mist/60">{hint}</p>
      </div>
    </div>
  );
}

function LeaderboardRow({
  entry,
  index,
  metric,
  isMe,
}: {
  entry: LeaderboardEntry;
  index: number;
  metric: LeaderboardMetric;
  isMe: boolean;
}) {
  const stage = getRankStage(entry.stageIndex);
  const medal = index < 3 ? MEDAL_COLORS[index] : null;

  return (
    <div
      className={cn(
        "relative flex items-center gap-3 overflow-hidden rounded-xl border px-3 py-3 transition sm:px-4",
        isMe
          ? "border-cyan/30 bg-cyan/[0.055]"
          : "border-white/[0.06] bg-white/[0.02] hover:border-white/12 hover:bg-white/[0.035]",
      )}
    >
      {isMe ? <span className="absolute inset-y-0 left-0 w-0.5 bg-cyan" /> : null}

      <div className="w-7 shrink-0 text-center">
        {medal ? (
          <Medal className="mx-auto h-4 w-4" style={{ color: medal }} strokeWidth={1.9} />
        ) : (
          <span className="font-display text-[12px] font-semibold text-mist/45">{index + 1}</span>
        )}
      </div>

      <Avatar username={entry.username} src={entry.avatarUrl} size="md" color={stage.color} />

      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5">
          <p className="truncate text-[13px] font-semibold text-ice">{entry.username}</p>
          {isMe ? (
            <span className="shrink-0 rounded border border-cyan/30 bg-cyan/10 px-1.5 py-0.5 text-[7.5px] font-semibold uppercase tracking-[0.14em] text-cyan">
              You
            </span>
          ) : null}
        </div>
        <div className="mt-0.5 flex items-center gap-1.5">
          <span className="h-1 w-1 rounded-full" style={{ background: stage.color }} />
          <p
            className="font-display text-[9px] uppercase tracking-[0.12em]"
            style={{ color: stage.color }}
          >
            {stage.mainRank}-Rank {stage.subrank}
          </p>
        </div>
      </div>

      <div className="hidden items-center gap-4 md:flex">
        <MiniMetric label="PUSH" value={entry.pushups} color="#38BDF8" />
        <MiniMetric label="PULL" value={entry.pullups} color="#A78BFA" />
        <MiniMetric label="GYM" value={entry.gymDays} color="#22C55E" />
      </div>

      <div className="w-[88px] shrink-0 text-right sm:w-[108px]">
        <p
          className={cn(
            "font-display font-semibold text-ice",
            metric === "rank" ? "text-[12px]" : "text-[18px]",
          )}
        >
          {formatMetric(entry, metric)}
        </p>
        <p className="text-[8px] uppercase tracking-[0.12em] text-mist/45">
          {metricCaption(metric)}
        </p>
      </div>
    </div>
  );
}

function MiniMetric({
  label,
  value,
  color,
}: {
  label: string;
  value: number;
  color: string;
}) {
  return (
    <div className="min-w-[52px] text-right">
      <p className="font-display text-[11px] font-semibold text-ice">{formatNumber(value)}</p>
      <p className="text-[7.5px] uppercase tracking-[0.12em]" style={{ color: `${color}b0` }}>
        {label}
      </p>
    </div>
  );
}
