import { Link } from "react-router-dom";
import { CalendarDays, Dumbbell, Flame, Pencil, Quote, Swords, Trophy } from "lucide-react";
import type { HunterProfile, HunterSnapshot } from "@/domain/types";
import { accountLevel } from "@/domain/xp";
import { cn } from "@/lib/utils";
import { Avatar } from "@/components/ui/Avatar";
import { RankCrest } from "@/components/brand/RankCrest";
import { RuneCircle } from "@/components/brand/RuneCircle";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { getRankProgress } from "@/domain/rankEngine";

interface HunterIdentityCardProps {
  profile: HunterProfile;
  snapshot: HunterSnapshot;
  className?: string;
}

export function HunterIdentityCard({ profile, snapshot, className }: HunterIdentityCardProps) {
  const progress = getRankProgress(snapshot.stats);
  const stage = progress.currentStage;
  const level = accountLevel(snapshot.xpRecords);
  const memberSince = new Date(profile.createdAt).toLocaleDateString("en-US", {
    month: "short",
    year: "numeric",
  });

  return (
    <div className={cn("panel relative overflow-hidden p-5 sm:p-6", className)}>
      <div className="pointer-events-none absolute -right-24 -top-28 h-72 w-72 opacity-40">
        <RuneCircle color={stage.color} className="h-full w-full" />
      </div>
      <div
        className="pointer-events-none absolute inset-x-0 bottom-0 h-32 opacity-30"
        style={{ background: `linear-gradient(0deg, ${stage.color}18, transparent)` }}
      />

      <div className="panel-inner relative">
        <div className="flex items-center justify-between">
          <div>
            <p className="eyebrow">Hunter Profile</p>
            <p className="mt-1 text-[10px] uppercase tracking-[0.16em] text-mist/55">
              Identity record
            </p>
          </div>
          <Link
            to="/profile"
            className="focus-ring grid h-8 w-8 place-items-center rounded-lg border border-white/10 text-mist transition hover:border-cyan/30 hover:text-cyan"
            aria-label="Edit Hunter profile"
          >
            <Pencil className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="mt-5 flex items-start gap-4">
          <div className="relative">
            <div className="absolute -inset-1 rounded-2xl bg-cyan/10 blur-xl" />
            <Avatar
              username={profile.username}
              src={profile.avatarUrl}
              size="xl"
              color={stage.color}
              className="relative"
            />
          </div>
          <div className="min-w-0 flex-1 pt-0.5">
            <h2 className="truncate font-display text-xl font-semibold tracking-wide text-ice">
              {profile.username}
            </h2>
            <div className="mt-1.5 flex items-center gap-2">
              <RankCrest stage={stage} size={22} />
              <p
                className="font-display text-[10px] font-semibold uppercase tracking-[0.16em]"
                style={{ color: stage.color }}
              >
                {stage.mainRank}-Rank {stage.subrank}
              </p>
            </div>
            <p className="mt-2 flex items-center gap-1 text-[10px] uppercase tracking-[0.1em] text-mist/55">
              <CalendarDays className="h-3 w-3" /> Hunter since {memberSince}
            </p>
          </div>
        </div>

        <div className="relative mt-4 flex items-start gap-2 rounded-lg border border-white/[0.05] bg-white/[0.02] px-3 py-2.5">
          <Quote className="mt-0.5 h-3 w-3 shrink-0 text-mist/30" />
          <p className="line-clamp-2 text-[11px] italic leading-relaxed text-mist/75">
            {profile.bio || "The System records. The Hunter decides."}
          </p>
        </div>

        <div className="mt-4 grid grid-cols-3 gap-2">
          <MiniStat icon={Flame} label="Streak" value={`${snapshot.stats.currentStreak}d`} color="#F97316" />
          <MiniStat icon={Swords} label="Active" value={`${snapshot.stats.totalActiveDays}`} color="#38BDF8" />
          <MiniStat
            icon={Trophy}
            label="Best"
            value={`${snapshot.stats.longestStreak}d`}
            color={stage.color}
          />
        </div>

        <div className="mt-4">
          <div className="flex items-center justify-between text-[9px] uppercase tracking-[0.13em]">
            <span className="text-mist/60">Account level {level.level}</span>
            <span className="text-mist/45">{level.totalXp.toLocaleString()} XP</span>
          </div>
          <ProgressBar value={level.percent} color="#7C3AED" height="xs" className="mt-1.5" />
          <p className="mt-1.5 flex items-center gap-1 text-[8px] uppercase tracking-[0.1em] text-mist/40">
            <Dumbbell className="h-2.5 w-2.5 text-emerald-400/70" />
            Gym sessions award 30 XP · gym days gate rank
          </p>
        </div>
      </div>
    </div>
  );
}

function MiniStat({
  icon: Icon,
  label,
  value,
  color,
}: {
  icon: typeof Flame;
  label: string;
  value: string;
  color: string;
}) {
  return (
    <div className="rounded-lg border border-white/[0.06] bg-black/15 px-2 py-2 text-center">
      <Icon className="mx-auto h-3.5 w-3.5" style={{ color }} strokeWidth={1.8} />
      <p className="mt-1 font-display text-[13px] font-semibold text-ice">{value}</p>
      <p className="text-[8px] uppercase tracking-[0.14em] text-mist/50">{label}</p>
    </div>
  );
}
