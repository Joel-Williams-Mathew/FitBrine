import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { RARITIES, getAchievement, type AchievementDef } from "@/domain/achievements";
import { getRankStage } from "@/domain/ranks";
import { formatDistanceKm, isDistanceActivity } from "@/domain/stride";
import type {
  AppNotification,
  AuthSession,
  HunterSnapshot,
  ProfilePatch,
  RankHistoryEntry,
  RegisterInput,
  SettingsPatch,
  WorkoutInput,
} from "@/domain/types";
import { totalXp } from "@/domain/xp";
import { friendlyError, isLocalMode, repository, type RepositoryMode } from "@/data";
import type { PasswordResetResult, SignUpResult } from "@/data/repository";
import { formatNumber } from "@/lib/utils";
import { useToast } from "./ToastContext";

const SEEN_KEY = "fitbrine.notifications.seen.v1";
const STREAK_MILESTONES = [3, 7, 14, 30, 60, 100, 365];

interface HunterContextValue {
  mode: RepositoryMode;
  isLocal: boolean;
  session: AuthSession | null;
  snapshot: HunterSnapshot | null;
  loading: boolean;
  authBusy: boolean;
  busy: boolean;
  loadError: string | null;
  notifications: AppNotification[];
  unreadCount: number;
  promotion: RankHistoryEntry | null;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (input: RegisterInput) => Promise<SignUpResult>;
  signOut: () => Promise<void>;
  refresh: () => Promise<void>;
  addWorkout: (input: WorkoutInput) => Promise<void>;
  updateWorkout: (id: string, input: WorkoutInput) => Promise<void>;
  deleteWorkout: (id: string) => Promise<void>;
  updateProfile: (patch: ProfilePatch) => Promise<void>;
  updateSettings: (patch: SettingsPatch) => Promise<void>;
  uploadAvatar: (file: File) => Promise<void>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>;
  requestPasswordReset: (email: string) => Promise<PasswordResetResult>;
  resetPassword: (token: string | null, newPassword: string) => Promise<void>;
  exportData: () => Promise<unknown>;
  importData: (payload: unknown) => Promise<HunterSnapshot>;
  markNotificationsRead: () => void;
  dismissPromotion: () => void;
}

const HunterContext = createContext<HunterContextValue | null>(null);

function readSeenAt(): string {
  try {
    return localStorage.getItem(SEEN_KEY) ?? new Date(0).toISOString();
  } catch {
    return new Date(0).toISOString();
  }
}

function describeWorkout(input: WorkoutInput): string {
  if (input.activityType === "gym") {
    return `${input.exerciseName} recorded for ${input.workoutDate}.`;
  }
  if (isDistanceActivity(input.activityType)) {
    return `${formatDistanceKm(input.distanceKm)} · ${formatNumber(input.steps)} steps · ${input.exerciseName}`;
  }
  return `${formatNumber(input.repetitions)} ${
    input.activityType === "pushups" ? "pushups" : "pullups"
  } · ${input.exerciseName}`;
}

export function HunterProvider({ children }: { children: ReactNode }) {
  const { toast } = useToast();
  const [session, setSession] = useState<AuthSession | null>(null);
  const [snapshot, setSnapshot] = useState<HunterSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [authBusy, setAuthBusy] = useState(false);
  const [busy, setBusy] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [promotion, setPromotion] = useState<RankHistoryEntry | null>(null);
  const [seenAt, setSeenAt] = useState<string>(readSeenAt);

  const bootstrap = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const active = await repository.getSession();
      if (!active) {
        setSession(null);
        setSnapshot(null);
        return;
      }
      const data = await repository.loadSnapshot();
      setSession(active);
      setSnapshot(data);
    } catch (error) {
      setLoadError(friendlyError(error));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void bootstrap();
  }, [bootstrap]);

  const refresh = useCallback(async () => {
    if (!session) return;
    try {
      const data = await repository.loadSnapshot();
      setSnapshot(data);
      setLoadError(null);
    } catch (error) {
      setLoadError(friendlyError(error));
      throw error;
    }
  }, [session]);

  const announceChanges = useCallback(
    (before: HunterSnapshot | null, next: HunterSnapshot) => {
      const beforeAchievementIds = new Set(
        before?.userAchievements.map((entry) => entry.id) ?? [],
      );
      const newAchievements = next.userAchievements
        .filter((entry) => !beforeAchievementIds.has(entry.id))
        .map((entry) => getAchievement(entry.achievementId))
        .filter((def): def is AchievementDef => Boolean(def));

      if (next.settings.achievementNotifications && newAchievements.length > 0) {
        newAchievements.slice(0, 3).forEach((definition) => {
          toast({
            kind: "achievement",
            title: definition.name,
            message: definition.description,
            accent: RARITIES[definition.rarity].color,
            duration: 8000,
          });
        });
        if (newAchievements.length > 3) {
          toast({
            kind: "achievement",
            title: `+${newAchievements.length - 3} more achievements`,
            message: "The System has recorded multiple new acquisitions.",
            duration: 8000,
          });
        }
      }

      const beforeRankIds = new Set(before?.rankHistory.map((entry) => entry.id) ?? []);
      const newPromotions = next.rankHistory.filter(
        (entry) =>
          !beforeRankIds.has(entry.id) && entry.newStageIndex > entry.previousStageIndex,
      );
      if (newPromotions.length > 0) {
        const highest = newPromotions.reduce((best, entry) =>
          entry.newStageIndex > best.newStageIndex ? entry : best,
        );
        setPromotion(highest);
        if (next.settings.rankUpNotifications) {
          const stage = getRankStage(highest.newStageIndex);
          toast({
            kind: "rank",
            title: "Rank Promotion",
            message: `You have ascended to ${highest.newRank}-Rank ${highest.newSubrank}.`,
            accent: stage.color,
            duration: 8000,
          });
        }
      }

      const beforeStreak = before?.stats.currentStreak ?? 0;
      const afterStreak = next.stats.currentStreak;
      if (next.settings.streakNotifications && afterStreak > beforeStreak) {
        const milestone = [...STREAK_MILESTONES]
          .reverse()
          .find((value) => afterStreak >= value && beforeStreak < value);
        if (milestone) {
          toast({
            kind: "streak",
            title: `${milestone}-Day Streak`,
            message: "Your discipline has been recognized by the System.",
            accent: "#F97316",
            duration: 7000,
          });
        }
      }
    },
    [toast],
  );

  const signIn = useCallback(async (email: string, password: string) => {
    setAuthBusy(true);
    try {
      const active = await repository.signIn(email, password);
      const data = await repository.loadSnapshot();
      setSession(active);
      setSnapshot(data);
      setLoadError(null);
    } finally {
      setAuthBusy(false);
    }
  }, []);

  const signUp = useCallback(
    async (input: RegisterInput) => {
      setAuthBusy(true);
      try {
        const result = await repository.signUp(input);
        if (result.session) {
          const data = await repository.loadSnapshot();
          setSession(result.session);
          setSnapshot(data);
          setLoadError(null);
        }
        return result;
      } finally {
        setAuthBusy(false);
      }
    },
    [],
  );

  const signOut = useCallback(async () => {
    try {
      await repository.signOut();
    } finally {
      setSession(null);
      setSnapshot(null);
      setPromotion(null);
      setLoadError(null);
    }
  }, []);

  const runWorkoutMutation = useCallback(
    async (
      action: () => Promise<HunterSnapshot>,
      title: string,
      message: string,
    ): Promise<void> => {
      setBusy(true);
      const before = snapshot;
      try {
        const next = await action();
        announceChanges(before, next);
        const gained = totalXp(next.xpRecords) - totalXp(before?.xpRecords ?? []);
        toast({
          kind: "success",
          title,
          message: `${message}${gained > 0 ? ` · +${formatNumber(gained)} XP` : ""}`,
        });
        setSnapshot(next);
      } catch (error) {
        toast({
          kind: "error",
          title: "Record Failed",
          message: friendlyError(error),
        });
        throw error;
      } finally {
        setBusy(false);
      }
    },
    [announceChanges, snapshot, toast],
  );

  const addWorkout = useCallback(
    async (input: WorkoutInput) => {
      await runWorkoutMutation(
        () => repository.addWorkout(input),
        "Workout Recorded",
        describeWorkout(input),
      );
    },
    [runWorkoutMutation],
  );

  const updateWorkout = useCallback(
    async (id: string, input: WorkoutInput) => {
      await runWorkoutMutation(
        () => repository.updateWorkout(id, input),
        "Record Updated",
        describeWorkout(input),
      );
    },
    [runWorkoutMutation],
  );

  const deleteWorkout = useCallback(
    async (id: string) => {
      await runWorkoutMutation(
        () => repository.deleteWorkout(id),
        "Record Removed",
        "The System has recalculated your lifetime totals.",
      );
    },
    [runWorkoutMutation],
  );

  const updateProfile = useCallback(
    async (patch: ProfilePatch) => {
      setBusy(true);
      try {
        const next = await repository.updateProfile(patch);
        setSnapshot(next);
        toast({ kind: "success", title: "Profile Updated", message: "Hunter records saved." });
      } catch (error) {
        toast({
          kind: "error",
          title: "Update Failed",
          message: friendlyError(error),
        });
        throw error;
      } finally {
        setBusy(false);
      }
    },
    [toast],
  );

  const updateSettings = useCallback(
    async (patch: SettingsPatch) => {
      setBusy(true);
      try {
        const next = await repository.updateSettings(patch);
        setSnapshot(next);
        toast({
          kind: "success",
          title: "Preferences Saved",
          message: "System notification settings updated.",
        });
      } catch (error) {
        toast({
          kind: "error",
          title: "Update Failed",
          message: friendlyError(error),
        });
        throw error;
      } finally {
        setBusy(false);
      }
    },
    [toast],
  );

  const uploadAvatar = useCallback(
    async (file: File) => {
      setBusy(true);
      try {
        const url = await repository.uploadAvatar(file);
        const next = await repository.updateProfile({ avatarUrl: url });
        setSnapshot(next);
        toast({ kind: "success", title: "Avatar Updated", message: "New Hunter sigil saved." });
      } catch (error) {
        toast({
          kind: "error",
          title: "Upload Failed",
          message: friendlyError(error),
        });
        throw error;
      } finally {
        setBusy(false);
      }
    },
    [toast],
  );

  const changePassword = useCallback(
    async (currentPassword: string, newPassword: string) => {
      setAuthBusy(true);
      try {
        await repository.changePassword(currentPassword, newPassword);
        toast({
          kind: "success",
          title: "Password Changed",
          message: "Your access credentials have been updated.",
        });
      } catch (error) {
        toast({
          kind: "error",
          title: "Password Change Failed",
          message: friendlyError(error),
        });
        throw error;
      } finally {
        setAuthBusy(false);
      }
    },
    [toast],
  );

  const requestPasswordReset = useCallback(async (email: string) => {
    return repository.sendPasswordReset(email);
  }, []);

  const resetPassword = useCallback(
    async (token: string | null, newPassword: string) => {
      setAuthBusy(true);
      try {
        await repository.resetPassword(token, newPassword);
        await repository.signOut().catch(() => undefined);
        setSession(null);
        setSnapshot(null);
        toast({
          kind: "success",
          title: "Password Recovered",
          message: "Return to the gate and sign in with your new password.",
        });
      } finally {
        setAuthBusy(false);
      }
    },
    [toast],
  );

  const exportData = useCallback(async () => {
    return repository.exportData();
  }, []);

  const importData = useCallback(async (payload: unknown) => {
    setBusy(true);
    try {
      const next = await repository.importData(payload);
      setSnapshot(next);
      return next;
    } finally {
      setBusy(false);
    }
  }, []);

  const notifications = useMemo<AppNotification[]>(() => {
    if (!snapshot) return [];
    const items: AppNotification[] = [];

    for (const entry of snapshot.rankHistory) {
      if (entry.newStageIndex <= entry.previousStageIndex) continue;
      items.push({
        id: `rank-${entry.id}`,
        kind: "rank",
        title: "Rank Promotion",
        message: `Ascended to ${entry.newRank}-Rank ${entry.newSubrank}.`,
        createdAt: entry.promotionDate,
        read: entry.promotionDate <= seenAt,
        href: "/rank",
      });
    }

    for (const entry of snapshot.userAchievements) {
      const definition = getAchievement(entry.achievementId);
      if (!definition) continue;
      items.push({
        id: `ach-${entry.id}`,
        kind: "achievement",
        title: "Achievement Unlocked",
        message: definition.name,
        createdAt: entry.unlockedAt,
        read: entry.unlockedAt <= seenAt,
        href: "/achievements",
      });
    }

    return items
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, 20);
  }, [snapshot, seenAt]);

  const unreadCount = useMemo(
    () => notifications.filter((item) => !item.read).length,
    [notifications],
  );

  const markNotificationsRead = useCallback(() => {
    const now = new Date().toISOString();
    setSeenAt(now);
    try {
      localStorage.setItem(SEEN_KEY, now);
    } catch {
      /* Storage may be unavailable in private mode. */
    }
  }, []);

  const dismissPromotion = useCallback(() => setPromotion(null), []);

  const value: HunterContextValue = {
    mode: repository.mode,
    isLocal: isLocalMode,
    session,
    snapshot,
    loading,
    authBusy,
    busy,
    loadError,
    notifications,
    unreadCount,
    promotion,
    signIn,
    signUp,
    signOut,
    refresh,
    addWorkout,
    updateWorkout,
    deleteWorkout,
    updateProfile,
    updateSettings,
    uploadAvatar,
    changePassword,
    requestPasswordReset,
    resetPassword,
    exportData,
    importData,
    markNotificationsRead,
    dismissPromotion,
  };

  return <HunterContext.Provider value={value}>{children}</HunterContext.Provider>;
}

export function useHunter(): HunterContextValue {
  const context = useContext(HunterContext);
  if (!context) throw new Error("useHunter must be used inside HunterProvider");
  return context;
}
