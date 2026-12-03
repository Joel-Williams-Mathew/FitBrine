import { z } from "zod";
import { isFutureDateKey, isValidDateKey, todayKey } from "@/lib/dates";
import type { ActivityType, Workout, WorkoutInput } from "./types";

const activityEnum = z.enum(["pushups", "pullups", "gym"], {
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
      workoutDate: result.data.workoutDate,
      notes: result.data.notes,
    },
  };
}

export const LARGE_ENTRY_THRESHOLDS = {
  pushups: 500,
  pullups: 150,
} as const;

export function largeEntryWarning(activityType: ActivityType, repetitions: number): string | null {
  if (activityType === "pushups" && repetitions > LARGE_ENTRY_THRESHOLDS.pushups) {
    return `That is more than ${LARGE_ENTRY_THRESHOLDS.pushups} pushups in a single record. Please confirm the number is correct.`;
  }
  if (activityType === "pullups" && repetitions > LARGE_ENTRY_THRESHOLDS.pullups) {
    return `That is more than ${LARGE_ENTRY_THRESHOLDS.pullups} pullups in a single record. Please confirm the number is correct.`;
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
};

export function defaultExerciseName(activityType: ActivityType): string {
  return AUXILIARY_EXERCISES[activityType][0]!;
}

export function todayWorkoutDate(): string {
  return todayKey();
}
