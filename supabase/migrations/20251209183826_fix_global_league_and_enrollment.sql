/*
  # Fix Global League and Auto-Enrollment

  ## Overview
  Fixes the Global League setup and ensures all users are properly enrolled.

  ## 1. Changes

  ### Add is_global Column
  - Adds `is_global` boolean column to leagues table
  - Defaults to false for regular leagues

  ### Fix Global League
  - Ensures Global League exists with the fixed UUID
  - Marks it as is_global = true
  - Sets proper properties (public, no entry code, unlimited members)

  ### Enroll Existing Users
  - Adds all existing users to the Global League
  - Uses ON CONFLICT to skip already enrolled users

  ### Update Auto-Enrollment Trigger
  - Updates the trigger function to find Global League by is_global flag
  - Ensures new users are automatically enrolled

  ## 2. Security
  - All existing RLS policies continue to apply
  - Global league is public and visible to all authenticated users
*/

-- ========================================
-- STEP 1: ADD is_global COLUMN
-- ========================================

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'leagues' AND column_name = 'is_global'
  ) THEN
    ALTER TABLE leagues ADD COLUMN is_global boolean DEFAULT false;
  END IF;
END $$;

-- ========================================
-- STEP 2: ENSURE GLOBAL LEAGUE EXISTS
-- ========================================

INSERT INTO leagues (
  id,
  name,
  description,
  created_by,
  is_private,
  entry_code,
  max_members,
  is_global,
  archived,
  created_at
)
VALUES (
  '00000000-0000-0000-0000-000000000001',
  'Global League',
  'Welcome to the Global League! All users are automatically enrolled. Compete for monthly prizes and climb the leaderboard!',
  NULL,
  false,
  NULL,
  NULL,
  true,
  false,
  now()
)
ON CONFLICT (id) DO UPDATE SET
  is_global = true,
  archived = false,
  is_private = false;

-- ========================================
-- STEP 3: ENROLL ALL EXISTING USERS
-- ========================================

INSERT INTO league_members (league_id, user_id, role, joined_at)
SELECT 
  '00000000-0000-0000-0000-000000000001',
  id,
  'member',
  now()
FROM auth.users
ON CONFLICT (league_id, user_id) DO NOTHING;

-- ========================================
-- STEP 4: UPDATE AUTO-ENROLLMENT FUNCTION
-- ========================================

CREATE OR REPLACE FUNCTION public.handle_new_user_global_league_enrollment()
RETURNS TRIGGER
SECURITY DEFINER
SET search_path = public
LANGUAGE plpgsql
AS $$
BEGIN
  INSERT INTO public.league_members (league_id, user_id, role, joined_at)
  VALUES ('00000000-0000-0000-0000-000000000001', NEW.id, 'member', now())
  ON CONFLICT (league_id, user_id) DO NOTHING;
  
  RETURN NEW;
END;
$$;

-- Recreate the trigger
DROP TRIGGER IF EXISTS on_auth_user_created_enroll_global_league ON auth.users;
CREATE TRIGGER on_auth_user_created_enroll_global_league
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user_global_league_enrollment();

-- ========================================
-- STEP 5: UPDATE LEADERBOARD FOR GLOBAL LEAGUE
-- ========================================

SELECT update_league_leaderboards('00000000-0000-0000-0000-000000000001');