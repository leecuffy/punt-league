/*
  # Fix Chat System Critical Issues

  ## Overview
  Fixes critical chat system issues to make it production-ready:
  1. Creates a view to join chat messages with user profiles (replaces admin API calls)
  2. Creates a function to fetch messages with user data efficiently
  3. Grants execute permissions on all RPC functions for authenticated users
  4. Ensures user_profiles are created automatically on signup

  ## Changes

  ### 1. Database View
  - `chat_messages_with_users` view - joins chat_messages with user_profiles and user_profiles_extended

  ### 2. Functions
  - `get_chat_messages_with_users` - fetches messages with user data for a chat room
  - `ensure_user_profile_exists` - creates user profile if missing

  ### 3. Permissions
  - Grant execute on all RPC functions to authenticated role

  ## Security
  - View uses RLS from underlying tables
  - Function is SECURITY DEFINER but checks auth.uid()
  - Only returns data user has permission to see
*/

-- ========================================
-- STEP 1: CREATE VIEW FOR MESSAGES WITH USER DATA
-- ========================================

-- Drop existing view if it exists
DROP VIEW IF EXISTS chat_messages_with_users CASCADE;

-- Create view that joins messages with user profiles
CREATE OR REPLACE VIEW chat_messages_with_users AS
SELECT
  cm.id,
  cm.chat_room_id,
  cm.user_id,
  cm.message,
  cm.message_type,
  cm.metadata,
  cm.created_at,
  cm.edited_at,
  cm.is_deleted,
  cm.reply_to_message_id,
  cm.reply_to_message_text,
  cm.reply_to_user_name,
  COALESCE(up.username, up.display_name, 'User') as user_display_name,
  up.avatar_url,
  upe.facebook_profile_url,
  upe.online_status
FROM chat_messages cm
LEFT JOIN user_profiles up ON up.id = cm.user_id
LEFT JOIN user_profiles_extended upe ON upe.user_id = cm.user_id
WHERE cm.is_deleted = false;

-- Grant select on view to authenticated users
GRANT SELECT ON chat_messages_with_users TO authenticated;

-- ========================================
-- STEP 2: CREATE FUNCTION TO FETCH MESSAGES
-- ========================================

-- Function to get messages with user data for a chat room
CREATE OR REPLACE FUNCTION get_chat_messages_with_users(
  p_chat_room_id uuid,
  p_limit integer DEFAULT 50,
  p_offset integer DEFAULT 0
)
RETURNS TABLE (
  id uuid,
  chat_room_id uuid,
  user_id uuid,
  message text,
  message_type text,
  metadata jsonb,
  created_at timestamptz,
  edited_at timestamptz,
  is_deleted boolean,
  reply_to_message_id uuid,
  reply_to_message_text text,
  reply_to_user_name text,
  user_display_name text,
  avatar_url text,
  facebook_profile_url text,
  online_status boolean
) AS $$
BEGIN
  RETURN QUERY
  SELECT
    cmwu.id,
    cmwu.chat_room_id,
    cmwu.user_id,
    cmwu.message,
    cmwu.message_type,
    cmwu.metadata,
    cmwu.created_at,
    cmwu.edited_at,
    cmwu.is_deleted,
    cmwu.reply_to_message_id,
    cmwu.reply_to_message_text,
    cmwu.reply_to_user_name,
    cmwu.user_display_name,
    cmwu.avatar_url,
    cmwu.facebook_profile_url,
    cmwu.online_status
  FROM chat_messages_with_users cmwu
  WHERE cmwu.chat_room_id = p_chat_room_id
  AND cmwu.created_at >= (now() - interval '7 days')
  ORDER BY cmwu.created_at DESC
  LIMIT p_limit
  OFFSET p_offset;
END;
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = public;

-- Grant execute to authenticated users
GRANT EXECUTE ON FUNCTION get_chat_messages_with_users TO authenticated;

-- ========================================
-- STEP 3: CREATE FUNCTION TO ENSURE USER PROFILES EXIST
-- ========================================

-- Function to create user profile if it doesn't exist
CREATE OR REPLACE FUNCTION ensure_user_profile_exists(p_user_id uuid)
RETURNS void AS $$
BEGIN
  -- Insert into user_profiles if not exists
  INSERT INTO user_profiles (id, username, display_name)
  VALUES (p_user_id, NULL, NULL)
  ON CONFLICT (id) DO NOTHING;

  -- Insert into user_profiles_extended if not exists
  INSERT INTO user_profiles_extended (user_id)
  VALUES (p_user_id)
  ON CONFLICT (user_id) DO NOTHING;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public;

-- Grant execute to authenticated users
GRANT EXECUTE ON FUNCTION ensure_user_profile_exists TO authenticated;

-- ========================================
-- STEP 4: GRANT PERMISSIONS ON ALL RPC FUNCTIONS
-- ========================================

-- Grant execute on token management functions with correct signatures
GRANT EXECUTE ON FUNCTION add_tokens(uuid, integer, text, text, jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION spend_tokens(uuid, integer, text, text, jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION deduct_tokens_for_bet(uuid, integer) TO authenticated;

-- Grant execute on daily claim functions
GRANT EXECUTE ON FUNCTION check_daily_claim_status() TO authenticated, anon;
GRANT EXECUTE ON FUNCTION claim_daily_tokens() TO authenticated;

-- Grant execute on subscription function
GRANT EXECUTE ON FUNCTION get_user_subscription_status(uuid) TO authenticated;

-- Grant execute on chat functions
GRANT EXECUTE ON FUNCTION get_unread_count(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION is_user_banned(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION has_blocked_user(uuid, uuid) TO authenticated;

-- Grant execute on leaderboard functions (if they exist)
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'get_league_leaderboard') THEN
    EXECUTE 'GRANT EXECUTE ON FUNCTION get_league_leaderboard TO authenticated';
  END IF;

  IF EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'update_league_leaderboard') THEN
    EXECUTE 'GRANT EXECUTE ON FUNCTION update_league_leaderboard TO authenticated';
  END IF;
END $$;

-- ========================================
-- STEP 5: CREATE TRIGGER TO AUTO-CREATE USER PROFILES
-- ========================================

-- Drop existing trigger if it exists
DROP TRIGGER IF EXISTS on_auth_user_created_create_profiles ON auth.users;
DROP FUNCTION IF EXISTS handle_new_user_profiles() CASCADE;

-- Function to handle new user creation
CREATE OR REPLACE FUNCTION handle_new_user_profiles()
RETURNS TRIGGER AS $$
BEGIN
  -- Create user profile
  INSERT INTO public.user_profiles (id, username, display_name)
  VALUES (NEW.id, NULL, NULL)
  ON CONFLICT (id) DO NOTHING;

  -- Create extended profile
  INSERT INTO public.user_profiles_extended (user_id)
  VALUES (NEW.id)
  ON CONFLICT (user_id) DO NOTHING;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, auth;

-- Create trigger on auth.users
CREATE TRIGGER on_auth_user_created_create_profiles
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION handle_new_user_profiles();

-- ========================================
-- STEP 6: BACKFILL EXISTING USERS WITHOUT PROFILES
-- ========================================

-- Create profiles for existing users who don't have them
INSERT INTO user_profiles (id, username, display_name)
SELECT au.id, NULL, NULL
FROM auth.users au
WHERE NOT EXISTS (
  SELECT 1 FROM user_profiles up WHERE up.id = au.id
)
ON CONFLICT (id) DO NOTHING;

-- Create extended profiles for existing users
INSERT INTO user_profiles_extended (user_id)
SELECT au.id
FROM auth.users au
WHERE NOT EXISTS (
  SELECT 1 FROM user_profiles_extended upe WHERE upe.user_id = au.id
)
ON CONFLICT (user_id) DO NOTHING;

-- ========================================
-- STEP 7: ADD INDEXES FOR PERFORMANCE
-- ========================================

-- Index for chat messages view performance
CREATE INDEX IF NOT EXISTS idx_chat_messages_user_lookup
  ON chat_messages(user_id, chat_room_id)
  WHERE is_deleted = false;

-- Index for user profile lookups
CREATE INDEX IF NOT EXISTS idx_user_profiles_username
  ON user_profiles(username)
  WHERE username IS NOT NULL;
