import { z } from "zod";
import { isFutureDateKey, isValidDateKey, todayKey } from "@/lib/dates";
import { isDistanceActivity } from "./stride";
import type { ActivityType, Workout, WorkoutInput } from "./types";

const activityEnum = z.enum(["pushups", "pullups", "gym", "run", "walk"], {
  message: "Choose a workout category.",
});

export const workoutSchema = z
  .object({
    activityType: activityEnum,
    exerciseName: z
      .string()
      .trim()
      .min(2, "Exercise name must be at least 2 characters.")
      .max(60, "Exercise name must be 60 characters or fewer."),
    repetitions: z
      .number({ message: "Enter a valid repetition count." })
      .int("Repetitions must be a whole number.")
      .min(0, "Repetitions cannot be negative.")
      .max(10000, "That entry is too large. Maximum is 10,000."),
    distanceKm: z
      .number({ message: "Enter a valid distance." })
      .min(0, "Distance cannot be negative.")
      .max(500, "That distance is too large. Maximum is 500 km.")
      .default(0),
    steps: z
      .number({ message: "Enter a valid step count." })
      .int("Steps must be a whole number.")
      .min(0, "Steps cannot be negative.")
      .max(200000, "That step count is too large. Maximum is 200,000.")
      .default(0),
    durationMinutes: z
      .number({ message: "Enter a valid duration." })
      .int("Duration must be a whole number of minutes.")
      .min(0, "Duration cannot be negative.")
      .max(1440, "Duration cannot exceed 24 hours.")
      .default(0),
    workoutDate: z
      .string()
      .min(1, "Choose a workout date.")
      .refine(isValidDateKey, "Enter a valid date.")
      .refine((date) => !isFutureDateKey(date), "Workout date cannot be in the future."),
    notes: z.string().trim().max(500, "Notes must be 500 characters or fewer.").default(""),
  })
  .superRefine((value, ctx) => {
    if (value.activityType === "gym") {
      if (value.repetitions !== 0) {
        ctx.addIssue({
          code: "custom",
          path: ["repetitions"],
          message: "Gym workouts do not require a repetition count.",
        });
      }
      return;
    }
    if (isDistanceActivity(value.activityType)) {
      if (value.repetitions !== 0) {
        ctx.addIssue({
          code: "custom",
          path: ["repetitions"],
          message: "Running and walking are measured by distance and steps, not repetitions.",
        });
      }
      if (value.steps < 1) {
        ctx.addIssue({
          code: "custom",
          path: ["steps"],
          message: "Enter the number of steps you took.",
        });
      }
      if (value.distanceKm <= 0) {
        ctx.addIssue({
          code: "custom",
          path: ["distanceKm"],
          message: "Distance must be greater than zero.",
        });
      }
      return;
    }
    if (value.repetitions < 1) {
      ctx.addIssue({
        code: "custom",
        path: ["repetitions"],
        message: "Repetitions must be a positive integer.",
      });
    }
  });

export type WorkoutFormValues = z.infer<typeof workoutSchema>;

export function validateWorkout(input: WorkoutInput): {
  success: boolean;
  errors: Record<string, string>;
  data?: WorkoutInput;
} {
  const result = workoutSchema.safeParse(input);
  if (!result.success) {
    const errors: Record<string, string> = {};
    for (const issue of result.error.issues) {
      const key = issue.path[0]?.toString() ?? "form";
      if (!errors[key]) errors[key] = issue.message;
    }
    return { success: false, errors };
  }
  return {
    success: true,
    errors: {},
    data: {
      activityType: result.data.activityType as ActivityType,
      exerciseName: result.data.exerciseName,
      repetitions: result.data.repetitions,
      distanceKm: result.data.distanceKm,
      steps: result.data.steps,
      durationMinutes: result.data.durationMinutes,
      workoutDate: result.data.workoutDate,
      notes: result.data.notes,
    },
  };
}

export const LARGE_ENTRY_THRESHOLDS = {
  pushups: 500,
  pullups: 150,
  steps: 50000,
  distanceKm: 60,
} as const;

export function largeEntryWarning(input: {
  activityType: ActivityType;
  repetitions: number;
  steps: number;
  distanceKm: number;
}): string | null {
  if (input.activityType === "pushups" && input.repetitions > LARGE_ENTRY_THRESHOLDS.pushups) {
    return `That is more than ${LARGE_ENTRY_THRESHOLDS.pushups} pushups in a single record. Please confirm the number is correct.`;
  }
  if (input.activityType === "pullups" && input.repetitions > LARGE_ENTRY_THRESHOLDS.pullups) {
    return `That is more than ${LARGE_ENTRY_THRESHOLDS.pullups} pullups in a single record. Please confirm the number is correct.`;
  }
  if (isDistanceActivity(input.activityType)) {
    if (input.steps > LARGE_ENTRY_THRESHOLDS.steps) {
      return `That is more than ${LARGE_ENTRY_THRESHOLDS.steps.toLocaleString()} steps in a single record. Please confirm the number is correct.`;
    }
    if (input.distanceKm > LARGE_ENTRY_THRESHOLDS.distanceKm) {
      return `That is more than ${LARGE_ENTRY_THRESHOLDS.distanceKm} km in a single record. Please confirm the distance is correct.`;
    }
  }
  return null;
}

export function isDuplicateWorkout(
  workouts: Workout[],
  input: WorkoutInput,
  editingId?: string,
): boolean {
  const normalisedName = input.exerciseName.trim().toLowerCase();
  return workouts.some(
    (workout) =>
      workout.id !== editingId &&
      workout.activityType === input.activityType &&
      workout.workoutDate === input.workoutDate &&
      workout.repetitions === input.repetitions &&
      (workout.distanceKm ?? 0) === input.distanceKm &&
      (workout.steps ?? 0) === input.steps &&
      workout.exerciseName.trim().toLowerCase() === normalisedName,
  );
}

// ── Auth ────────────────────────────────────────────────────────────────────
export const emailSchema = z
  .string()
  .trim()
  .min(1, "Email is required.")
  .email("Enter a valid email address.");

export const passwordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters.")
  .max(72, "Password must be 72 characters or fewer.");

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Password is required."),
});

export const registerSchema = z
  .object({
    username: z
      .string()
      .trim()
      .min(3, "Hunter name must be at least 3 characters.")
      .max(20, "Hunter name must be 20 characters or fewer.")
      .regex(
        /^[a-zA-Z0-9_]+$/,
        "Hunter name may only contain letters, numbers and underscores.",
      ),
    email: emailSchema,
    password: passwordSchema,
    confirmPassword: z.string().min(1, "Confirm your password."),
    acceptedTerms: z.literal(true, { message: "You must accept the Hunter Code." }),
  })
  .refine((value) => value.password === value.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match.",
  });

export const forgotPasswordSchema = z.object({
  email: emailSchema,
});

export const resetPasswordSchema = z
  .object({
    password: passwordSchema,
    confirmPassword: z.string().min(1, "Confirm your password."),
  })
  .refine((value) => value.password === value.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match.",
  });

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Current password is required."),
    password: passwordSchema,
    confirmPassword: z.string().min(1, "Confirm your password."),
  })
  .refine((value) => value.password === value.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match.",
  });

// ── Profile ─────────────────────────────────────────────────────────────────
export const profileSchema = z.object({
  username: z
    .string()
    .trim()
    .min(3, "Hunter name must be at least 3 characters.")
    .max(20, "Hunter name must be 20 characters or fewer.")
    .regex(/^[a-zA-Z0-9_]+$/, "Use letters, numbers and underscores only."),
  bio: z.string().trim().max(160, "Bio must be 160 characters or fewer.").default(""),
  age: z
    .number({ message: "Enter a valid age." })
    .int("Age must be a whole number.")
    .min(13, "You must be at least 13.")
    .max(100, "Enter a valid age.")
    .nullable(),
  heightCm: z
    .number({ message: "Enter a valid height." })
    .min(80, "Height must be at least 80 cm.")
    .max(260, "Height must be 260 cm or less.")
    .nullable(),
  weightKg: z
    .number({ message: "Enter a valid weight." })
    .min(25, "Weight must be at least 25 kg.")
    .max(400, "Weight must be 400 kg or less.")
    .nullable(),
  fitnessGoal: z
    .enum(["build_strength", "build_muscle", "lose_fat", "improve_endurance", "general_fitness"])
    .nullable(),
  experienceLevel: z.enum(["beginner", "intermediate", "advanced", "elite"]).nullable(),
});

export function fieldErrors(error: z.ZodError): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path[0]?.toString() ?? "form";
    if (!errors[key]) errors[key] = issue.message;
  }
  return errors;
}

export function isGymWorkout(activityType: ActivityType): boolean {
  return activityType === "gym";
}

export const AUXILIARY_EXERCISES: Record<ActivityType, string[]> = {
  pushups: ["Standard Pushups", "Incline Pushups", "Diamond Pushups", "Archer Pushups"],
  pullups: ["Standard Pullups", "Chin-ups", "Neutral Grip Pullups", "Weighted Pullups"],
  gym: ["Full Body Session", "Upper Body", "Lower Body", "Push Day", "Pull Day", "Leg Day"],
  run: ["Morning Run", "Easy Run", "Tempo Run", "Interval Run", "Long Run", "Treadmill Run"],
  walk: ["Evening Walk", "Recovery Walk", "Brisk Walk", "Nature Walk", "Treadmill Walk"],
};

export function defaultExerciseName(activityType: ActivityType): string {
  return AUXILIARY_EXERCISES[activityType][0]!;
}

export function todayWorkoutDate(): string {
  return todayKey();
}
