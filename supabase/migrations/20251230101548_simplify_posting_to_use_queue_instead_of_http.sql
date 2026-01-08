/*
  # Simplify Posting to Use Queue Instead of HTTP

  1. Changes
    - Remove http extension dependency
    - Post insights by adding them to publishing_queue
    - Let process-scheduled-posts cron job handle actual posting
    
  2. Notes
    - This is more reliable than trying to call edge functions directly
    - The queue processing happens every 15 minutes
    - Better error handling and retry logic already built into queue system
*/

-- Simplified function to post insights via queue
CREATE OR REPLACE FUNCTION post_insight_to_social_media(
  p_insight_id uuid,
  p_platforms text[] DEFAULT ARRAY['facebook']
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_result jsonb;
  v_queue_id uuid;
BEGIN
  -- Add to publishing queue instead of calling edge function directly
  INSERT INTO publishing_queue (
    insight_id,
    platforms,
    priority,
    scheduled_for,
    status
  )
  VALUES (
    p_insight_id,
    to_jsonb(p_platforms),
    5,
    NOW(),
    'queued'
  )
  RETURNING id INTO v_queue_id;

  v_result := jsonb_build_object(
    'success', true,
    'queue_id', v_queue_id,
    'platforms', p_platforms,
    'message', 'Added to publishing queue'
  );

  RETURN v_result;
EXCEPTION WHEN OTHERS THEN
  -- Log exception
  INSERT INTO post_failures (platform, error_type, error_message, error_details)
  VALUES (
    p_platforms[1],
    'queue_error',
    SQLERRM,
    jsonb_build_object('error', SQLERRM)
  );

  RETURN jsonb_build_object('success', false, 'error', SQLERRM);
END;
$$;
