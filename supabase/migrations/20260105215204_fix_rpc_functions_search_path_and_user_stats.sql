/*
  # Fix RPC Functions Search Path and Missing Tables

  1. Problem
    - RPC functions have `SET search_path TO ''` causing them to fail
    - user_stats table may not exist
    - Functions return 404 because they fail on execution

  2. Solution
    - Create user_stats table if missing
    - Fix search_path on RPC functions to use 'public'
*/

-- Create user_stats table if it doesn't exist
CREATE TABLE IF NOT EXISTS user_stats (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  current_streak integer DEFAULT 0,
  longest_streak integer DEFAULT 0,
  last_login_date date,
  total_bets_placed integer DEFAULT 0,
  total_bets_won integer DEFAULT 0,
  total_tokens_won numeric DEFAULT 0,
  biggest_win numeric DEFAULT 0,
  highest_odds numeric DEFAULT 0,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Enable RLS
ALTER TABLE user_stats ENABLE ROW LEVEL SECURITY;

-- Policies for user_stats
DROP POLICY IF EXISTS "Users can view own stats" ON user_stats;
CREATE POLICY "Users can view own stats"
  ON user_stats FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

DROP POLICY IF EXISTS "Users can insert own stats" ON user_stats;
CREATE POLICY "Users can insert own stats"
  ON user_stats FOR INSERT
  TO authenticated
  WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "Users can update own stats" ON user_stats;
CREATE POLICY "Users can update own stats"
  ON user_stats FOR UPDATE
  TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- Fix update_login_streak function search path
CREATE OR REPLACE FUNCTION public.update_login_streak(p_user_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
v_last_login date;
v_current_streak integer;
v_longest_streak integer;
BEGIN
-- Get or create user stats
INSERT INTO public.user_stats (user_id, current_streak, longest_streak, last_login_date)
VALUES (p_user_id, 0, 0, NULL)
ON CONFLICT (user_id) DO NOTHING;

-- Get current stats
SELECT last_login_date, current_streak, longest_streak
INTO v_last_login, v_current_streak, v_longest_streak
FROM public.user_stats
WHERE user_id = p_user_id;

-- Update streak
IF v_last_login IS NULL THEN
-- First login
v_current_streak := 1;
ELSIF v_last_login = CURRENT_DATE THEN
-- Already logged in today, no change
RETURN;
ELSIF v_last_login = CURRENT_DATE - INTERVAL '1 day' THEN
-- Consecutive day
v_current_streak := v_current_streak + 1;
ELSE
-- Streak broken
v_current_streak := 1;
END IF;

-- Update longest streak
IF v_current_streak > v_longest_streak THEN
v_longest_streak := v_current_streak;
END IF;

-- Update user stats
UPDATE public.user_stats
SET 
current_streak = v_current_streak,
longest_streak = v_longest_streak,
last_login_date = CURRENT_DATE,
updated_at = now()
WHERE user_id = p_user_id;

-- Check and award streak badges (function may not exist, ignore errors)
BEGIN
PERFORM check_and_award_streak_badges(p_user_id, v_longest_streak);
EXCEPTION WHEN OTHERS THEN
-- Ignore if function doesn't exist
NULL;
END;
END;
$$;

-- Fix get_unread_count function search path
CREATE OR REPLACE FUNCTION public.get_unread_count(p_user_id uuid, p_chat_room_id uuid)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
unread_count INTEGER;
last_read TIMESTAMPTZ;
BEGIN
SELECT last_read_at INTO last_read
FROM public.chat_participants
WHERE user_id = p_user_id AND chat_room_id = p_chat_room_id;

IF last_read IS NULL THEN
last_read := '1970-01-01'::timestamptz;
END IF;

SELECT COUNT(*) INTO unread_count
FROM public.chat_messages
WHERE chat_room_id = p_chat_room_id
AND created_at > last_read
AND user_id != p_user_id
AND is_deleted = false;

RETURN COALESCE(unread_count, 0);
END;
$$;

-- Grant execute permissions
GRANT EXECUTE ON FUNCTION public.update_login_streak(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_unread_count(uuid, uuid) TO authenticated;
