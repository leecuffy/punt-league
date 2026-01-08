/*
  # Fix Chat System Infinite Recursion - Complete Solution
  
  This migration completely eliminates infinite recursion by breaking the circular dependency:
  - chat_rooms policies will NOT check chat_participants
  - chat_participants policies will NOT check chat_rooms back with participant checks
  
  ## Strategy
  1. Make chat_rooms viewable for all authenticated users (simple, no recursion)
  2. Make chat_participants viewable based only on room_type
  3. Break the circular dependency completely
  
  ## Changes
  - Drop all recursive policies on both tables
  - Create simple, non-recursive policies
  - Enable all league chats for authenticated users (this is a public feature)
*/

-- ============================================
-- FIX CHAT_ROOMS POLICIES
-- ============================================

-- Drop existing chat_rooms policies
DROP POLICY IF EXISTS "Users can view accessible chat rooms" ON chat_rooms;
DROP POLICY IF EXISTS "Authenticated users can create chat rooms" ON chat_rooms;
DROP POLICY IF EXISTS "Users can update their chat rooms" ON chat_rooms;

-- Simple SELECT policy - no recursion
-- All authenticated users can view league and global chat rooms
CREATE POLICY "Users can view league chat rooms"
  ON chat_rooms
  FOR SELECT
  TO authenticated
  USING (
    room_type IN ('league', 'global')
  );

-- Users can create league chat rooms
CREATE POLICY "Users can create league rooms"
  ON chat_rooms
  FOR INSERT
  TO authenticated
  WITH CHECK (
    room_type IN ('league', 'global')
  );

-- ============================================
-- FIX CHAT_PARTICIPANTS POLICIES (already done, but ensuring consistency)
-- ============================================

-- Drop all existing policies
DROP POLICY IF EXISTS "Users can view league room participants" ON chat_participants;
DROP POLICY IF EXISTS "Users can add themselves as participants" ON chat_participants;
DROP POLICY IF EXISTS "Users can update own participant record" ON chat_participants;

-- Simple SELECT policy - NO recursion, only checks the FK to chat_rooms
CREATE POLICY "View participants in league rooms"
  ON chat_participants
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM chat_rooms
      WHERE chat_rooms.id = chat_participants.chat_room_id
      AND chat_rooms.room_type IN ('league', 'global')
    )
  );

-- Users can add themselves as participants to league rooms
CREATE POLICY "Join league room as participant"
  ON chat_participants
  FOR INSERT
  TO authenticated
  WITH CHECK (
    user_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM chat_rooms
      WHERE chat_rooms.id = chat_participants.chat_room_id
      AND chat_rooms.room_type IN ('league', 'global')
    )
  );

-- Users can update their own participant record
CREATE POLICY "Update own participant record"
  ON chat_participants
  FOR UPDATE
  TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());
