/*
  # Automated Setup for Support and Settlement System

  1. Auto-Admin Assignment
    - Creates a trigger to automatically make the first user an admin
    - Subsequent users must be added manually
    - Checks if admin_users table is empty on signup
  
  2. Cron Job Scheduling
    - Attempts to schedule the automated settlement job
    - Runs every 5 minutes
    - Gracefully handles if pg_cron is not enabled yet
  
  3. Setup Instructions
    - If pg_cron is not enabled, you'll need to enable it in Dashboard
    - Extensions required: pg_cron, pg_net
    - These can only be enabled via Supabase Dashboard → Database → Extensions
*/

-- Function to automatically make first user an admin
CREATE OR REPLACE FUNCTION auto_assign_first_admin()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  admin_count integer;
BEGIN
  -- Check if there are any admins
  SELECT COUNT(*) INTO admin_count FROM admin_users;
  
  -- If no admins exist, make this user a super admin
  IF admin_count = 0 THEN
    INSERT INTO admin_users (
      user_id,
      role,
      can_manage_enquiries,
      can_manage_bets,
      can_manage_users
    ) VALUES (
      NEW.id,
      'super_admin',
      true,
      true,
      true
    );
    
    RAISE NOTICE 'First user % automatically assigned as super admin', NEW.email;
  END IF;
  
  RETURN NEW;
END;
$$;

-- Create trigger for auto-admin assignment on user creation
DROP TRIGGER IF EXISTS auto_assign_first_admin_trigger ON auth.users;
CREATE TRIGGER auto_assign_first_admin_trigger
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION auto_assign_first_admin();

-- Function to check and schedule cron job if pg_cron is available
CREATE OR REPLACE FUNCTION setup_automated_settlement()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  result jsonb;
  cron_available boolean;
  job_exists boolean;
  cron_sql text;
BEGIN
  -- Check if pg_cron extension exists
  SELECT EXISTS (
    SELECT 1 FROM pg_extension WHERE extname = 'pg_cron'
  ) INTO cron_available;
  
  IF NOT cron_available THEN
    result := jsonb_build_object(
      'success', false,
      'message', 'pg_cron extension not enabled. Please enable it in Supabase Dashboard → Database → Extensions',
      'action_required', 'Enable pg_cron and pg_net extensions, then run: SELECT setup_automated_settlement();'
    );
    RETURN result;
  END IF;
  
  -- Check if job already exists
  SELECT EXISTS (
    SELECT 1 FROM cron.job WHERE jobname = 'auto_settle_bets_every_5min'
  ) INTO job_exists;
  
  IF job_exists THEN
    result := jsonb_build_object(
      'success', true,
      'message', 'Automated settlement job already scheduled',
      'job_name', 'auto_settle_bets_every_5min',
      'schedule', 'Every 5 minutes (*/5 * * * *)'
    );
    RETURN result;
  END IF;
  
  -- Schedule the cron job
  cron_sql := 'SELECT trigger_settlement_job();';
  PERFORM cron.schedule(
    'auto_settle_bets_every_5min',
    '*/5 * * * *',
    cron_sql
  );
  
  result := jsonb_build_object(
    'success', true,
    'message', 'Automated settlement job successfully scheduled!',
    'job_name', 'auto_settle_bets_every_5min',
    'schedule', 'Every 5 minutes (*/5 * * * *)',
    'next_steps', 'The system will now automatically settle bets every 5 minutes'
  );
  
  RETURN result;
END;
$$;

-- Attempt to schedule the cron job automatically
DO $$
DECLARE
  setup_result jsonb;
BEGIN
  setup_result := setup_automated_settlement();
  RAISE NOTICE 'Setup result: %', setup_result;
EXCEPTION WHEN OTHERS THEN
  RAISE NOTICE 'Could not auto-schedule cron job. Error: %. You will need to enable pg_cron extension first.', SQLERRM;
END $$;

-- Create a helper function to check system status
CREATE OR REPLACE FUNCTION check_system_status()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  result jsonb;
  pg_cron_enabled boolean;
  pg_net_enabled boolean;
  cron_job_exists boolean;
  admin_count integer;
  pending_bets integer;
  recent_settlements integer;
BEGIN
  -- Check extensions
  SELECT EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron') INTO pg_cron_enabled;
  SELECT EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_net') INTO pg_net_enabled;
  
  -- Check cron job
  IF pg_cron_enabled THEN
    SELECT EXISTS (
      SELECT 1 FROM cron.job WHERE jobname = 'auto_settle_bets_every_5min'
    ) INTO cron_job_exists;
  ELSE
    cron_job_exists := false;
  END IF;
  
  -- Check admin users
  SELECT COUNT(*) INTO admin_count FROM admin_users;
  
  -- Check pending bets
  SELECT 
    (SELECT COUNT(*) FROM race_bets WHERE status = 'pending') +
    (SELECT COUNT(*) FROM soccer_bets WHERE status = 'pending') +
    (SELECT COUNT(*) FROM accumulator_bets WHERE status = 'pending')
  INTO pending_bets;
  
  -- Check recent settlements
  SELECT COUNT(*) INTO recent_settlements
  FROM settlement_job_logs
  WHERE executed_at > NOW() - INTERVAL '1 hour';
  
  result := jsonb_build_object(
    'extensions', jsonb_build_object(
      'pg_cron', pg_cron_enabled,
      'pg_net', pg_net_enabled
    ),
    'automated_settlement', jsonb_build_object(
      'enabled', cron_job_exists,
      'recent_runs', recent_settlements
    ),
    'admin_users', admin_count,
    'pending_bets', pending_bets,
    'system_status', CASE
      WHEN pg_cron_enabled AND pg_net_enabled AND cron_job_exists AND admin_count > 0 THEN 'fully_operational'
      WHEN NOT pg_cron_enabled OR NOT pg_net_enabled THEN 'missing_extensions'
      WHEN NOT cron_job_exists THEN 'cron_not_scheduled'
      WHEN admin_count = 0 THEN 'no_admins'
      ELSE 'partial'
    END,
    'next_steps', CASE
      WHEN NOT pg_cron_enabled OR NOT pg_net_enabled THEN 'Enable pg_cron and pg_net extensions in Supabase Dashboard'
      WHEN NOT cron_job_exists THEN 'Run: SELECT setup_automated_settlement();'
      WHEN admin_count = 0 THEN 'Sign up to automatically become admin'
      ELSE 'System is ready!'
    END
  );
  
  RETURN result;
END;
$$;

-- Add helpful comments
COMMENT ON FUNCTION auto_assign_first_admin() IS 'Automatically assigns first user as super admin';
COMMENT ON FUNCTION setup_automated_settlement() IS 'Sets up the automated settlement cron job (requires pg_cron)';
COMMENT ON FUNCTION check_system_status() IS 'Returns complete system status and setup progress';

-- Create a view for easy admin management
CREATE OR REPLACE VIEW admin_dashboard AS
SELECT 
  u.id,
  u.email,
  u.created_at as user_created_at,
  au.role,
  au.can_manage_enquiries,
  au.can_manage_bets,
  au.can_manage_users,
  au.created_at as admin_since,
  (SELECT COUNT(*) FROM bet_enquiries WHERE admin_user_id = au.id) as enquiries_managed
FROM admin_users au
JOIN auth.users u ON u.id = au.user_id;

-- Grant access to check system status
GRANT EXECUTE ON FUNCTION check_system_status TO authenticated;
GRANT EXECUTE ON FUNCTION check_system_status TO anon;
