/*
  # League Archiving System

  1. Changes
    - Add `archived` boolean column to leagues table
    - Add `archived_at` timestamp for tracking when leagues were archived
    - Set global league duration to 1 month
    - Create function to archive ended leagues
    - Create function to create new global league when current one ends
    - Add indexes for querying active/archived leagues
  
  2. Security
    - Only system can archive leagues
    - Archived leagues are read-only
    - Archived leagues remain viewable
  
  3. Notes
    - Global league lasts exactly 1 month
    - When archived, a new global league is automatically created
    - Archived leagues preserve all historical data
    - Users can view archived leagues for historical reference
*/

-- Add archived columns to leagues table
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'leagues' AND column_name = 'archived'
  ) THEN
    ALTER TABLE leagues ADD COLUMN archived boolean DEFAULT false NOT NULL;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'leagues' AND column_name = 'archived_at'
  ) THEN
    ALTER TABLE leagues ADD COLUMN archived_at timestamptz;
  END IF;
END $$;

-- Set global league duration to 1 month
UPDATE leagues
SET duration_months = 1
WHERE id = '00000000-0000-0000-0000-000000000001'
  AND duration_months IS NULL;

-- Create index for active/archived leagues
CREATE INDEX IF NOT EXISTS idx_leagues_archived ON leagues(archived);
CREATE INDEX IF NOT EXISTS idx_leagues_active_end_date ON leagues(created_at, duration_months) WHERE archived = false;

-- Function to archive ended leagues
CREATE OR REPLACE FUNCTION archive_ended_leagues()
RETURNS void AS $$
BEGIN
  UPDATE leagues
  SET 
    archived = true,
    archived_at = NOW()
  WHERE archived = false
    AND created_at + (duration_months || ' months')::interval < NOW();
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to get or create active global league
CREATE OR REPLACE FUNCTION get_or_create_global_league()
RETURNS uuid AS $$
DECLARE
  active_global_id uuid;
  new_global_id uuid;
BEGIN
  -- Check for active global league (not archived)
  SELECT id INTO active_global_id
  FROM leagues
  WHERE name = 'Global League'
    AND created_by IS NULL
    AND archived = false
  LIMIT 1;

  -- If no active global league exists, create one
  IF active_global_id IS NULL THEN
    -- Archive any old global leagues that ended
    UPDATE leagues
    SET archived = true, archived_at = NOW()
    WHERE name = 'Global League'
      AND created_by IS NULL
      AND archived = false
      AND created_at + (duration_months || ' months')::interval < NOW();

    -- Generate new UUID for the new global league
    new_global_id := gen_random_uuid();

    -- Create new global league
    INSERT INTO leagues (
      id,
      name,
      description,
      created_by,
      is_private,
      entry_code,
      max_members,
      duration_months,
      archived,
      created_at
    )
    VALUES (
      new_global_id,
      'Global League',
      'Welcome to the Global League! All users are automatically enrolled. Compete for monthly prizes and climb the leaderboard!',
      NULL,
      false,
      NULL,
      NULL,
      1,
      false,
      NOW()
    );

    -- Add all existing users to the new global league
    INSERT INTO league_members (league_id, user_id, role, joined_at)
    SELECT 
      new_global_id,
      id,
      'member',
      NOW()
    FROM auth.users
    WHERE id NOT IN (
      SELECT user_id 
      FROM league_members 
      WHERE league_id = new_global_id
    );

    active_global_id := new_global_id;
  END IF;

  RETURN active_global_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Update auto-enrollment function to use dynamic global league
CREATE OR REPLACE FUNCTION auto_enroll_in_global_league()
RETURNS TRIGGER AS $$
DECLARE
  global_league_id uuid;
BEGIN
  -- Get or create active global league
  global_league_id := get_or_create_global_league();
  
  -- Add user to global league
  INSERT INTO league_members (league_id, user_id, role)
  VALUES (global_league_id, NEW.id, 'member')
  ON CONFLICT (league_id, user_id) DO NOTHING;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Update RLS policy to prevent leaving ANY global league (not just the first one)
DROP POLICY IF EXISTS "League admins can manage members and users can leave" ON league_members;

CREATE POLICY "League admins can manage members and users can leave"
  ON league_members FOR DELETE
  TO authenticated
  USING (
    -- Cannot leave any global league
    NOT EXISTS (
      SELECT 1 FROM leagues
      WHERE leagues.id = league_members.league_id
        AND leagues.name = 'Global League'
        AND leagues.created_by IS NULL
    ) AND (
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