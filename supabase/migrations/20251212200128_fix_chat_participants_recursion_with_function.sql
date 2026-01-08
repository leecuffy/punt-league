/*
  # Fix Chat Participants Infinite Recursion with Security Function

  1. Problem
    - chat_participants SELECT policy references itself, causing infinite recursion
    - Checking "is user in this room" by querying chat_participants triggers the same policy

  2. Solution
    - Create a SECURITY DEFINER function that bypasses RLS to check participation
    - Use this function in the RLS policy to avoid recursion

  3. Security
    - Function only checks if user is participant, doesn't expose other data
    - Users can only see participants in rooms they're in
*/

-- Drop the problematic policy
DROP POLICY IF EXISTS "Users can view participants in their rooms" ON chat_participants;

-- Create a helper function that bypasses RLS to check if user is in a room
CREATE OR REPLACE FUNCTION is_user_in_chat_room(p_user_id uuid, p_chat_room_id uuid)
RETURNS boolean AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM chat_participants
    WHERE user_id = p_user_id 
    AND chat_room_id = p_chat_room_id
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Create non-recursive policy using the function
CREATE POLICY "Users can view participants in their rooms v2"
  ON chat_participants
  FOR SELECT
  TO authenticated
  USING (
    is_user_in_chat_room(auth.uid(), chat_room_id)
  );
