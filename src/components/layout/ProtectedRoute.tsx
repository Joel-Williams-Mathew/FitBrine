import { Navigate, Outlet, useLocation, useNavigate } from "react-router-dom";
import { AlertTriangle, RotateCcw, LogOut } from "lucide-react";
import { useHunter } from "@/context/HunterContext";
import { Logo } from "@/components/brand/Logo";
import { Button } from "@/components/ui/Button";

export function FullScreenLoader({ label = "Synchronising Hunter record" }: { label?: string }) {
  return (
    <div className="grid min-h-screen place-items-center px-6">
      <div className="flex flex-col items-center text-center">
        <Logo />
        <div className="relative mt-9 h-16 w-16">
          <div className="absolute inset-0 rounded-full border border-cyan/15" />
          <div className="absolute inset-0 animate-spin rounded-full border border-transparent border-t-cyan/90" />
          <div className="absolute inset-2 rounded-full border border-dashed border-violet/30 motion-safe:animate-spin-slow" />
          <div className="absolute inset-0 grid place-items-center">
            <span className="h-1.5 w-1.5 rounded-full bg-cyan shadow-[0_0_12px_3px_rgba(56,189,248,0.55)]" />
          </div>
        </div>
        <p className="mt-5 font-display text-[10px] uppercase tracking-[0.3em] text-mist">{label}</p>
        <p className="mt-2 text-[10px] uppercase tracking-[0.18em] text-mist/40">Awaken · Train · Ascend</p>
      </div>
    </div>
  );
}

export function ProtectedRoute() {
  const { session, snapshot, loading, loadError, refresh, signOut } = useHunter();
  const location = useLocation();
  const navigate = useNavigate();

  if (loading) return <FullScreenLoader />;
  if (!session) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (loadError && !snapshot) {
    return (
      <div className="grid min-h-screen place-items-center px-6">
        <div className="panel w-full max-w-md p-6 text-center">
          <div className="panel-inner">
            <div className="mx-auto grid h-12 w-12 place-items-center rounded-xl border border-red-400/25 bg-red-500/10 text-red-300">
              <AlertTriangle className="h-5 w-5" />
            </div>
            <p className="eyebrow mt-5 text-red-300">System Error</p>
            <h1 className="mt-2 font-display text-lg text-ice">Hunter record unavailable</h1>
            <p className="mt-2 text-xs leading-relaxed text-mist">{loadError}</p>
            <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-center">
              <Button
                onClick={() => {
                  void refresh().catch(() => undefined);
                }}
              >
                <RotateCcw className="h-4 w-4" /> Retry
              </Button>
              <Button
                variant="secondary"
                onClick={() => {
                  void signOut().finally(() => navigate("/login", { replace: true }));
                }}
              >
                <LogOut className="h-4 w-4" /> Sign out
              </Button>
            </div>
          </div>
        </div>
      </div>
    );
  }
  if (!snapshot) return <FullScreenLoader />;
  return <Outlet />;
}

export function GuestRoute() {
  const { session, snapshot, loading } = useHunter();
  if (loading) return <FullScreenLoader label="Connecting to the System" />;
  if (session && snapshot) return <Navigate to="/dashboard" replace />;
  return <Outlet />;
}
