import { useEffect, useState } from "react";
import { Download, Share, Smartphone, X } from "lucide-react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

const DISMISS_KEY = "fitbrine.pwa.install.dismissed.v1";
const PROMPT_READY_EVENT = "fitbrine:pwa-prompt-ready";

/**
 * Capture the event at module load so it is not missed while auth bootstraps.
 * The browser only fires it once per page load.
 */
let capturedInstallPrompt: BeforeInstallPromptEvent | null = null;
if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    capturedInstallPrompt = event as BeforeInstallPromptEvent;
    window.dispatchEvent(new Event(PROMPT_READY_EVENT));
  });
}

function isStandalone(): boolean {
  if (typeof window === "undefined") return false;
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (window.navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

function isIos(): boolean {
  if (typeof navigator === "undefined") return false;
  return /iphone|ipad|ipod/i.test(navigator.userAgent);
}

function wasDismissed(): boolean {
  try {
    return localStorage.getItem(DISMISS_KEY) === "1";
  } catch {
    return false;
  }
}

/**
 * Install prompt. Chromium fires beforeinstallprompt; iOS has no such event, so
 * we show the Share → Add to Home Screen instruction instead.
 */
export function PwaInstallPrompt() {
  const [promptEvent, setPromptEvent] = useState<BeforeInstallPromptEvent | null>(null);
  const [visible, setVisible] = useState(false);
  const [installing, setInstalling] = useState(false);
  const [iosHint, setIosHint] = useState(false);

  useEffect(() => {
    if (isStandalone() || wasDismissed()) return;

    const adopt = (event: BeforeInstallPromptEvent) => {
      setPromptEvent(event);
      setVisible(true);
    };

    if (capturedInstallPrompt) adopt(capturedInstallPrompt);

    const onPromptReady = () => {
      if (capturedInstallPrompt) adopt(capturedInstallPrompt);
    };

    const onInstalled = () => {
      capturedInstallPrompt = null;
      setVisible(false);
      setPromptEvent(null);
    };

    window.addEventListener(PROMPT_READY_EVENT, onPromptReady);
    window.addEventListener("appinstalled", onInstalled);

    // iOS never fires the event, so surface the manual path once.
    if (isIos()) {
      setIosHint(true);
      setVisible(true);
    }

    return () => {
      window.removeEventListener(PROMPT_READY_EVENT, onPromptReady);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  const dismiss = () => {
    capturedInstallPrompt = null;
    setVisible(false);
    try {
      localStorage.setItem(DISMISS_KEY, "1");
    } catch {
      /* Ignore unavailable storage. */
    }
  };

  const install = async () => {
    if (!promptEvent) return;
    setInstalling(true);
    try {
      await promptEvent.prompt();
      const choice = await promptEvent.userChoice;
      if (choice.outcome === "accepted") {
        capturedInstallPrompt = null;
        setVisible(false);
      } else {
        dismiss();
      }
    } finally {
      setInstalling(false);
      setPromptEvent(null);
    }
  };

  if (!visible || (!promptEvent && !iosHint)) return null;

  return (
    <div className="fixed bottom-24 left-4 z-[60] w-[calc(100vw-2rem)] max-w-[340px] sm:left-6 lg:bottom-6 lg:left-[272px]">
      <div className="panel overflow-hidden p-3.5 shadow-[0_28px_70px_-24px_rgba(0,0,0,0.95)]">
        <div className="panel-inner">
          <div className="flex items-start gap-3">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-cyan/25 bg-cyan/10 text-cyan">
              <Smartphone className="h-4 w-4" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-display text-[10px] font-semibold uppercase tracking-[0.18em] text-cyan">
                Install FITBRINE
              </p>
              <p className="mt-1 text-[11px] leading-relaxed text-mist">
                {promptEvent
                  ? "Add the app to your home screen for full-screen training and offline logging."
                  : "In Safari, tap Share, then “Add to Home Screen” to install FITBRINE."}
              </p>
            </div>
            <button
              type="button"
              onClick={dismiss}
              aria-label="Dismiss install prompt"
              className="focus-ring -mr-1 -mt-1 grid h-7 w-7 shrink-0 place-items-center rounded-md text-mist/60 transition hover:bg-white/5 hover:text-ice"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="mt-3 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={dismiss}
              className="focus-ring rounded-md px-2.5 py-1.5 text-[10px] font-semibold text-mist/70 transition hover:text-ice"
            >
              Not now
            </button>
            {promptEvent ? (
              <button
                type="button"
                onClick={() => void install()}
                disabled={installing}
                className="focus-ring inline-flex items-center gap-1.5 rounded-md border border-cyan/30 bg-cyan/12 px-3 py-1.5 text-[10px] font-semibold text-cyan transition hover:bg-cyan/18 disabled:opacity-50"
              >
                <Download className="h-3 w-3" />
                {installing ? "Installing" : "Install"}
              </button>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-md border border-white/10 bg-white/[0.03] px-2.5 py-1.5 text-[10px] text-mist/70">
                <Share className="h-3 w-3" /> Share menu
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
