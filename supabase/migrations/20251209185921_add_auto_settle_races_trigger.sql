/*
  # Add Auto-Settle Races Trigger Function
  
  1. Changes
    - Create trigger function to call auto-settle-races edge function
    - This fetches results from Racing API and settles race bets
*/

CREATE OR REPLACE FUNCTION trigger_auto_settle_races()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_supabase_url text := 'https://fixupnjlcfkdbjehkbjk.supabase.co';
  v_service_key text := 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZpeHVwbmpsY2ZrZGJqZWhrYmprIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc2NDg3NjU4MiwiZXhwIjoyMDgwNDUyNTgyfQ.MsKnv6x32Hs8R7hH1MFr6I3G9aFZ4Rd8MXgxYHDiMDw';
  v_response jsonb;
BEGIN
  SELECT net.http_post(
    url := v_supabase_url || '/functions/v1/auto-settle-races',
    headers := jsonb_build_object(
      'Authorization', 'Bearer ' || v_service_key,
      'Content-Type', 'application/json'
    ),
    body := '{}'::jsonb
  ) INTO v_response;
END;
$$;