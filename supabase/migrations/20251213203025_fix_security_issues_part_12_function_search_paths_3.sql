/*
  # Security Fix Part 12: Fix Function Search Paths - Batch 3

  1. Changes
    - Set search_path to empty string for SECURITY DEFINER functions
    - Prevents privilege escalation via search_path manipulation
    
  2. Functions Updated (Batch 3)
    - Settlement, sync, and automation functions
*/

-- Set immutable search path for security definer functions
ALTER FUNCTION apply_consolation_bonus(p_group_id uuid) SET search_path = '';
ALTER FUNCTION check_and_requeue_stale_fixtures() SET search_path = '';
ALTER FUNCTION check_api_calls_available(p_provider text, p_calls_needed integer) SET search_path = '';
ALTER FUNCTION check_automation_health() SET search_path = '';
ALTER FUNCTION claim_daily_tokens() SET search_path = '';
ALTER FUNCTION cleanup_old_soccer_fixtures() SET search_path = '';
ALTER FUNCTION cleanup_soccer_test_data() SET search_path = '';
ALTER FUNCTION deactivate_expired_subscriptions() SET search_path = '';
ALTER FUNCTION get_last_sync_info() SET search_path = '';
ALTER FUNCTION immediate_fetch_odds_for_fixture(p_fixture_id bigint) SET search_path = '';
ALTER FUNCTION is_feature_enabled(feature_key text) SET search_path = '';
ALTER FUNCTION process_soccer_bet() SET search_path = '';
ALTER FUNCTION record_api_calls(p_provider text, p_calls_made integer) SET search_path = '';
ALTER FUNCTION record_mandatory_ad_view(p_user_id uuid, p_ad_id uuid) SET search_path = '';
ALTER FUNCTION set_bet_reference() SET search_path = '';
ALTER FUNCTION settle_soccer_bets(p_fixture_id bigint) SET search_path = '';
ALTER FUNCTION settle_soccer_bets(p_fixture_id integer) SET search_path = '';
ALTER FUNCTION setup_auto_sync_cron_jobs() SET search_path = '';
ALTER FUNCTION trigger_racing_sync_job() SET search_path = '';
ALTER FUNCTION trigger_settlement_job() SET search_path = '';
ALTER FUNCTION update_api_credentials_updated_at() SET search_path = '';
