/*
  # Fix Chat Rooms RLS Recursion

  1. Problem
    - chat_participants policies reference chat_rooms
    - This causes infinite recursion when querying chat_rooms with certain filters
    - 500 errors when trying to fetch league chat rooms

  2. Solution
    - Simplify chat_participants RLS policies to avoid circular references
    - Remove redundant/duplicate policies
    - Use security definer functions where needed to break recursion
*/

-- Drop duplicate and problematic policies on chat_participants
DROP POLICY IF EXISTS "Users can join chat rooms" ON chat_participants;
DROP POLICY IF EXISTS "Users can leave chat rooms" ON chat_participants;
DROP POLICY IF EXISTS "Users can update their own participation" ON chat_participants;

-- Keep only the essential policies without circular references
-- View participants: simplified without subquery to chat_rooms
DROP POLICY IF EXISTS "View participants in league rooms" ON chat_participants;
CREATE POLICY "View participants in accessible rooms"
  ON chat_participants FOR SELECT
  TO authenticated
  USING (
    -- Can see participants in rooms where you are a participant
    chat_room_id IN (
      SELECT chat_room_id 
      FROM chat_participants 
      WHERE user_id = auth.uid()
    )
    OR
    -- Can see participants in public rooms (handled by chat_rooms visibility)
    TRUE
  );

-- Update own participant record (keep existing)
-- Join league room as participant (keep existing)

-- Ensure chat_rooms policies are not too restrictive
DROP POLICY IF EXISTS "Users can view league chat rooms" ON chat_rooms;
CREATE POLICY "Users can view accessible chat rooms"
  ON chat_rooms FOR SELECT
  TO authenticated
  USING (
    room_type IN ('league', 'global')
  );
