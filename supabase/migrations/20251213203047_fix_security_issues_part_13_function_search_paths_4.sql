/*
  # Security Fix Part 13: Fix Function Search Paths - Batch 4

  1. Changes
    - Set search_path to empty string for SECURITY DEFINER functions
    - Prevents privilege escalation via search_path manipulation
    
  2. Functions Updated (Batch 4)
    - Settlement, queue, and utility functions
*/

-- Set immutable search path for security definer functions
ALTER FUNCTION add_league_creator_as_member() SET search_path = '';
ALTER FUNCTION add_to_sync_queue(p_fixture_id bigint, p_priority integer) SET search_path = '';
ALTER FUNCTION auto_assign_first_admin() SET search_path = '';
ALTER FUNCTION check_system_status() SET search_path = '';
ALTER FUNCTION cleanup_old_chat_messages() SET search_path = '';
ALTER FUNCTION cleanup_old_queue_items() SET search_path = '';
ALTER FUNCTION generate_referral_code(user_id_param uuid) SET search_path = '';
ALTER FUNCTION get_settlement_statistics(days_back integer) SET search_path = '';
ALTER FUNCTION get_sync_statistics(p_hours integer) SET search_path = '';
ALTER FUNCTION get_unread_count(p_user_id uuid, p_chat_room_id uuid) SET search_path = '';
ALTER FUNCTION has_blocked_user(p_user_id uuid, p_blocked_user_id uuid) SET search_path = '';
ALTER FUNCTION is_user_banned(p_user_id uuid) SET search_path = '';
ALTER FUNCTION manual_trigger_settlement() SET search_path = '';
ALTER FUNCTION normalize_horse_name(name text) SET search_path = '';
ALTER FUNCTION set_enquiry_resolved_at() SET search_path = '';
ALTER FUNCTION settle_accumulator_legs_for_fixture(p_fixture_id bigint) SET search_path = '';
ALTER FUNCTION setup_automated_settlement() SET search_path = '';
ALTER FUNCTION update_accumulator_settled_count() SET search_path = '';
ALTER FUNCTION update_enquiry_updated_at() SET search_path = '';
ALTER FUNCTION update_queue_status(p_queue_id uuid, p_status text, p_error text) SET search_path = '';
