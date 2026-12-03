import { useEffect, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  eyebrow?: string;
  children: ReactNode;
  footer?: ReactNode;
  size?: "sm" | "md" | "lg" | "xl";
  accent?: string;
}

const SIZES = {
  sm: "max-w-md",
  md: "max-w-xl",
  lg: "max-w-3xl",
  xl: "max-w-5xl",
};

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  eyebrow = "SYSTEM INTERFACE",
  children,
  footer,
  size = "md",
  accent = "#38BDF8",
}: ModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKeyDown);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [open, onClose]);

  return createPortal(
    <AnimatePresence>
      {open ? (
        <motion.div
          className="fixed inset-0 z-[120] flex items-end justify-center p-0 sm:items-center sm:p-6"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
        >
          <div
            className="absolute inset-0 bg-[#03060C]/80 backdrop-blur-md"
            onClick={onClose}
            aria-hidden
          />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="modal-title"
            initial={{ opacity: 0, y: 28, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 18, scale: 0.985 }}
            transition={{ type: "spring", stiffness: 320, damping: 32 }}
            className={cn(
              "panel relative z-10 flex max-h-[92vh] w-full flex-col overflow-hidden rounded-b-none sm:rounded-2xl",
              SIZES[size],
            )}
            style={{ borderColor: `${accent}33` }}
          >
            <div
              className="pointer-events-none absolute inset-x-0 top-0 h-28 opacity-40"
              style={{
                background: `radial-gradient(70% 120% at 50% 0%, ${accent}2b, transparent 70%)`,
              }}
            />
            <header className="panel-inner flex items-start justify-between gap-4 border-b border-white/[0.07] px-5 py-4 sm:px-6 sm:py-5">
              <div className="min-w-0">
                <p className="eyebrow" style={{ color: accent }}>
                  {eyebrow}
                </p>
                <h2 id="modal-title" className="mt-1.5 font-display text-base font-semibold tracking-wide text-ice sm:text-lg">
                  {title}
                </h2>
                {subtitle ? <p className="mt-1 text-xs leading-relaxed text-mist">{subtitle}</p> : null}
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close dialog"
                className="focus-ring grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-white/10 text-mist transition hover:border-white/20 hover:text-ice"
              >
                <X className="h-4 w-4" />
              </button>
            </header>
            <div className="panel-inner min-h-0 flex-1 overflow-y-auto px-5 py-5 sm:px-6">{children}</div>
            {footer ? (
              <footer className="panel-inner border-t border-white/[0.07] bg-black/20 px-5 py-4 sm:px-6">
                {footer}
              </footer>
            ) : null}
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>,
    document.body,
  );
}
