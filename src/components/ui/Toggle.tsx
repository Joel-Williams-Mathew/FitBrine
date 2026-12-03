import { cn } from "@/lib/utils";

interface ToggleProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  disabled?: boolean;
  accent?: string;
}

export function Toggle({ checked, onChange, label, disabled, accent = "#38BDF8" }: ToggleProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        "focus-ring relative h-6 w-11 shrink-0 rounded-full border transition duration-200 disabled:opacity-50",
        checked ? "border-transparent" : "border-white/12 bg-white/[0.06]",
      )}
      style={
        checked
          ? {
              background: `linear-gradient(90deg, ${accent}cc, ${accent})`,
              boxShadow: `0 0 20px -6px ${accent}`,
            }
          : undefined
      }
    >
      <span
        className={cn(
          "absolute top-0.5 h-[18px] w-[18px] rounded-full bg-white shadow-md transition-transform duration-200",
          checked ? "translate-x-[21px]" : "translate-x-0.5",
        )}
      />
    </button>
  );
}
