import { NavLink } from "react-router-dom";
import {
  BarChart3,
  Dumbbell,
  Gauge,
  LayoutDashboard,
  Trophy,
  User,
} from "lucide-react";
import { cn } from "@/lib/utils";

const ITEMS = [
  { to: "/dashboard", label: "Home", icon: LayoutDashboard },
  { to: "/workouts", label: "Log", icon: Dumbbell },
  { to: "/rank", label: "Rank", icon: Gauge },
  { to: "/stats", label: "Stats", icon: BarChart3 },
  { to: "/achievements", label: "Awards", icon: Trophy },
  { to: "/profile", label: "Profile", icon: User },
];

export function MobileNav() {
  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-50 border-t border-white/[0.08] bg-[#060910]/95 backdrop-blur-2xl lg:hidden"
      aria-label="Mobile navigation"
    >
      <div className="safe-bottom mx-auto grid max-w-lg grid-cols-6">
        {ITEMS.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            className={({ isActive }) =>
              cn(
                "relative flex flex-col items-center gap-1 py-2.5 text-[9px] font-medium uppercase tracking-[0.1em] transition",
                isActive ? "text-cyan" : "text-mist/65 hover:text-ice",
              )
            }
          >
            {({ isActive }) => (
              <>
                {isActive ? (
                  <span className="absolute top-0 h-px w-8 bg-cyan shadow-[0_0_10px_1px_rgba(56,189,248,0.8)]" />
                ) : null}
                <item.icon className="h-[18px] w-[18px]" strokeWidth={isActive ? 2 : 1.7} />
                {item.label}
              </>
            )}
          </NavLink>
        ))}
      </div>
    </nav>
  );
}
