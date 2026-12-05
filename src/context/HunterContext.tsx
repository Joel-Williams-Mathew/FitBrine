import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { RARITIES, getAchievement, type AchievementDef } from "@/domain/achievements";
import { getRankStage } from "@/domain/ranks";
import { applyOptimisticWorkout } from "@/domain/optimistic";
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
import {
  RepositoryError,
  friendlyError,
  isLocalMode,
  repository,
  type RepositoryMode,
} from "@/data";
import {
  enqueueWorkout,
  readQueue,
  writeQueue,
  type QueuedWorkout,
} from "@/data/offlineQueue";
import { cacheSnapshot, readCachedSnapshot } from "@/data/snapshotCache";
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
  isOnline: boolean;
  pendingSyncCount: number;
  syncing: boolean;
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
  syncNow: () => Promise<void>;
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

/** Replays local queued records over a freshly loaded server snapshot. */
function withQueuedWorkouts(
  snapshot: HunterSnapshot,
  queued: QueuedWorkout[],
): HunterSnapshot {
  return queued.reduce(
    (current, item) =>
      applyOptimisticWorkout(current, item.input, {
        id: item.id,
        createdAt: item.createdAt,
      }),
    snapshot,
  );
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
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator === "undefined" ? true : navigator.onLine,
  );
  const [pendingSyncCount, setPendingSyncCount] = useState(0);
  const [syncing, setSyncing] = useState(false);
  const syncingRef = useRef(false);

  /** Re-apply queued offline records over any snapshot fetched from the server. */
  const mergeQueue = useCallback((data: HunterSnapshot, userId: string): HunterSnapshot => {
    const queued = readQueue(userId);
    setPendingSyncCount(queued.length);
    return withQueuedWorkouts(data, queued);
  }, []);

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
      const queued = readQueue(active.user.id);
      setSession(active);
      setPendingSyncCount(queued.length);
      try {
        const data = await repository.loadSnapshot();
        cacheSnapshot(active.user.id, data);
        setSnapshot(withQueuedWorkouts(data, queued));
      } catch (error) {
        // Offline reopen: fall back to the last authoritative snapshot.
        const cached = readCachedSnapshot(active.user.id);
        if (cached) {
          setSnapshot(withQueuedWorkouts(cached, queued));
          setLoadError(null);
        } else {
          setLoadError(friendlyError(error));
        }
      }
    } catch (error) {
      setLoadError(friendlyError(error));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void bootstrap();
  }, [bootstrap]);

  useEffect(() => {
    if (!session || !snapshot || isLocalMode) return;
    cacheSnapshot(session.user.id, snapshot);
  }, [session, snapshot]);

  const refresh = useCallback(async () => {
    if (!session) return;
    try {
      const data = await repository.loadSnapshot();
      setSnapshot(mergeQueue(data, session.user.id));
      setLoadError(null);
    } catch (error) {
      setLoadError(friendlyError(error));
      throw error;
    }
  }, [mergeQueue, session]);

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
      const queued = readQueue(active.user.id);
      cacheSnapshot(active.user.id, data);
      setSession(active);
      setSnapshot(withQueuedWorkouts(data, queued));
      setPendingSyncCount(queued.length);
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
          const queued = readQueue(result.session.user.id);
          cacheSnapshot(result.session.user.id, data);
          setSession(result.session);
          setSnapshot(withQueuedWorkouts(data, queued));
          setPendingSyncCount(queued.length);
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
      setPendingSyncCount(0);
      setSyncing(false);
      syncingRef.current = false;
    }
  }, []);

  const syncNow = useCallback(async () => {
    if (!session || syncingRef.current) return;
    if (typeof navigator !== "undefined" && !navigator.onLine) return;
    const userId = session.user.id;
    const queued = readQueue(userId);
    if (queued.length === 0) {
      setPendingSyncCount(0);
      return;
    }

    syncingRef.current = true;
    setSyncing(true);
    let synced = 0;
    const remaining: QueuedWorkout[] = [];

    try {
      for (const item of queued) {
        try {
          await repository.addWorkout(item.input);
          synced += 1;
        } catch (error) {
          // Permanently rejected records must not block the queue forever.
          if (
            error instanceof RepositoryError &&
            (error.code === "DUPLICATE" ||
              error.code === "VALIDATION" ||
              error.code === "NOT_FOUND")
          ) {
            continue;
          }
          remaining.push(item);
        }
      }

      try {
        writeQueue(userId, remaining);
      } catch {
        /* Keep the visible count even if storage is unavailable. */
      }
      setPendingSyncCount(remaining.length);

      if (synced > 0) {
        try {
          const data = await repository.loadSnapshot();
          cacheSnapshot(userId, data);
          setSnapshot(withQueuedWorkouts(data, remaining));
        } catch {
          // The optimistic snapshot already includes the synced records.
        }
        toast({
          kind: "success",
          title: "Offline Records Synced",
          message: `${synced} workout${synced === 1 ? "" : "s"} saved to your record.`,
        });
      }
    } finally {
      syncingRef.current = false;
      setSyncing(false);
    }
  }, [session, toast]);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  useEffect(() => {
    if (!session || !isOnline || loading) return;
    void syncNow();
  }, [session, isOnline, loading, syncNow]);

  const queueOfflineWorkout = useCallback(
    (input: WorkoutInput) => {
      if (!session) {
        throw new RepositoryError("NO_SESSION", "Your session has expired. Sign in again.");
      }
      try {
        const queued = enqueueWorkout(session.user.id, input);
        setPendingSyncCount((count) => count + 1);
        setSnapshot((current) =>
          current
            ? applyOptimisticWorkout(current, input, {
                id: queued.id,
                createdAt: queued.createdAt,
              })
            : current,
        );
        toast({
          kind: "system",
          accent: "#F59E0B",
          title: "Saved Offline",
          message: "Queued on this device. It will sync when you reconnect.",
          duration: 7000,
        });
      } catch (error) {
        toast({
          kind: "error",
          title: "Offline Save Failed",
          message: friendlyError(error),
        });
        throw error;
      }
    },
    [session, toast],
  );

  const commitWorkoutSnapshot = useCallback(
    (
      before: HunterSnapshot | null,
      next: HunterSnapshot,
      title: string,
      message: string,
    ) => {
      announceChanges(before, next);
      const gained = totalXp(next.xpRecords) - totalXp(before?.xpRecords ?? []);
      toast({
        kind: "success",
        title,
        message: `${message}${gained > 0 ? ` · +${formatNumber(gained)} XP` : ""}`,
      });
      setSnapshot(session ? mergeQueue(next, session.user.id) : next);
    },
    [announceChanges, mergeQueue, session, toast],
  );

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
        commitWorkoutSnapshot(before, next, title, message);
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
    [commitWorkoutSnapshot, snapshot, toast],
  );

  const addWorkout = useCallback(
    async (input: WorkoutInput) => {
      if (!session) {
        throw new RepositoryError("NO_SESSION", "Your session has expired. Sign in again.");
      }
      if (!isLocalMode && !isOnline) {
        queueOfflineWorkout(input);
        return;
      }

      setBusy(true);
      const before = snapshot;
      try {
        const next = await repository.addWorkout(input);
        commitWorkoutSnapshot(before, next, "Workout Recorded", describeWorkout(input));
      } catch (error) {
        // Validation, duplicate and auth failures are final. Anything else is
        // most likely a lost connection, so preserve the record locally.
        if (error instanceof RepositoryError || isLocalMode) {
          toast({
            kind: "error",
            title: "Record Failed",
            message: friendlyError(error),
          });
          throw error;
        }
        queueOfflineWorkout(input);
      } finally {
        setBusy(false);
      }
    },
    [
      commitWorkoutSnapshot,
      isOnline,
      queueOfflineWorkout,
      session,
      snapshot,
      toast,
    ],
  );

  const updateWorkout = useCallback(
    async (id: string, input: WorkoutInput) => {
      if (id.startsWith("offline_")) {
        const error = new RepositoryError(
          "SYNC_PENDING",
          "This offline record is still waiting to sync. Reconnect and let it sync before editing.",
        );
        toast({ kind: "error", title: "Sync Pending", message: error.message });
        throw error;
      }
      if (!isLocalMode && !isOnline) {
        const error = new RepositoryError(
          "OFFLINE",
          "Editing records requires a connection. Your offline workouts will sync first.",
        );
        toast({ kind: "error", title: "Connection Required", message: error.message });
        throw error;
      }
      await runWorkoutMutation(
        () => repository.updateWorkout(id, input),
        "Record Updated",
        describeWorkout(input),
      );
    },
    [isOnline, runWorkoutMutation, toast],
  );

  const deleteWorkout = useCallback(
    async (id: string) => {
      if (id.startsWith("offline_")) {
        const error = new RepositoryError(
          "SYNC_PENDING",
          "This offline record is still waiting to sync. Reconnect and let it sync before deleting.",
        );
        toast({ kind: "error", title: "Sync Pending", message: error.message });
        throw error;
      }
      if (!isLocalMode && !isOnline) {
        const error = new RepositoryError(
          "OFFLINE",
          "Deleting records requires a connection. Your offline workouts will sync first.",
        );
        toast({ kind: "error", title: "Connection Required", message: error.message });
        throw error;
      }
      await runWorkoutMutation(
        () => repository.deleteWorkout(id),
        "Record Removed",
        "The System has recalculated your lifetime totals.",
      );
    },
    [isOnline, runWorkoutMutation, toast],
  );

  const updateProfile = useCallback(
    async (patch: ProfilePatch) => {
      setBusy(true);
      try {
        const next = await repository.updateProfile(patch);
        setSnapshot(session ? mergeQueue(next, session.user.id) : next);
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
    [mergeQueue, session, toast],
  );

  const updateSettings = useCallback(
    async (patch: SettingsPatch) => {
      setBusy(true);
      try {
        const next = await repository.updateSettings(patch);
        setSnapshot(session ? mergeQueue(next, session.user.id) : next);
        toast({
          kind: "success",
          title: "Preferences Saved",
          message: "System preferences updated.",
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
    [mergeQueue, session, toast],
  );

  const uploadAvatar = useCallback(
    async (file: File) => {
      setBusy(true);
      try {
        const url = await repository.uploadAvatar(file);
        const next = await repository.updateProfile({ avatarUrl: url });
        setSnapshot(session ? mergeQueue(next, session.user.id) : next);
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
    [mergeQueue, session, toast],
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

  const importData = useCallback(
    async (payload: unknown) => {
      setBusy(true);
      try {
        const next = await repository.importData(payload);
        const merged = session ? mergeQueue(next, session.user.id) : next;
        setSnapshot(merged);
        return merged;
      } finally {
        setBusy(false);
      }
    },
    [mergeQueue, session],
  );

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
    isOnline,
    pendingSyncCount,
    syncing,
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
    syncNow,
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
