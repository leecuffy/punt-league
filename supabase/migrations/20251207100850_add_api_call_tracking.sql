/*
  # API Call Tracking System
  
  1. New Tables
    - `api_call_tracking`
      - Tracks daily API usage per provider
      - Resets automatically at midnight
      - Includes safety thresholds
  
  2. Changes
    - Add provider (BetsAPI, etc.)
    - Daily call count with automatic reset
    - Last reset timestamp
    - Safety threshold (e.g., 3400 of 3600 limit)
  
  3. Security
    - Enable RLS
    - Only service role can modify tracking
    - Public can view current usage
*/

CREATE TABLE IF NOT EXISTS api_call_tracking (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  provider text NOT NULL UNIQUE,
  daily_limit integer NOT NULL DEFAULT 3600,
  calls_used_today integer NOT NULL DEFAULT 0,
  last_reset_date date NOT NULL DEFAULT CURRENT_DATE,
  safety_threshold integer NOT NULL DEFAULT 3400,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE api_call_tracking ENABLE ROW LEVEL SECURITY;

-- Anyone can view API usage stats
CREATE POLICY "Anyone can view API usage"
  ON api_call_tracking
  FOR SELECT
  TO public
  USING (true);

-- Only service role can update (done via functions)
CREATE POLICY "Service role can update tracking"
  ON api_call_tracking
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

-- Initialize BetsAPI tracking
INSERT INTO api_call_tracking (provider, daily_limit, safety_threshold)
VALUES ('betsapi', 3600, 3400)
ON CONFLICT (provider) DO NOTHING;

-- Function to check if we can make API calls
CREATE OR REPLACE FUNCTION check_api_calls_available(
  p_provider text,
  p_calls_needed integer
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_tracking record;
  v_available boolean;
  v_calls_remaining integer;
BEGIN
  -- Get current tracking, resetting if needed
  SELECT * INTO v_tracking
  FROM api_call_tracking
  WHERE provider = p_provider;
  
  IF NOT FOUND THEN
    RETURN jsonb_build_object(
      'available', false,
      'error', 'Provider not found',
      'calls_remaining', 0
    );
  END IF;
  
  -- Reset if it's a new day
  IF v_tracking.last_reset_date < CURRENT_DATE THEN
    UPDATE api_call_tracking
    SET calls_used_today = 0,
        last_reset_date = CURRENT_DATE,
        updated_at = now()
    WHERE provider = p_provider;
    
    v_tracking.calls_used_today := 0;
  END IF;
  
  -- Calculate remaining calls
  v_calls_remaining := v_tracking.daily_limit - v_tracking.calls_used_today;
  v_available := v_calls_remaining >= p_calls_needed 
                 AND (v_tracking.calls_used_today + p_calls_needed) <= v_tracking.safety_threshold;
  
  RETURN jsonb_build_object(
    'available', v_available,
    'calls_remaining', v_calls_remaining,
    'calls_used_today', v_tracking.calls_used_today,
    'daily_limit', v_tracking.daily_limit,
    'safety_threshold', v_tracking.safety_threshold,
    'calls_after_operation', v_tracking.calls_used_today + p_calls_needed
  );
END;
$$;

-- Function to record API calls
CREATE OR REPLACE FUNCTION record_api_calls(
  p_provider text,
  p_calls_made integer
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_new_total integer;
BEGIN
  -- Reset if new day, then increment
  UPDATE api_call_tracking
  SET calls_used_today = CASE 
    WHEN last_reset_date < CURRENT_DATE THEN p_calls_made
    ELSE calls_used_today + p_calls_made
  END,
  last_reset_date = CURRENT_DATE,
  updated_at = now()
  WHERE provider = p_provider
  RETURNING calls_used_today INTO v_new_total;
  
  IF NOT FOUND THEN
    RETURN jsonb_build_object(
      'success', false,
      'error', 'Provider not found'
    );
  END IF;
  
  RETURN jsonb_build_object(
    'success', true,
    'calls_used_today', v_new_total
  );
END;
$$;

-- Add index for faster lookups
CREATE INDEX IF NOT EXISTS idx_api_tracking_provider ON api_call_tracking(provider);

COMMENT ON TABLE api_call_tracking IS 'Tracks API usage per provider with daily limits and automatic resets';
COMMENT ON FUNCTION check_api_calls_available IS 'Checks if sufficient API calls are available before making requests';
COMMENT ON FUNCTION record_api_calls IS 'Records API calls made and updates daily usage counter';
