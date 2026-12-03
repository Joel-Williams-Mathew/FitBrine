import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
  AlertTriangle,
  ArrowRight,
  Check,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { useHunter } from "@/context/HunterContext";
import { friendlyError } from "@/data";
import { fieldErrors, resetPasswordSchema } from "@/domain/validation";
import { AuthLayout } from "@/components/layout/AuthLayout";
import { Button } from "@/components/ui/Button";
import { Field, Input } from "@/components/ui/Field";

export function ResetPasswordPage() {
  const { resetPassword, authBusy, isLocal } = useHunter();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const token = searchParams.get("token");
  const [form, setForm] = useState({ password: "", confirmPassword: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [done, setDone] = useState(false);

  const invalidLink = isLocal && !token;

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setFormError(null);
    const parsed = resetPasswordSchema.safeParse(form);
    if (!parsed.success) {
      setErrors(fieldErrors(parsed.error));
      return;
    }
    setErrors({});
    try {
      await resetPassword(token, parsed.data.password);
      setDone(true);
    } catch (error) {
      setFormError(friendlyError(error));
    }
  };

  if (invalidLink) {
    return (
      <AuthLayout
        eyebrow="Recovery Channel"
        title="Recovery link invalid"
        description="This link is missing or malformed. Request a fresh recovery link to continue."
        accent="#F87171"
        footer={
          <p className="text-center text-[11.5px] text-mist">
            <Link to="/login" className="font-medium text-cyan transition hover:text-cyan/80">
              Return to sign in
            </Link>
          </p>
        }
      >
        <div className="rounded-xl border border-red-400/20 bg-red-500/[0.05] p-5 text-center">
          <div className="mx-auto grid h-12 w-12 place-items-center rounded-full border border-red-400/25 bg-red-500/[0.08] text-red-300">
            <AlertTriangle className="h-5 w-5" />
          </div>
          <p className="mt-4 font-display text-sm font-semibold text-ice">Link could not be read</p>
          <p className="mt-1.5 text-[11.5px] leading-relaxed text-mist">
            Recovery links expire after 30 minutes and can only be used once. Request a new link and
            open it directly from this browser.
          </p>
        </div>
        <Button className="mt-4 w-full" onClick={() => navigate("/forgot-password")}>
          <KeyRound className="h-4 w-4" /> Request new link
        </Button>
      </AuthLayout>
    );
  }

  if (done) {
    return (
      <AuthLayout
        eyebrow="Credential Updated"
        title="Access restored"
        description="Your Hunter credentials have been rewritten. Existing sessions were disconnected for safety."
        accent="#22C55E"
        footer={
          <p className="text-center text-[11.5px] text-mist">
            Ready to continue?{" "}
            <Link to="/login" className="font-medium text-cyan transition hover:text-cyan/80">
              Enter the System
            </Link>
          </p>
        }
      >
        <div className="rounded-xl border border-emerald-400/20 bg-emerald-400/[0.04] p-5 text-center">
          <div className="mx-auto grid h-12 w-12 place-items-center rounded-full border border-emerald-400/25 bg-emerald-400/[0.08] text-emerald-300">
            <Check className="h-5 w-5" />
          </div>
          <p className="mt-4 font-display text-sm font-semibold text-ice">Password recovered</p>
          <p className="mt-1.5 text-[11.5px] leading-relaxed text-mist">
            Sign in with your new password to resume the assessment. Your workouts, rank and archive
            are untouched.
          </p>
        </div>
        <Button className="mt-4 w-full" size="lg" onClick={() => navigate("/login", { replace: true })}>
          Proceed to sign in <ArrowRight className="h-4 w-4" />
        </Button>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      eyebrow="Credential Reset"
      title="Rewrite your access"
      description="Choose a new password for this Hunter record. All other sessions will be disconnected."
      footer={
        <p className="text-center text-[11.5px] text-mist">
          Link expired?{" "}
          <Link to="/forgot-password" className="font-medium text-cyan transition hover:text-cyan/80">
            Request a new one
          </Link>
        </p>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <div className="flex items-center gap-2 rounded-lg border border-cyan/15 bg-cyan/[0.04] px-3.5 py-2.5 text-[10px] uppercase tracking-[0.11em] text-cyan/75">
          <ShieldCheck className="h-3.5 w-3.5" /> Recovery link verified
        </div>

        {formError ? (
          <div className="flex items-start gap-2.5 rounded-lg border border-red-400/25 bg-red-500/[0.07] px-3.5 py-3 text-[11.5px] leading-relaxed text-red-200">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{formError}</span>
          </div>
        ) : null}

        <Field label="New password" htmlFor="password" error={errors.password}>
          <div className="relative">
            <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-mist/40" />
            <Input
              id="password"
              type={showPassword ? "text" : "password"}
              value={form.password}
              onChange={(event) => {
                setForm((current) => ({ ...current, password: event.target.value }));
                setErrors((current) => ({ ...current, password: "" }));
              }}
              placeholder="Minimum 8 characters"
              className="pl-10 pr-11"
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

        <Field label="Confirm new password" htmlFor="confirmPassword" error={errors.confirmPassword}>
          <div className="relative">
            <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-mist/40" />
            <Input
              id="confirmPassword"
              type={showPassword ? "text" : "password"}
              value={form.confirmPassword}
              onChange={(event) => {
                setForm((current) => ({ ...current, confirmPassword: event.target.value }));
                setErrors((current) => ({ ...current, confirmPassword: "" }));
              }}
              placeholder="Repeat new password"
              className="pl-10"
              autoComplete="new-password"
              aria-invalid={Boolean(errors.confirmPassword)}
              required
            />
          </div>
        </Field>

        <Button type="submit" size="lg" loading={authBusy} className="w-full">
          <Sparkles className="h-4 w-4" /> Rewrite credentials
        </Button>

        <div className="flex items-center justify-center gap-2 text-[9px] uppercase tracking-[0.12em] text-mist/40">
          <ShieldCheck className="h-3 w-3" /> Sessions are invalidated after reset
        </div>
      </form>
    </AuthLayout>
  );
}
