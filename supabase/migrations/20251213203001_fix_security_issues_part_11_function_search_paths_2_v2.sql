/*
  # Security Fix Part 11: Fix Function Search Paths - Batch 2

  1. Changes
    - Set search_path to empty string for SECURITY DEFINER functions
    - Prevents privilege escalation via search_path manipulation
    
  2. Functions Updated (Batch 2)
    - All core business logic functions
*/

-- Set immutable search path for security definer functions
ALTER FUNCTION aggregate_hourly_metrics() SET search_path = '';
ALTER FUNCTION archive_ended_leagues() SET search_path = '';
ALTER FUNCTION can_view_reward_ad(p_user_id uuid, p_ad_id uuid) SET search_path = '';
ALTER FUNCTION check_and_award_streak_badges(p_user_id uuid, p_streak integer) SET search_path = '';
ALTER FUNCTION cleanup_old_logs() SET search_path = '';
ALTER FUNCTION complete_reward_ad_view(p_view_id uuid, p_view_duration_seconds integer) SET search_path = '';
ALTER FUNCTION create_admin_notification(p_notification_type text, p_title text, p_message text, p_priority text) SET search_path = '';
ALTER FUNCTION detect_and_alert_job_failures() SET search_path = '';
ALTER FUNCTION find_broken_fixtures() SET search_path = '';
ALTER FUNCTION get_or_create_global_league() SET search_path = '';
ALTER FUNCTION get_user_subscription_status(p_user_id uuid) SET search_path = '';
ALTER FUNCTION process_bet_win(p_user_id uuid, p_tokens_won numeric, p_odds numeric) SET search_path = '';
ALTER FUNCTION recalculate_accumulator_odds() SET search_path = '';
ALTER FUNCTION sync_todays_races() SET search_path = '';
ALTER FUNCTION trigger_update_league_leaderboards() SET search_path = '';
ALTER FUNCTION update_event_status_on_result() SET search_path = '';
ALTER FUNCTION update_league_leaderboards(p_league_id uuid) SET search_path = '';
ALTER FUNCTION update_login_streak(p_user_id uuid) SET search_path = '';
ALTER FUNCTION update_monthly_stats() SET search_path = '';
ALTER FUNCTION update_multiple_bet_group_status() SET search_path = '';
