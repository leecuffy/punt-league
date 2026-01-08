/*
  # Fix Chat Rooms and Participants Infinite Recursion

  1. Problem
    - chat_rooms SELECT policy references chat_participants (for direct rooms)
    - chat_participants SELECT policy references chat_rooms (to check room type)
    - This creates a circular dependency causing infinite recursion

  2. Solution
    - Simplify chat_participants policy to not reference chat_rooms
    - Users can view participants in rooms where they themselves are participants
    - This breaks the circular reference while maintaining security

  3. Security
    - Users can only see participants in rooms they're also in
    - No circular references between policies
*/

-- Drop the problematic chat_participants policy
DROP POLICY IF EXISTS "Users can view chat participants" ON chat_participants;

-- Create a simpler non-recursive policy for chat_participants
-- Users can view participants in chat rooms where they themselves are participants
CREATE POLICY "Users can view participants in their rooms"
  ON chat_participants
  FOR SELECT
  TO authenticated
  USING (
    -- User can see other participants in rooms where they are also a participant
    chat_room_id IN (
      SELECT chat_room_id 
      FROM chat_participants 
      WHERE user_id = auth.uid()
    )
  );
