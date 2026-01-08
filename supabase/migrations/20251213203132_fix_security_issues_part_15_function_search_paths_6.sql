/*
  # Security Fix Part 15: Fix Function Search Paths - Batch 6 (Final Settlement Functions)

  1. Changes
    - Set search_path to empty string for SECURITY DEFINER functions
    - Prevents privilege escalation via search_path manipulation
    
  2. Functions Updated (Final Settlement Batch)
    - Settlement queue and processing functions
*/

-- Set immutable search path for security definer functions
ALTER FUNCTION process_settlement_queue() SET search_path = '';
ALTER FUNCTION queue_event_for_settlement(p_event_type text, p_event_id text) SET search_path = '';
ALTER FUNCTION reprocess_finished_races() SET search_path = '';
ALTER FUNCTION settle_all_ready_accumulators() SET search_path = '';
ALTER FUNCTION settle_finished_races() SET search_path = '';
ALTER FUNCTION settle_race_by_id(p_race_id uuid) SET search_path = '';
ALTER FUNCTION settle_soccer_bets_comprehensive(p_fixture_id uuid) SET search_path = '';
ALTER FUNCTION trigger_odds_queue_processor() SET search_path = '';
ALTER FUNCTION trigger_queue_finished_fixture() SET search_path = '';
ALTER FUNCTION trigger_queue_finished_race() SET search_path = '';
ALTER FUNCTION trigger_soccer_sync_job() SET search_path = '';
