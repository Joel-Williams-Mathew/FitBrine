/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL?: string;
  readonly VITE_SUPABASE_ANON_KEY?: string;
  /** Set to "local" to force the deterministic coach and skip remote AI calls. */
  readonly VITE_COACH_MODE?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
