/*
  # Add UK Gambling Commission Compliance Features

  ## Overview
  This migration extends the existing user_preferences table and adds new tables for UK Gambling Commission and Apple compliance requirements including age verification, responsible gambling tools, betting limits, and consent tracking.

  ## 1. Table Modifications

  ### Update user_preferences table
  Add compliance fields to existing table:
    - `age_verified` (boolean) - Age verification status (18+/21+ requirement)
    - `verification_date` (timestamptz) - Date of age verification
    - `data_analytics_consent` (boolean) - Analytics data collection consent
    - `self_excluded` (boolean) - Self-exclusion status
    - `self_exclusion_until` (timestamptz) - Self-exclusion end date
    - `reality_check_interval` (integer) - Reality check interval in minutes (UK requirement)

  ## 2. New Tables

  ### user_limits
  Responsible gambling deposit and loss limits:
    - `user_id` (uuid, primary key, FK to auth.users)
    - `daily_deposit_limit` (numeric) - Daily deposit limit
    - `weekly_deposit_limit` (numeric) - Weekly deposit limit
    - `monthly_deposit_limit` (numeric) - Monthly deposit limit
    - `daily_loss_limit` (numeric) - Daily loss limit
    - `weekly_loss_limit` (numeric) - Weekly loss limit
    - `monthly_loss_limit` (numeric) - Monthly loss limit
    - `session_time_limit` (integer) - Session time limit in minutes
    - `cooling_off_enabled` (boolean) - Cooling off period enabled
    - `cooling_off_hours` (integer) - Cooling off period duration
    - `updated_at` (timestamptz)

  ### responsible_gambling_tools
  Audit trail for responsible gambling tool usage:
    - `id` (uuid, primary key)
    - `user_id` (uuid, FK to auth.users)
    - `tool_type` (text) - Type: 'reality_check', 'time_out', 'self_exclusion', 'deposit_limit'
    - `action` (text) - Action taken: 'enabled', 'disabled', 'triggered', 'modified'
    - `metadata` (jsonb) - Additional data (previous/new values, trigger reason)
    - `created_at` (timestamptz)

  ### user_consents
  Immutable audit log for GDPR compliance:
    - `id` (uuid, primary key)
    - `user_id` (uuid, FK to auth.users)
    - `consent_type` (text) - Type: 'terms', 'privacy', 'age', 'marketing', 'data_processing'
    - `version` (text) - Version of terms/policy (e.g., 'v1.0', '2024-12-04')
    - `consented` (boolean) - Consent given (true) or withdrawn (false)
    - `ip_address` (text) - IP address at time of consent
    - `created_at` (timestamptz)

  ## 3. Security
  - Enable RLS on all new tables
  - Users can only read/write their own limits and preferences
  - Consent records are immutable (insert-only) for audit purposes
  - Responsible gambling tool usage is tracked for regulatory compliance

  ## 4. Compliance Notes
  - UK Gambling Commission requires age verification before betting
  - Reality checks must be shown at regular intervals
  - Self-exclusion must immediately prevent betting
  - All limits default to NULL (no limit) until user sets them
  - Consent history must be maintained for at least 7 years
  - Users must be able to set limits that take effect immediately
  - Cooling-off periods prevent impulsive betting
*/

-- Add compliance columns to existing user_preferences table
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'user_preferences' AND column_name = 'age_verified'
  ) THEN
    ALTER TABLE user_preferences ADD COLUMN age_verified boolean DEFAULT false;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'user_preferences' AND column_name = 'verification_date'
  ) THEN
    ALTER TABLE user_preferences ADD COLUMN verification_date timestamptz;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'user_preferences' AND column_name = 'data_analytics_consent'
  ) THEN
    ALTER TABLE user_preferences ADD COLUMN data_analytics_consent boolean DEFAULT true;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'user_preferences' AND column_name = 'self_excluded'
  ) THEN
    ALTER TABLE user_preferences ADD COLUMN self_excluded boolean DEFAULT false;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'user_preferences' AND column_name = 'self_exclusion_until'
  ) THEN
    ALTER TABLE user_preferences ADD COLUMN self_exclusion_until timestamptz;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'user_preferences' AND column_name = 'reality_check_interval'
  ) THEN
    ALTER TABLE user_preferences ADD COLUMN reality_check_interval integer DEFAULT 60;
  END IF;
END $$;

-- Create user_limits table
CREATE TABLE IF NOT EXISTS user_limits (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  daily_deposit_limit numeric,
  weekly_deposit_limit numeric,
  monthly_deposit_limit numeric,
  daily_loss_limit numeric,
  weekly_loss_limit numeric,
  monthly_loss_limit numeric,
  session_time_limit integer,
  cooling_off_enabled boolean DEFAULT false,
  cooling_off_hours integer DEFAULT 24,
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE user_limits ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own limits"
  ON user_limits FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own limits"
  ON user_limits FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own limits"
  ON user_limits FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Create responsible_gambling_tools table
CREATE TABLE IF NOT EXISTS responsible_gambling_tools (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
  tool_type text NOT NULL,
  action text NOT NULL,
  metadata jsonb DEFAULT '{}'::jsonb,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE responsible_gambling_tools ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own gambling tools usage"
  ON responsible_gambling_tools FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own gambling tools usage"
  ON responsible_gambling_tools FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

-- Create user_consents table (immutable audit log)
CREATE TABLE IF NOT EXISTS user_consents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
  consent_type text NOT NULL,
  version text NOT NULL,
  consented boolean NOT NULL,
  ip_address text,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE user_consents ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own consents"
  ON user_consents FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own consents"
  ON user_consents FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_user_limits_user_id ON user_limits(user_id);
CREATE INDEX IF NOT EXISTS idx_responsible_gambling_tools_user_id ON responsible_gambling_tools(user_id);
CREATE INDEX IF NOT EXISTS idx_responsible_gambling_tools_type ON responsible_gambling_tools(tool_type, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_user_consents_user_id ON user_consents(user_id);
CREATE INDEX IF NOT EXISTS idx_user_consents_type ON user_consents(consent_type, created_at DESC);