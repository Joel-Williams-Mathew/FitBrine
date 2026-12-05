import type { AuthError, User } from "@supabase/supabase-js";
import { computeStats } from "@/domain/stats";
import { parseHunterArchive } from "@/domain/archive";
import { normaliseWeeklyTargets } from "@/domain/weekly";
import type {
  ActivityType,
  AuthSession,
  FitnessGoal,
  ExperienceLevel,
  HunterProfile,
  HunterSnapshot,
  ProfilePatch,
  RankHistoryEntry,
  RegisterInput,
  SettingsPatch,
  UserAchievement,
  UserSettings,
  Workout,
  WorkoutInput,
  XpRecord,
} from "@/domain/types";
import { validateWorkout } from "@/domain/validation";
import { requireSupabase, supabase } from "@/lib/supabase";
import {
  RepositoryError,
  type HunterRepository,
  type PasswordResetResult,
  type SignUpResult,
  type SystemStats,
} from "./repository";

interface ProfileRow {
  id: string;
  user_id: string;
  username: string;
  avatar_url: string | null;
  bio: string | null;
  age: number | null;
  height_cm: number | null;
  weight_kg: number | null;
  fitness_goal: FitnessGoal | null;
  experience_level: ExperienceLevel | null;
  created_at: string;
  updated_at: string;
}

interface WorkoutRow {
  id: string;
  user_id: string;
  activity_type: ActivityType;
  exercise_name: string;
  repetitions: number;
  distance_km: number | null;
  steps: number | null;
  duration_minutes: number | null;
  workout_date: string;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

interface StatsRow {
  user_id: string;
  total_pushups: number;
  total_pullups: number;
  total_gym_days: number;
  total_distance_km: number | null;
  total_steps: number | null;
  total_run_distance_km: number | null;
  total_walk_distance_km: number | null;
  total_run_days: number | null;
  total_walk_days: number | null;
  total_active_days: number;
  current_streak: number;
  longest_streak: number;
  total_workouts: number;
  monthly_max_active_days: number;
  rank_stage_index: number;
}

interface RankRow {
  id: string;
  user_id: string;
  previous_rank: string;
  previous_subrank: string;
  new_rank: string;
  new_subrank: string;
  previous_stage_index: number;
  new_stage_index: number;
  promotion_date: string;
}

interface AchievementRow {
  id: string;
  user_id: string;
  achievement_id: string;
  unlocked_at: string;
}

interface XpRow {
  id: string;
  user_id: string;
  amount: number;
  reason: string;
  created_at: string;
}

interface SettingsRow {
  user_id: string;
  notifications_enabled: boolean;
  rank_up_notifications: boolean;
  achievement_notifications: boolean;
  streak_notifications: boolean;
  weekly_summary: boolean;
  weekly_targets?: Partial<Record<"pushups" | "pullups" | "gym" | "run" | "walk", number>> | null;
  updated_at: string;
}

function mapSession(user: User): AuthSession {
  return {
    user: {
      id: user.id,
      email: user.email ?? "",
      createdAt: user.created_at,
    },
  };
}

function asArray<T>(value: unknown): T[] {
  return Array.isArray(value) ? (value as T[]) : [];
}

function fail(error: AuthError | { message?: string; code?: string } | null, fallback: string): never {
  const message = error?.message?.toLowerCase() ?? "";
  if (message.includes("invalid login credentials")) {
    throw new RepositoryError("AUTH_FAILED", "Invalid email or password.");
  }
  if (message.includes("email not confirmed")) {
    throw new RepositoryError(
      "EMAIL_NOT_CONFIRMED",
      "Confirm your email before entering the System. Check your inbox.",
    );
  }
  if (message.includes("already registered") || message.includes("already been registered")) {
    throw new RepositoryError("EMAIL_IN_USE", "An account with this email already exists.");
  }
  if (message.includes("duplicate key") || message.includes("unique constraint")) {
    throw new RepositoryError("CONFLICT", "That value is already in use.");
  }
  if (message.includes("password should be")) {
    throw new RepositoryError("WEAK_PASSWORD", "Password does not meet the security requirements.");
  }
  if (message.includes("rate limit")) {
    throw new RepositoryError("RATE_LIMIT", "Too many attempts. Wait a moment and try again.");
  }
  throw new RepositoryError("SYSTEM", error?.message || fallback);
}

function mapProfile(row: ProfileRow): HunterProfile {
  return {
    id: row.id,
    userId: row.user_id,
    username: row.username,
    avatarUrl: row.avatar_url,
    bio: row.bio ?? "",
    age: row.age,
    heightCm: row.height_cm,
    weightKg: row.weight_kg,
    fitnessGoal: row.fitness_goal,
    experienceLevel: row.experience_level,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function distanceColumns(input: WorkoutInput): Partial<{
  distance_km: number;
  steps: number;
  duration_minutes: number;
}> {
  if (input.activityType === "run" || input.activityType === "walk") {
    return {
      distance_km: input.distanceKm,
      steps: input.steps,
      duration_minutes: input.durationMinutes,
    };
  }
  return {};
}

function mapWorkout(row: WorkoutRow): Workout {
  return {
    id: row.id,
    userId: row.user_id,
    activityType: row.activity_type,
    exerciseName: row.exercise_name,
    repetitions: row.repetitions,
    distanceKm: row.distance_km ?? 0,
    steps: row.steps ?? 0,
    durationMinutes: row.duration_minutes ?? 0,
    workoutDate: row.workout_date,
    notes: row.notes ?? "",
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapRank(row: RankRow): RankHistoryEntry {
  return {
    id: row.id,
    userId: row.user_id,
    previousRank: row.previous_rank,
    previousSubrank: row.previous_subrank,
    newRank: row.new_rank,
    newSubrank: row.new_subrank,
    previousStageIndex: row.previous_stage_index,
    newStageIndex: row.new_stage_index,
    promotionDate: row.promotion_date,
  };
}

function mapSettings(row: SettingsRow | null, userId: string): UserSettings {
  return {
    userId,
    notificationsEnabled: row?.notifications_enabled ?? true,
    rankUpNotifications: row?.rank_up_notifications ?? true,
    achievementNotifications: row?.achievement_notifications ?? true,
    streakNotifications: row?.streak_notifications ?? true,
    weeklySummary: row?.weekly_summary ?? true,
    weeklyTargets: normaliseWeeklyTargets(row?.weekly_targets),
    updatedAt: row?.updated_at ?? new Date().toISOString(),
  };
}

export class SupabaseRepository implements HunterRepository {
  readonly mode = "supabase" as const;

  private client() {
    return requireSupabase();
  }

  private async currentUser(): Promise<User> {
    const { data, error } = await this.client().auth.getSession();
    if (error) fail(error, "Could not verify your session.");
    if (!data.session?.user) {
      throw new RepositoryError("NO_SESSION", "Your session has expired. Sign in again.");
    }
    return data.session.user;
  }

  async getSession(): Promise<AuthSession | null> {
    if (!supabase) return null;
    const { data, error } = await supabase.auth.getSession();
    if (error || !data.session) return null;
    return mapSession(data.session.user);
  }

  async getSystemStats(): Promise<SystemStats> {
    const { data, error } = await this.client().rpc("get_public_stats");
    if (error) fail(error, "Could not load the Hunter census.");
    const payload = data as { hunters?: number } | number | null;
    const raw = typeof payload === "number" ? payload : Number(payload?.hunters ?? 0);
    return { hunters: Number.isFinite(raw) ? Math.max(0, Math.trunc(raw)) : 0 };
  }

  async signIn(email: string, password: string): Promise<AuthSession> {
    const { data, error } = await this.client().auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    });
    if (error) fail(error, "Could not sign in.");
    if (!data.session) throw new RepositoryError("AUTH_FAILED", "Could not start a session.");
    return mapSession(data.session.user);
  }

  async signUp(input: RegisterInput): Promise<SignUpResult> {
    const { data, error } = await this.client().auth.signUp({
      email: input.email.trim().toLowerCase(),
      password: input.password,
      options: {
        data: { username: input.username.trim() },
        emailRedirectTo: `${window.location.origin}/login?confirmed=1`,
      },
    });
    if (error) fail(error, "Could not create your Hunter account.");
    if (!data.session) return { session: null, requiresEmailConfirmation: true };
    return { session: mapSession(data.session.user), requiresEmailConfirmation: false };
  }

  async signOut(): Promise<void> {
    if (!supabase) return;
    const { error } = await supabase.auth.signOut();
    if (error) fail(error, "Could not sign out.");
  }

  async sendPasswordReset(email: string): Promise<PasswordResetResult> {
    const { error } = await this.client().auth.resetPasswordForEmail(email.trim().toLowerCase(), {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    if (error) fail(error, "Could not send a recovery link.");
    return {};
  }

  async resetPassword(_token: string | null, newPassword: string): Promise<void> {
    const client = this.client();
    const { data } = await client.auth.getSession();
    if (!data.session) {
      throw new RepositoryError(
        "INVALID_TOKEN",
        "This recovery link is invalid or has expired. Request a new one.",
      );
    }
    const { error } = await client.auth.updateUser({ password: newPassword });
    if (error) fail(error, "Could not update your password.");
  }

  async changePassword(currentPassword: string, newPassword: string): Promise<void> {
    const client = this.client();
    const user = await this.currentUser();
    if (!user.email) throw new RepositoryError("SYSTEM", "This account has no email address.");
    const { error: authError } = await client.auth.signInWithPassword({
      email: user.email,
      password: currentPassword,
    });
    if (authError) {
      throw new RepositoryError("AUTH_FAILED", "Current password is incorrect.", {
        currentPassword: "Current password is incorrect.",
      });
    }
    const { error } = await client.auth.updateUser({ password: newPassword });
    if (error) fail(error, "Could not update your password.");
  }

  private async ensureProfile(user: User): Promise<ProfileRow> {
    const client = this.client();
    const userId = user.id;
    const { data, error } = await client
      .from("profiles")
      .select("*")
      .eq("user_id", userId)
      .maybeSingle();
    if (error) fail(error, "Could not load your Hunter profile.");
    if (data) return data as ProfileRow;

    const rawUsername =
      (user.user_metadata?.username as string | undefined) ??
      `Hunter_${userId.replace(/-/g, "").slice(0, 6)}`;
    const username = rawUsername.slice(0, 20);
    const { data: created, error: insertError } = await client
      .from("profiles")
      .insert({ user_id: userId, username })
      .select("*")
      .single();
    if (insertError) {
      // A concurrent trigger may have created it between the two statements.
      const { data: retry } = await client
        .from("profiles")
        .select("*")
        .eq("user_id", userId)
        .maybeSingle();
      if (retry) return retry as ProfileRow;
      fail(insertError, "Could not create your Hunter profile.");
    }
    return created as ProfileRow;
  }

  async loadSnapshot(): Promise<HunterSnapshot> {
    const client = this.client();
    const user = await this.currentUser();
    const userId = user.id;
    const profileRow = await this.ensureProfile(user);

    const [workoutsRes, statsRes, rankRes, achievementsRes, xpRes, settingsRes] =
      await Promise.all([
        client
          .from("workouts")
          .select("*")
          .eq("user_id", userId)
          .order("workout_date", { ascending: false }),
        client.from("fitness_statistics").select("*").eq("user_id", userId).maybeSingle(),
        client
          .from("rank_history")
          .select("*")
          .eq("user_id", userId)
          .order("promotion_date", { ascending: false }),
        client
          .from("user_achievements")
          .select("*")
          .eq("user_id", userId)
          .order("unlocked_at", { ascending: false }),
        client.from("xp_records").select("*").eq("user_id", userId),
        client.from("user_settings").select("*").eq("user_id", userId).maybeSingle(),
      ]);

    if (workoutsRes.error) fail(workoutsRes.error, "Could not load your workouts.");
    if (rankRes.error) fail(rankRes.error, "Could not load rank history.");
    if (achievementsRes.error) fail(achievementsRes.error, "Could not load achievements.");
    if (xpRes.error) fail(xpRes.error, "Could not load account XP.");

    const workouts = asArray<WorkoutRow>(workoutsRes.data).map(mapWorkout);
    const computed = computeStats(workouts);
    const statsRow = (statsRes.data as StatsRow | null) ?? null;

    const stats = statsRow
      ? {
          ...computed,
          totalPushups: statsRow.total_pushups,
          totalPullups: statsRow.total_pullups,
          totalGymDays: statsRow.total_gym_days,
          totalDistanceKm: statsRow.total_distance_km ?? computed.totalDistanceKm,
          totalSteps: statsRow.total_steps ?? computed.totalSteps,
          totalRunDistanceKm: statsRow.total_run_distance_km ?? computed.totalRunDistanceKm,
          totalWalkDistanceKm: statsRow.total_walk_distance_km ?? computed.totalWalkDistanceKm,
          totalRunDays: statsRow.total_run_days ?? computed.totalRunDays,
          totalWalkDays: statsRow.total_walk_days ?? computed.totalWalkDays,
          totalActiveDays: statsRow.total_active_days,
          currentStreak: statsRow.current_streak,
          longestStreak: statsRow.longest_streak,
          totalWorkouts: statsRow.total_workouts,
          monthlyMaxActiveDays: statsRow.monthly_max_active_days ?? computed.monthlyMaxActiveDays,
        }
      : computed;

    return {
      profile: mapProfile(profileRow),
      workouts,
      stats,
      rankHistory: asArray<RankRow>(rankRes.data).map(mapRank),
      userAchievements: asArray<AchievementRow>(achievementsRes.data).map(
        (row): UserAchievement => ({
          id: row.id,
          userId: row.user_id,
          achievementId: row.achievement_id,
          unlockedAt: row.unlocked_at,
        }),
      ),
      xpRecords: asArray<XpRow>(xpRes.data).map(
        (row): XpRecord => ({
          id: row.id,
          userId: row.user_id,
          amount: row.amount,
          reason: row.reason,
          createdAt: row.created_at,
        }),
      ),
      settings: mapSettings(settingsRes.data as SettingsRow | null, userId),
    };
  }

  private async validateInput(input: WorkoutInput): Promise<WorkoutInput> {
    const validation = validateWorkout(input);
    if (!validation.success || !validation.data) {
      throw new RepositoryError(
        "VALIDATION",
        "Please correct the highlighted fields.",
        validation.errors,
      );
    }
    return validation.data;
  }

  private async recalculate(): Promise<void> {
    const { error } = await this.client().rpc("recalculate_hunter");
    if (error) fail(error, "The System could not recalculate your Hunter record.");
  }

  async addWorkout(input: WorkoutInput): Promise<HunterSnapshot> {
    const clean = await this.validateInput(input);
    const user = await this.currentUser();
    const { error } = await this.client().from("workouts").insert({
      user_id: user.id,
      activity_type: clean.activityType,
      exercise_name: clean.exerciseName,
      repetitions: clean.repetitions,
      ...distanceColumns(clean),
      workout_date: clean.workoutDate,
      notes: clean.notes,
    });
    if (error) {
      if (error.code === "23505") {
        throw new RepositoryError(
          "DUPLICATE",
          "An identical workout already exists on this date. Edit that record instead.",
        );
      }
      fail(error, "Could not record your workout.");
    }
    await this.recalculate();
    return this.loadSnapshot();
  }

  async updateWorkout(id: string, input: WorkoutInput): Promise<HunterSnapshot> {
    const clean = await this.validateInput(input);
    const user = await this.currentUser();
    const { data, error } = await this.client()
      .from("workouts")
      .update({
        activity_type: clean.activityType,
        exercise_name: clean.exerciseName,
        repetitions: clean.repetitions,
        distance_km: clean.distanceKm,
        steps: clean.steps,
        duration_minutes: clean.durationMinutes,
        workout_date: clean.workoutDate,
        notes: clean.notes,
        updated_at: new Date().toISOString(),
      })
      .eq("id", id)
      .eq("user_id", user.id)
      .select("id")
      .maybeSingle();
    if (error) {
      if (error.code === "23505") {
        throw new RepositoryError(
          "DUPLICATE",
          "An identical workout already exists on this date. Edit that record instead.",
        );
      }
      fail(error, "Could not update this workout.");
    }
    if (!data) throw new RepositoryError("NOT_FOUND", "Workout record not found.");
    await this.recalculate();
    return this.loadSnapshot();
  }

  async deleteWorkout(id: string): Promise<HunterSnapshot> {
    const user = await this.currentUser();
    const { data, error } = await this.client()
      .from("workouts")
      .delete()
      .eq("id", id)
      .eq("user_id", user.id)
      .select("id")
      .maybeSingle();
    if (error) fail(error, "Could not delete this workout.");
    if (!data) throw new RepositoryError("NOT_FOUND", "Workout record not found.");
    await this.recalculate();
    return this.loadSnapshot();
  }

  async updateProfile(patch: ProfilePatch): Promise<HunterSnapshot> {
    const user = await this.currentUser();
    const update: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (patch.username !== undefined) update.username = patch.username.trim();
    if (patch.avatarUrl !== undefined) update.avatar_url = patch.avatarUrl;
    if (patch.bio !== undefined) update.bio = patch.bio;
    if (patch.age !== undefined) update.age = patch.age;
    if (patch.heightCm !== undefined) update.height_cm = patch.heightCm;
    if (patch.weightKg !== undefined) update.weight_kg = patch.weightKg;
    if (patch.fitnessGoal !== undefined) update.fitness_goal = patch.fitnessGoal;
    if (patch.experienceLevel !== undefined) update.experience_level = patch.experienceLevel;

    const { error } = await this.client()
      .from("profiles")
      .update(update)
      .eq("user_id", user.id);
    if (error) {
      if (error.code === "23505") {
        throw new RepositoryError("USERNAME_TAKEN", "That Hunter name is already taken.", {
          username: "That Hunter name is already taken.",
        });
      }
      fail(error, "Could not update your profile.");
    }
    return this.loadSnapshot();
  }

  async updateSettings(patch: SettingsPatch): Promise<HunterSnapshot> {
    const user = await this.currentUser();
    const update: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (patch.notificationsEnabled !== undefined)
      update.notifications_enabled = patch.notificationsEnabled;
    if (patch.rankUpNotifications !== undefined)
      update.rank_up_notifications = patch.rankUpNotifications;
    if (patch.achievementNotifications !== undefined)
      update.achievement_notifications = patch.achievementNotifications;
    if (patch.streakNotifications !== undefined)
      update.streak_notifications = patch.streakNotifications;
    if (patch.weeklySummary !== undefined) update.weekly_summary = patch.weeklySummary;
    if (patch.weeklyTargets !== undefined)
      update.weekly_targets = normaliseWeeklyTargets(patch.weeklyTargets);

    const { error } = await this.client()
      .from("user_settings")
      .upsert({ user_id: user.id, ...update }, { onConflict: "user_id" });
    if (error) fail(error, "Could not save notification preferences.");
    return this.loadSnapshot();
  }

  async uploadAvatar(file: File): Promise<string> {
    if (!file.type.startsWith("image/")) {
      throw new RepositoryError("VALIDATION", "Choose an image file.");
    }
    if (file.size > 5 * 1024 * 1024) {
      throw new RepositoryError("VALIDATION", "Image must be smaller than 5 MB.");
    }
    const user = await this.currentUser();
    const client = this.client();
    const extension = file.name.split(".").pop()?.toLowerCase() || "jpg";
    const path = `${user.id}/avatar-${Date.now()}.${extension}`;
    const { error } = await client.storage.from("avatars").upload(path, file, {
      cacheControl: "3600",
      upsert: true,
      contentType: file.type,
    });
    if (error) {
      throw new RepositoryError(
        "UPLOAD_FAILED",
        "Could not upload your avatar. Make sure the public 'avatars' storage bucket exists.",
      );
    }
    const { data } = client.storage.from("avatars").getPublicUrl(path);
    return data.publicUrl;
  }

  async exportData(): Promise<unknown> {
    const user = await this.currentUser();
    const snapshot = await this.loadSnapshot();
    return {
      exportedAt: new Date().toISOString(),
      mode: "supabase",
      account: { id: user.id, email: user.email, createdAt: user.created_at },
      ...snapshot,
    };
  }

  async importData(payload: unknown): Promise<HunterSnapshot> {
    const user = await this.currentUser();
    const archive = parseHunterArchive(payload);

    if (Object.keys(archive.profile).length > 0) {
      try {
        await this.updateProfile(archive.profile);
      } catch (error) {
        // A username collision should not block the workout history.
        if (error instanceof RepositoryError && error.code === "USERNAME_TAKEN") {
          const { username: _ignored, ...rest } = archive.profile;
          if (Object.keys(rest).length > 0) await this.updateProfile(rest);
        } else {
          throw error;
        }
      }
    }

    if (Object.keys(archive.settings).length > 0) {
      await this.updateSettings(archive.settings);
    }

    const client = this.client();
    const rows = archive.workouts.map((workout) => ({
      user_id: user.id,
      activity_type: workout.activityType,
      exercise_name: workout.exerciseName,
      repetitions: workout.repetitions,
      ...distanceColumns(workout),
      workout_date: workout.workoutDate,
      notes: workout.notes,
    }));

    for (let index = 0; index < rows.length; index += 400) {
      const chunk = rows.slice(index, index + 400);
      const { error } = await client.from("workouts").insert(chunk);
      if (!error) continue;
      if (error.code !== "23505") fail(error, "Could not import your workouts.");
      // A duplicate rejected the batch; retry row by row so the rest still land.
      for (const row of chunk) {
        const { error: rowError } = await client.from("workouts").insert(row);
        if (rowError && rowError.code !== "23505") {
          fail(rowError, "Could not import your workouts.");
        }
      }
    }

    if (rows.length > 0) await this.recalculate();
    return this.loadSnapshot();
  }
}

export const supabaseRepository = new SupabaseRepository();
