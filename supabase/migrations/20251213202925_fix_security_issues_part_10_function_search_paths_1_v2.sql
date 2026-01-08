/*
  # Security Fix Part 10: Fix Function Search Paths - Batch 1

  1. Changes
    - Set search_path to empty string for SECURITY DEFINER functions
    - Prevents privilege escalation via search_path manipulation
    
  2. Functions Updated (Batch 1)
    - trigger_auto_settle_races
    - get_mandatory_ads_watched_today
    - generate_bet_reference
    - is_allowed_league
    - set_accumulator_bet_reference
    - set_multiple_bet_group_reference
    - get_allowed_league_ids
    - is_allowed_league_by_name
    - create_league_chat_room
    - add_member_to_league_chat
*/

-- Set immutable search path for security definer functions
ALTER FUNCTION trigger_auto_settle_races() SET search_path = '';
ALTER FUNCTION get_mandatory_ads_watched_today(p_user_id uuid) SET search_path = '';
ALTER FUNCTION generate_bet_reference() SET search_path = '';
ALTER FUNCTION is_allowed_league(p_league_id text) SET search_path = '';
ALTER FUNCTION set_accumulator_bet_reference() SET search_path = '';
ALTER FUNCTION set_multiple_bet_group_reference() SET search_path = '';
ALTER FUNCTION get_allowed_league_ids() SET search_path = '';
ALTER FUNCTION is_allowed_league_by_name(p_league_name text) SET search_path = '';
ALTER FUNCTION create_league_chat_room() SET search_path = '';
ALTER FUNCTION add_member_to_league_chat() SET search_path = '';
