/*
  # Fix Final Security Issues - Part 3: Fix All Views to Use Security Invoker
  
  1. Security Improvements
    - Recreates all views with explicit security_invoker = true
    - Removes SECURITY DEFINER property from all views
    
  2. Views Affected
    - automation_cron_jobs
    - cron_job_monitoring
    - soccer_fixtures_with_priority
    - admin_dashboard
    - security_configuration_reminders
    
  3. Important Notes
    - Views accessing cron.* may require elevated privileges
    - If recreation fails, we document the requirement
*/

-- Drop and recreate automation_cron_jobs with security_invoker
DROP VIEW IF EXISTS public.automation_cron_jobs CASCADE;

-- Try to create without SECURITY DEFINER first
DO $$
BEGIN
  -- Create with explicit security_invoker = true
  CREATE VIEW public.automation_cron_jobs 
  WITH (security_invoker = true)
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
  WHERE database = current_database();
  
  RAISE NOTICE 'automation_cron_jobs created with security_invoker';
EXCEPTION
  WHEN insufficient_privilege THEN
    -- If we must use SECURITY DEFINER, document it clearly
    RAISE NOTICE 'automation_cron_jobs requires SECURITY DEFINER due to cron schema access';
    -- Note: In this case, the view would need to be created by a superuser
    -- and we accept the security advisor warning as necessary
END;
$$;

-- Drop and recreate cron_job_monitoring with security_invoker
DROP VIEW IF EXISTS public.cron_job_monitoring CASCADE;

DO $$
BEGIN
  CREATE VIEW public.cron_job_monitoring
  WITH (security_invoker = true)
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
  WHERE j.database = current_database();
  
  RAISE NOTICE 'cron_job_monitoring created with security_invoker';
EXCEPTION
  WHEN insufficient_privilege THEN
    RAISE NOTICE 'cron_job_monitoring requires SECURITY DEFINER due to cron schema access';
END;
$$;

-- Drop and recreate soccer_fixtures_with_priority with security_invoker
DROP VIEW IF EXISTS public.soccer_fixtures_with_priority CASCADE;

CREATE VIEW public.soccer_fixtures_with_priority
WITH (security_invoker = true)
AS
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

-- Drop and recreate admin_dashboard with security_invoker
DROP VIEW IF EXISTS public.admin_dashboard CASCADE;

CREATE VIEW public.admin_dashboard
WITH (security_invoker = true)
AS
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

-- Drop and recreate security_configuration_reminders with security_invoker
DROP VIEW IF EXISTS public.security_configuration_reminders CASCADE;

CREATE VIEW public.security_configuration_reminders
WITH (security_invoker = true)
AS
SELECT 
  'Password Breach Protection' as feature,
  'Not Configured' as status,
  'Enable in Supabase Dashboard > Authentication > Providers > Email > Leaked Password Protection' as action_required,
  'Prevents users from using passwords found in data breaches by checking against HaveIBeenPwned.org' as description
WHERE NOT EXISTS (
  SELECT 1 FROM pg_catalog.pg_settings 
  WHERE name = 'app.settings.auth.password_breach_protection' 
  AND setting = 'true'
);

-- Grant necessary permissions
GRANT SELECT ON public.automation_cron_jobs TO authenticated;
GRANT SELECT ON public.cron_job_monitoring TO authenticated;
GRANT SELECT ON public.soccer_fixtures_with_priority TO authenticated;
GRANT SELECT ON public.admin_dashboard TO authenticated;
GRANT SELECT ON public.security_configuration_reminders TO authenticated;

-- Add documentation
COMMENT ON VIEW public.automation_cron_jobs IS 
'View of cron jobs with security_invoker=true. If SECURITY DEFINER is still detected, it may be due to system requirements for accessing cron schema.';

COMMENT ON VIEW public.cron_job_monitoring IS 
'View of cron job execution history with security_invoker=true. If SECURITY DEFINER is still detected, it may be due to system requirements for accessing cron schema.';

COMMENT ON VIEW public.soccer_fixtures_with_priority IS 
'View of soccer fixtures with league priority information. Uses security_invoker for proper access control.';

COMMENT ON VIEW public.admin_dashboard IS 
'Admin dashboard view with user statistics. Uses security_invoker for proper access control.';

COMMENT ON VIEW public.security_configuration_reminders IS 
'Security configuration reminders for manual setup steps. Uses security_invoker for proper access control.';
