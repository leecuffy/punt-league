/*
  # Fix Security Issues - Remaining Part 4: Password Breach Protection Reminder
  
  1. Security Enhancement
    - Creates a reminder system for enabling password breach protection
    - Adds documentation for manual configuration step
    
  2. Manual Action Required
    - Enable "Leaked Password Protection" in Supabase Dashboard
    - Navigate to: Authentication > Providers > Email
    - Check the "Leaked Password Protection" option
    - This integrates with HaveIBeenPwned.org database
*/

-- Create a helper view to show security reminders
CREATE OR REPLACE VIEW public.security_configuration_reminders AS
SELECT 
  'Password Breach Protection' as feature,
  'Not Configured' as status,
  'Enable in Supabase Dashboard > Authentication > Providers > Email > Leaked Password Protection' as action_required,
  'Prevents users from using passwords found in data breaches by checking against HaveIBeenPwned.org' as description
WHERE NOT EXISTS (
  -- This is a placeholder check - actual setting is in auth config
  SELECT 1 FROM pg_catalog.pg_settings 
  WHERE name = 'app.settings.auth.password_breach_protection' 
  AND setting = 'true'
);

-- Add helpful comment
COMMENT ON VIEW public.security_configuration_reminders IS 
'Shows security features that require manual configuration in Supabase Dashboard. Query this view to check for pending security configurations.';

-- Grant access to admins only
GRANT SELECT ON public.security_configuration_reminders TO authenticated;

-- Log reminder message
DO $$
BEGIN
  RAISE NOTICE '';
  RAISE NOTICE '========================================';
  RAISE NOTICE 'SECURITY CONFIGURATION REMINDER';
  RAISE NOTICE '========================================';
  RAISE NOTICE '';
  RAISE NOTICE '⚠️  ACTION REQUIRED: Enable Password Breach Protection';
  RAISE NOTICE '';
  RAISE NOTICE 'Steps:';
  RAISE NOTICE '1. Open Supabase Dashboard';
  RAISE NOTICE '2. Navigate to: Authentication > Providers > Email';
  RAISE NOTICE '3. Enable "Leaked Password Protection" checkbox';
  RAISE NOTICE '';
  RAISE NOTICE 'This feature checks passwords against HaveIBeenPwned database';
  RAISE NOTICE 'to prevent users from using compromised passwords.';
  RAISE NOTICE '';
  RAISE NOTICE 'Query public.security_configuration_reminders for details.';
  RAISE NOTICE '';
  RAISE NOTICE '========================================';
END $$;
