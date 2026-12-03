import { useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  ArrowRight,
  HardDrive,
  Mail,
  MailCheck,
  Send,
  ShieldCheck,
} from "lucide-react";
import { useHunter } from "@/context/HunterContext";
import { friendlyError } from "@/data";
import { forgotPasswordSchema } from "@/domain/validation";
import { AuthLayout } from "@/components/layout/AuthLayout";
import { Button } from "@/components/ui/Button";
import { Field, Input } from "@/components/ui/Field";

export function ForgotPasswordPage() {
  const { requestPasswordReset, isLocal } = useHunter();
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [demoUrl, setDemoUrl] = useState<string | null>(null);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    const parsed = forgotPasswordSchema.safeParse({ email });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Enter a valid email address.");
      return;
    }
    setSending(true);
    try {
      const result = await requestPasswordReset(parsed.data.email);
      setDemoUrl(result.demoUrl ?? null);
      setSent(true);
    } catch (cause) {
      setError(friendlyError(cause));
    } finally {
      setSending(false);
    }
  };

  if (sent) {
    return (
      <AuthLayout
        eyebrow="Recovery Channel"
        title="Recovery link issued"
        description="If a Hunter record exists for that address, recovery instructions have been generated."
        accent="#22C55E"
        footer={
          <p className="text-center text-[11.5px] text-mist">
            Remembered your credentials?{" "}
            <Link to="/login" className="font-medium text-cyan transition hover:text-cyan/80">
              Return to sign in
            </Link>
          </p>
        }
      >
        <div className="rounded-xl border border-emerald-400/20 bg-emerald-400/[0.04] p-5 text-center">
          <div className="mx-auto grid h-12 w-12 place-items-center rounded-full border border-emerald-400/25 bg-emerald-400/[0.08] text-emerald-300">
            <MailCheck className="h-5 w-5" />
          </div>
          <p className="mt-4 font-display text-sm font-semibold text-ice">Check your channel</p>
          <p className="mt-1.5 text-[11.5px] leading-relaxed text-mist">
            We sent recovery instructions to{" "}
            <span className="text-ice">{email.trim().toLowerCase()}</span>. The link expires
            automatically. Check your spam folder if it has not arrived within a few minutes.
          </p>
        </div>

        {demoUrl ? (
          <div className="mt-3 rounded-lg border border-amber-400/20 bg-amber-400/[0.05] p-3.5">
            <p className="flex items-center gap-1.5 text-[9px] font-semibold uppercase tracking-[0.12em] text-amber-200">
              <HardDrive className="h-3 w-3" /> Local Hunter Mode
            </p>
            <p className="mt-1.5 text-[10.5px] leading-relaxed text-amber-100/60">
              Email delivery is unavailable without Supabase. Use this one-time recovery link
              instead.
            </p>
            <Link
              to={demoUrl.replace(window.location.origin, "")}
              className="focus-ring mt-2.5 inline-flex items-center gap-1.5 rounded-md border border-amber-300/30 bg-amber-400/10 px-2.5 py-1.5 text-[10px] font-medium uppercase tracking-[0.1em] text-amber-200 transition hover:bg-amber-400/15"
            >
              Open recovery link <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
        ) : null}

        <div className="mt-4 flex items-center justify-center gap-2 text-[9px] uppercase tracking-[0.12em] text-mist/40">
          <ShieldCheck className="h-3 w-3" /> Requests are private and neutral
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      eyebrow="Access Recovery"
      title="Recover your access"
      description="Provide the email tied to your Hunter record. The System will issue a single-use recovery link."
      footer={
        <p className="text-center text-[11.5px] text-mist">
          Remembered it?{" "}
          <Link to="/login" className="font-medium text-cyan transition hover:text-cyan/80">
            Return to sign in
          </Link>
        </p>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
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

        <Button type="submit" size="lg" loading={sending} className="w-full">
          <Send className="h-4 w-4" /> Issue recovery link
        </Button>

        <div className="flex items-center justify-center gap-2 text-[9px] uppercase tracking-[0.12em] text-mist/40">
          <ShieldCheck className="h-3 w-3" /> No account existence is revealed
        </div>

        {isLocal ? (
          <div className="flex items-start gap-2.5 rounded-lg border border-amber-400/20 bg-amber-400/[0.05] px-3.5 py-3 text-[10.5px] leading-relaxed text-amber-100/60">
            <HardDrive className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
            <span>
              <span className="font-medium text-amber-200">Local Hunter Mode.</span> Recovery links
              are generated directly in this browser instead of being emailed.
            </span>
          </div>
        ) : null}
      </form>
    </AuthLayout>
  );
}
