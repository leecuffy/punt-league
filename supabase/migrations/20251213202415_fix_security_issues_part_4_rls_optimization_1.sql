/*
  # Security Fix Part 4: Optimize RLS Policies - User Tables

  1. Changes
    - Optimize auth.uid() calls in RLS policies by wrapping in SELECT
    - Prevents re-evaluation for each row, improving performance
    
  2. Tables Updated
    - user_sessions
    - user_activity_log
    - user_preferences
    - user_profiles
    - user_limits
    - user_consents
    - user_stats
    - user_wallets
    - user_referral_codes
*/

-- user_sessions
DROP POLICY IF EXISTS "Admin can view all sessions" ON user_sessions;
DROP POLICY IF EXISTS "Users can create their own sessions" ON user_sessions;
DROP POLICY IF EXISTS "Users can update their own sessions" ON user_sessions;
DROP POLICY IF EXISTS "Users can view their own sessions" ON user_sessions;

CREATE POLICY "Admin can view all sessions" ON user_sessions
  FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM admin_users WHERE user_id = (SELECT auth.uid())));

CREATE POLICY "Users can create their own sessions" ON user_sessions
  FOR INSERT TO authenticated
  WITH CHECK (user_id = (SELECT auth.uid()));

CREATE POLICY "Users can update their own sessions" ON user_sessions
  FOR UPDATE TO authenticated
  USING (user_id = (SELECT auth.uid()));

CREATE POLICY "Users can view their own sessions" ON user_sessions
  FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()));

-- user_activity_log
DROP POLICY IF EXISTS "Users can log their own activity" ON user_activity_log;
DROP POLICY IF EXISTS "Admin can view all activity" ON user_activity_log;

CREATE POLICY "Users can log their own activity" ON user_activity_log
  FOR INSERT TO authenticated
  WITH CHECK (user_id = (SELECT auth.uid()));

CREATE POLICY "Admin can view all activity" ON user_activity_log
  FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM admin_users WHERE user_id = (SELECT auth.uid())));

-- user_preferences
DROP POLICY IF EXISTS "Users can view own preferences" ON user_preferences;
DROP POLICY IF EXISTS "Users can insert own preferences" ON user_preferences;
DROP POLICY IF EXISTS "Users can update own preferences" ON user_preferences;

CREATE POLICY "Users can view own preferences" ON user_preferences
  FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()));

CREATE POLICY "Users can insert own preferences" ON user_preferences
  FOR INSERT TO authenticated
  WITH CHECK (user_id = (SELECT auth.uid()));

CREATE POLICY "Users can update own preferences" ON user_preferences
  FOR UPDATE TO authenticated
  USING (user_id = (SELECT auth.uid()));

-- user_profiles
DROP POLICY IF EXISTS "Users can update own profile" ON user_profiles;
DROP POLICY IF EXISTS "Users can insert own profile" ON user_profiles;

CREATE POLICY "Users can update own profile" ON user_profiles
  FOR UPDATE TO authenticated
  USING (id = (SELECT auth.uid()));

CREATE POLICY "Users can insert own profile" ON user_profiles
  FOR INSERT TO authenticated
  WITH CHECK (id = (SELECT auth.uid()));

-- user_limits
DROP POLICY IF EXISTS "Users can view own limits" ON user_limits;
DROP POLICY IF EXISTS "Users can insert own limits" ON user_limits;
DROP POLICY IF EXISTS "Users can update own limits" ON user_limits;

CREATE POLICY "Users can view own limits" ON user_limits
  FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()));

CREATE POLICY "Users can insert own limits" ON user_limits
  FOR INSERT TO authenticated
  WITH CHECK (user_id = (SELECT auth.uid()));

CREATE POLICY "Users can update own limits" ON user_limits
  FOR UPDATE TO authenticated
  USING (user_id = (SELECT auth.uid()));

-- user_consents
DROP POLICY IF EXISTS "Users can view own consents" ON user_consents;
DROP POLICY IF EXISTS "Users can insert own consents" ON user_consents;

CREATE POLICY "Users can view own consents" ON user_consents
  FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()));

CREATE POLICY "Users can insert own consents" ON user_consents
  FOR INSERT TO authenticated
  WITH CHECK (user_id = (SELECT auth.uid()));

-- user_stats
DROP POLICY IF EXISTS "Users can view their own stats" ON user_stats;
DROP POLICY IF EXISTS "Users can insert their own stats" ON user_stats;
DROP POLICY IF EXISTS "Users can update their own stats" ON user_stats;

CREATE POLICY "Users can view their own stats" ON user_stats
  FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()));

CREATE POLICY "Users can insert their own stats" ON user_stats
  FOR INSERT TO authenticated
  WITH CHECK (user_id = (SELECT auth.uid()));

CREATE POLICY "Users can update their own stats" ON user_stats
  FOR UPDATE TO authenticated
  USING (user_id = (SELECT auth.uid()));

-- user_wallets
DROP POLICY IF EXISTS "Users can view own wallet" ON user_wallets;
DROP POLICY IF EXISTS "Users can update own wallet" ON user_wallets;
DROP POLICY IF EXISTS "Users can insert own wallet" ON user_wallets;

CREATE POLICY "Users can view own wallet" ON user_wallets
  FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()));

CREATE POLICY "Users can update own wallet" ON user_wallets
  FOR UPDATE TO authenticated
  USING (user_id = (SELECT auth.uid()));

CREATE POLICY "Users can insert own wallet" ON user_wallets
  FOR INSERT TO authenticated
  WITH CHECK (user_id = (SELECT auth.uid()));

-- user_referral_codes
DROP POLICY IF EXISTS "Users can view own referral code" ON user_referral_codes;
DROP POLICY IF EXISTS "Users can insert own referral code" ON user_referral_codes;
DROP POLICY IF EXISTS "Users can update own referral code" ON user_referral_codes;

CREATE POLICY "Users can view own referral code" ON user_referral_codes
  FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()));

CREATE POLICY "Users can insert own referral code" ON user_referral_codes
  FOR INSERT TO authenticated
  WITH CHECK (user_id = (SELECT auth.uid()));

CREATE POLICY "Users can update own referral code" ON user_referral_codes
  FOR UPDATE TO authenticated
  USING (user_id = (SELECT auth.uid()));
