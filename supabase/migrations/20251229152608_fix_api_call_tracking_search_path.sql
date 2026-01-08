/*
  # Fix API Call Tracking Functions Search Path
  
  1. Changes
    - Update check_api_calls_available function to use fully qualified table names
    - Update record_api_calls function to use fully qualified table names
    - This fixes the issue where empty search_path prevents finding tables
  
  2. Security
    - Functions remain SECURITY DEFINER
    - Uses explicit schema qualification for security
*/

-- Fix check_api_calls_available function
CREATE OR REPLACE FUNCTION check_api_calls_available(
  p_provider text,
  p_calls_needed integer
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_tracking record;
  v_available boolean;
  v_calls_remaining integer;
BEGIN
  -- Get current tracking, resetting if needed
  SELECT * INTO v_tracking
  FROM public.api_call_tracking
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
    UPDATE public.api_call_tracking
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

-- Fix record_api_calls function
CREATE OR REPLACE FUNCTION record_api_calls(
  p_provider text,
  p_calls_made integer
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_new_total integer;
BEGIN
  -- Reset if new day, then increment
  UPDATE public.api_call_tracking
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
