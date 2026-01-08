/*
  # Fix Chat Rooms Infinite Recursion

  1. Changes
    - Drop the existing recursive SELECT policy on chat_rooms
    - Create a new non-recursive policy that checks access without self-referencing
    - Uses a simpler approach: check league membership directly without referencing chat_rooms in the subquery

  2. Security
    - Users can view event chat rooms (open to all authenticated)
    - Users can view league chat rooms if they're league members
    - Users can view direct chat rooms if they're participants
    - No infinite recursion in policy checks
*/

-- Drop the problematic policy
DROP POLICY IF EXISTS "Users can view chat rooms they participate in" ON chat_rooms;

-- Create a new non-recursive policy
-- Users can view chat rooms where:
-- 1. Room type is 'event' (open to all)
-- 2. Room type is 'league' and user is a league member
-- 3. Room type is 'direct' and user is a participant
CREATE POLICY "Users can view accessible chat rooms"
  ON chat_rooms
  FOR SELECT
  TO authenticated
  USING (
    -- Event rooms are public
    room_type = 'event'
    -- League rooms: check if user is a member of that league
    OR (
      room_type = 'league' 
      AND league_id IN (
        SELECT league_id 
        FROM league_members 
        WHERE user_id = auth.uid()
      )
    )
    -- Direct rooms: check if user is a participant
    OR (
      room_type = 'direct' 
      AND id IN (
        SELECT chat_room_id 
        FROM chat_participants 
        WHERE user_id = auth.uid()
      )
    )
  );
