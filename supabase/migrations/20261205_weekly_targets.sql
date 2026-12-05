-- ============================================================================
--  Migration: weekly targets
--  Apply in the Supabase SQL editor. Safe to re-run.
-- ============================================================================

alter table public.user_settings
  add column if not exists weekly_targets jsonb not null default '{}'::jsonb;
