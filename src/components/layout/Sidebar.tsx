import { NavLink } from "react-router-dom";
import {
  BarChart3,
  Dumbbell,
  Gauge,
  LayoutDashboard,
  Settings,
  Sparkles,
  Trophy,
  User,
} from "lucide-react";
import { getRankProgress } from "@/domain/rankEngine";
import { UNMEASURABLE } from "@/domain/ranks";
import { useHunter } from "@/context/HunterContext";
import { cn } from "@/lib/utils";
import { Logo } from "@/components/brand/Logo";
import { RankCrest } from "@/components/brand/RankCrest";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { Avatar } from "@/components/ui/Avatar";

const NAV_ITEMS = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/coach", label: "System Assistant", icon: Sparkles },
  { to: "/workouts", label: "Workout Log", icon: Dumbbell },
  { to: "/rank", label: "Rank Progress", icon: Gauge },
  { to: "/achievements", label: "Achievements", icon: Trophy },
  { to: "/stats", label: "Statistics", icon: BarChart3 },
  { to: "/profile", label: "Hunter Profile", icon: User },
  { to: "/settings", label: "Settings", icon: Settings },
];

export function Sidebar() {
  const { snapshot, isLocal } = useHunter();
  const progress = snapshot ? getRankProgress(snapshot.stats) : null;
  const stage = progress?.currentStage;
  const color = stage?.color ?? UNMEASURABLE.color;

  return (
    <aside className="fixed inset-y-0 left-0 z-50 hidden w-[248px] flex-col border-r border-white/[0.06] bg-[#060910]/85 backdrop-blur-2xl lg:flex">
      <div className="pointer-events-none absolute inset-y-0 right-0 w-px bg-gradient-to-b from-transparent via-cyan/20 to-transparent" />
      <div className="px-5 pb-5 pt-6">
        <NavLink to="/dashboard" className="focus-ring rounded-lg" aria-label="FITBRINE dashboard">
          <Logo />
        </NavLink>
      </div>

      <div className="mx-5 hud-divider" />

      <nav className="flex-1 overflow-y-auto px-3 py-5 no-scrollbar" aria-label="Main navigation">
        <p className="px-3 pb-2.5 font-display text-[8px] font-semibold uppercase tracking-[0.3em] text-mist/45">
          Hunter Interface
        </p>
        <div className="space-y-1">
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) => cn("nav-item", isActive && "nav-item-active")}
            >
              {({ isActive }) => (
                <>
                  <item.icon
                    className={cn("h-[17px] w-[17px] transition", isActive ? "text-cyan" : "text-mist/75")}
                    strokeWidth={1.8}
                  />
                  <span>{item.label}</span>
                  {isActive ? (
                    <span className="ml-auto h-1 w-1 rounded-full bg-cyan shadow-[0_0_8px_2px_rgba(56,189,248,0.5)]" />
                  ) : null}
                </>
              )}
            </NavLink>
          ))}
        </div>
      </nav>

      <div className="px-4 pb-5">
        {stage && progress ? (
          <div
            className="relative overflow-hidden rounded-xl border bg-white/[0.025] p-3.5"
            style={{ borderColor: `${color}2b` }}
          >
            <div
              className="pointer-events-none absolute -right-8 -top-10 h-24 w-24 rounded-full opacity-20 blur-2xl"
              style={{ background: color }}
            />
            <div className="relative flex items-center gap-2.5">
              <Avatar username={snapshot?.profile.username ?? "Hunter"} src={snapshot?.profile.avatarUrl} size="sm" color={color} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[12px] font-semibold text-ice">
                  {snapshot?.profile.username}
                </p>
                <p className="font-display text-[9px] uppercase tracking-[0.13em]" style={{ color }}>
                  {stage.mainRank}-Rank {stage.subrank}
                </p>
              </div>
              <RankCrest stage={stage} size={34} />
            </div>
            <div className="relative mt-3">
              <ProgressBar value={progress.readiness} color={color} height="xs" />
              <p className="mt-1.5 text-[9px] uppercase tracking-[0.12em] text-mist/60">
                {progress.isMax ? "Maximum classification" : `${Math.floor(progress.readiness)}% to next ascension`}
              </p>
            </div>
          </div>
        ) : (
          <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3.5 text-xs text-mist">
            Synchronising Hunter record…
          </div>
        )}

        <div className="mt-4 flex items-center justify-between px-1">
          <span className="text-[9px] uppercase tracking-[0.16em] text-mist/40">
            {isLocal ? "Local Hunter Mode" : "Supabase Link"}
          </span>
          <span
            className="h-1.5 w-1.5 rounded-full"
            style={{
              background: isLocal ? "#F59E0B" : "#22C55E",
              boxShadow: `0 0 8px ${isLocal ? "#F59E0B" : "#22C55E"}`,
            }}
          />
        </div>

        <p className="mt-4 px-1 text-[10px] leading-relaxed text-mist/45">
          &ldquo;The System measures your progress. You define your limits.&rdquo;
        </p>
      </div>
    </aside>
  );
}
