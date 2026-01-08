/*
  # Fix Sync Queue Functions Search Path
  
  1. Changes
    - Update add_to_sync_queue function to use fully qualified table names
    - Update update_queue_status function to use fully qualified table names
    - This fixes the issue where empty search_path prevents finding tables
  
  2. Security
    - Functions remain SECURITY DEFINER
    - Uses explicit schema qualification for security
*/

-- Fix add_to_sync_queue function
CREATE OR REPLACE FUNCTION add_to_sync_queue(
  p_fixture_id bigint,
  p_priority integer DEFAULT 0
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_queue_id uuid;
  v_existing_id uuid;
BEGIN
  -- Check if already in queue
  SELECT id INTO v_existing_id
  FROM public.soccer_sync_queue
  WHERE fixture_id = p_fixture_id
    AND status IN ('pending', 'processing');

  IF v_existing_id IS NOT NULL THEN
    RETURN v_existing_id;
  END IF;

  -- Add to queue
  INSERT INTO public.soccer_sync_queue (
    fixture_id,
    priority,
    status
  ) VALUES (
    p_fixture_id,
    p_priority,
    'pending'
  )
  RETURNING id INTO v_queue_id;

  RETURN v_queue_id;
END;
$$;

-- Fix update_queue_status function
CREATE OR REPLACE FUNCTION update_queue_status(
  p_queue_id uuid,
  p_status text,
  p_error text DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_retry_count integer;
  v_max_retries integer;
BEGIN
  -- Get current retry info
  SELECT retry_count, max_retries
  INTO v_retry_count, v_max_retries
  FROM public.soccer_sync_queue
  WHERE id = p_queue_id;

  IF p_status = 'failed' THEN
    -- Increment retry count
    v_retry_count := v_retry_count + 1;

    -- Calculate next retry time (exponential backoff: 5, 10, 20 minutes)
    UPDATE public.soccer_sync_queue
    SET 
      status = CASE 
        WHEN v_retry_count >= v_max_retries THEN 'failed'
        ELSE 'pending'
      END,
      retry_count = v_retry_count,
      last_error = p_error,
      next_retry_at = CASE
        WHEN v_retry_count >= v_max_retries THEN NULL
        ELSE now() + (interval '5 minutes' * power(2, v_retry_count - 1))
      END,
      updated_at = now()
    WHERE id = p_queue_id;
  ELSE
    -- Update status for success, processing, or completion
    UPDATE public.soccer_sync_queue
    SET 
      status = p_status,
      started_at = CASE WHEN p_status = 'processing' THEN now() ELSE started_at END,
      completed_at = CASE WHEN p_status = 'completed' THEN now() ELSE completed_at END,
      updated_at = now()
    WHERE id = p_queue_id;
  END IF;
END;
$$;
