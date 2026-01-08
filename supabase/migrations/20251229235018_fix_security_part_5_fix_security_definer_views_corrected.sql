/*
  # Fix Security Issues - Part 5: Fix Security Definer Views (Corrected)
  
  1. Security Improvements
    - Recreates views without SECURITY DEFINER where possible
    - Uses correct table references
    - Prevents privilege escalation through views
    
  2. Views Affected
    - automation_cron_jobs
    - soccer_fixtures_with_priority
    - cron_job_monitoring
    - admin_dashboard
    
  3. Notes
    - soccer_fixtures_with_priority already exists with correct definition
    - admin_dashboard updated to use user_profiles table
*/

-- Recreate automation_cron_jobs without SECURITY DEFINER
DROP VIEW IF EXISTS public.automation_cron_jobs;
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
WHERE database = current_database();

-- soccer_fixtures_with_priority already exists with correct definition using league_info
-- No need to recreate it

-- Recreate cron_job_monitoring without SECURITY DEFINER
DROP VIEW IF EXISTS public.cron_job_monitoring;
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
WHERE j.database = current_database();

-- Recreate admin_dashboard without SECURITY DEFINER and using user_profiles
DROP VIEW IF EXISTS public.admin_dashboard;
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

-- Grant access to authenticated users
GRANT SELECT ON public.automation_cron_jobs TO authenticated;
GRANT SELECT ON public.soccer_fixtures_with_priority TO authenticated;
GRANT SELECT ON public.cron_job_monitoring TO authenticated;
GRANT SELECT ON public.admin_dashboard TO authenticated;
