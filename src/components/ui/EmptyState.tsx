import type { ComponentType, ReactNode } from "react";
import { cn } from "@/lib/utils";

interface EmptyStateProps {
  icon: ComponentType<{ className?: string; strokeWidth?: number }>;
  title: string;
  description: string;
  action?: ReactNode;
  className?: string;
  compact?: boolean;
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  className,
  compact = false,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center rounded-xl border border-dashed border-white/10 bg-white/[0.015] px-6 text-center",
        compact ? "py-8" : "py-14",
        className,
      )}
    >
      <div className="relative mb-4">
        <div className="absolute inset-0 rounded-full bg-cyan/20 blur-xl" />
        <div className="relative grid h-12 w-12 place-items-center rounded-full border border-cyan/20 bg-cyan/[0.07] text-cyan">
          <Icon className="h-5 w-5" strokeWidth={1.7} />
        </div>
      </div>
      <h3 className="font-display text-sm font-semibold tracking-wide text-ice">{title}</h3>
      <p className="mt-1.5 max-w-sm text-xs leading-relaxed text-mist">{description}</p>
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}
