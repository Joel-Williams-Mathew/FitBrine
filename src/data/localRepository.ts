import {
  ACHIEVEMENTS,
  getAchievement,
  type AchievementDef,
} from "@/domain/achievements";
import { getNewlyUnlocked, type AchievementContext } from "@/domain/achievementEngine";
import { parseHunterArchive, workoutKey } from "@/domain/archive";
import { calculateRankIndex } from "@/domain/rankEngine";
import { getRankStage, rankName } from "@/domain/ranks";
import { computeStats, getTripleThreatDates } from "@/domain/stats";
import { DEFAULT_WEEKLY_TARGETS, normaliseWeeklyTargets } from "@/domain/weekly";
import type {
  AuthSession,
  FitnessGoal,
  FitnessStats,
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
import { isDuplicateWorkout, validateWorkout } from "@/domain/validation";
import { XP_CONFIG, makeXpRecord, xpForAchievement, xpForWorkout } from "@/domain/xp";
import { resizeImageToDataUrl } from "@/lib/images";
import { hashPassword, uid } from "@/lib/utils";
import {
  RepositoryError,
  type HunterRepository,
  type PasswordResetResult,
  type SignUpResult,
  type SystemStats,
} from "./repository";

const DB_KEY = "fitbrine.local.db.v1";
const SESSION_KEY = "fitbrine.local.session.v1";
const DB_VERSION = 1;
const SESSION_DAYS = 30;
const RESET_MINUTES = 30;

interface LocalUser {
  id: string;
  email: string;
  passwordHash: string;
  passwordSalt: string;
  createdAt: string;
}

interface LocalSession {
  token: string;
  userId: string;
  createdAt: string;
  expiresAt: string;
}

interface LocalResetToken {
  token: string;
  userId: string;
  expiresAt: string;
  used: boolean;
}

interface LocalDb {
  version: number;
  users: LocalUser[];
  profiles: HunterProfile[];
  workouts: Workout[];
  rankHistory: RankHistoryEntry[];
  userAchievements: UserAchievement[];
  xpRecords: XpRecord[];
  settings: UserSettings[];
  sessions: LocalSession[];
  resetTokens: LocalResetToken[];
  rankSnapshots: Record<string, number>;
}

function emptyDb(): LocalDb {
  return {
    version: DB_VERSION,
    users: [],
    profiles: [],
    workouts: [],
    rankHistory: [],
    userAchievements: [],
    xpRecords: [],
    settings: [],
    sessions: [],
    resetTokens: [],
    rankSnapshots: {},
  };
}

function defaultSettings(userId: string): UserSettings {
  return {
    userId,
    notificationsEnabled: true,
    rankUpNotifications: true,
    achievementNotifications: true,
    streakNotifications: true,
    weeklySummary: true,
    weeklyTargets: { ...DEFAULT_WEEKLY_TARGETS },
    updatedAt: new Date().toISOString(),
  };
}

function normaliseEmail(email: string): string {
  return email.trim().toLowerCase();
}

function plusDaysIso(days: number): string {
  return new Date(Date.now() + days * 86_400_000).toISOString();
}

function plusMinutesIso(minutes: number): string {
  return new Date(Date.now() + minutes * 60_000).toISOString();
}

export class LocalRepository implements HunterRepository {
  readonly mode = "local" as const;
  private db: LocalDb;

  constructor() {
    this.db = this.readDb();
    this.pruneSessions();
  }

  private readDb(): LocalDb {
    try {
      const raw = localStorage.getItem(DB_KEY);
      if (!raw) return emptyDb();
      const parsed = JSON.parse(raw) as Partial<LocalDb>;
      const workouts = Array.isArray(parsed.workouts)
        ? parsed.workouts.map((workout) => ({
            ...workout,
            distanceKm: workout.distanceKm ?? 0,
            steps: workout.steps ?? 0,
            durationMinutes: workout.durationMinutes ?? 0,
          }))
        : [];
      const settings = Array.isArray(parsed.settings)
        ? parsed.settings.map((setting) => ({
            ...setting,
            weeklyTargets: normaliseWeeklyTargets(setting.weeklyTargets),
          }))
        : [];
      return {
        ...emptyDb(),
        ...parsed,
        workouts,
        settings,
        version: DB_VERSION,
        rankSnapshots: parsed.rankSnapshots ?? {},
      };
    } catch {
      return emptyDb();
    }
  }

  private persist(): void {
    try {
      localStorage.setItem(DB_KEY, JSON.stringify(this.db));
    } catch {
      throw new RepositoryError(
        "STORAGE_FULL",
        "Local Hunter storage is full. Remove a custom avatar or export your data.",
      );
    }
  }

  private pruneSessions(): void {
    const now = Date.now();
    const before = this.db.sessions.length;
    this.db.sessions = this.db.sessions.filter((s) => new Date(s.expiresAt).getTime() > now);
    if (this.db.sessions.length !== before) this.persist();
  }

  private currentSession(): LocalSession | null {
    const token = localStorage.getItem(SESSION_KEY);
    if (!token) return null;
    const session = this.db.sessions.find((s) => s.token === token);
    if (!session) return null;
    if (new Date(session.expiresAt).getTime() <= Date.now()) {
      this.db.sessions = this.db.sessions.filter((s) => s.token !== token);
      localStorage.removeItem(SESSION_KEY);
      this.persist();
      return null;
    }
    return session;
  }

  private requireUserId(): string {
    const session = this.currentSession();
    if (!session) throw new RepositoryError("NO_SESSION", "Your session has expired. Sign in again.");
    return session.userId;
  }

  private createSession(userId: string): AuthSession {
    const token = uid("fb");
    const session: LocalSession = {
      token,
      userId,
      createdAt: new Date().toISOString(),
      expiresAt: plusDaysIso(SESSION_DAYS),
    };
    this.db.sessions.push(session);
    localStorage.setItem(SESSION_KEY, token);
    const user = this.db.users.find((u) => u.id === userId);
    if (!user) throw new RepositoryError("NOT_FOUND", "Hunter record not found.");
    return { user: { id: user.id, email: user.email, createdAt: user.createdAt } };
  }

  async getSession(): Promise<AuthSession | null> {
    const session = this.currentSession();
    if (!session) return null;
    const user = this.db.users.find((u) => u.id === session.userId);
    if (!user) return null;
    return { user: { id: user.id, email: user.email, createdAt: user.createdAt } };
  }

  async getSystemStats(): Promise<SystemStats> {
    // Re-read so the census reflects accounts created in another tab.
    return { hunters: this.readDb().users.length };
  }

  async signIn(email: string, password: string): Promise<AuthSession> {
    const user = this.db.users.find((u) => u.email === normaliseEmail(email));
    if (!user) {
      throw new RepositoryError("AUTH_FAILED", "Invalid email or password.");
    }
    const hash = await hashPassword(password, user.passwordSalt);
    if (hash !== user.passwordHash) {
      throw new RepositoryError("AUTH_FAILED", "Invalid email or password.");
    }
    const session = this.createSession(user.id);
    this.persist();
    return session;
  }

  async signUp(input: RegisterInput): Promise<SignUpResult> {
    const email = normaliseEmail(input.email);
    const username = input.username.trim();
    if (this.db.users.some((u) => u.email === email)) {
      throw new RepositoryError("EMAIL_IN_USE", "An account with this email already exists.");
    }
    if (
      this.db.profiles.some((p) => p.username.toLowerCase() === username.toLowerCase())
    ) {
      throw new RepositoryError("USERNAME_TAKEN", "That Hunter name is already taken.", {
        username: "That Hunter name is already taken.",
      });
    }

    const userId = uid("usr");
    const salt = uid("salt");
    const passwordHash = await hashPassword(input.password, salt);
    const now = new Date().toISOString();
    const user: LocalUser = {
      id: userId,
      email,
      passwordHash,
      passwordSalt: salt,
      createdAt: now,
    };
    const profile: HunterProfile = {
      id: uid("prof"),
      userId,
      username,
      avatarUrl: null,
      bio: "",
      age: null,
      heightCm: null,
      weightKg: null,
      fitnessGoal: null,
      experienceLevel: null,
      createdAt: now,
      updatedAt: now,
    };

    this.db.users.push(user);
    this.db.profiles.push(profile);
    this.db.settings.push(defaultSettings(userId));
    this.db.rankSnapshots[userId] = 0;
    const session = this.createSession(userId);
    this.persist();
    return { session, requiresEmailConfirmation: false };
  }

  async signOut(): Promise<void> {
    const token = localStorage.getItem(SESSION_KEY);
    if (token) {
      this.db.sessions = this.db.sessions.filter((s) => s.token !== token);
      localStorage.removeItem(SESSION_KEY);
      this.persist();
    }
  }

  async sendPasswordReset(email: string): Promise<PasswordResetResult> {
    const user = this.db.users.find((u) => u.email === normaliseEmail(email));
    if (!user) return {};
    const token = uid("reset");
    this.db.resetTokens.push({
      token,
      userId: user.id,
      expiresAt: plusMinutesIso(RESET_MINUTES),
      used: false,
    });
    // Keep only the 5 newest useful reset tokens per user.
    this.db.resetTokens = this.db.resetTokens
      .filter((t) => t.userId !== user.id || !t.used)
      .slice(-25);
    this.persist();
    return {
      demoUrl: `${window.location.origin}/reset-password?token=${encodeURIComponent(token)}`,
    };
  }

  async resetPassword(token: string | null, newPassword: string): Promise<void> {
    if (!token) throw new RepositoryError("INVALID_TOKEN", "This recovery link is invalid.");
    const reset = this.db.resetTokens.find((t) => t.token === token);
    if (!reset || reset.used || new Date(reset.expiresAt).getTime() <= Date.now()) {
      throw new RepositoryError(
        "INVALID_TOKEN",
        "This recovery link is invalid or has expired. Request a new one.",
      );
    }
    const user = this.db.users.find((u) => u.id === reset.userId);
    if (!user) throw new RepositoryError("INVALID_TOKEN", "This recovery link is invalid.");

    const salt = uid("salt");
    user.passwordSalt = salt;
    user.passwordHash = await hashPassword(newPassword, salt);
    reset.used = true;
    this.db.sessions = this.db.sessions.filter((s) => s.userId !== user.id);
    localStorage.removeItem(SESSION_KEY);
    this.persist();
  }

  async changePassword(currentPassword: string, newPassword: string): Promise<void> {
    const userId = this.requireUserId();
    const user = this.db.users.find((u) => u.id === userId);
    if (!user) throw new RepositoryError("NOT_FOUND", "Hunter record not found.");
    const currentHash = await hashPassword(currentPassword, user.passwordSalt);
    if (currentHash !== user.passwordHash) {
      throw new RepositoryError("AUTH_FAILED", "Current password is incorrect.", {
        currentPassword: "Current password is incorrect.",
      });
    }
    const salt = uid("salt");
    user.passwordSalt = salt;
    user.passwordHash = await hashPassword(newPassword, salt);
    this.persist();
  }

  private profileFor(userId: string): HunterProfile {
    const profile = this.db.profiles.find((p) => p.userId === userId);
    if (!profile) throw new RepositoryError("NOT_FOUND", "Hunter profile not found.");
    return profile;
  }

  private settingsFor(userId: string): UserSettings {
    let settings = this.db.settings.find((s) => s.userId === userId);
    if (!settings) {
      settings = defaultSettings(userId);
      this.db.settings.push(settings);
    }
    return settings;
  }

  async loadSnapshot(): Promise<HunterSnapshot> {
    const userId = this.requireUserId();
    const profile = this.profileFor(userId);
    const workouts = this.db.workouts.filter((w) => w.userId === userId);
    const stats = computeStats(workouts);
    const rankHistory = this.db.rankHistory
      .filter((entry) => entry.userId === userId)
      .sort((a, b) => b.promotionDate.localeCompare(a.promotionDate));
    const userAchievements = this.db.userAchievements
      .filter((entry) => entry.userId === userId)
      .sort((a, b) => b.unlockedAt.localeCompare(a.unlockedAt));
    const xpRecords = this.db.xpRecords.filter((entry) => entry.userId === userId);
    const settings = this.settingsFor(userId);

    return {
      profile: { ...profile },
      workouts: workouts.map((w) => ({ ...w })),
      stats,
      rankHistory: rankHistory.map((entry) => ({ ...entry })),
      userAchievements: userAchievements.map((entry) => ({ ...entry })),
      xpRecords: xpRecords.map((entry) => ({ ...entry })),
      settings: { ...settings },
    };
  }

  private getAchievementContext(stats: FitnessStats, userId: string): AchievementContext {
    const workouts = this.db.workouts.filter((w) => w.userId === userId);
    return {
      stats,
      rankIndex: calculateRankIndex(stats),
      tripleThreatDates: getTripleThreatDates(workouts),
    };
  }

  /**
   * Recomputes the authoritative rank and unlocks any newly-earned achievements.
   * Records every crossed ranking stage, including assessment corrections.
   */
  private recalculateDerived(userId: string): void {
    const workouts = this.db.workouts.filter((w) => w.userId === userId);
    const stats = computeStats(workouts);
    const rankIndex = calculateRankIndex(stats);
    const previousIndex = this.db.rankSnapshots[userId] ?? 0;
    const now = new Date().toISOString();

    if (rankIndex > previousIndex) {
      for (let index = previousIndex + 1; index <= rankIndex; index += 1) {
        const from = getRankStage(index - 1);
        const to = getRankStage(index);
        this.db.rankHistory.push({
          id: uid("rank"),
          userId,
          previousRank: from.mainRank,
          previousSubrank: from.subrank,
          newRank: to.mainRank,
          newSubrank: to.subrank,
          previousStageIndex: index - 1,
          newStageIndex: index,
          promotionDate: now,
        });
        this.db.xpRecords.push(
          makeXpRecord(
            userId,
            XP_CONFIG.promotion,
            `Rank promotion: ${rankName(to)}`,
            uid("xp"),
            now,
          ),
        );
      }
    } else if (rankIndex < previousIndex) {
      const from = getRankStage(previousIndex);
      const to = getRankStage(rankIndex);
      this.db.rankHistory.push({
        id: uid("rank"),
        userId,
        previousRank: from.mainRank,
        previousSubrank: from.subrank,
        newRank: to.mainRank,
        newSubrank: to.subrank,
        previousStageIndex: previousIndex,
        newStageIndex: rankIndex,
        promotionDate: now,
      });
    }
    this.db.rankSnapshots[userId] = rankIndex;

    const unlockedIds = new Set(
      this.db.userAchievements.filter((a) => a.userId === userId).map((a) => a.achievementId),
    );
    const context = this.getAchievementContext(stats, userId);
    const newlyUnlocked: AchievementDef[] = getNewlyUnlocked(ACHIEVEMENTS, context, unlockedIds);

    for (const achievement of newlyUnlocked) {
      this.db.userAchievements.push({
        id: uid("ach"),
        userId,
        achievementId: achievement.id,
        unlockedAt: now,
      });
      this.db.xpRecords.push(
        makeXpRecord(
          userId,
          xpForAchievement(achievement.rarity),
          `Achievement: ${achievement.name}`,
          uid("xp"),
          now,
        ),
      );
    }
  }

  private validateAndGuard(
    userId: string,
    input: WorkoutInput,
    editingId?: string,
  ): WorkoutInput {
    const validation = validateWorkout(input);
    if (!validation.success || !validation.data) {
      throw new RepositoryError(
        "VALIDATION",
        "Please correct the highlighted fields.",
        validation.errors,
      );
    }
    const workouts = this.db.workouts.filter((w) => w.userId === userId);
    if (isDuplicateWorkout(workouts, validation.data, editingId)) {
      throw new RepositoryError(
        "DUPLICATE",
        "An identical workout already exists on this date. Edit that record instead.",
      );
    }
    return validation.data;
  }

  async addWorkout(input: WorkoutInput): Promise<HunterSnapshot> {
    const userId = this.requireUserId();
    const clean = this.validateAndGuard(userId, input);
    const now = new Date().toISOString();
    const workout: Workout = {
      id: uid("wrk"),
      userId,
      activityType: clean.activityType,
      exerciseName: clean.exerciseName,
      repetitions: clean.repetitions,
      distanceKm: clean.distanceKm,
      steps: clean.steps,
      durationMinutes: clean.durationMinutes,
      workoutDate: clean.workoutDate,
      notes: clean.notes,
      createdAt: now,
      updatedAt: now,
    };
    this.db.workouts.push(workout);
    this.db.xpRecords.push(
      makeXpRecord(
        userId,
        xpForWorkout(clean.activityType),
        `Workout recorded: ${clean.exerciseName}`,
        uid("xp"),
        now,
      ),
    );
    this.recalculateDerived(userId);
    this.persist();
    return this.loadSnapshot();
  }

  async updateWorkout(id: string, input: WorkoutInput): Promise<HunterSnapshot> {
    const userId = this.requireUserId();
    const existing = this.db.workouts.find((w) => w.id === id && w.userId === userId);
    if (!existing) throw new RepositoryError("NOT_FOUND", "Workout record not found.");
    const clean = this.validateAndGuard(userId, input, id);
    existing.activityType = clean.activityType;
    existing.exerciseName = clean.exerciseName;
    existing.repetitions = clean.repetitions;
    existing.distanceKm = clean.distanceKm;
    existing.steps = clean.steps;
    existing.durationMinutes = clean.durationMinutes;
    existing.workoutDate = clean.workoutDate;
    existing.notes = clean.notes;
    existing.updatedAt = new Date().toISOString();
    this.recalculateDerived(userId);
    this.persist();
    return this.loadSnapshot();
  }

  async deleteWorkout(id: string): Promise<HunterSnapshot> {
    const userId = this.requireUserId();
    const existing = this.db.workouts.find((w) => w.id === id && w.userId === userId);
    if (!existing) throw new RepositoryError("NOT_FOUND", "Workout record not found.");
    this.db.workouts = this.db.workouts.filter((w) => w.id !== id);
    this.recalculateDerived(userId);
    this.persist();
    return this.loadSnapshot();
  }

  async updateProfile(patch: ProfilePatch): Promise<HunterSnapshot> {
    const userId = this.requireUserId();
    const profile = this.profileFor(userId);
    if (patch.username !== undefined) {
      const username = patch.username.trim();
      if (username.length < 3 || username.length > 20 || !/^[a-zA-Z0-9_]+$/.test(username)) {
        throw new RepositoryError(
          "VALIDATION",
          "Hunter names must be 3–20 characters (letters, numbers, underscore).",
          { username: "Use 3–20 letters, numbers or underscores." },
        );
      }
      const taken = this.db.profiles.some(
        (p) => p.userId !== userId && p.username.toLowerCase() === username.toLowerCase(),
      );
      if (taken) {
        throw new RepositoryError("USERNAME_TAKEN", "That Hunter name is already taken.", {
          username: "That Hunter name is already taken.",
        });
      }
      profile.username = username;
    }
    if (patch.avatarUrl !== undefined) profile.avatarUrl = patch.avatarUrl;
    if (patch.bio !== undefined) profile.bio = patch.bio.slice(0, 160);
    if (patch.age !== undefined) profile.age = patch.age;
    if (patch.heightCm !== undefined) profile.heightCm = patch.heightCm;
    if (patch.weightKg !== undefined) profile.weightKg = patch.weightKg;
    if (patch.fitnessGoal !== undefined) {
      profile.fitnessGoal = patch.fitnessGoal as FitnessGoal | null;
    }
    if (patch.experienceLevel !== undefined) profile.experienceLevel = patch.experienceLevel;
    profile.updatedAt = new Date().toISOString();
    this.persist();
    return this.loadSnapshot();
  }

  async updateSettings(patch: SettingsPatch): Promise<HunterSnapshot> {
    const userId = this.requireUserId();
    const settings = this.settingsFor(userId);
    Object.assign(settings, patch, {
      weeklyTargets: normaliseWeeklyTargets(patch.weeklyTargets ?? settings.weeklyTargets),
      updatedAt: new Date().toISOString(),
    });
    this.persist();
    return this.loadSnapshot();
  }

  async uploadAvatar(file: File): Promise<string> {
    this.requireUserId();
    return resizeImageToDataUrl(file);
  }

  async exportData(): Promise<unknown> {
    const userId = this.requireUserId();
    const snapshot = await this.loadSnapshot();
    const user = this.db.users.find((u) => u.id === userId);
    return {
      exportedAt: new Date().toISOString(),
      mode: "local",
      account: { email: user?.email, createdAt: user?.createdAt },
      ...snapshot,
      unlockedAchievementDefinitions: snapshot.userAchievements.map((entry) => {
        const definition = getAchievement(entry.achievementId);
        return { unlockedAt: entry.unlockedAt, ...definition };
      }),
    };
  }

  async importData(payload: unknown): Promise<HunterSnapshot> {
    const userId = this.requireUserId();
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

    const existing = this.db.workouts.filter((w) => w.userId === userId);
    const seen = new Set(existing.map(workoutKey));
    const now = new Date().toISOString();
    let imported = 0;

    for (const input of archive.workouts) {
      const key = workoutKey(input);
      if (seen.has(key)) continue;
      seen.add(key);
      this.db.workouts.push({
        id: uid("wrk"),
        userId,
        activityType: input.activityType,
        exerciseName: input.exerciseName,
        repetitions: input.repetitions,
        distanceKm: input.distanceKm,
        steps: input.steps,
        durationMinutes: input.durationMinutes,
        workoutDate: input.workoutDate,
        notes: input.notes,
        createdAt: now,
        updatedAt: now,
      });
      this.db.xpRecords.push(
        makeXpRecord(
          userId,
          xpForWorkout(input.activityType),
          `Imported workout: ${input.exerciseName}`,
          uid("xp"),
          now,
        ),
      );
      imported += 1;
    }

    if (imported > 0) this.recalculateDerived(userId);
    this.persist();
    return this.loadSnapshot();
  }
}

export const localRepository = new LocalRepository();
