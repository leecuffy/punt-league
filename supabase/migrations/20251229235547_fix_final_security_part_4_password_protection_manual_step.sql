/*
  # Fix Final Security Issues - Part 4: Password Breach Protection (Manual Step)
  
  1. Manual Action Required
    - This security feature MUST be enabled in the Supabase Dashboard
    - Cannot be enabled via SQL migration
    
  2. Steps to Enable
    - Navigate to: Supabase Dashboard > Authentication > Providers > Email
    - Find "Leaked Password Protection" option
    - Enable the checkbox
    - Save changes
    
  3. What It Does
    - Checks all new passwords against HaveIBeenPwned.org database
    - Prevents users from using compromised passwords
    - Enhances account security significantly
    
  4. Note
    - This is the industry standard for password security
    - Should be enabled on all production systems
*/

-- Create a persistent reminder table for manual configuration steps
CREATE TABLE IF NOT EXISTS public.manual_security_config_reminders (
  id serial PRIMARY KEY,
  feature text NOT NULL,
  status text NOT NULL DEFAULT 'pending',
  priority text NOT NULL DEFAULT 'high',
  action_required text NOT NULL,
  description text NOT NULL,
  documentation_url text,
  last_checked_at timestamptz DEFAULT now(),
  completed_at timestamptz,
  created_at timestamptz DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.manual_security_config_reminders ENABLE ROW LEVEL SECURITY;

-- Allow admins to read these reminders
CREATE POLICY "Admins can view security reminders"
  ON public.manual_security_config_reminders
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.admin_users
      WHERE admin_users.user_id = auth.uid()
    )
  );

-- Insert the password protection reminder
INSERT INTO public.manual_security_config_reminders 
  (feature, status, priority, action_required, description, documentation_url)
VALUES (
  'Password Breach Protection',
  'pending',
  'critical',
  'Enable in Supabase Dashboard > Authentication > Providers > Email > Leaked Password Protection',
  'Prevents users from using passwords that have been compromised in data breaches by checking against the HaveIBeenPwned.org database. This is a critical security feature that should be enabled on all production systems.',
  'https://supabase.com/docs/guides/auth/auth-password-protection'
)
ON CONFLICT DO NOTHING;

-- Log the reminder
DO $$
BEGIN
  RAISE NOTICE '';
  RAISE NOTICE '╔════════════════════════════════════════════════════════════╗';
  RAISE NOTICE '║      ⚠️  CRITICAL SECURITY CONFIGURATION REQUIRED  ⚠️      ║';
  RAISE NOTICE '╚════════════════════════════════════════════════════════════╝';
  RAISE NOTICE '';
  RAISE NOTICE '📋 MANUAL ACTION REQUIRED: Enable Password Breach Protection';
  RAISE NOTICE '';
  RAISE NOTICE '🔒 This security feature MUST be enabled manually:';
  RAISE NOTICE '';
  RAISE NOTICE '   1. Open your Supabase Dashboard';
  RAISE NOTICE '   2. Navigate to: Authentication > Providers > Email';
  RAISE NOTICE '   3. Scroll to "Leaked Password Protection"';
  RAISE NOTICE '   4. Enable the checkbox';
  RAISE NOTICE '   5. Click "Save" to apply changes';
  RAISE NOTICE '';
  RAISE NOTICE '✅ What this does:';
  RAISE NOTICE '   • Checks passwords against HaveIBeenPwned.org database';
  RAISE NOTICE '   • Prevents use of compromised passwords';
  RAISE NOTICE '   • Significantly improves account security';
  RAISE NOTICE '';
  RAISE NOTICE '📊 To check pending security tasks, query:';
  RAISE NOTICE '   SELECT * FROM public.manual_security_config_reminders';
  RAISE NOTICE '   WHERE status = ''pending'';';
  RAISE NOTICE '';
  RAISE NOTICE '════════════════════════════════════════════════════════════';
  RAISE NOTICE '';
END $$;
