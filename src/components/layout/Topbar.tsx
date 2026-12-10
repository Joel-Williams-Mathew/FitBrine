import { useEffect, useRef, useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import {
  Bell,
  ChevronDown,
  Flame,
  LogOut,
  Settings,
  ShieldCheck,
  Sparkles,
  Trophy,
  User,
  Zap,
} from "lucide-react";
import { useHunter } from "@/context/HunterContext";
import { cn } from "@/lib/utils";
import { todayLabel } from "@/lib/dates";
import { Logo } from "@/components/brand/Logo";
import { Avatar } from "@/components/ui/Avatar";

const PAGE_TITLES: Record<string, string> = {
  "/dashboard": "Hunter Dashboard",
  "/coach": "System Assistant",
  "/workouts": "Workout Log",
  "/rank": "Rank Progress",
  "/achievements": "Achievements",
  "/stats": "Statistics",
  "/profile": "Hunter Profile",
  "/settings": "Settings",
};

type Menu = "notifications" | "user" | null;

export function Topbar() {
  const {
    snapshot,
    session,
    notifications,
    unreadCount,
    markNotificationsRead,
    signOut,
    isLocal,
    isOnline,
  } = useHunter();
  const [menu, setMenu] = useState<Menu>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    setMenu(null);
  }, [location.pathname]);

  useEffect(() => {
    if (!menu) return;
    const onPointerDown = (event: MouseEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) setMenu(null);
    };
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, [menu]);

  const toggle = (next: Exclude<Menu, null>) => {
    setMenu((current) => (current === next ? null : next));
    if (next === "notifications") markNotificationsRead();
  };

  const handleSignOut = async () => {
    await signOut();
    navigate("/login", { replace: true });
  };

  return (
    <header className="sticky top-0 z-40 border-b border-white/[0.06] bg-[#070A11]/78 backdrop-blur-2xl">
      <div ref={containerRef} className="mx-auto flex h-16 max-w-[1500px] items-center gap-3 px-4 sm:px-6 lg:px-8">
        <div className="lg:hidden">
          <NavLink to="/dashboard" className="focus-ring rounded-lg" aria-label="Dashboard">
            <Logo compact markOnly={false} />
          </NavLink>
        </div>

        <div className="hidden min-w-0 items-center gap-3 lg:flex">
          <span className="relative flex h-1.5 w-1.5">
            <span
              className={cn(
                "absolute inline-flex h-full w-full rounded-full opacity-60",
                isOnline ? "animate-ping bg-emerald-400" : "bg-amber-400",
              )}
            />
            <span
              className={cn(
                "relative inline-flex h-1.5 w-1.5 rounded-full",
                isOnline ? "bg-emerald-400" : "bg-amber-400",
              )}
            />
          </span>
          <p
            className={cn(
              "font-display text-[9px] font-semibold uppercase tracking-[0.28em]",
              isOnline ? "text-mist/60" : "text-amber-300/80",
            )}
          >
            {isOnline ? "System Online" : "System Offline"}
          </p>
          <span className="h-3 w-px bg-white/10" />
          <p className="truncate font-display text-[11px] font-medium uppercase tracking-[0.12em] text-ice/90">
            {PAGE_TITLES[location.pathname] ?? "Hunter Interface"}
          </p>
        </div>

        <div className="ml-auto flex items-center gap-1.5 sm:gap-2.5">
          <span className="hidden text-[10px] uppercase tracking-[0.14em] text-mist/55 xl:block">
            {todayLabel()}
          </span>

          {isLocal ? (
            <span className="hidden items-center gap-1 rounded-full border border-amber-400/25 bg-amber-400/[0.07] px-2 py-1 text-[9px] font-semibold uppercase tracking-[0.13em] text-amber-300 md:inline-flex">
              <span className="h-1 w-1 rounded-full bg-amber-300" />
              Local Mode
            </span>
          ) : null}

          <div className="hidden items-center gap-1.5 rounded-full border border-orange-400/20 bg-orange-400/[0.06] px-2.5 py-1.5 sm:inline-flex">
            <Flame className="h-3.5 w-3.5 text-orange-400" />
            <span className="font-display text-[11px] font-semibold text-orange-200">
              {snapshot?.stats.currentStreak ?? 0}
            </span>
            <span className="text-[9px] uppercase tracking-[0.1em] text-orange-200/50">streak</span>
          </div>

          <div className="relative">
            <button
              type="button"
              onClick={() => toggle("notifications")}
              aria-label={`Notifications${unreadCount > 0 ? `, ${unreadCount} unread` : ""}`}
              aria-expanded={menu === "notifications"}
              className="focus-ring relative grid h-9 w-9 place-items-center rounded-lg border border-transparent text-mist transition hover:border-white/10 hover:bg-white/5 hover:text-ice"
            >
              <Bell className="h-[18px] w-[18px]" strokeWidth={1.8} />
              {unreadCount > 0 ? (
                <span className="absolute right-1.5 top-1.5 grid h-4 min-w-4 place-items-center rounded-full bg-cyan px-1 text-[8px] font-bold text-[#04101b] shadow-[0_0_10px_rgba(56,189,248,0.7)]">
                  {unreadCount > 9 ? "9+" : unreadCount}
                </span>
              ) : null}
            </button>

            {menu === "notifications" ? (
              <div className="panel absolute right-0 top-[calc(100%+10px)] z-50 w-[calc(100vw-2rem)] max-w-[380px] overflow-hidden rounded-xl sm:w-[380px]">
                <div className="panel-inner flex items-center justify-between border-b border-white/[0.07] px-4 py-3">
                  <div>
                    <p className="eyebrow">System Feed</p>
                    <p className="mt-0.5 text-xs font-medium text-ice">Notifications</p>
                  </div>
                  <span className="hud-chip">{notifications.length} records</span>
                </div>
                <div className="panel-inner max-h-[400px] overflow-y-auto">
                  {notifications.length === 0 ? (
                    <div className="px-5 py-10 text-center">
                      <Sparkles className="mx-auto h-5 w-5 text-mist/40" />
                      <p className="mt-2 text-xs text-mist">No system events yet.</p>
                      <p className="mt-1 text-[10px] text-mist/50">
                        Log a workout to begin your record.
                      </p>
                    </div>
                  ) : (
                    notifications.map((item) => {
                      const Icon = item.kind === "rank" ? Trophy : Sparkles;
                      const color = item.kind === "rank" ? "#EAB308" : "#7C3AED";
                      return (
                        <Link
                          key={item.id}
                          to={item.href ?? "/dashboard"}
                          onClick={() => setMenu(null)}
                          className="flex items-start gap-3 border-b border-white/[0.04] px-4 py-3 transition hover:bg-white/[0.035]"
                        >
                          <span
                            className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg border"
                            style={{ borderColor: `${color}33`, background: `${color}10`, color }}
                          >
                            <Icon className="h-3.5 w-3.5" />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block text-[11px] font-semibold text-ice">{item.title}</span>
                            <span className="mt-0.5 block truncate text-[11px] text-mist">{item.message}</span>
                            <span className="mt-1 block text-[9px] uppercase tracking-[0.12em] text-mist/40">
                              {new Date(item.createdAt).toLocaleDateString("en-US", {
                                month: "short",
                                day: "numeric",
                              })}
                            </span>
                          </span>
                        </Link>
                      );
                    })
                  )}
                </div>
              </div>
            ) : null}
          </div>

          <div className="relative">
            <button
              type="button"
              onClick={() => toggle("user")}
              aria-label="Open Hunter menu"
              aria-expanded={menu === "user"}
              className={cn(
                "focus-ring flex items-center gap-2 rounded-lg border border-transparent px-1.5 py-1 transition hover:border-white/10 hover:bg-white/5 sm:gap-2.5",
              )}
            >
              <Avatar
                username={snapshot?.profile.username ?? "Hunter"}
                src={snapshot?.profile.avatarUrl}
                size="sm"
              />
              <span className="hidden max-w-[110px] truncate text-[12px] font-medium text-ice sm:block">
                {snapshot?.profile.username}
              </span>
              <ChevronDown className="hidden h-3.5 w-3.5 text-mist/60 sm:block" />
            </button>

            {menu === "user" ? (
              <div className="panel absolute right-0 top-[calc(100%+10px)] z-50 w-64 overflow-hidden rounded-xl">
                <div className="panel-inner border-b border-white/[0.07] px-4 py-3.5">
                  <p className="truncate text-sm font-semibold text-ice">{snapshot?.profile.username}</p>
                  <p className="mt-0.5 truncate text-[11px] text-mist">{session?.user.email}</p>
                  <p className="mt-1 flex items-center gap-1 text-[9px] uppercase tracking-[0.13em] text-emerald-400/80">
                    <ShieldCheck className="h-3 w-3" /> Authenticated Hunter
                  </p>
                </div>
                <div className="panel-inner p-1.5">
                  <Link
                    to="/profile"
                    onClick={() => setMenu(null)}
                    className="flex items-center gap-2.5 rounded-md px-3 py-2 text-xs text-mist transition hover:bg-white/5 hover:text-ice"
                  >
                    <User className="h-4 w-4" /> Hunter Profile
                  </Link>
                  <Link
                    to="/settings"
                    onClick={() => setMenu(null)}
                    className="flex items-center gap-2.5 rounded-md px-3 py-2 text-xs text-mist transition hover:bg-white/5 hover:text-ice"
                  >
                    <Settings className="h-4 w-4" /> Settings
                  </Link>
                  <button
                    type="button"
                    onClick={handleSignOut}
                    className="mt-1 flex w-full items-center gap-2.5 rounded-md border-t border-white/[0.06] px-3 py-2.5 text-xs text-red-300/80 transition hover:bg-red-500/10 hover:text-red-300"
                  >
                    <LogOut className="h-4 w-4" /> Disconnect Session
                  </button>
                </div>
                <div className="panel-inner flex items-center gap-1.5 border-t border-white/[0.06] px-4 py-2 text-[9px] uppercase tracking-[0.14em] text-mist/40">
                  <Zap className="h-3 w-3" /> FitBrine v1.0
                </div>
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </header>
  );
}
