/*
  # Security Fix Part 6: Optimize RLS Policies - League & Social Tables

  1. Changes
    - Optimize auth.uid() calls in league and social-related RLS policies
    
  2. Tables Updated
    - leagues
    - league_members
    - league_leaderboards
    - follows
    - chat_rooms
    - chat_participants
    - chat_messages
*/

-- leagues
DROP POLICY IF EXISTS "Anyone can view public leagues" ON leagues;
DROP POLICY IF EXISTS "Authenticated users can create leagues" ON leagues;
DROP POLICY IF EXISTS "League creators can update their leagues" ON leagues;
DROP POLICY IF EXISTS "League creators can delete their leagues" ON leagues;

CREATE POLICY "Anyone can view public leagues" ON leagues
  FOR SELECT TO authenticated
  USING (is_private = false OR created_by = (SELECT auth.uid()));

CREATE POLICY "Authenticated users can create leagues" ON leagues
  FOR INSERT TO authenticated
  WITH CHECK ((SELECT auth.uid()) IS NOT NULL);

CREATE POLICY "League creators can update their leagues" ON leagues
  FOR UPDATE TO authenticated
  USING (created_by = (SELECT auth.uid()));

CREATE POLICY "League creators can delete their leagues" ON leagues
  FOR DELETE TO authenticated
  USING (created_by = (SELECT auth.uid()));

-- league_members
DROP POLICY IF EXISTS "Users can join leagues" ON league_members;
DROP POLICY IF EXISTS "Users can leave leagues" ON league_members;

CREATE POLICY "Users can join leagues" ON league_members
  FOR INSERT TO authenticated
  WITH CHECK (user_id = (SELECT auth.uid()));

CREATE POLICY "Users can leave leagues" ON league_members
  FOR DELETE TO authenticated
  USING (user_id = (SELECT auth.uid()));

-- league_leaderboards
DROP POLICY IF EXISTS "Users can view league leaderboards they're in" ON league_leaderboards;

CREATE POLICY "Users can view league leaderboards they're in" ON league_leaderboards
  FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM league_members 
    WHERE league_members.league_id = league_leaderboards.league_id 
    AND league_members.user_id = (SELECT auth.uid())
  ));

-- follows
DROP POLICY IF EXISTS "Users can manage own follows" ON follows;
DROP POLICY IF EXISTS "Users can delete own follows" ON follows;

CREATE POLICY "Users can manage own follows" ON follows
  FOR INSERT TO authenticated
  WITH CHECK (follower_id = (SELECT auth.uid()));

CREATE POLICY "Users can delete own follows" ON follows
  FOR DELETE TO authenticated
  USING (follower_id = (SELECT auth.uid()));

-- chat_rooms
DROP POLICY IF EXISTS "Users can view accessible chat rooms" ON chat_rooms;

CREATE POLICY "Users can view accessible chat rooms" ON chat_rooms
  FOR SELECT TO authenticated
  USING (
    room_type = 'global' 
    OR EXISTS (
      SELECT 1 FROM chat_participants 
      WHERE chat_participants.chat_room_id = chat_rooms.id 
      AND chat_participants.user_id = (SELECT auth.uid())
    )
  );

-- chat_participants
DROP POLICY IF EXISTS "Users can join chat rooms" ON chat_participants;
DROP POLICY IF EXISTS "Users can update their own participation" ON chat_participants;
DROP POLICY IF EXISTS "Users can leave chat rooms" ON chat_participants;
DROP POLICY IF EXISTS "Users can view participants in their rooms v2" ON chat_participants;

CREATE POLICY "Users can join chat rooms" ON chat_participants
  FOR INSERT TO authenticated
  WITH CHECK (user_id = (SELECT auth.uid()));

CREATE POLICY "Users can update their own participation" ON chat_participants
  FOR UPDATE TO authenticated
  USING (user_id = (SELECT auth.uid()));

CREATE POLICY "Users can leave chat rooms" ON chat_participants
  FOR DELETE TO authenticated
  USING (user_id = (SELECT auth.uid()));

CREATE POLICY "Users can view participants in their rooms v2" ON chat_participants
  FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM chat_participants cp2 
    WHERE cp2.chat_room_id = chat_participants.chat_room_id 
    AND cp2.user_id = (SELECT auth.uid())
  ));

-- chat_messages
DROP POLICY IF EXISTS "Users can view messages in their chat rooms" ON chat_messages;
DROP POLICY IF EXISTS "Users can update their own messages" ON chat_messages;
DROP POLICY IF EXISTS "Users can delete their own messages" ON chat_messages;
DROP POLICY IF EXISTS "Users can send messages in rooms they're part of" ON chat_messages;

CREATE POLICY "Users can view messages in their chat rooms" ON chat_messages
  FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM chat_participants 
    WHERE chat_participants.chat_room_id = chat_messages.chat_room_id 
    AND chat_participants.user_id = (SELECT auth.uid())
  ));

CREATE POLICY "Users can send messages in rooms they're part of" ON chat_messages
  FOR INSERT TO authenticated
  WITH CHECK (
    user_id = (SELECT auth.uid())
    AND EXISTS (
      SELECT 1 FROM chat_participants 
      WHERE chat_participants.chat_room_id = chat_messages.chat_room_id 
      AND chat_participants.user_id = (SELECT auth.uid())
    )
  );

CREATE POLICY "Users can update their own messages" ON chat_messages
  FOR UPDATE TO authenticated
  USING (user_id = (SELECT auth.uid()));

CREATE POLICY "Users can delete their own messages" ON chat_messages
  FOR DELETE TO authenticated
  USING (user_id = (SELECT auth.uid()));
