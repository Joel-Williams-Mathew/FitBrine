export type ActivityType = "pushups" | "pullups" | "gym" | "run" | "walk";

/** Activities measured by distance and steps rather than repetitions. */
export type DistanceActivityType = Extract<ActivityType, "run" | "walk">;

export type FitnessGoal =
  | "build_strength"
  | "build_muscle"
  | "lose_fat"
  | "improve_endurance"
  | "general_fitness";

export type ExperienceLevel = "beginner" | "intermediate" | "advanced" | "elite";

/**
 * Self-set weekly goals. Units:
 * pushups/pullups = repetitions, gym = unique gym days, run/walk = kilometres.
 * A value of 0 disables that target.
 */
export interface WeeklyTargets {
  pushups: number;
  pullups: number;
  gym: number;
  run: number;
  walk: number;
}

export interface HunterProfile {
  id: string;
  userId: string;
  username: string;
  avatarUrl: string | null;
  bio: string;
  age: number | null;
  heightCm: number | null;
  weightKg: number | null;
  fitnessGoal: FitnessGoal | null;
  experienceLevel: ExperienceLevel | null;
  createdAt: string;
  updatedAt: string;
}

export interface Workout {
  id: string;
  userId: string;
  activityType: ActivityType;
  exerciseName: string;
  /** 0 for gym, run and walk workouts. Always a positive integer otherwise. */
  repetitions: number;
  /** Distance in kilometres for run/walk records. 0 for strength activities. */
  distanceKm: number;
  /** Step count for run/walk records. 0 for strength activities. */
  steps: number;
  /** Duration in minutes for run/walk records. 0 when it was not recorded. */
  durationMinutes: number;
  /** Local calendar date, YYYY-MM-DD. */
  workoutDate: string;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface WorkoutInput {
  activityType: ActivityType;
  exerciseName: string;
  repetitions: number;
  distanceKm: number;
  steps: number;
  durationMinutes: number;
  workoutDate: string;
  notes: string;
}

export interface FitnessStats {
  totalPushups: number;
  totalPullups: number;
  totalGymDays: number;
  /** Lifetime running + walking distance, rounded to 2 decimals. */
  totalDistanceKm: number;
  /** Lifetime running + walking steps. */
  totalSteps: number;
  totalRunDistanceKm: number;
  totalWalkDistanceKm: number;
  totalRunDays: number;
  totalWalkDays: number;
  totalActiveDays: number;
  currentStreak: number;
  longestStreak: number;
  totalWorkouts: number;
  /** Sorted unique YYYY-MM-DD active dates. */
  activeDates: string[];
  /** Sorted unique YYYY-MM-DD gym dates. */
  gymDates: string[];
  lastActiveDate: string | null;
  monthlyMaxActiveDays: number;
}

export interface RankHistoryEntry {
  id: string;
  userId: string;
  previousRank: string;
  previousSubrank: string;
  newRank: string;
  newSubrank: string;
  previousStageIndex: number;
  newStageIndex: number;
  promotionDate: string;
}

export interface UserAchievement {
  id: string;
  userId: string;
  achievementId: string;
  unlockedAt: string;
}

export interface XpRecord {
  id: string;
  userId: string;
  amount: number;
  reason: string;
  createdAt: string;
}

export interface UserSettings {
  userId: string;
  notificationsEnabled: boolean;
  rankUpNotifications: boolean;
  achievementNotifications: boolean;
  streakNotifications: boolean;
  weeklySummary: boolean;
  weeklyTargets: WeeklyTargets;
  updatedAt: string;
}

export interface HunterSnapshot {
  profile: HunterProfile;
  workouts: Workout[];
  stats: FitnessStats;
  rankHistory: RankHistoryEntry[];
  userAchievements: UserAchievement[];
  xpRecords: XpRecord[];
  settings: UserSettings;
}

export interface SessionUser {
  id: string;
  email: string;
  createdAt: string;
}

export interface AuthSession {
  user: SessionUser;
}

export interface RegisterInput {
  email: string;
  password: string;
  username: string;
}

export interface ProfilePatch {
  username?: string;
  avatarUrl?: string | null;
  bio?: string;
  age?: number | null;
  heightCm?: number | null;
  weightKg?: number | null;
  fitnessGoal?: FitnessGoal | null;
  experienceLevel?: ExperienceLevel | null;
}

export interface SettingsPatch {
  notificationsEnabled?: boolean;
  rankUpNotifications?: boolean;
  achievementNotifications?: boolean;
  streakNotifications?: boolean;
  weeklySummary?: boolean;
  weeklyTargets?: WeeklyTargets;
}

export interface AppNotification {
  id: string;
  kind: "system" | "achievement" | "rank" | "streak" | "workout";
  title: string;
  message: string;
  createdAt: string;
  read: boolean;
  href?: string;
}
