import { useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Bell,
  Check,
  Cloud,
  Database,
  Download,
  Eye,
  EyeOff,
  HardDrive,
  KeyRound,
  Lock,
  LogOut,
  Mail,
  ShieldAlert,
  ShieldCheck,
  Target,
  Upload,
  UserCog,
} from "lucide-react";
import { useHunter } from "@/context/HunterContext";
import { RepositoryError, friendlyError } from "@/data";
import { totalXp } from "@/domain/xp";
import {
  WEEKLY_TARGET_KEYS,
  WEEKLY_TARGET_META,
  hasWeeklyTargets,
  normaliseWeeklyTargets,
} from "@/domain/weekly";
import type { WeeklyTargets } from "@/domain/types";
import { changePasswordSchema, fieldErrors } from "@/domain/validation";
import { useToast } from "@/context/ToastContext";
import { formatDateTime, todayKey } from "@/lib/dates";
import { downloadJson, formatNumber } from "@/lib/utils";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/Button";
import { Field, Input } from "@/components/ui/Field";
import { Toggle } from "@/components/ui/Toggle";
import { Avatar } from "@/components/ui/Avatar";
import { ProgressBar } from "@/components/ui/ProgressBar";

export function SettingsPage() {
  const {
    snapshot,
    session,
    isLocal,
    mode,
    updateSettings,
    changePassword,
    exportData,
    importData,
    signOut,
    busy,
    authBusy,
  } = useHunter();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [showPasswords, setShowPasswords] = useState(false);
  const [passwordForm, setPasswordForm] = useState({
    currentPassword: "",
    password: "",
    confirmPassword: "",
  });
  const [passwordErrors, setPasswordErrors] = useState<Record<string, string>>({});
  const [targets, setTargets] = useState<WeeklyTargets>(() =>
    normaliseWeeklyTargets(snapshot?.settings.weeklyTargets),
  );
  const [targetsSaving, setTargetsSaving] = useState(false);
  const [targetsError, setTargetsError] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const [importing, setImporting] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const importInputRef = useRef<HTMLInputElement>(null);

  if (!snapshot) return null;
  const settings = snapshot.settings;
  const profile = snapshot.profile;

  const setSetting = (patch: Parameters<typeof updateSettings>[0]) => {
    void updateSettings(patch).catch(() => undefined);
  };

  const handlePasswordChange = async (event: React.FormEvent) => {
    event.preventDefault();
    const parsed = changePasswordSchema.safeParse(passwordForm);
    if (!parsed.success) {
      setPasswordErrors(fieldErrors(parsed.error));
      return;
    }
    setPasswordErrors({});
    try {
      await changePassword(parsed.data.currentPassword, parsed.data.password);
      setPasswordForm({ currentPassword: "", password: "", confirmPassword: "" });
    } catch (error) {
      if (error instanceof RepositoryError && error.fieldErrors) {
        setPasswordErrors(error.fieldErrors);
      }
    }
  };

  const handleExport = async () => {
    setExporting(true);
    try {
      const data = await exportData();
      downloadJson(`fitbrine-export-${todayKey()}.json`, data);
      toast({
        kind: "success",
        title: "Archive Exported",
        message: "A complete JSON copy of your Hunter record has been downloaded.",
      });
    } catch (error) {
      toast({
        kind: "error",
        title: "Export Failed",
        message: error instanceof Error ? error.message : "The archive could not be exported.",
      });
    } finally {
      setExporting(false);
    }
  };

  const handleImportFile = async (file: File) => {
    setImporting(true);
    try {
      const text = await file.text();
      let payload: unknown;
      try {
        payload = JSON.parse(text);
      } catch {
        throw new Error("That file is not valid JSON.");
      }

      const before = snapshot.workouts.length;
      const next = await importData(payload);
      const added = Math.max(0, next.workouts.length - before);

      toast({
        kind: "success",
        title: "Archive Imported",
        message:
          added > 0
            ? `${formatNumber(added)} workout${added === 1 ? "" : "s"} merged into your record.`
            : "No new workouts were found. Your record is already up to date.",
      });
    } catch (error) {
      toast({
        kind: "error",
        title: "Import Failed",
        message: error instanceof Error ? error.message : "The archive could not be imported.",
      });
    } finally {
      setImporting(false);
    }
  };

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      await signOut();
      navigate("/login", { replace: true });
    } finally {
      setSigningOut(false);
    }
  };

  const handleTargetsSave = async () => {
    setTargetsSaving(true);
    setTargetsError(null);
    try {
      await updateSettings({ weeklyTargets: normaliseWeeklyTargets(targets) });
    } catch (error) {
      setTargetsError(friendlyError(error));
    } finally {
      setTargetsSaving(false);
    }
  };

  const setTarget = (key: keyof WeeklyTargets, raw: string) => {
    const parsed = Number(raw);
    const meta = WEEKLY_TARGET_META[key];
    const value = Number.isFinite(parsed)
      ? Math.min(meta.max, Math.max(0, Math.round(parsed)))
      : 0;
    setTargets((current) => ({ ...current, [key]: value }));
    setTargetsError(null);
  };

  return (
    <div className="space-y-4 sm:space-y-5">
      <PageHeader
        eyebrow="System Configuration"
        title="Settings"
        description="Manage your access credentials, notification behaviour and data archive. Preferences apply immediately and are stored with your Hunter record."
      />

      <div className="grid gap-4 xl:grid-cols-2">
        <section className="panel p-4 sm:p-5">
          <div className="panel-inner">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="eyebrow flex items-center gap-2">
                  <UserCog className="h-3 w-3" /> Account
                </p>
                <p className="mt-1 text-[11px] text-mist">Identity and connection details</p>
              </div>
              <span
                className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[8.5px] font-semibold uppercase tracking-[0.12em]"
                style={
                  isLocal
                    ? { borderColor: "rgba(245,158,11,0.3)", background: "rgba(245,158,11,0.08)", color: "#FCD34D" }
                    : { borderColor: "rgba(34,197,94,0.3)", background: "rgba(34,197,94,0.08)", color: "#86EFAC" }
                }
              >
                {isLocal ? <HardDrive className="h-3 w-3" /> : <Cloud className="h-3 w-3" />}
                {isLocal ? "Local Mode" : "Cloud Sync"}
              </span>
            </div>

            <div className="mt-4 flex items-center gap-3.5 rounded-xl border border-white/[0.06] bg-white/[0.02] p-3.5">
              <Avatar username={profile.username} src={profile.avatarUrl} size="lg" />
              <div className="min-w-0 flex-1">
                <p className="truncate font-display text-sm font-semibold text-ice">
                  {profile.username}
                </p>
                <p className="mt-0.5 flex items-center gap-1.5 truncate text-[11px] text-mist">
                  <Mail className="h-3 w-3 shrink-0" /> {session?.user.email}
                </p>
                <p className="mt-1 text-[9px] uppercase tracking-[0.1em] text-mist/40">
                  Member since {new Date(profile.createdAt).toLocaleDateString("en-US", { month: "short", year: "numeric" })}
                </p>
              </div>
              <Link
                to="/profile"
                className="focus-ring shrink-0 rounded-md border border-white/10 px-2.5 py-1.5 text-[10px] uppercase tracking-[0.1em] text-mist transition hover:border-cyan/30 hover:text-cyan"
              >
                Edit
              </Link>
            </div>

            <div className="mt-3 space-y-2">
              <DetailRow label="Persistence" value={mode === "supabase" ? "Supabase / PostgreSQL" : "Browser local storage"} />
              <DetailRow label="Account created" value={formatDateTime(session?.user.createdAt ?? profile.createdAt)} />
              <DetailRow label="Notifications" value={settings.notificationsEnabled ? "Enabled" : "Muted"} />
            </div>

            {isLocal ? (
              <div className="mt-4 flex items-start gap-2.5 rounded-lg border border-amber-400/20 bg-amber-400/[0.05] px-3.5 py-3">
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
                <div className="text-[10.5px] leading-relaxed text-amber-100/65">
                  <p className="font-medium text-amber-200">Local Hunter Mode</p>
                  <p className="mt-1">
                    Your account and records live in this browser only. Clearing site data erases
                    them permanently. Export an archive or configure Supabase for durable storage.
                  </p>
                </div>
              </div>
            ) : (
              <div className="mt-4 flex items-start gap-2.5 rounded-lg border border-emerald-400/15 bg-emerald-400/[0.04] px-3.5 py-3 text-[10.5px] leading-relaxed text-emerald-100/60">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300" />
                Your records are protected by Supabase authentication and row-level security. Each
                account can only read and mutate its own data.
              </div>
            )}
          </div>
        </section>

        <section className="panel p-4 sm:p-5">
          <div className="panel-inner">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="eyebrow flex items-center gap-2">
                  <Bell className="h-3 w-3" /> Notifications
                </p>
                <p className="mt-1 text-[11px] text-mist">
                  In-app System transmissions for rank, streaks and achievements.
                </p>
              </div>
              <Toggle
                checked={settings.notificationsEnabled}
                onChange={(checked) => setSetting({ notificationsEnabled: checked })}
                label="Enable System notifications"
                disabled={busy}
              />
            </div>

            <div className="mt-4 space-y-1.5">
              <ToggleRow
                label="Rank promotions"
                description="Announce every new Hunter classification."
                checked={settings.rankUpNotifications}
                disabled={busy || !settings.notificationsEnabled}
                onChange={(checked) => setSetting({ rankUpNotifications: checked })}
                accent="#EAB308"
              />
              <ToggleRow
                label="Achievement unlocks"
                description="Reveal newly acquired records in the feed."
                checked={settings.achievementNotifications}
                disabled={busy || !settings.notificationsEnabled}
                onChange={(checked) => setSetting({ achievementNotifications: checked })}
                accent="#7C3AED"
              />
              <ToggleRow
                label="Streak milestones"
                description="Celebrate 3, 7, 14, 30, 60 and 100-day streaks."
                checked={settings.streakNotifications}
                disabled={busy || !settings.notificationsEnabled}
                onChange={(checked) => setSetting({ streakNotifications: checked })}
                accent="#F97316"
              />
              <ToggleRow
                label="Weekly summary"
                description="Prepare a weekly recap of training consistency."
                checked={settings.weeklySummary}
                disabled={busy || !settings.notificationsEnabled}
                onChange={(checked) => setSetting({ weeklySummary: checked })}
                accent="#38BDF8"
              />
            </div>

            <p className="mt-4 text-[9px] uppercase tracking-[0.11em] text-mist/35">
              Notification preferences never affect rank or achievement eligibility.
            </p>
          </div>
        </section>

        <section className="panel p-4 sm:p-5">
          <div className="panel-inner">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="eyebrow flex items-center gap-2">
                  <Target className="h-3 w-3" /> Weekly Targets
                </p>
                <p className="mt-1 text-[11px] text-mist">
                  Private Monday–Sunday goals. Set 0 to disable a target.
                </p>
              </div>
              <span className="hud-chip">
                {hasWeeklyTargets(targets) ? "Active" : "Off"}
              </span>
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {WEEKLY_TARGET_KEYS.map((key) => {
                const meta = WEEKLY_TARGET_META[key];
                return (
                  <label key={key} className="block">
                    <span className="mb-1.5 flex items-center justify-between gap-2">
                      <span className="text-[11px] font-medium text-ice">{meta.label}</span>
                      <span className="text-[9px] uppercase tracking-[0.1em] text-mist/40">
                        {meta.unit}
                      </span>
                    </span>
                    <div className="relative">
                      <Input
                        type="number"
                        min={0}
                        max={meta.max}
                        step={meta.step}
                        value={targets[key]}
                        onChange={(event) => setTarget(key, event.target.value)}
                        aria-label={`${meta.label} weekly target`}
                      />
                      <span
                        className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[9px] font-semibold uppercase tracking-[0.1em]"
                        style={{ color: meta.color }}
                      >
                        {meta.unitShort}
                      </span>
                    </div>
                  </label>
                );
              })}
            </div>

            {targetsError ? (
              <p className="mt-3 rounded-lg border border-red-400/25 bg-red-500/[0.07] px-3 py-2 text-[11px] text-red-200">
                {targetsError}
              </p>
            ) : null}

            <div className="mt-4 flex flex-col gap-2 border-t border-white/[0.06] pt-3.5 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-[9px] uppercase tracking-[0.1em] text-mist/35">
                Targets never affect Hunter Rank.
              </p>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => setTargets(normaliseWeeklyTargets(null))}
                  disabled={targetsSaving || !hasWeeklyTargets(targets)}
                >
                  Clear
                </Button>
                <Button type="button" size="sm" onClick={handleTargetsSave} loading={targetsSaving}>
                  <Check className="h-3.5 w-3.5" /> Save Targets
                </Button>
              </div>
            </div>
          </div>
        </section>

        <section className="panel p-4 sm:p-5">
          <div className="panel-inner">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="eyebrow flex items-center gap-2">
                  <KeyRound className="h-3 w-3" /> Security
                </p>
                <p className="mt-1 text-[11px] text-mist">
                  {isLocal
                    ? "Passwords are hashed with PBKDF2 in this browser."
                    : "Credentials are managed by Supabase Auth."}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowPasswords((value) => !value)}
                className="focus-ring inline-flex items-center gap-1.5 rounded-md border border-white/10 px-2.5 py-1.5 text-[9px] uppercase tracking-[0.1em] text-mist transition hover:text-ice"
              >
                {showPasswords ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
                {showPasswords ? "Hide" : "Show"}
              </button>
            </div>

            <form onSubmit={handlePasswordChange} className="mt-4 space-y-3.5" noValidate>
              <Field
                label="Current password"
                htmlFor="currentPassword"
                error={passwordErrors.currentPassword}
              >
                <Input
                  id="currentPassword"
                  type={showPasswords ? "text" : "password"}
                  value={passwordForm.currentPassword}
                  onChange={(event) => {
                    setPasswordForm((current) => ({ ...current, currentPassword: event.target.value }));
                    setPasswordErrors((current) => ({ ...current, currentPassword: "" }));
                  }}
                  autoComplete="current-password"
                  aria-invalid={Boolean(passwordErrors.currentPassword)}
                />
              </Field>

              <div className="grid gap-3.5 sm:grid-cols-2">
                <Field label="New password" htmlFor="newPassword" error={passwordErrors.password}>
                  <Input
                    id="newPassword"
                    type={showPasswords ? "text" : "password"}
                    value={passwordForm.password}
                    onChange={(event) => {
                      setPasswordForm((current) => ({ ...current, password: event.target.value }));
                      setPasswordErrors((current) => ({ ...current, password: "" }));
                    }}
                    autoComplete="new-password"
                    aria-invalid={Boolean(passwordErrors.password)}
                  />
                </Field>
                <Field
                  label="Confirm password"
                  htmlFor="confirmPassword"
                  error={passwordErrors.confirmPassword}
                >
                  <Input
                    id="confirmPassword"
                    type={showPasswords ? "text" : "password"}
                    value={passwordForm.confirmPassword}
                    onChange={(event) => {
                      setPasswordForm((current) => ({ ...current, confirmPassword: event.target.value }));
                      setPasswordErrors((current) => ({ ...current, confirmPassword: "" }));
                    }}
                    autoComplete="new-password"
                    aria-invalid={Boolean(passwordErrors.confirmPassword)}
                  />
                </Field>
              </div>

              <div className="flex items-center justify-between gap-3 border-t border-white/[0.06] pt-3.5">
                <p className="flex items-center gap-1.5 text-[9px] uppercase tracking-[0.1em] text-mist/35">
                  <Lock className="h-3 w-3" /> Minimum 8 characters
                </p>
                <Button type="submit" loading={authBusy} size="sm">
                  <Check className="h-3.5 w-3.5" /> Update Password
                </Button>
              </div>
            </form>
          </div>
        </section>

        <section className="panel p-4 sm:p-5">
          <div className="panel-inner flex h-full flex-col">
            <div>
              <p className="eyebrow flex items-center gap-2">
                <Database className="h-3 w-3" /> Data &amp; Session
              </p>
              <p className="mt-1 text-[11px] text-mist">
                Export or import your record, or disconnect this device.
              </p>
            </div>

            <div className="mt-4 space-y-2">
              <div className="flex flex-col gap-3 rounded-lg border border-white/[0.06] bg-white/[0.02] p-3.5 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="text-[12px] font-medium text-ice">Export Hunter archive</p>
                  <p className="mt-0.5 text-[10px] leading-relaxed text-mist/60">
                    Workouts, rank history, achievements and XP as JSON.
                  </p>
                </div>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={handleExport}
                  loading={exporting}
                  className="shrink-0"
                >
                  <Download className="h-3.5 w-3.5" /> Export
                </Button>
              </div>

              <div className="flex flex-col gap-3 rounded-lg border border-white/[0.06] bg-white/[0.02] p-3.5 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="text-[12px] font-medium text-ice">Import Hunter archive</p>
                  <p className="mt-0.5 text-[10px] leading-relaxed text-mist/60">
                    Merge an exported JSON file. Duplicates are skipped and rank, XP and achievements
                    are recalculated from the workouts.
                  </p>
                </div>
                <input
                  ref={importInputRef}
                  type="file"
                  accept="application/json,.json"
                  className="hidden"
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    event.target.value = "";
                    if (file) void handleImportFile(file);
                  }}
                />
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => importInputRef.current?.click()}
                  loading={importing}
                  className="shrink-0"
                >
                  <Upload className="h-3.5 w-3.5" /> Import
                </Button>
              </div>

              <div className="flex flex-col gap-3 rounded-lg border border-white/[0.06] bg-white/[0.02] p-3.5 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="text-[12px] font-medium text-ice">Disconnect session</p>
                  <p className="mt-0.5 text-[10px] leading-relaxed text-mist/60">
                    End this session. Your records remain stored.
                  </p>
                </div>
                <Button
                  variant="danger"
                  size="sm"
                  onClick={handleSignOut}
                  loading={signingOut}
                  className="shrink-0"
                >
                  <LogOut className="h-3.5 w-3.5" /> Sign out
                </Button>
              </div>
            </div>

            <div className="mt-auto pt-4">
              <div className="flex items-center justify-between text-[9px] uppercase tracking-[0.12em]">
                <span className="text-mist/45">Total XP earned</span>
                <span className="text-mist/70">
                  {formatNumber(totalXp(snapshot.xpRecords))} XP · {snapshot.xpRecords.length} entries
                </span>
              </div>
              <ProgressBar
                value={Math.min(
                  100,
                  (totalXp(snapshot.xpRecords) / 10000) * 100,
                )}
                color="#7C3AED"
                height="xs"
                className="mt-1.5"
                showShimmer={false}
                label="XP award progress"
              />
              <p className="mt-2 text-[9px] leading-relaxed text-mist/35">
                XP is cosmetic and append-only. It is not used to calculate Hunter rank.
              </p>
            </div>
          </div>
        </section>
      </div>

      <div className="rounded-xl border border-white/[0.05] bg-white/[0.015] px-4 py-3 text-[10px] leading-relaxed text-mist/50">
        FITBRINE is a trust-based system. Workouts are self-reported and cannot be physically
        verified. The System recalculates rank, streaks and achievements from your own records after
        every change.
      </div>
    </div>
  );
}

function ToggleRow({
  label,
  description,
  checked,
  disabled,
  onChange,
  accent,
}: {
  label: string;
  description: string;
  checked: boolean;
  disabled: boolean;
  onChange: (checked: boolean) => void;
  accent: string;
}) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-lg border border-white/[0.05] bg-white/[0.015] px-3 py-2.5">
      <div className="min-w-0">
        <p className="text-[11.5px] font-medium text-ice">{label}</p>
        <p className="mt-0.5 text-[10px] leading-relaxed text-mist/55">{description}</p>
      </div>
      <Toggle
        checked={checked}
        disabled={disabled}
        onChange={onChange}
        label={label}
        accent={accent}
      />
    </div>
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-white/[0.045] pb-2 text-[10px] last:border-0 last:pb-0">
      <span className="uppercase tracking-[0.1em] text-mist/40">{label}</span>
      <span className="text-right font-medium text-mist/75">{value}</span>
    </div>
  );
}
