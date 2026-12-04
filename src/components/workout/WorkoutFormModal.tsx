import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, Check, Info, Ruler, ShieldAlert, Wand2 } from "lucide-react";
import { RepositoryError } from "@/data";
import { useHunter } from "@/context/HunterContext";
import {
  estimateDistanceKm,
  isDistanceActivity,
  stepLengthMetres,
} from "@/domain/stride";
import type { ActivityType, DistanceActivityType, Workout } from "@/domain/types";
import {
  AUXILIARY_EXERCISES,
  defaultExerciseName,
  isDuplicateWorkout,
  largeEntryWarning,
  validateWorkout,
} from "@/domain/validation";
import { todayKey } from "@/lib/dates";
import { cn, formatNumber } from "@/lib/utils";
import { ACTIVITY_META, ACTIVITY_ORDER } from "./activity";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { Field, Input, Textarea } from "@/components/ui/Field";

interface WorkoutFormModalProps {
  open: boolean;
  onClose: () => void;
  initial?: Workout | null;
  presetType?: ActivityType;
}

interface FormState {
  activityType: ActivityType;
  exerciseName: string;
  repetitions: string;
  steps: string;
  distanceKm: string;
  durationMinutes: string;
  workoutDate: string;
  notes: string;
}

function emptyForm(type: ActivityType): FormState {
  return {
    activityType: type,
    exerciseName: defaultExerciseName(type),
    repetitions: "",
    steps: "",
    distanceKm: "",
    durationMinutes: "",
    workoutDate: todayKey(),
    notes: "",
  };
}

export function WorkoutFormModal({ open, onClose, initial, presetType }: WorkoutFormModalProps) {
  const { snapshot, addWorkout, updateWorkout, busy } = useHunter();
  const [form, setForm] = useState<FormState>(() => emptyForm("pushups"));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [largeConfirmed, setLargeConfirmed] = useState(false);
  const [distanceOverride, setDistanceOverride] = useState(false);

  const heightCm = snapshot?.profile.heightCm ?? null;

  useEffect(() => {
    if (!open) return;
    const type = initial?.activityType ?? presetType ?? "pushups";
    const distanceType = isDistanceActivity(type);
    setForm({
      activityType: type,
      exerciseName: initial?.exerciseName ?? defaultExerciseName(type),
      repetitions:
        initial?.activityType === "gym" || distanceType
          ? "0"
          : initial
            ? String(initial.repetitions)
            : "",
      steps: initial && isDistanceActivity(initial.activityType) ? String(initial.steps) : "",
      distanceKm:
        initial && isDistanceActivity(initial.activityType)
          ? initial.distanceKm.toFixed(2)
          : "",
      durationMinutes:
        initial && isDistanceActivity(initial.activityType) && initial.durationMinutes > 0
          ? String(initial.durationMinutes)
          : "",
      workoutDate: initial?.workoutDate ?? todayKey(),
      notes: initial?.notes ?? "",
    });
    setErrors({});
    setFormError(null);
    setLargeConfirmed(false);
    setDistanceOverride(Boolean(initial && isDistanceActivity(initial.activityType)));
  }, [open, initial, presetType]);

  const isDistance = isDistanceActivity(form.activityType);
  const isGym = form.activityType === "gym";
  const meta = ACTIVITY_META[form.activityType];
  const suggestions = AUXILIARY_EXERCISES[form.activityType];

  const stepsNumber = Number(form.steps);
  const stepLength = isDistance
    ? stepLengthMetres(form.activityType as DistanceActivityType, heightCm)
    : 0;
  const previewDistance =
    isDistance && Number.isFinite(stepsNumber) && stepsNumber > 0
      ? estimateDistanceKm(stepsNumber, form.activityType as DistanceActivityType, heightCm)
      : 0;

  const warning = useMemo(() => {
    const repetitions = Number(form.repetitions);
    const steps = Number(form.steps);
    const distanceKm = Number(form.distanceKm);
    if (!Number.isFinite(repetitions)) return null;
    return largeEntryWarning({
      activityType: form.activityType,
      repetitions: isGym || isDistance ? 0 : repetitions,
      steps: Number.isFinite(steps) ? steps : 0,
      distanceKm: Number.isFinite(distanceKm) ? distanceKm : 0,
    });
  }, [form.activityType, form.repetitions, form.steps, form.distanceKm, isGym, isDistance]);

  const updateField = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: "" }));
    setFormError(null);
  };

  const handleStepsChange = (value: string) => {
    setForm((current) => {
      const next = { ...current, steps: value };
      if (!distanceOverride) {
        const parsed = Number(value);
        next.distanceKm =
          Number.isFinite(parsed) && parsed > 0
            ? estimateDistanceKm(
                parsed,
                current.activityType as DistanceActivityType,
                heightCm,
              ).toFixed(2)
            : "";
      }
      return next;
    });
    setErrors((current) => ({ ...current, steps: "", distanceKm: "" }));
    setFormError(null);
  };

  const handleDistanceChange = (value: string) => {
    setDistanceOverride(true);
    updateField("distanceKm", value);
  };

  const useCalculatedDistance = () => {
    setDistanceOverride(false);
    const parsed = Number(form.steps);
    updateField(
      "distanceKm",
      Number.isFinite(parsed) && parsed > 0
        ? estimateDistanceKm(parsed, form.activityType as DistanceActivityType, heightCm).toFixed(2)
        : "",
    );
  };

  const selectType = (type: ActivityType) => {
    setForm(emptyForm(type));
    setDistanceOverride(false);
    setErrors({});
    setFormError(null);
    setLargeConfirmed(false);
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setFormError(null);
    const distanceActivity = isDistanceActivity(form.activityType);
    const repetitions =
      form.activityType === "gym" || distanceActivity ? 0 : Number(form.repetitions);
    const payload = {
      activityType: form.activityType,
      exerciseName: form.exerciseName,
      repetitions: Number.isFinite(repetitions) ? repetitions : Number.NaN,
      distanceKm: distanceActivity ? Number(form.distanceKm) : 0,
      steps: distanceActivity ? Number(form.steps) : 0,
      durationMinutes: distanceActivity ? Number(form.durationMinutes || 0) : 0,
      workoutDate: form.workoutDate,
      notes: form.notes,
    };
    const validation = validateWorkout(payload);
    if (!validation.success || !validation.data) {
      setErrors(validation.errors);
      return;
    }
    if (snapshot && isDuplicateWorkout(snapshot.workouts, validation.data, initial?.id)) {
      setFormError(
        "An identical record already exists for this date. Edit the existing record instead of duplicating it.",
      );
      return;
    }
    if (warning && !largeConfirmed) {
      setFormError("Confirm the unusually large entry before recording it.");
      return;
    }

    try {
      if (initial) {
        await updateWorkout(initial.id, validation.data);
      } else {
        await addWorkout(validation.data);
      }
      onClose();
    } catch (error) {
      if (error instanceof RepositoryError && error.fieldErrors) {
        setErrors(error.fieldErrors);
      }
      setFormError(error instanceof Error ? error.message : "The record could not be saved.");
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      eyebrow={initial ? "EDIT RECORD" : "NEW TRAINING RECORD"}
      title={initial ? "Modify Workout" : "Log Workout"}
      subtitle="Manual entry. The System records what you report, not what it can verify."
      accent={meta.color}
      size="lg"
      footer={
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between">
          <p className="hidden items-center gap-1.5 text-[10px] uppercase tracking-[0.12em] text-mist/55 sm:flex">
            <ShieldAlert className="h-3.5 w-3.5" /> Trust-based training log
          </p>
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button type="button" variant="secondary" onClick={onClose} className="w-full sm:w-auto">
              Cancel
            </Button>
            <Button
              type="submit"
              form="workout-form"
              loading={busy}
              className="w-full sm:w-auto"
              style={{ background: `linear-gradient(90deg, ${meta.color}, ${meta.color}cc)` }}
            >
              <Check className="h-4 w-4" /> {initial ? "Save Changes" : "Record Workout"}
            </Button>
          </div>
        </div>
      }
    >
      <form id="workout-form" onSubmit={handleSubmit} className="space-y-5" noValidate>
        <div>
          <p className="input-label">Workout category</p>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
            {ACTIVITY_ORDER.map((type) => {
              const item = ACTIVITY_META[type];
              const active = form.activityType === type;
              return (
                <button
                  key={type}
                  type="button"
                  onClick={() => selectType(type)}
                  aria-pressed={active}
                  className={cn(
                    "focus-ring rounded-xl border p-3 text-left transition duration-200",
                    active
                      ? "bg-white/[0.055]"
                      : "border-white/8 bg-white/[0.02] hover:border-white/15 hover:bg-white/[0.04]",
                  )}
                  style={
                    active
                      ? {
                          borderColor: `${item.color}66`,
                          boxShadow: `0 0 28px -14px ${item.color}`,
                        }
                      : undefined
                  }
                >
                  <item.icon className="h-5 w-5" style={{ color: active ? item.color : "#8491A5" }} strokeWidth={1.8} />
                  <p className={cn("mt-2 text-[11px] font-semibold sm:text-xs", active ? "text-ice" : "text-mist")}>
                    {item.label}
                  </p>
                  <p className="mt-0.5 hidden text-[9px] leading-tight text-mist/55 sm:block">
                    {item.description}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        {formError ? (
          <div className="flex items-start gap-2.5 rounded-lg border border-red-400/25 bg-red-500/[0.07] px-3.5 py-3 text-[12px] leading-relaxed text-red-200">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{formError}</span>
          </div>
        ) : null}

        <Field
          label={isGym ? "Session name" : "Exercise name"}
          htmlFor="exerciseName"
          error={errors.exerciseName}
          hint={isGym ? "e.g. Push Day, Upper Body, Full Body Session" : "The specific variation you trained."}
        >
          <Input
            id="exerciseName"
            value={form.exerciseName}
            onChange={(event) => updateField("exerciseName", event.target.value)}
            placeholder={isGym ? "Full Body Session" : "Standard Pushups"}
            maxLength={60}
            aria-invalid={Boolean(errors.exerciseName)}
          />
          <div className="mt-2 flex flex-wrap gap-1.5">
            {suggestions.map((suggestion) => (
              <button
                key={suggestion}
                type="button"
                onClick={() => updateField("exerciseName", suggestion)}
                className="rounded-full border border-white/8 bg-white/[0.025] px-2.5 py-1 text-[10px] text-mist transition hover:border-white/15 hover:text-ice"
              >
                {suggestion}
              </button>
            ))}
          </div>
        </Field>

        {isDistance ? (
          <>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field
                label="Steps"
                htmlFor="steps"
                error={errors.steps}
                hint="Enter the step count from your watch, phone or manual count."
              >
                <div className="relative">
                  <Input
                    id="steps"
                    type="number"
                    inputMode="numeric"
                    min={1}
                    max={200000}
                    step={1}
                    value={form.steps}
                    onChange={(event) => handleStepsChange(event.target.value)}
                    placeholder="5600"
                    aria-invalid={Boolean(errors.steps)}
                  />
                  <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[10px] uppercase tracking-[0.12em] text-mist/45">
                    steps
                  </span>
                </div>
              </Field>

              <Field
                label="Distance"
                htmlFor="distanceKm"
                error={errors.distanceKm}
                hint={
                  distanceOverride
                    ? "Manual distance. The System will keep your value."
                    : "Calculated automatically from your steps and height."
                }
              >
                <div className="relative">
                  <Input
                    id="distanceKm"
                    type="number"
                    inputMode="decimal"
                    min={0.01}
                    max={500}
                    step={0.01}
                    value={form.distanceKm}
                    onChange={(event) => handleDistanceChange(event.target.value)}
                    placeholder="4.20"
                    aria-invalid={Boolean(errors.distanceKm)}
                  />
                  <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[10px] uppercase tracking-[0.12em] text-mist/45">
                    km
                  </span>
                </div>
              </Field>
            </div>

            <div className="flex flex-col gap-2.5 rounded-lg border border-white/[0.06] bg-white/[0.02] px-3.5 py-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-2.5">
                <Ruler className="mt-0.5 h-4 w-4 shrink-0 text-cyan/70" />
                <div className="text-[11px] leading-relaxed text-mist">
                  {previewDistance > 0 ? (
                    <>
                      <span className="font-semibold text-ice">
                        ≈ {previewDistance.toFixed(2)} km
                      </span>{" "}
                      from {formatNumber(Math.max(0, Math.trunc(stepsNumber)))} steps · stride{" "}
                      {stepLength.toFixed(2)} m
                      {heightCm ? (
                        <span className="text-mist/50"> (height {heightCm} cm)</span>
                      ) : (
                        <span className="text-amber-200/70">
                          {" "}
                          · using 170 cm default — set your height in Profile for a closer estimate
                        </span>
                      )}
                    </>
                  ) : (
                    <>
                      Enter steps and the System will calculate your distance. Using{" "}
                      {heightCm ? `${heightCm} cm` : "a 170 cm default"} to estimate stride length.
                    </>
                  )}
                </div>
              </div>
              {distanceOverride ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={useCalculatedDistance}
                  className="shrink-0"
                  disabled={previewDistance <= 0}
                >
                  <Wand2 className="h-3.5 w-3.5" /> Use calculated
                </Button>
              ) : null}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field
                label="Duration"
                htmlFor="durationMinutes"
                optional
                error={errors.durationMinutes}
                hint="Minutes spent moving. Used to calculate pace."
              >
                <div className="relative">
                  <Input
                    id="durationMinutes"
                    type="number"
                    inputMode="numeric"
                    min={0}
                    max={1440}
                    step={1}
                    value={form.durationMinutes}
                    onChange={(event) => updateField("durationMinutes", event.target.value)}
                    placeholder="32"
                    aria-invalid={Boolean(errors.durationMinutes)}
                  />
                  <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[10px] uppercase tracking-[0.12em] text-mist/45">
                    min
                  </span>
                </div>
              </Field>

              <Field
                label="Workout date"
                htmlFor="workoutDate"
                error={errors.workoutDate}
                hint="Your local calendar date. Future dates are rejected."
              >
                <Input
                  id="workoutDate"
                  type="date"
                  max={todayKey()}
                  value={form.workoutDate}
                  onChange={(event) => updateField("workoutDate", event.target.value)}
                  aria-invalid={Boolean(errors.workoutDate)}
                />
              </Field>
            </div>
          </>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              label={isGym ? "Gym day" : "Repetitions"}
              htmlFor="repetitions"
              error={errors.repetitions}
              hint={
                isGym
                  ? "One gym day per unique calendar date. Counts toward rank and earns 30 XP."
                  : "Positive whole number. Multiple records are aggregated."
              }
            >
              <div className="relative">
                <Input
                  id="repetitions"
                  type="number"
                  inputMode="numeric"
                  min={isGym ? 0 : 1}
                  max={10000}
                  step={1}
                  value={isGym ? "0" : form.repetitions}
                  disabled={isGym}
                  onChange={(event) => updateField("repetitions", event.target.value)}
                  placeholder={isGym ? "0" : "0"}
                  className={isGym ? "opacity-50" : undefined}
                  aria-invalid={Boolean(errors.repetitions)}
                />
                <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[10px] uppercase tracking-[0.12em] text-mist/45">
                  {isGym ? "fixed" : meta.unit}
                </span>
              </div>
            </Field>

            <Field
              label="Workout date"
              htmlFor="workoutDate"
              error={errors.workoutDate}
              hint="Your local calendar date. Future dates are rejected."
            >
              <Input
                id="workoutDate"
                type="date"
                max={todayKey()}
                value={form.workoutDate}
                onChange={(event) => updateField("workoutDate", event.target.value)}
                aria-invalid={Boolean(errors.workoutDate)}
              />
            </Field>
          </div>
        )}

        {warning ? (
          <div className="rounded-lg border border-amber-400/25 bg-amber-400/[0.06] px-3.5 py-3">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
              <div>
                <p className="text-[12px] font-medium text-amber-200">Unusually large entry</p>
                <p className="mt-1 text-[11px] leading-relaxed text-amber-100/65">{warning}</p>
                <label className="mt-2.5 flex cursor-pointer items-center gap-2 text-[11px] text-amber-100/85">
                  <input
                    type="checkbox"
                    checked={largeConfirmed}
                    onChange={(event) => setLargeConfirmed(event.target.checked)}
                    className="h-3.5 w-3.5 rounded border-amber-300/40 bg-transparent accent-amber-400"
                  />
                  I confirm this number is correct.
                </label>
              </div>
            </div>
          </div>
        ) : null}

        <Field
          label="Notes"
          htmlFor="notes"
          optional
          error={errors.notes}
          hint={`${form.notes.length}/500 characters`}
        >
          <Textarea
            id="notes"
            value={form.notes}
            onChange={(event) => updateField("notes", event.target.value)}
            placeholder="How did the session feel? Sets, form cues, energy level…"
            maxLength={500}
          />
        </Field>

        <div className="flex items-start gap-2 rounded-lg border border-white/[0.06] bg-white/[0.02] px-3 py-2.5 text-[10px] leading-relaxed text-mist/60">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-cyan/70" />
          Pushups and pullups add to lifetime totals. Gym workouts count once per unique date.
          Running and walking use steps to estimate distance, earn XP and protect your streak, but do
          not change your Hunter Rank. Editing or deleting a record triggers a full recalculation.
        </div>
      </form>
    </Modal>
  );
}
