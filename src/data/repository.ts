import type { LeaderboardEntry } from "@/domain/leaderboard";
import type {
  AuthSession,
  HunterSnapshot,
  ProfilePatch,
  RegisterInput,
  SettingsPatch,
  WorkoutInput,
} from "@/domain/types";

export type RepositoryMode = "local" | "supabase";

export interface SignUpResult {
  session: AuthSession | null;
  requiresEmailConfirmation: boolean;
}

export interface PasswordResetResult {
  /** Only present in Local Hunter Mode so the flow can be demonstrated without email. */
  demoUrl?: string;
}

export interface SystemStats {
  /** Total registered Hunter accounts. Public, aggregate-only data. */
  hunters: number;
}

export class RepositoryError extends Error {
  readonly code: string;
  readonly fieldErrors?: Record<string, string>;

  constructor(code: string, message: string, fieldErrors?: Record<string, string>) {
    super(message);
    this.name = "RepositoryError";
    this.code = code;
    this.fieldErrors = fieldErrors;
  }
}

export interface HunterRepository {
  readonly mode: RepositoryMode;

  /** Public aggregate counter used on the landing page. Never exposes identities. */
  getSystemStats(): Promise<SystemStats>;

  /**
   * Authenticated-only rankings. Returns training identities only — never
   * email, bio, age, body metrics or any other profile field.
   */
  getLeaderboard(): Promise<LeaderboardEntry[]>;

  getSession(): Promise<AuthSession | null>;
  signIn(email: string, password: string): Promise<AuthSession>;
  signUp(input: RegisterInput): Promise<SignUpResult>;
  signOut(): Promise<void>;

  sendPasswordReset(email: string): Promise<PasswordResetResult>;
  resetPassword(token: string | null, newPassword: string): Promise<void>;
  changePassword(currentPassword: string, newPassword: string): Promise<void>;

  loadSnapshot(): Promise<HunterSnapshot>;
  addWorkout(input: WorkoutInput): Promise<HunterSnapshot>;
  updateWorkout(id: string, input: WorkoutInput): Promise<HunterSnapshot>;
  deleteWorkout(id: string): Promise<HunterSnapshot>;

  updateProfile(patch: ProfilePatch): Promise<HunterSnapshot>;
  updateSettings(patch: SettingsPatch): Promise<HunterSnapshot>;
  uploadAvatar(file: File): Promise<string>;

  exportData(): Promise<unknown>;
  /** Imports a previously exported archive. Derived data is recomputed, never trusted. */
  importData(payload: unknown): Promise<HunterSnapshot>;
}

export function friendlyError(error: unknown): string {
  if (error instanceof RepositoryError) return error.message;
  if (error instanceof Error && error.message) return error.message;
  return "The System encountered an unexpected error. Please try again.";
}
