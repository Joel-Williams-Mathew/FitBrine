import { Link } from "react-router-dom";
import { ChevronRight, Radio, Sparkles, Trophy } from "lucide-react";
import type { AppNotification } from "@/domain/types";
import { cn } from "@/lib/utils";

interface SystemFeedProps {
  notifications: AppNotification[];
  className?: string;
}

export function SystemFeed({ notifications, className }: SystemFeedProps) {
  return (
    <div className={cn("panel p-4 sm:p-5", className)}>
      <div className="panel-inner flex h-full flex-col">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="eyebrow">System Feed</p>
            <p className="mt-1 text-[11px] text-mist">Recorded transmissions</p>
          </div>
          <Link
            to="/achievements"
            className="focus-ring inline-flex items-center gap-1 rounded-md px-1 py-0.5 text-[10px] font-medium uppercase tracking-[0.1em] text-mist transition hover:text-cyan"
          >
            Archive <ChevronRight className="h-3 w-3" />
          </Link>
        </div>

        {notifications.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center py-8 text-center">
            <Radio className="h-5 w-5 text-mist/30" />
            <p className="mt-2 text-[11px] text-mist/60">No transmissions recorded.</p>
            <p className="mt-1 text-[10px] text-mist/40">Promotions and achievements appear here.</p>
          </div>
        ) : (
          <div className="mt-3 flex-1 space-y-1">
            {notifications.slice(0, 4).map((item) => {
              const isRank = item.kind === "rank";
              const Icon = isRank ? Trophy : Sparkles;
              const color = isRank ? "#EAB308" : "#7C3AED";
              return (
                <Link
                  key={item.id}
                  to={item.href ?? "/dashboard"}
                  className="group flex items-center gap-3 rounded-lg px-1 py-2 transition hover:bg-white/[0.025]"
                >
                  <span
                    className="grid h-7 w-7 shrink-0 place-items-center rounded-md border"
                    style={{
                      borderColor: `${color}30`,
                      background: `${color}0d`,
                      color,
                    }}
                  >
                    <Icon className="h-3.5 w-3.5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[11px] font-medium text-ice">{item.title}</p>
                    <p className="truncate text-[10px] text-mist/60">{item.message}</p>
                  </div>
                  <span className="shrink-0 text-[9px] uppercase tracking-[0.1em] text-mist/35">
                    {new Date(item.createdAt).toLocaleDateString("en-US", {
                      month: "short",
                      day: "numeric",
                    })}
                  </span>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
