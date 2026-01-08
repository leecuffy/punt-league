/*
  # Fix Security Critical Issues - Part 3: Optimize RLS Auth Calls
  
  1. Security & Performance Improvements
    - Fixes RLS policy on manual_security_config_reminders
    - Wraps auth.uid() in SELECT to prevent re-evaluation per row
    - Significantly improves query performance at scale
    
  2. Tables Affected
    - manual_security_config_reminders
    
  3. Technical Details
    - Changes: auth.uid() → (select auth.uid())
    - This ensures the function is called once per query, not per row
*/

-- Drop existing policy
DROP POLICY IF EXISTS "Admins can view security reminders" ON public.manual_security_config_reminders;

-- Recreate with optimized auth call
CREATE POLICY "Admins can view security reminders"
  ON public.manual_security_config_reminders
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.admin_users
      WHERE admin_users.user_id = (select auth.uid())
    )
  );

-- Add comment explaining the optimization
COMMENT ON POLICY "Admins can view security reminders" ON public.manual_security_config_reminders IS 
'Optimized RLS policy using (select auth.uid()) to prevent per-row re-evaluation. See https://supabase.com/docs/guides/database/postgres/row-level-security#call-functions-with-select';
