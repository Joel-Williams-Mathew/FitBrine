-- ============================================================================
--  FITBRINE · THE HUNTER SYSTEM
--  Supabase / PostgreSQL schema, security policies and authoritative engine
-- ============================================================================
--
--  Apply this file once in the Supabase SQL editor (or with `supabase db push`).
--  It is written to be safely re-runnable: every object is created idempotently
--  and all seed rows are upserted.
--
--  Design principles
--  ─────────────────
--  · Rank, lifetime totals, streaks and achievements are recalculated by the
--    database, never trusted from the browser.
--  · `recalculate_hunter()` is idempotent. It is called by the client adapter
--    after every workout mutation and by an AFTER trigger as a safety net.
--  · Rank is gated by all three lifetime metrics simultaneously.
--  · XP is cosmetic and append-only. It never influences rank.
--  · Derived tables are read-only to clients; only the SECURITY DEFINER
--    function writes them.
--
-- ============================================================================

create extension if not exists pgcrypto;

-- ============================================================================
--  1. Core profile and workout tables
-- ============================================================================

create table if not exists public.profiles (
  id                 uuid primary key default gen_random_uuid(),
  user_id            uuid not null unique references auth.users (id) on delete cascade,
  username           text not null,
  avatar_url         text,
  bio                text not null default '',
  age                integer,
  height_cm          numeric(5, 1),
  weight_kg          numeric(6, 1),
  fitness_goal       text,
  experience_level   text,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  constraint profiles_username_format check (username ~ '^[A-Za-z0-9_]{3,20}$'),
  constraint profiles_bio_length check (char_length(bio) <= 160),
  constraint profiles_age_range check (age is null or age between 13 and 100),
  constraint profiles_height_range check (height_cm is null or height_cm between 80 and 260),
  constraint profiles_weight_range check (weight_kg is null or weight_kg between 25 and 400),
  constraint profiles_goal_check check (
    fitness_goal is null or fitness_goal in (
      'build_strength', 'build_muscle', 'lose_fat', 'improve_endurance', 'general_fitness'
    )
  ),
  constraint profiles_experience_check check (
    experience_level is null or experience_level in (
      'beginner', 'intermediate', 'advanced', 'elite'
    )
  )
);

create unique index if not exists profiles_username_unique
  on public.profiles (lower(username));

create table if not exists public.workouts (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null references auth.users (id) on delete cascade,
  activity_type    text not null,
  exercise_name    text not null,
  repetitions      integer not null default 0,
  distance_km      numeric(6, 2) not null default 0,
  steps            integer not null default 0,
  duration_minutes integer not null default 0,
  workout_date     date not null default current_date,
  notes            text not null default '',
  xp_awarded       boolean not null default false,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  constraint workouts_activity_check check (activity_type in ('pushups', 'pullups', 'gym', 'run', 'walk')),
  constraint workouts_name_length check (char_length(exercise_name) between 2 and 60),
  constraint workouts_notes_length check (char_length(notes) <= 500),
  constraint workouts_reps_range check (repetitions between 0 and 10000),
  constraint workouts_distance_range check (distance_km between 0 and 500),
  constraint workouts_steps_range check (steps between 0 and 200000),
  constraint workouts_duration_range check (duration_minutes between 0 and 1440),
  constraint workouts_reps_shape check (
    (activity_type = 'gym' and repetitions = 0 and distance_km = 0 and steps = 0 and duration_minutes = 0)
    or (activity_type in ('run', 'walk') and repetitions = 0 and steps >= 1 and distance_km > 0)
    or (activity_type in ('pushups', 'pullups') and repetitions >= 1 and distance_km = 0 and steps = 0 and duration_minutes = 0)
  )
);

-- Upgrade path for databases created before distance activities existed.
alter table public.workouts add column if not exists distance_km numeric(6, 2) not null default 0;
alter table public.workouts add column if not exists steps integer not null default 0;
alter table public.workouts add column if not exists duration_minutes integer not null default 0;

alter table public.workouts drop constraint if exists workouts_activity_check;
alter table public.workouts add constraint workouts_activity_check
  check (activity_type in ('pushups', 'pullups', 'gym', 'run', 'walk'));

alter table public.workouts drop constraint if exists workouts_reps_shape;
alter table public.workouts add constraint workouts_reps_shape check (
  (activity_type = 'gym' and repetitions = 0 and distance_km = 0 and steps = 0 and duration_minutes = 0)
  or (activity_type in ('run', 'walk') and repetitions = 0 and steps >= 1 and distance_km > 0)
  or (activity_type in ('pushups', 'pullups') and repetitions >= 1 and distance_km = 0 and steps = 0 and duration_minutes = 0)
);

alter table public.workouts drop constraint if exists workouts_distance_range;
alter table public.workouts add constraint workouts_distance_range check (distance_km between 0 and 500);

alter table public.workouts drop constraint if exists workouts_steps_range;
alter table public.workouts add constraint workouts_steps_range check (steps between 0 and 200000);

alter table public.workouts drop constraint if exists workouts_duration_range;
alter table public.workouts add constraint workouts_duration_range check (duration_minutes between 0 and 1440);

create index if not exists workouts_user_date_idx
  on public.workouts (user_id, workout_date desc);

create index if not exists workouts_user_type_idx
  on public.workouts (user_id, activity_type);

-- Mirrors the client-side duplicate guard.
drop index if exists public.workouts_unique_entry;
create unique index if not exists workouts_unique_entry
  on public.workouts (
    user_id, activity_type, workout_date, repetitions, distance_km, steps, lower(exercise_name)
  );

-- ============================================================================
--  2. Rank ladder (canonical 24 stages, seeded from src/domain/ranks.ts)
-- ============================================================================

create table if not exists public.rank_stages (
  stage_index  integer primary key,
  stage_id     text not null unique,
  main_rank    text not null,
  division     text not null,
  subrank      text not null,
  subdivision  integer not null,
  pushups      bigint not null,
  pullups      bigint not null,
  gym_days     integer not null,
  color        text not null
);

create table if not exists public.achievements (
  achievement_id   text primary key,
  name             text not null,
  description      text not null,
  flavor           text not null default '',
  category         text not null,
  rarity           text not null,
  icon             text not null default 'star',
  condition_type   text not null,
  target           integer,
  combo_pushups    bigint,
  combo_pullups    bigint,
  combo_gym_days   integer,
  xp_reward        integer not null default 50,
  secret           boolean not null default false,
  display_order    integer not null default 0,
  constraint achievements_category_check check (
    category in ('awakening', 'strength', 'consistency', 'gym', 'rank', 'special')
  ),
  constraint achievements_rarity_check check (
    rarity in ('common', 'uncommon', 'rare', 'epic', 'legendary', 'mythic', 'secret')
  )
);

-- ============================================================================
--  3. Derived, authoritative tables
-- ============================================================================

create table if not exists public.fitness_statistics (
  user_id               uuid primary key references auth.users (id) on delete cascade,
  total_pushups         bigint not null default 0,
  total_pullups         bigint not null default 0,
  total_gym_days        integer not null default 0,
  total_distance_km     numeric(10, 2) not null default 0,
  total_steps           bigint not null default 0,
  total_run_distance_km numeric(10, 2) not null default 0,
  total_walk_distance_km numeric(10, 2) not null default 0,
  total_run_days        integer not null default 0,
  total_walk_days       integer not null default 0,
  total_active_days     integer not null default 0,
  current_streak        integer not null default 0,
  longest_streak        integer not null default 0,
  total_workouts        integer not null default 0,
  monthly_max_active_days integer not null default 0,
  rank_stage_index      integer not null default 0,
  updated_at            timestamptz not null default now(),
  constraint stats_non_negative check (
    total_pushups >= 0 and total_pullups >= 0 and total_gym_days >= 0
    and total_distance_km >= 0 and total_steps >= 0
    and total_run_distance_km >= 0 and total_walk_distance_km >= 0
    and total_run_days >= 0 and total_walk_days >= 0
    and total_active_days >= 0 and current_streak >= 0 and longest_streak >= 0
    and total_workouts >= 0 and monthly_max_active_days >= 0
  )
);

-- Upgrade path for databases created before distance activities existed.
alter table public.fitness_statistics add column if not exists total_distance_km numeric(10, 2) not null default 0;
alter table public.fitness_statistics add column if not exists total_steps bigint not null default 0;
alter table public.fitness_statistics add column if not exists total_run_distance_km numeric(10, 2) not null default 0;
alter table public.fitness_statistics add column if not exists total_walk_distance_km numeric(10, 2) not null default 0;
alter table public.fitness_statistics add column if not exists total_run_days integer not null default 0;
alter table public.fitness_statistics add column if not exists total_walk_days integer not null default 0;

alter table public.fitness_statistics drop constraint if exists stats_non_negative;
alter table public.fitness_statistics add constraint stats_non_negative check (
  total_pushups >= 0 and total_pullups >= 0 and total_gym_days >= 0
  and total_distance_km >= 0 and total_steps >= 0
  and total_run_distance_km >= 0 and total_walk_distance_km >= 0
  and total_run_days >= 0 and total_walk_days >= 0
  and total_active_days >= 0 and current_streak >= 0 and longest_streak >= 0
  and total_workouts >= 0 and monthly_max_active_days >= 0
);

create table if not exists public.hunter_rank_state (
  user_id      uuid primary key references auth.users (id) on delete cascade,
  stage_index  integer not null default 0 check (stage_index between 0 and 23),
  updated_at   timestamptz not null default now()
);

create table if not exists public.rank_history (
  id                    uuid primary key default gen_random_uuid(),
  user_id               uuid not null references auth.users (id) on delete cascade,
  previous_rank         text not null,
  previous_subrank      text not null,
  new_rank              text not null,
  new_subrank           text not null,
  previous_stage_index  integer not null,
  new_stage_index       integer not null,
  promotion_date        timestamptz not null default now()
);

create index if not exists rank_history_user_date_idx
  on public.rank_history (user_id, promotion_date desc);

create table if not exists public.user_achievements (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null references auth.users (id) on delete cascade,
  achievement_id  text not null references public.achievements (achievement_id) on delete cascade,
  unlocked_at     timestamptz not null default now(),
  unique (user_id, achievement_id)
);

create index if not exists user_achievements_user_idx
  on public.user_achievements (user_id, unlocked_at desc);

create table if not exists public.xp_records (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users (id) on delete cascade,
  amount      integer not null,
  reason      text not null,
  created_at  timestamptz not null default now()
);

create index if not exists xp_records_user_idx
  on public.xp_records (user_id, created_at desc);

create table if not exists public.user_settings (
  user_id                   uuid primary key references auth.users (id) on delete cascade,
  notifications_enabled     boolean not null default true,
  rank_up_notifications     boolean not null default true,
  achievement_notifications boolean not null default true,
  streak_notifications      boolean not null default true,
  weekly_summary            boolean not null default true,
  weekly_targets            jsonb not null default '{}'::jsonb,
  updated_at                timestamptz not null default now()
);

-- Upgrade path for databases created before weekly targets existed.
alter table public.user_settings add column if not exists weekly_targets jsonb not null default '{}'::jsonb;

-- ============================================================================
--  4. Seed: the 24-stage ladder
-- ============================================================================

insert into public.rank_stages
  (stage_index, stage_id, main_rank, division, subrank, subdivision, pushups, pullups, gym_days, color)
values
  ( 0, 'e-recruit',     'E', 'Novice Division',    'Recruit',     1,     0,    0,   0, '#9CA3AF'),
  ( 1, 'e-trainee',     'E', 'Novice Division',    'Trainee',     2,    50,    5,   3, '#9CA3AF'),
  ( 2, 'e-apprentice',  'E', 'Novice Division',    'Apprentice',  3,   150,   10,   7, '#9CA3AF'),
  ( 3, 'e-soldier',     'E', 'Novice Division',    'Soldier',     4,   300,   20,  14, '#9CA3AF'),
  ( 4, 'd-fighter',     'D', 'Fighter Division',   'Fighter',     1,   500,   30,  21, '#22C55E'),
  ( 5, 'd-warrior',     'D', 'Fighter Division',   'Warrior',     2,   800,   45,  30, '#22C55E'),
  ( 6, 'd-veteran',     'D', 'Fighter Division',   'Veteran',     3,  1200,   60,  45, '#22C55E'),
  ( 7, 'd-elite',       'D', 'Fighter Division',   'Elite',       4,  1800,   80,  60, '#22C55E'),
  ( 8, 'c-specialist',  'C', 'Knight Division',    'Specialist',  1,  2500,  100,  80, '#38BDF8'),
  ( 9, 'c-champion',    'C', 'Knight Division',    'Champion',    2,  3500,  130, 100, '#38BDF8'),
  (10, 'c-knight',      'C', 'Knight Division',    'Knight',      3,  5000,  170, 125, '#38BDF8'),
  (11, 'c-captain',     'C', 'Knight Division',    'Captain',     4,  7000,  220, 150, '#38BDF8'),
  (12, 'b-guardian',    'B', 'Commander Division', 'Guardian',    1,  9500,  280, 180, '#C4B5FD'),
  (13, 'b-paladin',     'B', 'Commander Division', 'Paladin',     2, 12500,  350, 220, '#C4B5FD'),
  (14, 'b-commander',   'B', 'Commander Division', 'Commander',   3, 16000,  450, 260, '#C4B5FD'),
  (15, 'b-general',     'B', 'Commander Division', 'General',     4, 20000,  550, 300, '#C4B5FD'),
  (16, 'a-marshal',     'A', 'Overlord Division',  'Marshal',     1, 25000,  700, 350, '#F97316'),
  (17, 'a-overlord',    'A', 'Overlord Division',  'Overlord',    2, 30000,  850, 400, '#F97316'),
  (18, 'a-conqueror',   'A', 'Overlord Division',  'Conqueror',   3, 36000, 1000, 450, '#F97316'),
  (19, 'a-sovereign',   'A', 'Overlord Division',  'Sovereign',   4, 43000, 1200, 500, '#F97316'),
  (20, 's-grandmaster', 'S', 'Monarch Division',   'Grandmaster', 1, 50000, 1500, 600, '#EAB308'),
  (21, 's-emperor',     'S', 'Monarch Division',   'Emperor',     2, 60000, 1800, 700, '#EAB308'),
  (22, 's-monarch',     'S', 'Monarch Division',   'Monarch',     3, 72000, 2200, 800, '#EAB308'),
  (23, 's-apex-monarch','S', 'Monarch Division',   'Apex Monarch',4, 85000, 2600, 900, '#EAB308')
on conflict (stage_index) do update set
  stage_id    = excluded.stage_id,
  main_rank   = excluded.main_rank,
  division    = excluded.division,
  subrank     = excluded.subrank,
  subdivision = excluded.subdivision,
  pushups     = excluded.pushups,
  pullups     = excluded.pullups,
  gym_days    = excluded.gym_days,
  color       = excluded.color;

-- ============================================================================
--  5. Seed: 31 visible achievements + 1 sealed record
-- ============================================================================

insert into public.achievements
  (achievement_id, name, description, flavor, category, rarity, icon,
   condition_type, target, combo_pushups, combo_pullups, combo_gym_days,
   xp_reward, secret, display_order)
values
  -- AWAKENING
  ('first-awakening', 'First Awakening', 'Log your first workout.', 'Every legend begins with a single rep.', 'awakening', 'common', 'sparkles', 'workouts', 1, null, null, null, 50, false, 1),
  ('journey-begins', 'The Journey Begins', 'Complete 5 workouts.', 'The path reveals itself to those who move.', 'awakening', 'common', 'footprints', 'workouts', 5, null, null, null, 50, false, 2),
  ('no-turning-back', 'No Turning Back', 'Complete 50 workouts.', 'The gate behind you has sealed.', 'awakening', 'rare', 'flame', 'workouts', 50, null, null, null, 100, false, 3),

  -- STRENGTH · PUSHUPS
  ('iron-will', 'Iron Will', 'Reach 100 total pushups.', 'Your strength continues to grow, Hunter.', 'strength', 'common', 'shield', 'pushups', 100, null, null, null, 50, false, 4),
  ('steel-arms', 'Steel Arms', 'Reach 500 total pushups.', 'The ground remembers every rep.', 'strength', 'uncommon', 'swords', 'pushups', 500, null, null, null, 75, false, 5),
  ('unbreakable', 'Unbreakable', 'Reach 1,000 total pushups.', 'Pressure does not break what it cannot bend.', 'strength', 'rare', 'gem', 'pushups', 1000, null, null, null, 100, false, 6),
  ('human-weapon', 'Human Weapon', 'Reach 5,000 total pushups.', 'Your body has become the weapon.', 'strength', 'epic', 'zap', 'pushups', 5000, null, null, null, 150, false, 7),
  ('limit-breaker', 'Limit Breaker', 'Reach 10,000 total pushups.', 'The System has recalibrated your limits.', 'strength', 'legendary', 'arrow-up', 'pushups', 10000, null, null, null, 250, false, 8),

  -- STRENGTH · PULLUPS
  ('first-ascent', 'First Ascent', 'Reach 10 total pullups.', 'Gravity is only a suggestion.', 'strength', 'common', 'trending-up', 'pullups', 10, null, null, null, 50, false, 9),
  ('grip-of-steel', 'Grip of Steel', 'Reach 50 total pullups.', 'What you hold, you do not release.', 'strength', 'uncommon', 'anchor', 'pullups', 50, null, null, null, 75, false, 10),
  ('sky-reacher', 'Sky Reacher', 'Reach 100 total pullups.', 'The bar is a horizon you keep crossing.', 'strength', 'rare', 'mountain', 'pullups', 100, null, null, null, 100, false, 11),
  ('iron-grip', 'Iron Grip', 'Reach 500 total pullups.', 'Steel bends before your hands do.', 'strength', 'epic', 'hand', 'pullups', 500, null, null, null, 150, false, 12),

  -- CONSISTENCY
  ('three-day-awakening', 'Three-Day Awakening', 'Reach a 3-day active streak.', 'The System detects a pulse of discipline.', 'consistency', 'common', 'flame', 'streak', 3, null, null, null, 50, false, 13),
  ('seven-day-resolve', 'Seven-Day Resolve', 'Reach a 7-day active streak.', 'A week is no longer an accident.', 'consistency', 'uncommon', 'calendar-check', 'streak', 7, null, null, null, 75, false, 14),
  ('iron-discipline', 'Iron Discipline', 'Reach a 14-day active streak.', 'Discipline has become your second nature.', 'consistency', 'rare', 'medal', 'streak', 14, null, null, null, 100, false, 15),
  ('relentless-hunter', 'Relentless Hunter', 'Reach a 30-day active streak.', 'The System cannot find a gap in your resolve.', 'consistency', 'epic', 'infinity', 'streak', 30, null, null, null, 150, false, 16),
  ('monthly-warrior', 'Monthly Warrior', 'Log 20 active days in one calendar month.', 'A month of proof, not promises.', 'consistency', 'rare', 'calendar', 'monthlyActive', 20, null, null, null, 100, false, 17),

  -- GYM
  ('first-visit', 'First Visit', 'Log your first gym day.', 'The dungeon doors open.', 'gym', 'common', 'dumbbell', 'gymDays', 1, null, null, null, 50, false, 18),
  ('regular-hunter', 'Regular Hunter', 'Reach 10 gym days.', 'Your presence is becoming expected.', 'gym', 'uncommon', 'dumbbell', 'gymDays', 10, null, null, null, 75, false, 19),
  ('dedicated-warrior', 'Dedicated Warrior', 'Reach 30 gym days.', 'Commitment has hardened into routine.', 'gym', 'rare', 'shield', 'gymDays', 30, null, null, null, 100, false, 20),
  ('gym-veteran', 'Gym Veteran', 'Reach 50 gym days.', 'You know the weight of every hour here.', 'gym', 'epic', 'medal', 'gymDays', 50, null, null, null, 150, false, 21),
  ('fitness-addict', 'Fitness Addict', 'Reach 100 gym days.', 'The System classifies this as devotion.', 'gym', 'legendary', 'activity', 'gymDays', 100, null, null, null, 250, false, 22),

  -- RANK
  ('novice-awakening', 'Novice Awakening', 'Reach E-Rank Trainee.', 'The System acknowledges you.', 'rank', 'common', 'star', 'rank', 1, null, null, null, 50, false, 23),
  ('fighters-spirit', 'Fighter''s Spirit', 'Reach D-Rank Fighter.', 'Novice chains have been broken.', 'rank', 'uncommon', 'swords', 'rank', 4, null, null, null, 75, false, 24),
  ('knights-resolve', 'Knight''s Resolve', 'Reach C-Rank Specialist.', 'A capable Hunter stands before the gate.', 'rank', 'rare', 'shield', 'rank', 8, null, null, null, 100, false, 25),
  ('commanding-presence', 'Commanding Presence', 'Reach B-Rank Guardian.', 'Others begin to measure themselves against you.', 'rank', 'epic', 'crown', 'rank', 12, null, null, null, 150, false, 26),
  ('overlords-arrival', 'Overlord''s Arrival', 'Reach A-Rank Marshal.', 'The air changes when you enter.', 'rank', 'legendary', 'trophy', 'rank', 16, null, null, null, 250, false, 27),
  ('monarchs-path', 'Monarch''s Path', 'Reach S-Rank Grandmaster.', 'The throne recognizes its own.', 'rank', 'mythic', 'crown', 'rank', 20, null, null, null, 400, false, 28),

  -- SPECIAL
  ('triple-threat', 'Triple Threat', 'Log pushups, pullups and a gym workout on the same date.', 'A complete assault on your former self.', 'special', 'rare', 'layers', 'tripleThreat', null, null, null, null, 100, false, 29),
  ('perfect-week', 'The Perfect Week', 'Log activity on all 7 days of a week.', 'Seven days. Zero gaps. The System noticed.', 'special', 'epic', 'calendar-check', 'perfectWeek', null, null, null, null, 150, false, 30),
  ('system-never-sleeps', 'The System Never Sleeps', 'Complete 100 workouts.', 'Neither, apparently, do you.', 'special', 'legendary', 'bolt', 'workouts', 100, null, null, null, 250, false, 31),

  -- SEALED
  ('hidden-potential', 'Hidden Potential', 'A record sealed by the System.', 'Some thresholds are not meant to be seen.', 'special', 'secret', 'eye', 'combo', null, 25000, 1000, 250, 500, true, 32)
on conflict (achievement_id) do update set
  name           = excluded.name,
  description    = excluded.description,
  flavor         = excluded.flavor,
  category       = excluded.category,
  rarity         = excluded.rarity,
  icon           = excluded.icon,
  condition_type = excluded.condition_type,
  target         = excluded.target,
  combo_pushups  = excluded.combo_pushups,
  combo_pullups  = excluded.combo_pullups,
  combo_gym_days = excluded.combo_gym_days,
  xp_reward      = excluded.xp_reward,
  secret         = excluded.secret,
  display_order  = excluded.display_order;

-- ============================================================================
--  5b. Public system census
--      The landing page shows a social-proof count to signed-out visitors.
--      SECURITY DEFINER is required because profiles are protected by RLS.
--      Only an aggregate is returned; no identity or email is exposed.
-- ============================================================================

create or replace function public.get_public_stats()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select jsonb_build_object(
    'hunters', (select count(*) from public.profiles)
  );
$$;

revoke all on function public.get_public_stats() from public;
grant execute on function public.get_public_stats() to anon, authenticated;

-- ============================================================================
--  6. Utility triggers
-- ============================================================================

create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists profiles_touch_updated_at on public.profiles;
create trigger profiles_touch_updated_at
  before update on public.profiles
  for each row execute function public.touch_updated_at();

drop trigger if exists workouts_touch_updated_at on public.workouts;
create trigger workouts_touch_updated_at
  before update on public.workouts
  for each row execute function public.touch_updated_at();

drop trigger if exists settings_touch_updated_at on public.user_settings;
create trigger settings_touch_updated_at
  before update on public.user_settings
  for each row execute function public.touch_updated_at();

-- ============================================================================
--  7. New account bootstrap
--     Creates the profile, settings, rank state and empty stats in one
--     transaction. Runs after Supabase Auth inserts into auth.users.
-- ============================================================================

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_username text;
begin
  v_username := coalesce(
    nullif(trim(new.raw_user_meta_data ->> 'username'), ''),
    'Hunter_' || substr(replace(new.id::text, '-', ''), 1, 6)
  );
  v_username := left(v_username, 20);

  -- Guard against a rare metadata value that violates the username format.
  if v_username !~ '^[A-Za-z0-9_]{3,20}$' then
    v_username := 'Hunter_' || substr(replace(new.id::text, '-', ''), 1, 6);
  end if;

  insert into public.profiles (user_id, username)
  values (new.id, v_username)
  on conflict (user_id) do nothing;

  insert into public.user_settings (user_id)
  values (new.id)
  on conflict (user_id) do nothing;

  insert into public.hunter_rank_state (user_id, stage_index)
  values (new.id, 0)
  on conflict (user_id) do nothing;

  insert into public.fitness_statistics (user_id)
  values (new.id)
  on conflict (user_id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ============================================================================
--  8. THE AUTHORITATIVE RECALCULATION ENGINE
-- ============================================================================

create or replace function public.recalculate_hunter()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user             uuid := auth.uid();
  v_pushups          bigint := 0;
  v_pullups          bigint := 0;
  v_gym_days         integer := 0;
  v_distance_km      numeric := 0;
  v_steps            bigint := 0;
  v_run_distance_km  numeric := 0;
  v_walk_distance_km numeric := 0;
  v_run_days         integer := 0;
  v_walk_days        integer := 0;
  v_active_days      integer := 0;
  v_total_workouts   integer := 0;
  v_current_streak   integer := 0;
  v_longest_streak   integer := 0;
  v_monthly_max      integer := 0;
  v_rank_index       integer := 0;
  v_previous_index   integer := 0;
  v_triple_threat    boolean := false;
  v_cursor           date;
  v_index            integer;
  v_from             public.rank_stages%rowtype;
  v_to               public.rank_stages%rowtype;
  v_now              timestamptz := now();
begin
  -- Unauthenticated/service-role contexts simply skip; the client RPC path
  -- always has an authenticated user.
  if v_user is null then
    return;
  end if;

  -- ── 8.1 Award workout XP exactly once ────────────────────────────────────
  insert into public.xp_records (user_id, amount, reason, created_at)
  select
    w.user_id,
    case w.activity_type
      when 'pushups' then 10
      when 'pullups' then 12
      when 'run' then 25
      when 'walk' then 15
      else 30
    end,
    'Workout recorded: ' || w.exercise_name,
    w.created_at
  from public.workouts w
  where w.user_id = v_user and w.xp_awarded = false;

  update public.workouts
  set xp_awarded = true
  where user_id = v_user and xp_awarded = false;

  -- ── 8.2 Lifetime metrics ─────────────────────────────────────────────────
  select
    coalesce(sum(w.repetitions) filter (where w.activity_type = 'pushups'), 0),
    coalesce(sum(w.repetitions) filter (where w.activity_type = 'pullups'), 0),
    count(distinct w.workout_date) filter (where w.activity_type = 'gym'),
    coalesce(round(sum(w.distance_km) filter (where w.activity_type in ('run', 'walk')), 2), 0),
    coalesce(sum(w.steps) filter (where w.activity_type in ('run', 'walk')), 0),
    coalesce(round(sum(w.distance_km) filter (where w.activity_type = 'run'), 2), 0),
    coalesce(round(sum(w.distance_km) filter (where w.activity_type = 'walk'), 2), 0),
    count(distinct w.workout_date) filter (where w.activity_type = 'run'),
    count(distinct w.workout_date) filter (where w.activity_type = 'walk'),
    count(distinct w.workout_date),
    count(*)
  into v_pushups, v_pullups, v_gym_days,
       v_distance_km, v_steps, v_run_distance_km, v_walk_distance_km,
       v_run_days, v_walk_days, v_active_days, v_total_workouts
  from public.workouts w
  where w.user_id = v_user and w.workout_date <= current_date;

  -- Best calendar month by unique active days.
  select coalesce(max(month_days), 0)
  into v_monthly_max
  from (
    select count(distinct w.workout_date) as month_days
    from public.workouts w
    where w.user_id = v_user
    group by date_trunc('month', w.workout_date)
  ) monthly;

  -- Longest streak: group consecutive dates into islands.
  select coalesce(max(streak), 0)
  into v_longest_streak
  from (
    select count(*) as streak
    from (
      select
        d.workout_date,
        d.workout_date - (row_number() over (order by d.workout_date))::integer as island
      from (
        select distinct w.workout_date
        from public.workouts w
        where w.user_id = v_user
      ) d
    ) islands
    group by island
  ) streaks;

  -- Current streak: today counts if active, otherwise yesterday can keep it alive.
  if exists (
    select 1 from public.workouts
    where user_id = v_user and workout_date = current_date
  ) then
    v_cursor := current_date;
  elsif exists (
    select 1 from public.workouts
    where user_id = v_user and workout_date = current_date - 1
  ) then
    v_cursor := current_date - 1;
  else
    v_cursor := null;
  end if;

  if v_cursor is not null then
    loop
      exit when not exists (
        select 1 from public.workouts
        where user_id = v_user and workout_date = v_cursor
      );
      v_current_streak := v_current_streak + 1;
      v_cursor := v_cursor - 1;
    end loop;
  end if;

  -- Any single date with all three strength categories present. Running and
  -- walking are excluded so the triple-threat achievement keeps its meaning.
  select exists (
    select 1
    from public.workouts w
    where w.user_id = v_user
    group by w.workout_date
    having count(*) filter (where w.activity_type = 'pushups') > 0
       and count(*) filter (where w.activity_type = 'pullups') > 0
       and count(*) filter (where w.activity_type = 'gym') > 0
  )
  into v_triple_threat;

  -- ── 8.3 Rank: all three thresholds must be satisfied simultaneously ──────
  select coalesce(max(rs.stage_index), 0)
  into v_rank_index
  from public.rank_stages rs
  where rs.pushups <= v_pushups
    and rs.pullups <= v_pullups
    and rs.gym_days <= v_gym_days;

  -- ── 8.4 Persist authoritative statistics ─────────────────────────────────
  insert into public.fitness_statistics (
    user_id, total_pushups, total_pullups, total_gym_days,
    total_distance_km, total_steps, total_run_distance_km, total_walk_distance_km,
    total_run_days, total_walk_days, total_active_days,
    current_streak, longest_streak, total_workouts, monthly_max_active_days,
    rank_stage_index, updated_at
  )
  values (
    v_user, v_pushups, v_pullups, v_gym_days,
    v_distance_km, v_steps, v_run_distance_km, v_walk_distance_km,
    v_run_days, v_walk_days, v_active_days,
    v_current_streak, v_longest_streak, v_total_workouts, v_monthly_max,
    v_rank_index, v_now
  )
  on conflict (user_id) do update set
    total_pushups           = excluded.total_pushups,
    total_pullups           = excluded.total_pullups,
    total_gym_days          = excluded.total_gym_days,
    total_distance_km       = excluded.total_distance_km,
    total_steps             = excluded.total_steps,
    total_run_distance_km   = excluded.total_run_distance_km,
    total_walk_distance_km  = excluded.total_walk_distance_km,
    total_run_days          = excluded.total_run_days,
    total_walk_days         = excluded.total_walk_days,
    total_active_days       = excluded.total_active_days,
    current_streak          = excluded.current_streak,
    longest_streak          = excluded.longest_streak,
    total_workouts          = excluded.total_workouts,
    monthly_max_active_days = excluded.monthly_max_active_days,
    rank_stage_index        = excluded.rank_stage_index,
    updated_at              = excluded.updated_at;

  -- ── 8.5 Rank history: every crossed stage is a permanent record ──────────
  insert into public.hunter_rank_state (user_id, stage_index)
  values (v_user, 0)
  on conflict (user_id) do nothing;

  select stage_index
  into v_previous_index
  from public.hunter_rank_state
  where user_id = v_user;

  if v_rank_index > v_previous_index then
    for v_index in (v_previous_index + 1)..v_rank_index loop
      select * into v_from from public.rank_stages where stage_index = v_index - 1;
      select * into v_to   from public.rank_stages where stage_index = v_index;

      insert into public.rank_history (
        user_id, previous_rank, previous_subrank, new_rank, new_subrank,
        previous_stage_index, new_stage_index, promotion_date
      )
      values (
        v_user, v_from.main_rank, v_from.subrank, v_to.main_rank, v_to.subrank,
        v_from.stage_index, v_to.stage_index, v_now
      );

      insert into public.xp_records (user_id, amount, reason, created_at)
      values (
        v_user, 120,
        'Rank promotion: ' || v_to.main_rank || '-Rank ' || v_to.subrank,
        v_now
      );
    end loop;
  elsif v_rank_index < v_previous_index then
    select * into v_from from public.rank_stages where stage_index = v_previous_index;
    select * into v_to   from public.rank_stages where stage_index = v_rank_index;

    insert into public.rank_history (
      user_id, previous_rank, previous_subrank, new_rank, new_subrank,
      previous_stage_index, new_stage_index, promotion_date
    )
    values (
      v_user, v_from.main_rank, v_from.subrank, v_to.main_rank, v_to.subrank,
      v_from.stage_index, v_to.stage_index, v_now
    );
  end if;

  update public.hunter_rank_state
  set stage_index = v_rank_index, updated_at = v_now
  where user_id = v_user;

  -- ── 8.6 Achievements: evaluate, insert once, award XP once ───────────────
  with earned as (
    select a.achievement_id
    from public.achievements a
    where not exists (
      select 1
      from public.user_achievements ua
      where ua.user_id = v_user and ua.achievement_id = a.achievement_id
    )
    and case a.condition_type
      when 'workouts'      then v_total_workouts >= a.target
      when 'pushups'       then v_pushups >= a.target
      when 'pullups'       then v_pullups >= a.target
      when 'gymDays'       then v_gym_days >= a.target
      when 'streak'        then v_longest_streak >= a.target
      when 'monthlyActive' then v_monthly_max >= a.target
      when 'rank'          then v_rank_index >= a.target
      when 'tripleThreat'  then v_triple_threat
      when 'perfectWeek'   then v_longest_streak >= 7
      when 'combo'         then
        v_pushups >= coalesce(a.combo_pushups, 0)
        and v_pullups >= coalesce(a.combo_pullups, 0)
        and v_gym_days >= coalesce(a.combo_gym_days, 0)
      else false
    end
  ),
  inserted as (
    insert into public.user_achievements (user_id, achievement_id, unlocked_at)
    select v_user, e.achievement_id, v_now
    from earned e
    on conflict (user_id, achievement_id) do nothing
    returning achievement_id
  )
  insert into public.xp_records (user_id, amount, reason, created_at)
  select v_user, a.xp_reward, 'Achievement: ' || a.name, v_now
  from inserted i
  join public.achievements a using (achievement_id);
end;
$$;

revoke all on function public.recalculate_hunter() from public;
grant execute on function public.recalculate_hunter() to authenticated;

-- Safety-net trigger. The client adapter also calls the RPC explicitly;
-- both paths are idempotent.
create or replace function public.recalculate_on_workout_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  perform public.recalculate_hunter();
  return null;
end;
$$;

drop trigger if exists workouts_recalculate_after_change on public.workouts;
create trigger workouts_recalculate_after_change
  after insert or update or delete on public.workouts
  for each row execute function public.recalculate_on_workout_change();

-- ============================================================================
--  9. Row Level Security
-- ============================================================================

alter table public.profiles           enable row level security;
alter table public.workouts           enable row level security;
alter table public.rank_stages        enable row level security;
alter table public.achievements       enable row level security;
alter table public.fitness_statistics enable row level security;
alter table public.hunter_rank_state  enable row level security;
alter table public.rank_history       enable row level security;
alter table public.user_achievements  enable row level security;
alter table public.xp_records         enable row level security;
alter table public.user_settings      enable row level security;

-- Profiles ------------------------------------------------------------------
drop policy if exists "Hunters can view their own profile" on public.profiles;
create policy "Hunters can view their own profile"
  on public.profiles for select
  to authenticated
  using (user_id = auth.uid());

drop policy if exists "Hunters can create their own profile" on public.profiles;
create policy "Hunters can create their own profile"
  on public.profiles for insert
  to authenticated
  with check (user_id = auth.uid());

drop policy if exists "Hunters can update their own profile" on public.profiles;
create policy "Hunters can update their own profile"
  on public.profiles for update
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- Workouts ------------------------------------------------------------------
drop policy if exists "Hunters can view their own workouts" on public.workouts;
create policy "Hunters can view their own workouts"
  on public.workouts for select
  to authenticated
  using (user_id = auth.uid());

drop policy if exists "Hunters can record their own workouts" on public.workouts;
create policy "Hunters can record their own workouts"
  on public.workouts for insert
  to authenticated
  with check (user_id = auth.uid());

drop policy if exists "Hunters can edit their own workouts" on public.workouts;
create policy "Hunters can edit their own workouts"
  on public.workouts for update
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

drop policy if exists "Hunters can delete their own workouts" on public.workouts;
create policy "Hunters can delete their own workouts"
  on public.workouts for delete
  to authenticated
  using (user_id = auth.uid());

-- Settings ------------------------------------------------------------------
drop policy if exists "Hunters can view their own settings" on public.user_settings;
create policy "Hunters can view their own settings"
  on public.user_settings for select
  to authenticated
  using (user_id = auth.uid());

drop policy if exists "Hunters can create their own settings" on public.user_settings;
create policy "Hunters can create their own settings"
  on public.user_settings for insert
  to authenticated
  with check (user_id = auth.uid());

drop policy if exists "Hunters can update their own settings" on public.user_settings;
create policy "Hunters can update their own settings"
  on public.user_settings for update
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- Read-only derived tables ---------------------------------------------------
drop policy if exists "Hunters can view their own statistics" on public.fitness_statistics;
create policy "Hunters can view their own statistics"
  on public.fitness_statistics for select
  to authenticated
  using (user_id = auth.uid());

drop policy if exists "Hunters can view their own rank state" on public.hunter_rank_state;
create policy "Hunters can view their own rank state"
  on public.hunter_rank_state for select
  to authenticated
  using (user_id = auth.uid());

drop policy if exists "Hunters can view their own rank history" on public.rank_history;
create policy "Hunters can view their own rank history"
  on public.rank_history for select
  to authenticated
  using (user_id = auth.uid());

drop policy if exists "Hunters can view their own achievements" on public.user_achievements;
create policy "Hunters can view their own achievements"
  on public.user_achievements for select
  to authenticated
  using (user_id = auth.uid());

drop policy if exists "Hunters can view their own XP record" on public.xp_records;
create policy "Hunters can view their own XP record"
  on public.xp_records for select
  to authenticated
  using (user_id = auth.uid());

-- Public reference data ------------------------------------------------------
drop policy if exists "Rank ladder is readable" on public.rank_stages;
create policy "Rank ladder is readable"
  on public.rank_stages for select
  to anon, authenticated
  using (true);

drop policy if exists "Achievement catalogue is readable" on public.achievements;
create policy "Achievement catalogue is readable"
  on public.achievements for select
  to anon, authenticated
  using (true);

-- ============================================================================
-- 10. Privileges
--     Derived tables are intentionally write-protected for clients. Only the
--     SECURITY DEFINER engine (owned by the migration role) can modify them.
-- ============================================================================

grant usage on schema public to anon, authenticated;

grant select, insert, update, delete on public.workouts to authenticated;
grant select, insert, update on public.profiles to authenticated;
grant select, insert, update on public.user_settings to authenticated;

grant select on public.rank_stages, public.achievements to anon, authenticated;
grant select on public.fitness_statistics, public.hunter_rank_state,
                 public.rank_history, public.user_achievements, public.xp_records
  to authenticated;

revoke insert, update, delete on public.fitness_statistics  from anon, authenticated;
revoke insert, update, delete on public.hunter_rank_state   from anon, authenticated;
revoke insert, update, delete on public.rank_history       from anon, authenticated;
revoke insert, update, delete on public.user_achievements  from anon, authenticated;
revoke insert, update, delete on public.xp_records         from anon, authenticated;

-- ============================================================================
-- 11. Avatar storage
-- ============================================================================

insert into storage.buckets (id, name, public)
values ('avatars', 'avatars', true)
on conflict (id) do update set public = true;

drop policy if exists "Avatar images are publicly readable" on storage.objects;
create policy "Avatar images are publicly readable"
  on storage.objects for select
  using (bucket_id = 'avatars');

drop policy if exists "Hunters can upload their own avatar" on storage.objects;
create policy "Hunters can upload their own avatar"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Hunters can replace their own avatar" on storage.objects;
create policy "Hunters can replace their own avatar"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  )
  with check (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Hunters can remove their own avatar" on storage.objects;
create policy "Hunters can remove their own avatar"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- ============================================================================
-- 12. Post-install verification (optional)
-- ============================================================================

-- select count(*) as rank_stages from public.rank_stages;        -- expect 24
-- select count(*) as achievements from public.achievements;      -- expect 32
-- select count(*) filter (where secret) as sealed from public.achievements; -- expect 1
-- select public.get_public_stats();                              -- expect {"hunters": N}
