/*
  # Security Fix Part 14: Fix Function Search Paths - Batch 5 (Final)

  1. Changes
    - Set search_path to empty string for SECURITY DEFINER functions
    - Prevents privilege escalation via search_path manipulation
    
  2. Functions Updated (Final Batch)
    - Token management, settlement, and trigger functions
*/

-- Set immutable search path for security definer functions
ALTER FUNCTION add_tokens(user_id_param uuid, amount_param integer, transaction_type_param text, description_param text, metadata_param jsonb) SET search_path = '';
ALTER FUNCTION can_place_bet_today(p_user_id uuid) SET search_path = '';
ALTER FUNCTION check_daily_claim_status() SET search_path = '';
ALTER FUNCTION check_settlement_health() SET search_path = '';
ALTER FUNCTION ensure_league_chat_room(p_league_id uuid) SET search_path = '';
ALTER FUNCTION get_bet_ad_requirement(p_user_id uuid) SET search_path = '';
ALTER FUNCTION get_global_league_standings(limit_count integer) SET search_path = '';
ALTER FUNCTION get_pending_bets_summary() SET search_path = '';
ALTER FUNCTION get_recent_settlement_logs(limit_count integer) SET search_path = '';
ALTER FUNCTION get_stuck_bets_report() SET search_path = '';
ALTER FUNCTION is_user_in_chat_room(p_user_id uuid, p_chat_room_id uuid) SET search_path = '';
ALTER FUNCTION manual_settle_all_bets() SET search_path = '';
ALTER FUNCTION reprocess_finished_fixtures() SET search_path = '';
ALTER FUNCTION settle_race_manually(p_race_id uuid, p_winner text, p_second text, p_third text) SET search_path = '';
ALTER FUNCTION spend_tokens(user_id_param uuid, amount_param integer, transaction_type_param text, description_param text, metadata_param jsonb) SET search_path = '';
ALTER FUNCTION trigger_odds_health_check_job() SET search_path = '';
ALTER FUNCTION trigger_settlement_job_24_7() SET search_path = '';
ALTER FUNCTION trigger_settlement_job_limited_hours() SET search_path = '';
ALTER FUNCTION trigger_soccer_fixtures_sync_job() SET search_path = '';
ALTER FUNCTION update_league_rankings(league_id_param uuid) SET search_path = '';
