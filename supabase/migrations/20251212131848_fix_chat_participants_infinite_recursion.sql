/*
  # Fix Chat Participants Infinite Recursion

  1. Changes
    - Drop the existing recursive SELECT policy on chat_participants
    - Create a new non-recursive policy that checks chat room access through:
      - League membership (for league chat rooms)
      - Direct chat room type (for public/event rooms)
      - No self-referencing queries to prevent recursion

  2. Security
    - Users can view participants in league chats they're members of
    - Users can view participants in event/public chats
    - No infinite recursion in policy checks
*/

-- Drop the problematic policy
DROP POLICY IF EXISTS "Users can view participants in their chat rooms" ON chat_participants;

-- Create a new non-recursive policy
-- Users can view participants in:
-- 1. League chat rooms where they are league members
-- 2. Event/public chat rooms (open to all)
CREATE POLICY "Users can view chat participants"
  ON chat_participants
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM chat_rooms cr
      LEFT JOIN league_members lm ON lm.league_id = cr.league_id
      WHERE cr.id = chat_participants.chat_room_id
      AND (
        -- League chat rooms: user must be a member
        (cr.room_type = 'league' AND lm.user_id = auth.uid())
        -- Event chat rooms: open to all authenticated users
        OR cr.room_type = 'event'
      )
    )
  );
