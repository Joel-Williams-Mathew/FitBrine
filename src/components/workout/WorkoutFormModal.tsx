import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, Check, Info, ShieldAlert } from "lucide-react";
import { RepositoryError } from "@/data";
import { useHunter } from "@/context/HunterContext";
import type { ActivityType, Workout } from "@/domain/types";
import {
  AUXILIARY_EXERCISES,
  defaultExerciseName,
  isDuplicateWorkout,
  largeEntryWarning,
  validateWorkout,
} from "@/domain/validation";
import { todayKey } from "@/lib/dates";
import { cn } from "@/lib/utils";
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
  workoutDate: string;
  notes: string;
}

export function WorkoutFormModal({ open, onClose, initial, presetType }: WorkoutFormModalProps) {
  const { snapshot, addWorkout, updateWorkout, busy } = useHunter();
  const [form, setForm] = useState<FormState>({
    activityType: "pushups",
    exerciseName: defaultExerciseName("pushups"),
    repetitions: "",
    workoutDate: todayKey(),
    notes: "",
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [largeConfirmed, setLargeConfirmed] = useState(false);

  useEffect(() => {
    if (!open) return;
    const type = initial?.activityType ?? presetType ?? "pushups";
    setForm({
      activityType: type,
      exerciseName: initial?.exerciseName ?? defaultExerciseName(type),
      repetitions:
        initial?.activityType === "gym"
          ? "0"
          : initial
            ? String(initial.repetitions)
            : "",
      workoutDate: initial?.workoutDate ?? todayKey(),
      notes: initial?.notes ?? "",
    });
    setErrors({});
    setFormError(null);
    setLargeConfirmed(false);
  }, [open, initial, presetType]);

  const warning = useMemo(() => {
    const repetitions = Number(form.repetitions);
    if (!Number.isFinite(repetitions)) return null;
    return largeEntryWarning(form.activityType, repetitions);
  }, [form.activityType, form.repetitions]);

  const updateField = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: "" }));
    setFormError(null);
  };

  const selectType = (type: ActivityType) => {
    setForm((current) => ({
      ...current,
      activityType: type,
      exerciseName: defaultExerciseName(type),
      repetitions: type === "gym" ? "0" : "",
    }));
    setErrors({});
    setFormError(null);
    setLargeConfirmed(false);
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setFormError(null);
    const repetitions = form.activityType === "gym" ? 0 : Number(form.repetitions);
    const payload = {
      activityType: form.activityType,
      exerciseName: form.exerciseName,
      repetitions: Number.isFinite(repetitions) ? repetitions : Number.NaN,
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

  const meta = ACTIVITY_META[form.activityType];
  const isGym = form.activityType === "gym";
  const suggestions = AUXILIARY_EXERCISES[form.activityType];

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
          <div className="grid grid-cols-3 gap-2">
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
          Pushups and pullups add to lifetime totals. Gym workouts count once per unique date. Editing
          or deleting a record triggers a full recalculation of rank and achievements.
        </div>
      </form>
    </Modal>
  );
}
