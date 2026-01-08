/*
  # Fix HTTP Extension Usage in Posting Function

  1. Changes
    - Fix http_header function call syntax
    - Use proper http extension syntax
    
  2. Notes
    - http extension requires specific syntax for headers
*/

-- Fix the post_insight_to_social_media function to use correct http syntax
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
  v_response record;
  v_supabase_url text := 'https://fixupnjlcfkdbjehkbjk.supabase.co';
  v_service_key text := 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZpeHVwbmpsY2ZrZGJqZWhrYmprIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc2NDg3NjU4MiwiZXhwIjoyMDgwNDUyNTgyfQ.lWP6J2RjLiV97IMlvgkSXmfNbjbtzaRriFMIbx4nFTc';
  v_request_body text;
BEGIN
  -- Build request body
  v_request_body := jsonb_build_object(
    'insight_id', p_insight_id,
    'platforms', p_platforms
  )::text;

  -- Call the Edge Function using http extension
  SELECT * INTO v_response FROM http((
    'POST',
    v_supabase_url || '/functions/v1/post-to-social-media',
    ARRAY[
      http_header('Authorization', 'Bearer ' || v_service_key)::http_header,
      http_header('Content-Type', 'application/json')::http_header
    ],
    'application/json',
    v_request_body
  ));

  -- Parse response
  IF v_response.status BETWEEN 200 AND 299 THEN
    v_result := jsonb_build_object(
      'success', true,
      'post_id', (v_response.content::jsonb)->>'queue_id',
      'platforms', p_platforms
    );
  ELSE
    -- Log failure
    INSERT INTO post_failures (platform, error_type, error_message, error_details)
    VALUES (
      p_platforms[1],
      'edge_function_error',
      'Failed to call post-to-social-media function',
      jsonb_build_object(
        'status', v_response.status,
        'response', v_response.content
      )
    );

    v_result := jsonb_build_object(
      'success', false,
      'error', 'Edge function returned status ' || v_response.status
    );
  END IF;

  RETURN v_result;
EXCEPTION WHEN OTHERS THEN
  -- Log exception
  INSERT INTO post_failures (platform, error_type, error_message, error_details)
  VALUES (
    p_platforms[1],
    'function_error',
    SQLERRM,
    jsonb_build_object('error', SQLERRM)
  );

  RETURN jsonb_build_object('success', false, 'error', SQLERRM);
END;
$$;
