import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  AlertTriangle,
  ArrowRight,
  Eye,
  EyeOff,
  HardDrive,
  Lock,
  Mail,
  ShieldCheck,
} from "lucide-react";
import { useHunter } from "@/context/HunterContext";
import { friendlyError } from "@/data";
import { loginSchema } from "@/domain/validation";
import { AuthLayout } from "@/components/layout/AuthLayout";
import { Button } from "@/components/ui/Button";
import { Field, Input } from "@/components/ui/Field";

export function LoginPage() {
  const { signIn, authBusy, isLocal } = useHunter();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const state = location.state as { from?: string } | null;
  const destination = state?.from && state.from !== "/login" ? state.from : "/dashboard";
  const confirmed = new URLSearchParams(location.search).get("confirmed") === "1";

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    const parsed = loginSchema.safeParse({ email, password });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Enter a valid email and password.");
      return;
    }
    try {
      await signIn(parsed.data.email, parsed.data.password);
      navigate(destination, { replace: true });
    } catch (cause) {
      setError(friendlyError(cause));
    }
  };

  return (
    <AuthLayout
      eyebrow="Hunter Authentication"
      title="Enter the System"
      description="Present your credentials to resume your assessment. The System will reconstruct your rank, streaks and archive on connection."
      footer={
        <p className="text-center text-[11.5px] text-mist">
          No Hunter record yet?{" "}
          <Link
            to="/register"
            className="font-medium text-cyan transition hover:text-cyan/80"
          >
            Request an awakening
          </Link>
        </p>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        {confirmed ? (
          <div className="flex items-start gap-2.5 rounded-lg border border-emerald-400/25 bg-emerald-400/[0.06] px-3.5 py-3 text-[11.5px] leading-relaxed text-emerald-100/80">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300" />
            Email confirmed. Sign in to begin your first assessment.
          </div>
        ) : null}

        {error ? (
          <div className="flex items-start gap-2.5 rounded-lg border border-red-400/25 bg-red-500/[0.07] px-3.5 py-3 text-[11.5px] leading-relaxed text-red-200">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        ) : null}

        <Field label="Email address" htmlFor="email">
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-mist/40" />
            <Input
              id="email"
              type="email"
              value={email}
              onChange={(event) => {
                setEmail(event.target.value);
                setError(null);
              }}
              placeholder="hunter@example.com"
              className="pl-10"
              autoComplete="email"
              required
            />
          </div>
        </Field>

        <Field label="Password" htmlFor="password">
          <div className="relative">
            <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-mist/40" />
            <Input
              id="password"
              type={showPassword ? "text" : "password"}
              value={password}
              onChange={(event) => {
                setPassword(event.target.value);
                setError(null);
              }}
              placeholder="••••••••"
              className="pl-10 pr-11"
              autoComplete="current-password"
              required
            />
            <button
              type="button"
              onClick={() => setShowPassword((value) => !value)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              className="focus-ring absolute right-2 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-md text-mist/50 transition hover:text-ice"
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </Field>

        <div className="flex items-center justify-between gap-3">
          <span className="flex items-center gap-1.5 text-[9.5px] uppercase tracking-[0.1em] text-mist/40">
            <ShieldCheck className="h-3 w-3" /> Session secured
          </span>
          <Link
            to="/forgot-password"
            className="text-[10.5px] font-medium text-cyan/80 transition hover:text-cyan"
          >
            Recover access
          </Link>
        </div>

        <Button type="submit" size="lg" loading={authBusy} className="w-full">
          Enter the System <ArrowRight className="h-4 w-4" />
        </Button>

        {isLocal ? (
          <div className="flex items-start gap-2.5 rounded-lg border border-amber-400/20 bg-amber-400/[0.05] px-3.5 py-3 text-[10.5px] leading-relaxed text-amber-100/60">
            <HardDrive className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
            <span>
              <span className="font-medium text-amber-200">Local Hunter Mode.</span> Accounts persist
              only in this browser. Data is never transmitted to a server.
            </span>
          </div>
        ) : null}
      </form>
    </AuthLayout>
  );
}
