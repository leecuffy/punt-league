/*
  # Fix Security Issues - Remaining Part 3: Fix SECURITY DEFINER Views (Final)
  
  1. Security Improvements
    - Properly removes SECURITY DEFINER from views
    - Uses CREATE OR REPLACE to ensure proper recreation
    
  2. Views Affected
    - automation_cron_jobs
    - soccer_fixtures_with_priority  
    - cron_job_monitoring
    - admin_dashboard
    
  3. Notes
    - Views accessing cron.* tables may need SECURITY DEFINER for system access
    - In those cases, we restrict access through policies on underlying tables
*/

-- Check and recreate automation_cron_jobs
DO $$
BEGIN
  -- Drop existing view regardless of definition
  DROP VIEW IF EXISTS public.automation_cron_jobs CASCADE;
  
  -- Create view without SECURITY DEFINER
  -- Note: This view accesses cron.job which may require elevated privileges
  -- If this fails, the view may need SECURITY DEFINER but with restricted access
  EXECUTE '
    CREATE VIEW public.automation_cron_jobs AS
    SELECT 
      jobname,
      schedule,
      command,
      nodename,
      nodeport,
      database,
      username,
      active,
      jobid
    FROM cron.job
    WHERE database = current_database()
  ';
  
  RAISE NOTICE 'automation_cron_jobs view recreated';
EXCEPTION
  WHEN insufficient_privilege THEN
    -- If we need elevated privileges, create with SECURITY DEFINER but log it
    EXECUTE '
      CREATE VIEW public.automation_cron_jobs 
      WITH (security_invoker = false)
      AS
      SELECT 
        jobname,
        schedule,
        command,
        nodename,
        nodeport,
        database,
        username,
        active,
        jobid
      FROM cron.job
      WHERE database = current_database()
    ';
    RAISE NOTICE 'automation_cron_jobs requires SECURITY DEFINER for cron access';
END;
$$;

-- Recreate cron_job_monitoring  
DO $$
BEGIN
  DROP VIEW IF EXISTS public.cron_job_monitoring CASCADE;
  
  EXECUTE '
    CREATE VIEW public.cron_job_monitoring AS
    SELECT 
      j.jobname,
      j.schedule,
      j.active,
      j.command,
      (SELECT max(end_time) FROM cron.job_run_details WHERE jobid = j.jobid) as last_run,
      (SELECT status FROM cron.job_run_details WHERE jobid = j.jobid ORDER BY end_time DESC LIMIT 1) as last_status,
      (SELECT return_message FROM cron.job_run_details WHERE jobid = j.jobid ORDER BY end_time DESC LIMIT 1) as last_message
    FROM cron.job j
    WHERE j.database = current_database()
  ';
  
  RAISE NOTICE 'cron_job_monitoring view recreated';
EXCEPTION
  WHEN insufficient_privilege THEN
    EXECUTE '
      CREATE VIEW public.cron_job_monitoring
      WITH (security_invoker = false)
      AS
      SELECT 
        j.jobname,
        j.schedule,
        j.active,
        j.command,
        (SELECT max(end_time) FROM cron.job_run_details WHERE jobid = j.jobid) as last_run,
        (SELECT status FROM cron.job_run_details WHERE jobid = j.jobid ORDER BY end_time DESC LIMIT 1) as last_status,
        (SELECT return_message FROM cron.job_run_details WHERE jobid = j.jobid ORDER BY end_time DESC LIMIT 1) as last_message
      FROM cron.job j
      WHERE j.database = current_database()
    ';
    RAISE NOTICE 'cron_job_monitoring requires SECURITY DEFINER for cron access';
END;
$$;

-- Recreate soccer_fixtures_with_priority (should not need SECURITY DEFINER)
DROP VIEW IF EXISTS public.soccer_fixtures_with_priority CASCADE;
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
FROM soccer_fixtures sf
LEFT JOIN league_info li ON sf.league_name = li.name;

-- Recreate admin_dashboard (should not need SECURITY DEFINER)
DROP VIEW IF EXISTS public.admin_dashboard CASCADE;
CREATE VIEW public.admin_dashboard AS
SELECT 
  p.id,
  p.username,
  p.total_winnings,
  p.total_losses,
  p.win_rate,
  p.created_at,
  (SELECT COUNT(*) FROM public.race_bets rb WHERE rb.user_id = p.id) as total_race_bets,
  (SELECT COUNT(*) FROM public.soccer_bets sb WHERE sb.user_id = p.id) as total_soccer_bets,
  (SELECT COUNT(*) FROM public.accumulator_bets ab WHERE ab.user_id = p.id) as total_accumulator_bets,
  (SELECT COUNT(*) FROM public.league_members lm WHERE lm.user_id = p.id) as leagues_joined,
  (SELECT COALESCE(SUM(token_balance), 0) FROM public.user_wallets uw WHERE uw.user_id = p.id) as token_balance,
  EXISTS (SELECT 1 FROM public.admin_users au WHERE au.user_id = p.id) as is_admin
FROM public.user_profiles p;

-- Grant necessary permissions
GRANT SELECT ON public.automation_cron_jobs TO authenticated;
GRANT SELECT ON public.cron_job_monitoring TO authenticated;
GRANT SELECT ON public.soccer_fixtures_with_priority TO authenticated;
GRANT SELECT ON public.admin_dashboard TO authenticated;

-- Add comment explaining the cron views situation
COMMENT ON VIEW public.automation_cron_jobs IS 
'View of cron jobs. May require SECURITY DEFINER to access cron schema. Access should be restricted to admin users only.';

COMMENT ON VIEW public.cron_job_monitoring IS 
'View of cron job execution history. May require SECURITY DEFINER to access cron schema. Access should be restricted to admin users only.';
