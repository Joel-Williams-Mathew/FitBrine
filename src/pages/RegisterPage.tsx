import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  AlertTriangle,
  Check,
  Eye,
  EyeOff,
  HardDrive,
  Lock,
  Mail,
  MailCheck,
  ShieldCheck,
  Sparkles,
  User,
} from "lucide-react";
import { useHunter } from "@/context/HunterContext";
import { friendlyError, RepositoryError } from "@/data";
import { fieldErrors, registerSchema } from "@/domain/validation";
import { AuthLayout } from "@/components/layout/AuthLayout";
import { Button } from "@/components/ui/Button";
import { Field, Input } from "@/components/ui/Field";

export function RegisterPage() {
  const { signUp, authBusy, isLocal } = useHunter();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    username: "",
    email: "",
    password: "",
    confirmPassword: "",
    acceptedTerms: false,
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [pending, setPending] = useState(false);

  const update = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) => {
    setForm((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: "" }));
    setFormError(null);
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setFormError(null);
    const parsed = registerSchema.safeParse(form);
    if (!parsed.success) {
      setErrors(fieldErrors(parsed.error));
      return;
    }
    setErrors({});
    try {
      const result = await signUp({
        username: parsed.data.username,
        email: parsed.data.email,
        password: parsed.data.password,
      });
      if (result.session) {
        navigate("/dashboard", { replace: true });
      } else {
        setPending(true);
      }
    } catch (error) {
      if (error instanceof RepositoryError && error.fieldErrors) {
        setErrors(error.fieldErrors);
      }
      setFormError(friendlyError(error));
    }
  };

  if (pending) {
    return (
      <AuthLayout
        eyebrow="Registration Complete"
        title="Awakening recorded"
        description="A confirmation link is on its way. Verify your email to activate the Hunter channel."
        accent="#22C55E"
        footer={
          <p className="text-center text-[11.5px] text-mist">
            Already verified?{" "}
            <Link to="/login" className="font-medium text-cyan transition hover:text-cyan/80">
              Enter the System
            </Link>
          </p>
        }
      >
        <div className="rounded-xl border border-emerald-400/20 bg-emerald-400/[0.04] p-5 text-center">
          <div className="mx-auto grid h-12 w-12 place-items-center rounded-full border border-emerald-400/25 bg-emerald-400/[0.08] text-emerald-300">
            <MailCheck className="h-5 w-5" />
          </div>
          <p className="mt-4 font-display text-sm font-semibold text-ice">Check your inbox</p>
          <p className="mt-1.5 text-[11.5px] leading-relaxed text-mist">
            We sent a confirmation link to{" "}
            <span className="text-ice">{form.email.trim().toLowerCase()}</span>. Open it to verify
            your account, then return here to sign in.
          </p>
          <div className="mt-4 flex items-center justify-center gap-2 text-[9px] uppercase tracking-[0.12em] text-mist/40">
            <ShieldCheck className="h-3 w-3" /> Link expires automatically
          </div>
        </div>
        <Button
          variant="secondary"
          className="mt-4 w-full"
          onClick={() => navigate("/login")}
        >
          Back to sign in
        </Button>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      eyebrow="Hunter Registration"
      title="Request an awakening"
      description="Create your Hunter identity. Your first log begins the assessment; every subsequent record is recalculated against the full ladder."
      footer={
        <p className="text-center text-[11.5px] text-mist">
          Already awakened?{" "}
          <Link to="/login" className="font-medium text-cyan transition hover:text-cyan/80">
            Enter the System
          </Link>
        </p>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-3.5" noValidate>
        {formError ? (
          <div className="flex items-start gap-2.5 rounded-lg border border-red-400/25 bg-red-500/[0.07] px-3.5 py-3 text-[11.5px] leading-relaxed text-red-200">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{formError}</span>
          </div>
        ) : null}

        <Field
          label="Hunter name"
          htmlFor="username"
          error={errors.username}
          hint="3–20 characters. Letters, numbers and underscores."
        >
          <div className="relative">
            <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-mist/40" />
            <Input
              id="username"
              value={form.username}
              onChange={(event) => update("username", event.target.value)}
              placeholder="ShadowMonarch"
              className="pl-10"
              autoComplete="username"
              maxLength={20}
              aria-invalid={Boolean(errors.username)}
              required
            />
          </div>
        </Field>

        <Field label="Email address" htmlFor="email" error={errors.email}>
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-mist/40" />
            <Input
              id="email"
              type="email"
              value={form.email}
              onChange={(event) => update("email", event.target.value)}
              placeholder="hunter@example.com"
              className="pl-10"
              autoComplete="email"
              aria-invalid={Boolean(errors.email)}
              required
            />
          </div>
        </Field>

        <div className="grid gap-3.5 sm:grid-cols-2">
          <Field label="Password" htmlFor="password" error={errors.password}>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-mist/40" />
              <Input
                id="password"
                type={showPassword ? "text" : "password"}
                value={form.password}
                onChange={(event) => update("password", event.target.value)}
                placeholder="8+ characters"
                className="pl-10 pr-10"
                autoComplete="new-password"
                aria-invalid={Boolean(errors.password)}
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
          <Field label="Confirm password" htmlFor="confirmPassword" error={errors.confirmPassword}>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-mist/40" />
              <Input
                id="confirmPassword"
                type={showPassword ? "text" : "password"}
                value={form.confirmPassword}
                onChange={(event) => update("confirmPassword", event.target.value)}
                placeholder="Repeat password"
                className="pl-10"
                autoComplete="new-password"
                aria-invalid={Boolean(errors.confirmPassword)}
                required
              />
            </div>
          </Field>
        </div>

        <label className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-white/[0.06] bg-white/[0.02] px-3.5 py-3">
          <input
            type="checkbox"
            checked={form.acceptedTerms}
            onChange={(event) => update("acceptedTerms", event.target.checked)}
            className="mt-0.5 h-4 w-4 rounded border-white/20 bg-transparent accent-cyan"
            aria-invalid={Boolean(errors.acceptedTerms)}
          />
          <span className="text-[10.5px] leading-relaxed text-mist/70">
            I accept the <span className="text-ice">Hunter Code</span>: all training records are
            self-reported, rank is earned through honest logging, and achievements are permanent.
          </span>
        </label>
        {errors.acceptedTerms ? (
          <p className="-mt-2 text-[11px] text-red-300">{errors.acceptedTerms}</p>
        ) : null}

        <Button type="submit" size="lg" loading={authBusy} className="w-full">
          <Sparkles className="h-4 w-4" /> Begin Awakening
        </Button>

        <div className="flex items-center justify-center gap-2 text-[9px] uppercase tracking-[0.12em] text-mist/40">
          <Check className="h-3 w-3 text-emerald-400/70" /> Rank is earned, never purchased
        </div>

        {isLocal ? (
          <div className="flex items-start gap-2.5 rounded-lg border border-amber-400/20 bg-amber-400/[0.05] px-3.5 py-3 text-[10.5px] leading-relaxed text-amber-100/60">
            <HardDrive className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
            <span>
              <span className="font-medium text-amber-200">Local Hunter Mode.</span> This account is
              stored only in this browser. Export your archive regularly.
            </span>
          </div>
        ) : null}
      </form>
    </AuthLayout>
  );
}
