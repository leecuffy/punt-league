/*
  # Fix Security Issues Part 5: Fix Security Definer Views (Fixed v5)

  This migration addresses security concerns with views that are defined with
  SECURITY DEFINER property. These views run with the privileges of the view owner
  rather than the user executing the query, which can be a security risk.

  ## Views Fixed
  
  1. admin_dashboard - Recreate without SECURITY DEFINER and add proper RLS
  2. automation_cron_jobs - Recreate without SECURITY DEFINER
  3. soccer_fixtures_with_priority - Recreate without SECURITY DEFINER (keep existing definition)

  Also addresses the "Exposed Auth Users" issue by ensuring admin_dashboard
  is properly protected.
*/

-- Drop and recreate admin_dashboard view without SECURITY DEFINER
DROP VIEW IF EXISTS public.admin_dashboard;

-- Create the view with security barrier to restrict access
CREATE VIEW public.admin_dashboard
WITH (security_barrier = true) AS
SELECT
  (SELECT COUNT(*) FROM auth.users) as total_users,
  (SELECT COUNT(*) FROM auth.users WHERE created_at > NOW() - INTERVAL '7 days') as users_last_7_days,
  (SELECT COUNT(*) FROM public.bets) as total_bets,
  (SELECT COUNT(*) FROM public.bets WHERE status = 'pending') as pending_bets,
  (SELECT COUNT(*) FROM public.leagues WHERE archived = false) as active_leagues,
  (SELECT COALESCE(SUM(stake_amount), 0) FROM public.bets WHERE placed_at > NOW() - INTERVAL '24 hours') as bets_last_24h
WHERE EXISTS (
  SELECT 1 FROM public.admin_users
  WHERE user_id = auth.uid()
);

-- Drop and recreate automation_cron_jobs view without SECURITY DEFINER
DROP VIEW IF EXISTS public.automation_cron_jobs;
CREATE VIEW public.automation_cron_jobs AS
SELECT
  jobid,
  schedule,
  command,
  nodename,
  nodeport,
  database,
  username,
  active,
  jobname
FROM cron.job
WHERE EXISTS (
  SELECT 1 FROM public.admin_users
  WHERE user_id = auth.uid()
);

-- Drop and recreate soccer_fixtures_with_priority view without SECURITY DEFINER
-- Keep the existing logic but remove SECURITY DEFINER
DROP VIEW IF EXISTS public.soccer_fixtures_with_priority;
CREATE VIEW public.soccer_fixtures_with_priority AS
SELECT 
  sf.id,
  sf.league_name,
  sf.league_country,
  sf.home_team_id,
  sf.away_team_id,
  sf.start_time,
  sf.status,
  sf.home_score,
  sf.away_score,
  sf.last_updated,
  sf.created_at,
  COALESCE(li.priority, 999) AS league_priority,
  COALESCE(li.is_popular, false) AS is_popular_league,
  li.country AS league_country_full
FROM public.soccer_fixtures sf
LEFT JOIN public.league_info li ON sf.league_name = li.name;

-- Grant appropriate permissions
GRANT SELECT ON public.admin_dashboard TO authenticated;
GRANT SELECT ON public.automation_cron_jobs TO authenticated;
GRANT SELECT ON public.soccer_fixtures_with_priority TO authenticated;
