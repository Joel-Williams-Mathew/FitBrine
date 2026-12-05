import { CloudOff, RefreshCw, WifiOff } from "lucide-react";
import { useHunter } from "@/context/HunterContext";
import { cn } from "@/lib/utils";

/**
 * Honest connectivity state. When the connection is gone the app says so, and
 * when records are queued locally it shows exactly how many are waiting.
 */
export function OfflineBanner() {
  const { isOnline, pendingSyncCount, syncing, syncNow, isLocal } = useHunter();

  if (isOnline && pendingSyncCount === 0) return null;

  const offline = !isOnline;
  const Icon = offline ? WifiOff : CloudOff;

  return (
    <div
      className={cn(
        "border-b px-4 py-2 sm:px-6 lg:px-8",
        offline
          ? "border-amber-400/20 bg-amber-400/[0.06]"
          : "border-cyan/20 bg-cyan/[0.05]",
      )}
      role="status"
      aria-live="polite"
    >
      <div className="mx-auto flex max-w-[1500px] flex-wrap items-center gap-x-2.5 gap-y-1.5">
        <Icon
          className={cn("h-3.5 w-3.5 shrink-0", offline ? "text-amber-300" : "text-cyan")}
          strokeWidth={1.9}
        />
        <p className={cn("text-[11px] leading-relaxed", offline ? "text-amber-100/85" : "text-ice/85")}>
          {offline
            ? isLocal
              ? "You are offline. Local Hunter Mode keeps saving on this device."
              : "You are offline. New workouts save on this device and sync when you reconnect."
            : `${pendingSyncCount} offline workout${pendingSyncCount === 1 ? "" : "s"} waiting to sync.`}
        </p>

        <div className="ml-auto flex items-center gap-2">
          {pendingSyncCount > 0 ? (
            <span
              className={cn(
                "rounded-full border px-2 py-0.5 text-[9px] font-semibold uppercase tracking-[0.12em]",
                offline
                  ? "border-amber-400/25 bg-amber-400/[0.07] text-amber-200"
                  : "border-cyan/25 bg-cyan/[0.07] text-cyan",
              )}
            >
              {pendingSyncCount} queued
            </span>
          ) : null}
          {isOnline && pendingSyncCount > 0 ? (
            <button
              type="button"
              onClick={() => void syncNow()}
              disabled={syncing}
              className="focus-ring inline-flex items-center gap-1.5 rounded-md border border-cyan/25 bg-cyan/10 px-2.5 py-1 text-[10px] font-semibold text-cyan transition hover:bg-cyan/15 disabled:opacity-50"
            >
              <RefreshCw className={cn("h-3 w-3", syncing && "animate-spin")} />
              {syncing ? "Syncing" : "Sync now"}
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
}
