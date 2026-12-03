import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertTriangle,
  CheckCircle2,
  Crown,
  Flame,
  Info,
  Sparkles,
  X,
} from "lucide-react";
import { uid } from "@/lib/utils";

export type ToastKind = "success" | "error" | "system" | "achievement" | "rank" | "streak";

export interface ToastOptions {
  kind?: ToastKind;
  title: string;
  message?: string;
  duration?: number;
  accent?: string;
}

interface ToastItem extends Required<Pick<ToastOptions, "kind" | "title" | "duration">> {
  id: string;
  message?: string;
  accent?: string;
}

interface ToastContextValue {
  toast: (options: ToastOptions) => string;
  dismiss: (id: string) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

const KIND_META: Record<
  ToastKind,
  { icon: typeof Sparkles; accent: string; label: string }
> = {
  success: { icon: CheckCircle2, accent: "#38BDF8", label: "SYSTEM" },
  error: { icon: AlertTriangle, accent: "#F87171", label: "WARNING" },
  system: { icon: Info, accent: "#8491A5", label: "SYSTEM" },
  achievement: { icon: Sparkles, accent: "#7C3AED", label: "ACHIEVEMENT" },
  rank: { icon: Crown, accent: "#EAB308", label: "RANK" },
  streak: { icon: Flame, accent: "#F97316", label: "STREAK" },
};

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const timers = useRef(new Map<string, number>());

  const dismiss = useCallback((id: string) => {
    setItems((current) => current.filter((item) => item.id !== id));
    const timer = timers.current.get(id);
    if (timer) {
      window.clearTimeout(timer);
      timers.current.delete(id);
    }
  }, []);

  const toast = useCallback(
    (options: ToastOptions) => {
      const id = uid("toast");
      const item: ToastItem = {
        id,
        kind: options.kind ?? "system",
        title: options.title,
        message: options.message,
        duration: options.duration ?? (options.kind === "achievement" ? 7500 : 5000),
        accent: options.accent,
      };
      setItems((current) => [...current.slice(-3), item]);
      const timer = window.setTimeout(() => dismiss(id), item.duration);
      timers.current.set(id, timer);
      return id;
    },
    [dismiss],
  );

  useEffect(() => {
    const map = timers.current;
    return () => {
      map.forEach((timer) => window.clearTimeout(timer));
      map.clear();
    };
  }, []);

  const value = useMemo(() => ({ toast, dismiss }), [toast, dismiss]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        className="pointer-events-none fixed inset-x-3 bottom-24 z-[130] flex flex-col gap-2.5 sm:inset-x-auto sm:bottom-6 sm:right-6 sm:w-[380px]"
        aria-live="polite"
        aria-atomic="false"
      >
        <AnimatePresence initial={false}>
          {items.map((item) => (
            <ToastCard key={item.id} item={item} onDismiss={() => dismiss(item.id)} />
          ))}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
}

function ToastCard({ item, onDismiss }: { item: ToastItem; onDismiss: () => void }) {
  const meta = KIND_META[item.kind];
  const Icon = meta.icon;
  const accent = item.accent ?? meta.accent;

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 18, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, x: 30, scale: 0.97 }}
      transition={{ type: "spring", stiffness: 380, damping: 30 }}
      className="pointer-events-auto relative overflow-hidden rounded-xl border bg-[#0B111D]/95 p-3.5 shadow-[0_24px_60px_-20px_rgba(0,0,0,0.95)] backdrop-blur-xl"
      style={{ borderColor: `${accent}55` }}
    >
      <div
        className="pointer-events-none absolute inset-0 opacity-40"
        style={{
          background: `radial-gradient(120% 100% at 0% 0%, ${accent}22, transparent 62%)`,
        }}
      />
      <div className="relative flex gap-3">
        <div
          className="grid h-10 w-10 shrink-0 place-items-center rounded-lg border"
          style={{
            borderColor: `${accent}44`,
            background: `${accent}14`,
            color: accent,
            boxShadow: `0 0 20px -8px ${accent}`,
          }}
        >
          <Icon className="h-[19px] w-[19px]" strokeWidth={1.8} />
        </div>
        <div className="min-w-0 flex-1 pt-0.5">
          <p
            className="font-display text-[9px] font-semibold uppercase tracking-[0.24em]"
            style={{ color: accent }}
          >
            {meta.label}
          </p>
          <p className="mt-1 text-[13px] font-semibold leading-snug text-ice">{item.title}</p>
          {item.message ? (
            <p className="mt-1 text-xs leading-relaxed text-mist">{item.message}</p>
          ) : null}
        </div>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss notification"
          className="relative -mr-1 -mt-1 grid h-7 w-7 shrink-0 place-items-center rounded-md text-mist/60 transition hover:bg-white/5 hover:text-ice"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
      <motion.div
        initial={{ scaleX: 1 }}
        animate={{ scaleX: 0 }}
        transition={{ duration: item.duration / 1000, ease: "linear" }}
        className="absolute bottom-0 left-0 h-px w-full origin-left"
        style={{ background: accent, opacity: 0.5 }}
      />
    </motion.div>
  );
}

export function useToast(): ToastContextValue {
  const context = useContext(ToastContext);
  if (!context) throw new Error("useToast must be used inside ToastProvider");
  return context;
}

export function toastAccent(kind: ToastKind): string {
  return KIND_META[kind].accent;
}
