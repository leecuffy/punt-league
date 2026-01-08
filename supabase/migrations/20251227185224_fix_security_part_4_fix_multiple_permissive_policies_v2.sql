/*
  # Fix Security Issues Part 4: Fix Multiple Permissive Policies (Fixed)

  This migration consolidates or makes restrictive multiple permissive policies that
  exist on the same table for the same action. Having multiple permissive policies
  can lead to security vulnerabilities and makes it harder to reason about access control.

  ## Tables Fixed
  
  1. bet_enquiries - SELECT and UPDATE policies
  2. enquiry_responses - INSERT and SELECT policies
  3. odds_comparison_cache - SELECT policies
  4. sync_job_logs - SELECT policies
  5. user_sessions - SELECT policies

  Strategy: Drop individual policies and create single consolidated policies with OR conditions
*/

-- Fix bet_enquiries SELECT policies
DROP POLICY IF EXISTS "Admin users can view all enquiries" ON public.bet_enquiries;
DROP POLICY IF EXISTS "Users can view their own enquiries" ON public.bet_enquiries;
CREATE POLICY "Users and admins can view enquiries"
  ON public.bet_enquiries
  FOR SELECT
  TO authenticated
  USING (
    user_id = (SELECT auth.uid()) OR
    EXISTS (
      SELECT 1 FROM public.admin_users
      WHERE user_id = (SELECT auth.uid())
    )
  );

-- Fix bet_enquiries UPDATE policies
DROP POLICY IF EXISTS "Admin users can update all enquiries" ON public.bet_enquiries;
DROP POLICY IF EXISTS "Users can update their own open enquiries" ON public.bet_enquiries;
CREATE POLICY "Users and admins can update enquiries"
  ON public.bet_enquiries
  FOR UPDATE
  TO authenticated
  USING (
    (user_id = (SELECT auth.uid()) AND status = 'open') OR
    EXISTS (
      SELECT 1 FROM public.admin_users
      WHERE user_id = (SELECT auth.uid())
    )
  )
  WITH CHECK (
    (user_id = (SELECT auth.uid()) AND status = 'open') OR
    EXISTS (
      SELECT 1 FROM public.admin_users
      WHERE user_id = (SELECT auth.uid())
    )
  );

-- Fix enquiry_responses INSERT policies
DROP POLICY IF EXISTS "Admin users can create responses" ON public.enquiry_responses;
DROP POLICY IF EXISTS "Users can create responses to their enquiries" ON public.enquiry_responses;
CREATE POLICY "Users and admins can create responses"
  ON public.enquiry_responses
  FOR INSERT
  TO authenticated
  WITH CHECK (
    user_id = (SELECT auth.uid()) AND (
      EXISTS (
        SELECT 1 FROM public.admin_users
        WHERE user_id = (SELECT auth.uid())
      ) OR
      EXISTS (
        SELECT 1 FROM public.bet_enquiries
        WHERE id = enquiry_responses.enquiry_id
        AND user_id = (SELECT auth.uid())
      )
    )
  );

-- Fix enquiry_responses SELECT policies
DROP POLICY IF EXISTS "Admin users can view all responses" ON public.enquiry_responses;
DROP POLICY IF EXISTS "Users can view responses to their enquiries" ON public.enquiry_responses;
CREATE POLICY "Users and admins can view responses"
  ON public.enquiry_responses
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.admin_users
      WHERE user_id = (SELECT auth.uid())
    ) OR
    EXISTS (
      SELECT 1 FROM public.bet_enquiries
      WHERE id = enquiry_responses.enquiry_id
      AND user_id = (SELECT auth.uid())
    )
  );

-- Fix odds_comparison_cache SELECT policies
DROP POLICY IF EXISTS "Admin can manage odds cache" ON public.odds_comparison_cache;
DROP POLICY IF EXISTS "Users can view odds cache" ON public.odds_comparison_cache;
CREATE POLICY "All authenticated users can view odds cache"
  ON public.odds_comparison_cache
  FOR SELECT
  TO authenticated
  USING (true);

-- Fix sync_job_logs SELECT policies
DROP POLICY IF EXISTS "Admins can view all sync logs" ON public.sync_job_logs;
DROP POLICY IF EXISTS "Anyone can view sync logs" ON public.sync_job_logs;
CREATE POLICY "All authenticated users can view sync logs"
  ON public.sync_job_logs
  FOR SELECT
  TO authenticated
  USING (true);

-- Fix user_sessions SELECT policies
DROP POLICY IF EXISTS "Admin can view all sessions" ON public.user_sessions;
DROP POLICY IF EXISTS "Users can view their own sessions" ON public.user_sessions;
CREATE POLICY "Users and admins can view sessions"
  ON public.user_sessions
  FOR SELECT
  TO authenticated
  USING (
    user_id = (SELECT auth.uid()) OR
    EXISTS (
      SELECT 1 FROM public.admin_users
      WHERE user_id = (SELECT auth.uid())
    )
  );
