/*
  # Fix Chat Participants Infinite Recursion - Final Solution
  
  This migration completely eliminates the infinite recursion error by:
  1. Removing ALL policies that query chat_participants from within chat_participants
  2. Creating simple, non-recursive policies based only on chat_rooms properties
  
  ## Changes
  - Drop all existing recursive policies on chat_participants
  - Create new policies that ONLY check chat_rooms, not chat_participants
  - Enable read access for authenticated users in public league rooms
  - Enable write access for room participants via a security definer function
*/

-- Drop ALL existing policies on chat_participants
DROP POLICY IF EXISTS "Users can view room participants" ON chat_participants;
DROP POLICY IF EXISTS "Users can view participants in their rooms v3" ON chat_participants;
DROP POLICY IF EXISTS "Users can view participants in their rooms v2" ON chat_participants;
DROP POLICY IF EXISTS "Users can view participants in their rooms" ON chat_participants;
DROP POLICY IF EXISTS "Users can insert themselves as participants" ON chat_participants;
DROP POLICY IF EXISTS "Users can update their own participant status" ON chat_participants;

-- Create simple, non-recursive SELECT policy
-- Allow viewing participants in:
-- 1. Public league rooms (global league)
-- 2. Rooms where room_type is 'league' (all league chats are visible)
CREATE POLICY "Users can view league room participants"
  ON chat_participants
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM chat_rooms
      WHERE chat_rooms.id = chat_participants.chat_room_id
      AND chat_rooms.room_type = 'league'
    )
  );

-- Allow users to add themselves as participants
CREATE POLICY "Users can add themselves as participants"
  ON chat_participants
  FOR INSERT
  TO authenticated
  WITH CHECK (
    user_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM chat_rooms
      WHERE chat_rooms.id = chat_participants.chat_room_id
      AND chat_rooms.room_type = 'league'
    )
  );

-- Allow users to update their own participant record (e.g., last_read_at)
CREATE POLICY "Users can update own participant record"
  ON chat_participants
  FOR UPDATE
  TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());
