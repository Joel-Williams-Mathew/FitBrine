import { isSupabaseConfigured } from "@/lib/supabase";
import { localRepository } from "./localRepository";
import type { HunterRepository } from "./repository";
import { supabaseRepository } from "./supabaseRepository";

/**
 * One interface, two interchangeable persistence engines.
 * Supabase is used whenever credentials are present; otherwise the zero-setup
 * Local Hunter Mode keeps the full experience usable in the browser.
 */
export const repository: HunterRepository = isSupabaseConfigured
  ? supabaseRepository
  : localRepository;

export const isLocalMode = repository.mode === "local";

export { RepositoryError, friendlyError } from "./repository";
export type { HunterRepository, RepositoryMode, SystemStats } from "./repository";
