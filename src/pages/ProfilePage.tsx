import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Activity,
  Anchor,
  CalendarDays,
  Camera,
  Check,
  Dumbbell,
  Flame,
  Footprints,
  Gauge,
  Mail,
  PersonStanding,
  RotateCcw,
  Route,
  Save,
  ShieldCheck,
  Sparkles,
  Trophy,
  User,
  Zap,
} from "lucide-react";
import { useHunter } from "@/context/HunterContext";
import { RepositoryError } from "@/data";
import type { ExperienceLevel, FitnessGoal } from "@/domain/types";
import { getRankProgress } from "@/domain/rankEngine";
import { accountLevel } from "@/domain/xp";
import { formatDistanceKm } from "@/domain/stride";
import { fieldErrors, profileSchema } from "@/domain/validation";
import { formatDateTime } from "@/lib/dates";
import { formatNumber } from "@/lib/utils";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/Button";
import { Field, Input, Select, Textarea } from "@/components/ui/Field";
import { Avatar } from "@/components/ui/Avatar";
import { RankCrest } from "@/components/brand/RankCrest";
import { RuneCircle } from "@/components/brand/RuneCircle";
import { ProgressBar } from "@/components/ui/ProgressBar";

const GOAL_LABELS: Record<FitnessGoal, string> = {
  build_strength: "Build Strength",
  build_muscle: "Build Muscle",
  lose_fat: "Lose Fat",
  improve_endurance: "Improve Endurance",
  general_fitness: "General Fitness",
};

const EXPERIENCE_LABELS: Record<ExperienceLevel, string> = {
  beginner: "Beginner",
  intermediate: "Intermediate",
  advanced: "Advanced",
  elite: "Elite",
};

interface ProfileForm {
  username: string;
  bio: string;
  age: string;
  heightCm: string;
  weightKg: string;
  fitnessGoal: FitnessGoal | "";
  experienceLevel: ExperienceLevel | "";
}

function formFromProfile(
  profile: NonNullable<ReturnType<typeof useHunter>["snapshot"]>["profile"],
): ProfileForm {
  return {
    username: profile.username,
    bio: profile.bio,
    age: profile.age?.toString() ?? "",
    heightCm: profile.heightCm?.toString() ?? "",
    weightKg: profile.weightKg?.toString() ?? "",
    fitnessGoal: profile.fitnessGoal ?? "",
    experienceLevel: profile.experienceLevel ?? "",
  };
}

export function ProfilePage() {
  const { snapshot, session, updateProfile, uploadAvatar, busy } = useHunter();
  const navigate = useNavigate();
  const avatarInput = useRef<HTMLInputElement>(null);
  const [form, setForm] = useState<ProfileForm>({
    username: "",
    bio: "",
    age: "",
    heightCm: "",
    weightKg: "",
    fitnessGoal: "",
    experienceLevel: "",
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [avatarError, setAvatarError] = useState<string | null>(null);

  const profile = snapshot?.profile;

  useEffect(() => {
    if (!profile) return;
    setForm(formFromProfile(profile));
    setErrors({});
  }, [
    profile?.id,
    profile?.username,
    profile?.bio,
    profile?.age,
    profile?.heightCm,
    profile?.weightKg,
    profile?.fitnessGoal,
    profile?.experienceLevel,
    profile,
  ]);

  if (!snapshot || !profile) return null;

  const progress = getRankProgress(snapshot.stats);
  const stage = progress.currentStage;
  const level = accountLevel(snapshot.xpRecords);
  const promotions = snapshot.rankHistory.filter(
    (entry) => entry.newStageIndex > entry.previousStageIndex,
  );
  const memberSince = new Date(profile.createdAt).toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  });
  const latestPromotion = promotions[0];

  const updateField = <K extends keyof ProfileForm>(key: K, value: ProfileForm[K]) => {
    setForm((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: "" }));
  };

  const handleAvatar = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setAvatarError(null);
    try {
      await uploadAvatar(file);
    } catch (error) {
      setAvatarError(error instanceof Error ? error.message : "Avatar upload failed.");
    }
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    const parsed = profileSchema.safeParse({
      username: form.username,
      bio: form.bio,
      age: form.age.trim() === "" ? null : Number(form.age),
      heightCm: form.heightCm.trim() === "" ? null : Number(form.heightCm),
      weightKg: form.weightKg.trim() === "" ? null : Number(form.weightKg),
      fitnessGoal: form.fitnessGoal === "" ? null : form.fitnessGoal,
      experienceLevel: form.experienceLevel === "" ? null : form.experienceLevel,
    });

    if (!parsed.success) {
      setErrors(fieldErrors(parsed.error));
      return;
    }

    try {
      await updateProfile(parsed.data);
      setErrors({});
    } catch (error) {
      if (error instanceof RepositoryError && error.fieldErrors) {
        setErrors(error.fieldErrors);
      }
    }
  };

  const resetForm = () => {
    setForm(formFromProfile(profile));
    setErrors({});
  };

  return (
    <div className="space-y-4 sm:space-y-5">
      <PageHeader
        eyebrow="Identity Record"
        title="Hunter Profile"
        description="Your public identity inside the System. Profile data is cosmetic and never changes rank, which is calculated only from lifetime pushups, pullups and gym days."
        actions={
          <Button variant="secondary" onClick={() => navigate("/rank")}>
            <Gauge className="h-4 w-4" /> View Rank Record
          </Button>
        }
      />

      <div className="grid gap-4 xl:grid-cols-[0.85fr_1.15fr]">
        <section className="panel relative overflow-hidden p-5 sm:p-6">
          <div
            className="pointer-events-none absolute inset-0 opacity-70"
            style={{
              background: `radial-gradient(80% 65% at 50% 0%, ${stage.color}14, transparent 70%)`,
            }}
          />
          <div className="pointer-events-none absolute -right-24 -top-24 h-64 w-64 opacity-35">
            <RuneCircle color={stage.color} className="h-full w-full" />
          </div>

          <div className="panel-inner">
            <div className="flex items-center justify-between gap-3">
              <p className="eyebrow">Hunter Sigil</p>
              <span
                className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[8.5px] font-semibold uppercase tracking-[0.13em]"
                style={{
                  borderColor: `${stage.color}35`,
                  background: `${stage.color}0d`,
                  color: stage.color,
                }}
              >
                <ShieldCheck className="h-3 w-3" /> Authenticated
              </span>
            </div>

            <div className="mt-6 flex flex-col items-center text-center">
              <div className="relative">
                <div
                  className="absolute -inset-2 rounded-2xl blur-2xl"
                  style={{ background: `${stage.color}2b` }}
                />
                <Avatar
                  username={profile.username}
                  src={profile.avatarUrl}
                  size="xl"
                  color={stage.color}
                  className="relative"
                />
                <button
                  type="button"
                  onClick={() => avatarInput.current?.click()}
                  disabled={busy}
                  aria-label="Change Hunter avatar"
                  className="focus-ring absolute -bottom-1.5 -right-1.5 grid h-8 w-8 place-items-center rounded-lg border border-white/15 bg-[#0B1220] text-mist transition hover:border-cyan/40 hover:text-cyan disabled:opacity-50"
                >
                  <Camera className="h-3.5 w-3.5" />
                </button>
                <input
                  ref={avatarInput}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handleAvatar}
                />
              </div>

              <h2 className="mt-4 font-display text-xl font-semibold tracking-wide text-ice">
                {profile.username}
              </h2>
              <div className="mt-2 flex items-center gap-2">
                <RankCrest stage={stage} size={24} />
                <p
                  className="font-display text-[10px] font-semibold uppercase tracking-[0.16em]"
                  style={{ color: stage.color }}
                >
                  {stage.mainRank}-Rank {stage.subrank}
                </p>
              </div>
              <p className="mt-1 text-[9.5px] uppercase tracking-[0.16em] text-mist/50">
                {stage.division}
              </p>

              <p className="mt-4 line-clamp-3 max-w-xs text-[11.5px] italic leading-relaxed text-mist/70">
                {profile.bio || "The System records. The Hunter decides."}
              </p>

              <Button
                variant="secondary"
                size="sm"
                className="mt-4"
                onClick={() => avatarInput.current?.click()}
                loading={busy}
              >
                <Camera className="h-3.5 w-3.5" /> Change Sigil
              </Button>
              {avatarError ? (
                <p className="mt-2 text-[10px] leading-relaxed text-red-300">{avatarError}</p>
              ) : null}
              <p className="mt-2 text-[9px] text-mist/35">
                JPG, PNG or WebP. Images are resized automatically.
              </p>
            </div>

            <div className="mt-6 grid grid-cols-2 gap-2">
              <MiniStat icon={Flame} label="Streak" value={`${snapshot.stats.currentStreak}d`} color="#F97316" />
              <MiniStat icon={CalendarDays} label="Active" value={`${snapshot.stats.totalActiveDays}`} color="#38BDF8" />
              <MiniStat icon={Trophy} label="Records" value={`${snapshot.userAchievements.length}`} color="#EAB308" />
              <MiniStat icon={Sparkles} label="Promotions" value={`${promotions.length}`} color={stage.color} />
            </div>

            <div className="mt-4">
              <div className="flex items-center justify-between text-[9px] uppercase tracking-[0.13em]">
                <span className="text-mist/60">Account level {level.level}</span>
                <span className="text-mist/45">{formatNumber(level.totalXp)} XP</span>
              </div>
              <ProgressBar value={level.percent} color="#7C3AED" height="xs" className="mt-1.5" />
            </div>

            <div className="mt-4 space-y-1.5 border-t border-white/[0.06] pt-3 text-[9.5px] uppercase tracking-[0.1em] text-mist/40">
              <p className="flex items-center gap-1.5">
                <Mail className="h-3 w-3" /> {session?.user.email}
              </p>
              <p className="flex items-center gap-1.5">
                <CalendarDays className="h-3 w-3" /> Hunter since {memberSince}
              </p>
            </div>
          </div>
        </section>

        <section className="panel p-4 sm:p-5">
          <div className="panel-inner">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <p className="eyebrow">Edit Identity</p>
                <p className="mt-1 text-[11px] text-mist">
                  Body metrics and goals are optional and private to your record.
                </p>
              </div>
              <span className="hud-chip">Record ID · {profile.id.slice(-8)}</span>
            </div>

            <form onSubmit={handleSubmit} className="mt-5 space-y-4" noValidate>
              <Field
                label="Hunter name"
                htmlFor="username"
                error={errors.username}
                hint="3–20 characters. Letters, numbers and underscores only."
              >
                <Input
                  id="username"
                  value={form.username}
                  onChange={(event) => updateField("username", event.target.value)}
                  maxLength={20}
                  autoComplete="username"
                  aria-invalid={Boolean(errors.username)}
                />
              </Field>

              <Field
                label="Bio"
                htmlFor="bio"
                optional
                error={errors.bio}
                hint={`${form.bio.length}/160 characters`}
              >
                <Textarea
                  id="bio"
                  value={form.bio}
                  onChange={(event) => updateField("bio", event.target.value)}
                  maxLength={160}
                  className="min-h-[74px]"
                  placeholder="What drives your ascension?"
                />
              </Field>

              <div className="grid gap-4 sm:grid-cols-3">
                <Field label="Age" htmlFor="age" optional error={errors.age}>
                  <Input
                    id="age"
                    type="number"
                    inputMode="numeric"
                    min={13}
                    max={100}
                    value={form.age}
                    onChange={(event) => updateField("age", event.target.value)}
                    placeholder="—"
                    aria-invalid={Boolean(errors.age)}
                  />
                </Field>
                <Field label="Height" htmlFor="heightCm" optional error={errors.heightCm}>
                  <div className="relative">
                    <Input
                      id="heightCm"
                      type="number"
                      inputMode="decimal"
                      min={80}
                      max={260}
                      step="0.1"
                      value={form.heightCm}
                      onChange={(event) => updateField("heightCm", event.target.value)}
                      placeholder="—"
                      className="pr-9"
                      aria-invalid={Boolean(errors.heightCm)}
                    />
                    <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[9px] uppercase tracking-[0.1em] text-mist/40">
                      cm
                    </span>
                  </div>
                </Field>
                <Field label="Weight" htmlFor="weightKg" optional error={errors.weightKg}>
                  <div className="relative">
                    <Input
                      id="weightKg"
                      type="number"
                      inputMode="decimal"
                      min={25}
                      max={400}
                      step="0.1"
                      value={form.weightKg}
                      onChange={(event) => updateField("weightKg", event.target.value)}
                      placeholder="—"
                      className="pr-9"
                      aria-invalid={Boolean(errors.weightKg)}
                    />
                    <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[9px] uppercase tracking-[0.1em] text-mist/40">
                      kg
                    </span>
                  </div>
                </Field>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Primary goal" htmlFor="fitnessGoal" optional error={errors.fitnessGoal}>
                  <Select
                    id="fitnessGoal"
                    value={form.fitnessGoal}
                    onChange={(event) =>
                      updateField("fitnessGoal", event.target.value as FitnessGoal | "")
                    }
                  >
                    <option value="">Unset</option>
                    {(Object.keys(GOAL_LABELS) as FitnessGoal[]).map((key) => (
                      <option key={key} value={key}>
                        {GOAL_LABELS[key]}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field
                  label="Experience level"
                  htmlFor="experienceLevel"
                  optional
                  error={errors.experienceLevel}
                >
                  <Select
                    id="experienceLevel"
                    value={form.experienceLevel}
                    onChange={(event) =>
                      updateField("experienceLevel", event.target.value as ExperienceLevel | "")
                    }
                  >
                    <option value="">Unset</option>
                    {(Object.keys(EXPERIENCE_LABELS) as ExperienceLevel[]).map((key) => (
                      <option key={key} value={key}>
                        {EXPERIENCE_LABELS[key]}
                      </option>
                    ))}
                  </Select>
                </Field>
              </div>

              <div className="flex flex-col-reverse gap-2 border-t border-white/[0.06] pt-4 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-[9px] uppercase tracking-[0.11em] text-mist/35">
                  Last updated {formatDateTime(profile.updatedAt)}
                </p>
                <div className="flex flex-col-reverse gap-2 sm:flex-row">
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={resetForm}
                    disabled={busy}
                  >
                    <RotateCcw className="h-4 w-4" /> Revert
                  </Button>
                  <Button type="submit" loading={busy}>
                    <Save className="h-4 w-4" /> Save Record
                  </Button>
                </div>
              </div>
            </form>
          </div>
        </section>
      </div>

      <section className="panel p-4 sm:p-5">
        <div className="panel-inner">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <p className="eyebrow">Service Record</p>
              <p className="mt-1 text-[11px] text-mist">
                Authoritative lifetime figures. These determine your rank and achievement eligibility.
              </p>
            </div>
            <span className="hud-chip flex items-center gap-1.5">
              <Zap className="h-3 w-3 text-violet/80" /> {formatNumber(level.totalXp)} XP
            </span>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3 xl:grid-cols-6">
            <ServiceCell icon={PersonStanding} label="Total pushups" value={formatNumber(snapshot.stats.totalPushups)} color="#38BDF8" />
            <ServiceCell icon={Anchor} label="Total pullups" value={formatNumber(snapshot.stats.totalPullups)} color="#A78BFA" />
            <ServiceCell icon={Dumbbell} label="Gym days" value={formatNumber(snapshot.stats.totalGymDays)} color="#22C55E" />
            <ServiceCell icon={Route} label="Distance" value={formatDistanceKm(snapshot.stats.totalDistanceKm)} color="#F97316" />
            <ServiceCell icon={Footprints} label="Steps" value={formatNumber(snapshot.stats.totalSteps)} color="#14B8A6" />
            <ServiceCell icon={CalendarDays} label="Active days" value={formatNumber(snapshot.stats.totalActiveDays)} color="#38BDF8" />
            <ServiceCell icon={Activity} label="Workouts" value={formatNumber(snapshot.stats.totalWorkouts)} color="#EAB308" />
            <ServiceCell icon={Flame} label="Longest streak" value={`${snapshot.stats.longestStreak} days`} color="#F97316" />
            <ServiceCell icon={Trophy} label="Achievements" value={`${snapshot.userAchievements.length} / 32`} color="#EAB308" />
            <ServiceCell icon={Sparkles} label="Promotions" value={`${promotions.length}`} color={stage.color} />
            <ServiceCell icon={Gauge} label="Account level" value={`${level.level}`} color="#7C3AED" />
            <ServiceCell icon={User} label="Current rank" value={`${stage.mainRank} · ${stage.subrank}`} color={stage.color} />
          </div>

          <div className="mt-4 flex flex-col gap-2 rounded-lg border border-white/[0.05] bg-white/[0.02] px-3.5 py-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="flex items-center gap-2 text-[10px] uppercase tracking-[0.11em] text-mist/50">
              <Check className="h-3 w-3 text-emerald-400/70" />
              {latestPromotion
                ? `Last promotion: ${latestPromotion.newRank}-Rank ${latestPromotion.newSubrank} · ${formatDateTime(latestPromotion.promotionDate)}`
                : "No promotions recorded yet. Reach E-Rank Trainee to begin."}
            </p>
            <Link
              to="/rank"
              className="text-[10px] font-medium uppercase tracking-[0.12em] text-cyan/80 transition hover:text-cyan"
            >
              Review hierarchy →
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}

function MiniStat({
  icon: Icon,
  label,
  value,
  color,
}: {
  icon: typeof Flame;
  label: string;
  value: string;
  color: string;
}) {
  return (
    <div className="rounded-lg border border-white/[0.06] bg-black/15 px-2 py-2.5 text-center">
      <Icon className="mx-auto h-3.5 w-3.5" style={{ color }} strokeWidth={1.8} />
      <p className="mt-1 font-display text-[13px] font-semibold text-ice">{value}</p>
      <p className="text-[8px] uppercase tracking-[0.13em] text-mist/50">{label}</p>
    </div>
  );
}

function ServiceCell({
  icon: Icon,
  label,
  value,
  color,
}: {
  icon: typeof Flame;
  label: string;
  value: string;
  color: string;
}) {
  return (
    <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] px-3 py-3">
      <span
        className="grid h-7 w-7 place-items-center rounded-md border"
        style={{ borderColor: `${color}2b`, background: `${color}0d`, color }}
      >
        <Icon className="h-3.5 w-3.5" strokeWidth={1.8} />
      </span>
      <p className="mt-2 truncate font-display text-[13px] font-semibold text-ice">{value}</p>
      <p className="mt-0.5 text-[8px] uppercase tracking-[0.12em] text-mist/45">{label}</p>
    </div>
  );
}
