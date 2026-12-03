import { forwardRef, type ButtonHTMLAttributes } from "react";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

type ButtonVariant = "primary" | "secondary" | "ghost" | "outline" | "danger" | "gold";
type ButtonSize = "sm" | "md" | "lg" | "icon";

const VARIANTS: Record<ButtonVariant, string> = {
  primary:
    "bg-gradient-to-r from-[#38BDF8] to-[#2F9FE0] text-[#041019] shadow-[0_10px_30px_-12px_rgba(56,189,248,0.9)] hover:from-[#5CCBFB] hover:to-[#38BDF8] hover:shadow-[0_14px_38px_-12px_rgba(56,189,248,0.95)]",
  secondary:
    "border border-white/12 bg-white/[0.055] text-ice hover:border-white/20 hover:bg-white/[0.09]",
  ghost: "text-mist hover:bg-white/[0.055] hover:text-ice",
  outline:
    "border border-cyan/35 bg-cyan/[0.06] text-cyan hover:border-cyan/60 hover:bg-cyan/[0.1]",
  danger:
    "border border-red-400/30 bg-red-500/10 text-red-300 hover:border-red-400/50 hover:bg-red-500/15",
  gold:
    "border border-amber-300/40 bg-gradient-to-r from-amber-400/15 to-yellow-500/10 text-amber-200 hover:border-amber-300/60 hover:bg-amber-400/20",
};

const SIZES: Record<ButtonSize, string> = {
  sm: "h-8 gap-1.5 rounded-md px-3 text-[12px]",
  md: "h-10 gap-2 rounded-lg px-4 text-[13px]",
  lg: "h-12 gap-2.5 rounded-lg px-6 text-sm",
  icon: "h-9 w-9 rounded-lg",
};

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { className, variant = "primary", size = "md", loading, children, disabled, ...props },
  ref,
) {
  return (
    <button
      ref={ref}
      disabled={disabled || loading}
      className={cn(
        "focus-ring inline-flex select-none items-center justify-center font-semibold tracking-wide transition duration-200 disabled:cursor-not-allowed disabled:opacity-50",
        VARIANTS[variant],
        SIZES[size],
        className,
      )}
      {...props}
    >
      {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
      {children}
    </button>
  );
});
