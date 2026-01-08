/*
  # Create League Leaderboards System

  1. Changes
    - Drop old leaderboards table that doesn't support leagues
    - Create new league_leaderboards table with league_id
    - Create a function to calculate and update league leaderboards
    - Add RLS policies for secure access

  2. Security
    - Enable RLS on league_leaderboards table
    - Add policy for authenticated users to view leaderboards for their leagues
*/

-- Drop the old leaderboards table
DROP TABLE IF EXISTS leaderboards CASCADE;

-- Create new league_leaderboards table
CREATE TABLE IF NOT EXISTS league_leaderboards (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) NOT NULL,
  league_id uuid REFERENCES leagues(id) NOT NULL,
  total_bets integer DEFAULT 0,
  winning_bets integer DEFAULT 0,
  total_staked numeric DEFAULT 0,
  total_winnings numeric DEFAULT 0,
  profit_loss numeric DEFAULT 0,
  win_rate numeric DEFAULT 0,
  rank integer,
  updated_at timestamptz DEFAULT now(),
  UNIQUE(user_id, league_id)
);

-- Enable RLS
ALTER TABLE league_leaderboards ENABLE ROW LEVEL SECURITY;

-- Policy: Users can view leaderboards for leagues they're members of
CREATE POLICY "Users can view league leaderboards they're in"
  ON league_leaderboards
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM league_members
      WHERE league_members.league_id = league_leaderboards.league_id
      AND league_members.user_id = auth.uid()
    )
  );

-- Function to update league leaderboards
CREATE OR REPLACE FUNCTION update_league_leaderboards(p_league_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  -- Delete existing leaderboard entries for this league
  DELETE FROM league_leaderboards WHERE league_id = p_league_id;
  
  -- Calculate and insert new leaderboard data
  INSERT INTO league_leaderboards (
    user_id,
    league_id,
    total_bets,
    winning_bets,
    total_staked,
    total_winnings,
    profit_loss,
    win_rate,
    rank
  )
  SELECT
    lm.user_id,
    lm.league_id,
    COALESCE(COUNT(rb.id), 0) as total_bets,
    COALESCE(COUNT(rb.id) FILTER (WHERE rb.status = 'won'), 0) as winning_bets,
    COALESCE(SUM(rb.stake_tokens), 0) as total_staked,
    COALESCE(SUM(CASE WHEN rb.status = 'won' THEN rb.return_tokens ELSE 0 END), 0) as total_winnings,
    COALESCE(
      SUM(CASE 
        WHEN rb.status = 'won' THEN rb.return_tokens - rb.stake_tokens
        WHEN rb.status = 'lost' THEN -rb.stake_tokens
        ELSE 0
      END), 
      0
    ) as profit_loss,
    CASE 
      WHEN COUNT(rb.id) > 0 THEN 
        (COUNT(rb.id) FILTER (WHERE rb.status = 'won')::numeric / COUNT(rb.id)::numeric * 100)
      ELSE 0
    END as win_rate,
    ROW_NUMBER() OVER (
      ORDER BY 
        SUM(CASE 
          WHEN rb.status = 'won' THEN rb.return_tokens - rb.stake_tokens
          WHEN rb.status = 'lost' THEN -rb.stake_tokens
          ELSE 0
        END) DESC NULLS LAST
    ) as rank
  FROM league_members lm
  LEFT JOIN race_bets rb ON rb.user_id = lm.user_id
  WHERE lm.league_id = p_league_id
  GROUP BY lm.user_id, lm.league_id;
END;
$$;

-- Trigger to update leaderboards when bets are settled
CREATE OR REPLACE FUNCTION trigger_update_league_leaderboards()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  -- Update leaderboards for all leagues the user is in
  PERFORM update_league_leaderboards(league_id)
  FROM league_members
  WHERE user_id = COALESCE(NEW.user_id, OLD.user_id);
  
  RETURN COALESCE(NEW, OLD);
END;
$$;

-- Add trigger for race_bets updates
DROP TRIGGER IF EXISTS race_bets_update_leaderboards ON race_bets;
CREATE TRIGGER race_bets_update_leaderboards
  AFTER INSERT OR UPDATE OR DELETE ON race_bets
  FOR EACH ROW
  EXECUTE FUNCTION trigger_update_league_leaderboards();

-- Initialize leaderboards for existing leagues
DO $$
DECLARE
  league_record RECORD;
BEGIN
  FOR league_record IN SELECT id FROM leagues
  LOOP
    PERFORM update_league_leaderboards(league_record.id);
  END LOOP;
END $$;
