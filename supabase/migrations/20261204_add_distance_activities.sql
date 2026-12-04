-- ============================================================================
--  Migration: running & walking (steps-derived distance)
--  Apply in the Supabase SQL editor. Safe to re-run.
-- ============================================================================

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

drop index if exists public.workouts_unique_entry;
create unique index if not exists workouts_unique_entry
  on public.workouts (
    user_id, activity_type, workout_date, repetitions, distance_km, steps, lower(exercise_name)
  );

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

  -- â”€â”€ 8.1 Award workout XP exactly once â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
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

  -- â”€â”€ 8.2 Lifetime metrics â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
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

  -- â”€â”€ 8.3 Rank: all three thresholds must be satisfied simultaneously â”€â”€â”€â”€â”€â”€
  select coalesce(max(rs.stage_index), 0)
  into v_rank_index
  from public.rank_stages rs
  where rs.pushups <= v_pushups
    and rs.pullups <= v_pullups
    and rs.gym_days <= v_gym_days;

  -- â”€â”€ 8.4 Persist authoritative statistics â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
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

  -- â”€â”€ 8.5 Rank history: every crossed stage is a permanent record â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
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

  -- â”€â”€ 8.6 Achievements: evaluate, insert once, award XP once â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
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
