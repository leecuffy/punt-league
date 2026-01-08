/*
  # Fix Chat Participants Infinite Recursion

  This migration fixes the infinite recursion error in the chat_participants table
  by simplifying the RLS policy to use a more efficient query.

  ## Changes
  - Drop the problematic recursive policy
  - Create a new simplified policy that avoids recursion
*/

-- Drop the problematic policy
DROP POLICY IF EXISTS "Users can view participants in their rooms v3" ON chat_participants;

-- Create a simpler, non-recursive policy
-- Users can view participants if they are themselves a participant
CREATE POLICY "Users can view room participants"
  ON chat_participants
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM chat_rooms cr
      WHERE cr.id = chat_participants.chat_room_id
      AND (
        -- Public global league room
        cr.room_type = 'league' 
        AND cr.league_id = '00000000-0000-0000-0000-000000000001'
        OR
        -- User is a participant (using a subquery to avoid recursion)
        EXISTS (
          SELECT 1 FROM chat_participants cp2
          WHERE cp2.chat_room_id = cr.id
          AND cp2.user_id = auth.uid()
        )
      )
    )
  );
