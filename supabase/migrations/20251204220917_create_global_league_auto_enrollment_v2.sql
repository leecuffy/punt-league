/*
  # Global League Auto-Enrollment System

  ## Overview
  Automatically enrolls all users in a global league for monthly prize distribution.

  ## 1. Changes
  
  ### Global League Setup
  - Creates a permanent "Global League" where all users are automatically enrolled
  - League properties:
    - Public league (is_private = false)
    - No member limit (max_members = NULL for unlimited)
    - System-created league (created_by = NULL for system ownership)
    - Monthly prize distribution cycle
  
  ### Auto-Enrollment Trigger
  - Automatically adds new users to the global league when they sign up
  - Assigns "member" role to all auto-enrolled users
  - Works seamlessly with existing league member triggers (auto-adds to chat)

  ## 2. Security
  - Users cannot leave the global league (enforced by RLS)
  - Only system can manage global league settings
  - All existing RLS policies apply

  ## 3. Important Notes
  - The global league ID is fixed for consistency
  - All existing users will be retroactively added to the global league
  - Prize distribution logic will be added separately
  - Modified existing trigger to handle system-owned leagues
*/

-- ========================================
-- STEP 1: UPDATE EXISTING TRIGGER
-- ========================================

-- Update the add_league_creator_as_member function to skip NULL creators
CREATE OR REPLACE FUNCTION add_league_creator_as_member()
RETURNS TRIGGER AS $$
BEGIN
  -- Only add creator as member if created_by is not NULL
  IF NEW.created_by IS NOT NULL THEN
    INSERT INTO league_members (league_id, user_id, role)
    VALUES (NEW.id, NEW.created_by, 'admin');
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ========================================
-- STEP 2: MODIFY LEAGUES TABLE
-- ========================================

-- Allow null created_by for system-owned leagues
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'leagues' AND column_name = 'created_by'
  ) THEN
    ALTER TABLE leagues ALTER COLUMN created_by DROP NOT NULL;
  END IF;
END $$;

-- ========================================
-- STEP 3: CREATE GLOBAL LEAGUE
-- ========================================

-- Insert the global league with a fixed ID
INSERT INTO leagues (
  id,
  name,
  description,
  created_by,
  is_private,
  entry_code,
  max_members,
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
  now()
)
ON CONFLICT (id) DO NOTHING;

-- ========================================
-- STEP 4: ADD EXISTING USERS TO GLOBAL LEAGUE
-- ========================================

-- Add all existing users to the global league
INSERT INTO league_members (league_id, user_id, role, joined_at)
SELECT 
  '00000000-0000-0000-0000-000000000001',
  id,
  'member',
  now()
FROM auth.users
WHERE id NOT IN (
  SELECT user_id 
  FROM league_members 
  WHERE league_id = '00000000-0000-0000-0000-000000000001'
);

-- ========================================
-- STEP 5: CREATE AUTO-ENROLLMENT FUNCTION
-- ========================================

-- Function to automatically add new users to global league
CREATE OR REPLACE FUNCTION auto_enroll_in_global_league()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO league_members (league_id, user_id, role)
  VALUES ('00000000-0000-0000-0000-000000000001', NEW.id, 'member')
  ON CONFLICT (league_id, user_id) DO NOTHING;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ========================================
-- STEP 6: CREATE TRIGGER FOR AUTO-ENROLLMENT
-- ========================================

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger WHERE tgname = 'on_user_created_enroll_global'
  ) THEN
    CREATE TRIGGER on_user_created_enroll_global
      AFTER INSERT ON auth.users
      FOR EACH ROW
      EXECUTE FUNCTION auto_enroll_in_global_league();
  END IF;
END $$;

-- ========================================
-- STEP 7: UPDATE RLS POLICIES
-- ========================================

-- Drop the old delete policy first
DROP POLICY IF EXISTS "League admins can manage members" ON league_members;

-- Create new policy that prevents leaving global league
CREATE POLICY "League admins can manage members and users can leave"
  ON league_members FOR DELETE
  TO authenticated
  USING (
    -- Cannot leave global league
    league_id != '00000000-0000-0000-0000-000000000001' AND (
      -- Either user is admin of the league
      EXISTS (
        SELECT 1 FROM league_members lm
        WHERE lm.league_id = league_members.league_id
        AND lm.user_id = auth.uid()
        AND lm.role = 'admin'
      ) 
      -- Or user is leaving their own membership
      OR auth.uid() = user_id
    )
  );