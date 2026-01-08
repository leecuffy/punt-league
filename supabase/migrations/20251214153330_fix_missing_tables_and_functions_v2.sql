/*
  # Fix Missing Tables and Functions v2

  ## Summary
  Ensures all required tables and functions exist and are properly configured.
  Fixes errors related to missing user_stats, sync_job_logs, and RPC functions.

  ## Changes
  1. Ensures user_stats table exists
  2. Ensures sync_job_logs table exists
  3. Recreates RPC functions with proper signatures
  4. Adds missing indexes for performance

  ## Security
  - Maintains RLS policies
  - No changes to existing data
*/

-- ========================================
-- STEP 1: ENSURE USER_STATS TABLE EXISTS
-- ========================================

CREATE TABLE IF NOT EXISTS user_stats (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE UNIQUE,
  current_streak integer DEFAULT 0,
  longest_streak integer DEFAULT 0,
  last_login_date date,
  current_month_biggest_win numeric DEFAULT 0,
  current_month_biggest_odds numeric DEFAULT 0,
  current_month_tokens_won numeric DEFAULT 0,
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE user_stats ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE tablename = 'user_stats'
    AND policyname = 'Users can view their own stats'
  ) THEN
    CREATE POLICY "Users can view their own stats"
      ON user_stats FOR SELECT
      TO authenticated
      USING (auth.uid() = user_id);
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE tablename = 'user_stats'
    AND policyname = 'Users can update their own stats'
  ) THEN
    CREATE POLICY "Users can update their own stats"
      ON user_stats FOR UPDATE
      TO authenticated
      USING (auth.uid() = user_id)
      WITH CHECK (auth.uid() = user_id);
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE tablename = 'user_stats'
    AND policyname = 'Users can insert their own stats'
  ) THEN
    CREATE POLICY "Users can insert their own stats"
      ON user_stats FOR INSERT
      TO authenticated
      WITH CHECK (auth.uid() = user_id);
  END IF;
END $$;

-- ========================================
-- STEP 2: ENSURE SYNC_JOB_LOGS TABLE EXISTS
-- ========================================

CREATE TABLE IF NOT EXISTS sync_job_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  job_type text NOT NULL,
  started_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz,
  status text NOT NULL DEFAULT 'running',
  records_synced integer DEFAULT 0,
  records_updated integer DEFAULT 0,
  records_created integer DEFAULT 0,
  api_calls_made integer DEFAULT 0,
  api_quota_remaining integer,
  error_message text,
  execution_time_ms integer,
  metadata jsonb
);

ALTER TABLE sync_job_logs ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE tablename = 'sync_job_logs'
    AND policyname = 'Anyone can view sync logs'
  ) THEN
    CREATE POLICY "Anyone can view sync logs"
      ON sync_job_logs FOR SELECT
      TO authenticated
      USING (true);
  END IF;
END $$;

-- ========================================
-- STEP 3: FIX get_user_subscription_status FUNCTION
-- ========================================

CREATE OR REPLACE FUNCTION public.get_user_subscription_status(p_user_id uuid DEFAULT NULL)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  target_user_id uuid;
  active_sub user_subscriptions;
  result jsonb;
BEGIN
  target_user_id := COALESCE(p_user_id, auth.uid());

  IF target_user_id IS NULL THEN
    RETURN jsonb_build_object(
      'is_premium', false,
      'daily_tokens', 10,
      'ad_free_betting', false,
      'message', 'Not authenticated'
    );
  END IF;

  -- Check if user_subscriptions table exists
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public'
    AND table_name = 'user_subscriptions'
  ) THEN
    RETURN jsonb_build_object(
      'is_premium', false,
      'daily_tokens', 10,
      'ad_free_betting', false
    );
  END IF;

  -- Get active subscription
  SELECT * INTO active_sub
  FROM user_subscriptions
  WHERE user_id = target_user_id
    AND is_active = true
    AND expires_at > now()
  ORDER BY expires_at DESC
  LIMIT 1;

  IF active_sub.id IS NOT NULL THEN
    result := jsonb_build_object(
      'is_premium', true,
      'subscription_id', active_sub.id,
      'plan_id', active_sub.plan_id,
      'store', active_sub.store,
      'expires_at', active_sub.expires_at,
      'auto_renew', active_sub.auto_renew,
      'daily_tokens', 20,
      'ad_free_betting', true
    );
  ELSE
    result := jsonb_build_object(
      'is_premium', false,
      'daily_tokens', 10,
      'ad_free_betting', false
    );
  END IF;

  RETURN result;
END;
$$;

-- ========================================
-- STEP 4: FIX check_daily_claim_status FUNCTION
-- ========================================

CREATE OR REPLACE FUNCTION public.check_daily_claim_status()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  claiming_user_id uuid;
  today_date date;
  is_saturday boolean;
  has_claimed boolean;
  is_premium boolean;
  base_tokens integer;
  tokens_available integer;
  result jsonb;
  sub_status jsonb;
BEGIN
  claiming_user_id := auth.uid();

  IF claiming_user_id IS NULL THEN
    RETURN jsonb_build_object(
      'can_claim', false,
      'message', 'Not authenticated'
    );
  END IF;

  today_date := CURRENT_DATE;
  is_saturday := EXTRACT(DOW FROM today_date) = 6;

  -- Check premium status safely
  BEGIN
    sub_status := get_user_subscription_status(claiming_user_id);
    is_premium := COALESCE((sub_status->>'is_premium')::boolean, false);
  EXCEPTION WHEN OTHERS THEN
    is_premium := false;
  END;

  -- Calculate base tokens
  base_tokens := CASE WHEN is_premium THEN 20 ELSE 10 END;

  -- Add Saturday bonus
  tokens_available := CASE WHEN is_saturday THEN base_tokens + 10 ELSE base_tokens END;

  -- Check if already claimed today
  SELECT EXISTS(
    SELECT 1 FROM daily_token_claims
    WHERE user_id = claiming_user_id
    AND claim_date = today_date
  ) INTO has_claimed;

  result := jsonb_build_object(
    'can_claim', NOT has_claimed,
    'tokens_available', tokens_available,
    'is_saturday', is_saturday,
    'is_premium', is_premium,
    'already_claimed', has_claimed,
    'next_claim_date', CASE
      WHEN has_claimed THEN today_date + 1
      ELSE today_date
    END
  );

  RETURN result;
END;
$$;

-- ========================================
-- STEP 5: CREATE INDEXES FOR PERFORMANCE
-- ========================================

CREATE INDEX IF NOT EXISTS idx_user_stats_user_id
  ON user_stats(user_id);

CREATE INDEX IF NOT EXISTS idx_sync_job_logs_job_type_started
  ON sync_job_logs(job_type, started_at DESC);

CREATE INDEX IF NOT EXISTS idx_sync_job_logs_status
  ON sync_job_logs(status)
  WHERE status = 'running';
