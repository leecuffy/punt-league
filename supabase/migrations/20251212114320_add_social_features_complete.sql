/*
  # Social Betting Features - Complete Implementation

  ## Overview
  Adds comprehensive social betting features:
  - Facebook authentication integration
  - Social bet sharing to chat and Facebook
  - Message moderation and reporting
  - Notification preferences per chat room
  - User blocking system
  - Unread message tracking

  ## New Tables
  
  1. `user_profiles_extended` - Extended user profiles with Facebook auth
  2. `social_bet_shares` - Track bet shares across platforms (renamed from bet_shares)
  3. `reported_messages` - Message moderation system
  4. `chat_notification_preferences` - Per-room notification settings
  5. `user_blocks` - User blocking for chat

  ## Modified Tables
  - `league_members` - Add unread_message_count column

  ## Security
  - RLS enabled on all new tables
  - Users control their own data
*/

-- ========================================
-- STEP 1: DROP AND RECREATE BET SHARES TABLE
-- ========================================

-- Drop the existing bet_shares table (it's empty)
DROP TABLE IF EXISTS bet_shares CASCADE;

-- Create new social_bet_shares table
CREATE TABLE social_bet_shares (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  bet_id uuid NOT NULL,
  bet_type text NOT NULL CHECK (bet_type IN ('race', 'soccer', 'accumulator', 'multiple')),
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  share_platform text NOT NULL CHECK (share_platform IN ('facebook', 'chat_global', 'chat_league')),
  chat_room_id uuid REFERENCES chat_rooms(id) ON DELETE CASCADE,
  facebook_post_id text,
  bet_data jsonb DEFAULT '{}'::jsonb,
  engagement_count integer DEFAULT 0,
  created_at timestamptz DEFAULT now() NOT NULL
);

-- ========================================
-- STEP 2: CREATE NEW TABLES
-- ========================================

-- User profiles extension for Facebook auth and status
CREATE TABLE IF NOT EXISTS user_profiles_extended (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  facebook_user_id text UNIQUE,
  facebook_email text,
  facebook_profile_url text,
  online_status boolean DEFAULT false,
  last_seen_at timestamptz DEFAULT now(),
  is_banned boolean DEFAULT false,
  ban_reason text,
  banned_until timestamptz,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Message reporting and moderation
CREATE TABLE IF NOT EXISTS reported_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  message_id uuid REFERENCES chat_messages(id) ON DELETE CASCADE NOT NULL,
  reported_by uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  reason text NOT NULL,
  report_status text DEFAULT 'pending' CHECK (report_status IN ('pending', 'reviewed', 'actioned', 'dismissed')),
  reviewed_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  reviewed_at timestamptz,
  action_taken text,
  created_at timestamptz DEFAULT now() NOT NULL
);

-- Chat notification preferences
CREATE TABLE IF NOT EXISTS chat_notification_preferences (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  chat_room_id uuid REFERENCES chat_rooms(id) ON DELETE CASCADE,
  notification_level text DEFAULT 'all' CHECK (notification_level IN ('all', 'mentions', 'none')),
  push_enabled boolean DEFAULT true,
  updated_at timestamptz DEFAULT now() NOT NULL,
  UNIQUE(user_id, chat_room_id)
);

-- User blocking
CREATE TABLE IF NOT EXISTS user_blocks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  blocked_user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  created_at timestamptz DEFAULT now() NOT NULL,
  UNIQUE(user_id, blocked_user_id),
  CONSTRAINT no_self_block CHECK (user_id != blocked_user_id)
);

-- ========================================
-- STEP 3: MODIFY EXISTING TABLES
-- ========================================

-- Add unread count column to league_members if it doesn't exist
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'league_members' AND column_name = 'unread_message_count'
  ) THEN
    ALTER TABLE league_members ADD COLUMN unread_message_count integer DEFAULT 0;
  END IF;
END $$;

-- ========================================
-- STEP 4: CREATE INDEXES
-- ========================================

CREATE INDEX idx_social_bet_shares_user ON social_bet_shares(user_id, created_at DESC);
CREATE INDEX idx_social_bet_shares_bet ON social_bet_shares(bet_id, bet_type);
CREATE INDEX idx_social_bet_shares_chat_room ON social_bet_shares(chat_room_id) WHERE chat_room_id IS NOT NULL;
CREATE INDEX idx_social_bet_shares_platform ON social_bet_shares(share_platform, created_at DESC);

CREATE INDEX idx_user_profiles_ext_facebook ON user_profiles_extended(facebook_user_id) WHERE facebook_user_id IS NOT NULL;
CREATE INDEX idx_user_profiles_ext_banned ON user_profiles_extended(user_id) WHERE is_banned = true;
CREATE INDEX idx_user_profiles_ext_online ON user_profiles_extended(user_id) WHERE online_status = true;

CREATE INDEX idx_reported_messages_status ON reported_messages(report_status, created_at);
CREATE INDEX idx_reported_messages_message ON reported_messages(message_id);
CREATE INDEX idx_reported_messages_reporter ON reported_messages(reported_by);

CREATE INDEX idx_chat_notif_prefs_user ON chat_notification_preferences(user_id);
CREATE INDEX idx_chat_notif_prefs_room ON chat_notification_preferences(chat_room_id);

CREATE INDEX idx_user_blocks_user ON user_blocks(user_id);
CREATE INDEX idx_user_blocks_blocked ON user_blocks(blocked_user_id);

CREATE INDEX idx_chat_messages_retention ON chat_messages(created_at) WHERE is_deleted = false;

-- ========================================
-- STEP 5: ENABLE RLS
-- ========================================

ALTER TABLE social_bet_shares ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_profiles_extended ENABLE ROW LEVEL SECURITY;
ALTER TABLE reported_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE chat_notification_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_blocks ENABLE ROW LEVEL SECURITY;

-- ========================================
-- STEP 6: CREATE RLS POLICIES
-- ========================================

-- social_bet_shares policies
CREATE POLICY "Anyone can view bet shares"
  ON social_bet_shares FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Users can create own bet shares"
  ON social_bet_shares FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own bet shares"
  ON social_bet_shares FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own bet shares"
  ON social_bet_shares FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- user_profiles_extended policies
CREATE POLICY "Anyone can view user profiles"
  ON user_profiles_extended FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Users can insert own profile"
  ON user_profiles_extended FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own profile"
  ON user_profiles_extended FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- reported_messages policies
CREATE POLICY "Users can view own reports"
  ON reported_messages FOR SELECT
  TO authenticated
  USING (auth.uid() = reported_by);

CREATE POLICY "Users can create message reports"
  ON reported_messages FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = reported_by);

-- chat_notification_preferences policies
CREATE POLICY "Users can view own notification preferences"
  ON chat_notification_preferences FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own notification preferences"
  ON chat_notification_preferences FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own notification preferences"
  ON chat_notification_preferences FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own notification preferences"
  ON chat_notification_preferences FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- user_blocks policies
CREATE POLICY "Users can view own blocks"
  ON user_blocks FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can create own blocks"
  ON user_blocks FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own blocks"
  ON user_blocks FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- ========================================
-- STEP 7: CREATE UTILITY FUNCTIONS
-- ========================================

-- Function to cleanup old messages (7-day retention)
CREATE OR REPLACE FUNCTION cleanup_old_chat_messages()
RETURNS INTEGER AS $$
DECLARE
  deleted_count INTEGER;
BEGIN
  UPDATE chat_messages
  SET is_deleted = true
  WHERE created_at < now() - interval '7 days'
  AND is_deleted = false;
  
  GET DIAGNOSTICS deleted_count = ROW_COUNT;
  
  RETURN deleted_count;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to get unread message count for a user in a chat room
CREATE OR REPLACE FUNCTION get_unread_count(p_user_id uuid, p_chat_room_id uuid)
RETURNS INTEGER AS $$
DECLARE
  unread_count INTEGER;
  last_read TIMESTAMPTZ;
BEGIN
  SELECT last_read_at INTO last_read
  FROM chat_participants
  WHERE user_id = p_user_id AND chat_room_id = p_chat_room_id;
  
  IF last_read IS NULL THEN
    last_read := '1970-01-01'::timestamptz;
  END IF;
  
  SELECT COUNT(*) INTO unread_count
  FROM chat_messages
  WHERE chat_room_id = p_chat_room_id
  AND created_at > last_read
  AND user_id != p_user_id
  AND is_deleted = false;
  
  RETURN COALESCE(unread_count, 0);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to check if user is banned
CREATE OR REPLACE FUNCTION is_user_banned(p_user_id uuid)
RETURNS BOOLEAN AS $$
DECLARE
  banned BOOLEAN;
BEGIN
  SELECT is_banned INTO banned
  FROM user_profiles_extended
  WHERE user_id = p_user_id
  AND is_banned = true
  AND (banned_until IS NULL OR banned_until > now());
  
  RETURN COALESCE(banned, false);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to check if user A has blocked user B
CREATE OR REPLACE FUNCTION has_blocked_user(p_user_id uuid, p_blocked_user_id uuid)
RETURNS BOOLEAN AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM user_blocks
    WHERE user_id = p_user_id
    AND blocked_user_id = p_blocked_user_id
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;