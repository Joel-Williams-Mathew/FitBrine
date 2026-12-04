-- ============================================================================
--  FITBRINE leaderboard migration
--  Run this once in the Supabase SQL Editor for an existing project.
--  Safe to re-run: it replaces the function and its grants.
--
--  Exposes only leaderboard-safe fields (username, avatar, rank, training
--  totals). Email, bio, age, height, weight and account metadata are never
--  returned. Function is callable by signed-in Hunters only.
-- ============================================================================

create or replace function public.get_leaderboard()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  with xp_totals as (
    select user_id, sum(amount)::bigint as total_xp
    from public.xp_records
    group by user_id
  ),
  achievement_totals as (
    select user_id, count(*)::integer as total_achievements
    from public.user_achievements
    group by user_id
  )
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'username', p.username,
        'avatarUrl', p.avatar_url,
        'stageIndex', coalesce(hrs.stage_index, 0),
        'xp', coalesce(xp_totals.total_xp, 0),
        'pushups', coalesce(fs.total_pushups, 0),
        'pullups', coalesce(fs.total_pullups, 0),
        'gymDays', coalesce(fs.total_gym_days, 0),
        'activeDays', coalesce(fs.total_active_days, 0),
        'currentStreak', coalesce(fs.current_streak, 0),
        'longestStreak', coalesce(fs.longest_streak, 0),
        'workouts', coalesce(fs.total_workouts, 0),
        'achievements', coalesce(achievement_totals.total_achievements, 0)
      )
      order by coalesce(hrs.stage_index, 0) desc,
               coalesce(xp_totals.total_xp, 0) desc,
               coalesce(fs.total_pushups, 0) desc,
               lower(p.username) asc
    ),
    '[]'::jsonb
  )
  from public.profiles p
  left join public.hunter_rank_state hrs on hrs.user_id = p.user_id
  left join public.fitness_statistics fs on fs.user_id = p.user_id
  left join xp_totals on xp_totals.user_id = p.user_id
  left join achievement_totals on achievement_totals.user_id = p.user_id;
$$;

revoke all on function public.get_leaderboard() from public;
grant execute on function public.get_leaderboard() to authenticated;

-- Quick check (should return an array of Hunters):
-- select public.get_leaderboard();
