/*
  # Fix Chat Participants Infinite Recursion - Final Solution

  1. Problem
    - chat_participants SELECT policy references itself, causing infinite recursion
    - Policy: "Users can view participants in their rooms v2" checks chat_participants
    - This creates a loop: SELECT triggers policy → policy checks SELECT → triggers policy → infinite loop

  2. Root Cause
    - The policy USING clause queries the same table (chat_participants) it's protecting
    - Even with alias (cp2), it still triggers the same RLS policy

  3. Solution
    - Create a SECURITY DEFINER function with explicit search_path
    - This bypasses RLS when checking participation
    - Function is secure: only returns boolean, no data exposure

  4. Security
    - Function only checks if user exists in room
    - Users can still only see participants in rooms they're actually in
    - No data leakage possible
*/

-- Drop the existing problematic policy
DROP POLICY IF EXISTS "Users can view participants in their rooms v2" ON chat_participants;

-- Drop old helper function if exists
DROP FUNCTION IF EXISTS is_user_in_chat_room(uuid, uuid);

-- Create a proper SECURITY DEFINER function with explicit search_path
-- This bypasses RLS when checking if user is in the room
CREATE OR REPLACE FUNCTION check_user_in_chat_room(
  p_user_id uuid,
  p_room_id uuid
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  -- This query bypasses RLS because of SECURITY DEFINER + search_path
  RETURN EXISTS (
    SELECT 1 
    FROM chat_participants
    WHERE user_id = p_user_id 
    AND chat_room_id = p_room_id
  );
END;
$$;

-- Grant execute permission to authenticated users
GRANT EXECUTE ON FUNCTION check_user_in_chat_room(uuid, uuid) TO authenticated;

-- Create the new policy using the security definer function
CREATE POLICY "Users can view participants in their rooms v3"
  ON chat_participants
  FOR SELECT
  TO authenticated
  USING (
    check_user_in_chat_room(auth.uid(), chat_room_id)
  );

-- Also update chat_rooms policy to use the same function
DROP POLICY IF EXISTS "Users can view accessible chat rooms" ON chat_rooms;

CREATE POLICY "Users can view accessible chat rooms"
  ON chat_rooms
  FOR SELECT
  TO authenticated
  USING (
    room_type = 'global' 
    OR check_user_in_chat_room(auth.uid(), id)
  );

-- Update chat_messages policy to use the same function
DROP POLICY IF EXISTS "Users can view messages in their chat rooms" ON chat_messages;
DROP POLICY IF EXISTS "Users can send messages in rooms they're part of" ON chat_messages;

CREATE POLICY "Users can view messages in their chat rooms"
  ON chat_messages
  FOR SELECT
  TO authenticated
  USING (
    check_user_in_chat_room(auth.uid(), chat_room_id)
  );

CREATE POLICY "Users can send messages in rooms they're part of"
  ON chat_messages
  FOR INSERT
  TO authenticated
  WITH CHECK (
    user_id = auth.uid()
    AND check_user_in_chat_room(auth.uid(), chat_room_id)
  );
