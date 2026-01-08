/*
  # Fix user creation triggers
  
  1. Changes
    - Temporarily disable problematic triggers that reference missing tables
    - Allow user creation to proceed
*/

-- Drop trigger that adds users to league chat (chat_rooms doesn't exist)
DROP TRIGGER IF EXISTS add_member_to_league_chat_trigger ON league_members;

-- Recreate function without chat room logic
CREATE OR REPLACE FUNCTION add_member_to_league_chat()
RETURNS TRIGGER
SECURITY DEFINER
SET search_path = public
LANGUAGE plpgsql
AS $$
BEGIN
  -- Just return NEW without doing anything
  -- Chat functionality can be added later when chat_rooms exists
  RETURN NEW;
END;
$$;

-- Recreate trigger
CREATE TRIGGER add_member_to_league_chat_trigger
  AFTER INSERT ON league_members
  FOR EACH ROW
  EXECUTE FUNCTION add_member_to_league_chat();
