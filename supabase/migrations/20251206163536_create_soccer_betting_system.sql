/*
  # Soccer Betting System

  1. New Tables
    - `soccer_teams`
      - `id` (bigint, primary key) - BetsAPI team ID
      - `name` (text) - Team name
      - `country` (text) - Team country
      - `logo_url` (text) - Team logo
      - `created_at` (timestamptz)
      
    - `soccer_fixtures`
      - `id` (bigint, primary key) - BetsAPI fixture ID
      - `league_name` (text) - League/competition name
      - `league_country` (text) - League country
      - `home_team_id` (bigint) - Foreign key to soccer_teams
      - `away_team_id` (bigint) - Foreign key to soccer_teams
      - `start_time` (timestamptz) - Match start time
      - `status` (text) - upcoming, live, finished, postponed
      - `home_score` (integer) - Home team score (null if not finished)
      - `away_score` (integer) - Away team score (null if not finished)
      - `last_updated` (timestamptz)
      - `created_at` (timestamptz)
      
    - `soccer_odds`
      - `id` (uuid, primary key)
      - `fixture_id` (bigint) - Foreign key to soccer_fixtures
      - `market_type` (text) - match_winner, over_under, both_teams_score, etc
      - `selection` (text) - home, away, draw, over_2.5, under_2.5, yes, no
      - `odds` (decimal) - Decimal odds
      - `last_updated` (timestamptz)
      - `created_at` (timestamptz)
      
    - `soccer_bets`
      - `id` (uuid, primary key)
      - `user_id` (uuid) - Foreign key to auth.users
      - `fixture_id` (bigint) - Foreign key to soccer_fixtures
      - `league_id` (uuid) - Foreign key to leagues (for league betting)
      - `market_type` (text) - Type of bet
      - `selection` (text) - What user bet on
      - `stake` (integer) - Token amount wagered
      - `odds` (decimal) - Odds at time of bet
      - `potential_return` (integer) - Calculated payout
      - `status` (text) - pending, won, lost, void
      - `settled_at` (timestamptz)
      - `created_at` (timestamptz)

  2. Security
    - Enable RLS on all tables
    - Users can view all fixtures and odds
    - Users can only view their own bets
    - Users can create bets (validated by triggers)
    - Only system can update results and settlements

  3. Important Notes
    - Integrates with existing token system
    - Integrates with existing league system
    - Supports multiple bet markets
    - Real-time odds updates
    - Automated settlement system
*/

-- Create soccer teams table
CREATE TABLE IF NOT EXISTS soccer_teams (
  id bigint PRIMARY KEY,
  name text NOT NULL,
  country text,
  logo_url text,
  created_at timestamptz DEFAULT now()
);

-- Create soccer fixtures table
CREATE TABLE IF NOT EXISTS soccer_fixtures (
  id bigint PRIMARY KEY,
  league_name text NOT NULL,
  league_country text,
  home_team_id bigint REFERENCES soccer_teams(id),
  away_team_id bigint REFERENCES soccer_teams(id),
  start_time timestamptz NOT NULL,
  status text DEFAULT 'upcoming' CHECK (status IN ('upcoming', 'live', 'finished', 'postponed', 'cancelled')),
  home_score integer,
  away_score integer,
  last_updated timestamptz DEFAULT now(),
  created_at timestamptz DEFAULT now()
);

-- Create indexes for fixtures
CREATE INDEX IF NOT EXISTS idx_soccer_fixtures_start_time ON soccer_fixtures(start_time);
CREATE INDEX IF NOT EXISTS idx_soccer_fixtures_status ON soccer_fixtures(status);
CREATE INDEX IF NOT EXISTS idx_soccer_fixtures_league ON soccer_fixtures(league_name);

-- Create soccer odds table
CREATE TABLE IF NOT EXISTS soccer_odds (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  fixture_id bigint REFERENCES soccer_fixtures(id) ON DELETE CASCADE,
  market_type text NOT NULL CHECK (market_type IN ('match_winner', 'over_under_2.5', 'both_teams_score', 'double_chance', 'handicap')),
  selection text NOT NULL,
  odds decimal(10,2) NOT NULL CHECK (odds >= 1.01),
  last_updated timestamptz DEFAULT now(),
  created_at timestamptz DEFAULT now(),
  UNIQUE(fixture_id, market_type, selection)
);

CREATE INDEX IF NOT EXISTS idx_soccer_odds_fixture ON soccer_odds(fixture_id);

-- Create soccer bets table
CREATE TABLE IF NOT EXISTS soccer_bets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
  fixture_id bigint REFERENCES soccer_fixtures(id),
  league_id uuid REFERENCES leagues(id),
  market_type text NOT NULL,
  selection text NOT NULL,
  stake integer NOT NULL CHECK (stake > 0),
  odds decimal(10,2) NOT NULL CHECK (odds >= 1.01),
  potential_return integer NOT NULL,
  status text DEFAULT 'pending' CHECK (status IN ('pending', 'won', 'lost', 'void')),
  settled_at timestamptz,
  created_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_soccer_bets_user ON soccer_bets(user_id);
CREATE INDEX IF NOT EXISTS idx_soccer_bets_fixture ON soccer_bets(fixture_id);
CREATE INDEX IF NOT EXISTS idx_soccer_bets_league ON soccer_bets(league_id);
CREATE INDEX IF NOT EXISTS idx_soccer_bets_status ON soccer_bets(status);

-- Enable RLS
ALTER TABLE soccer_teams ENABLE ROW LEVEL SECURITY;
ALTER TABLE soccer_fixtures ENABLE ROW LEVEL SECURITY;
ALTER TABLE soccer_odds ENABLE ROW LEVEL SECURITY;
ALTER TABLE soccer_bets ENABLE ROW LEVEL SECURITY;

-- RLS Policies for soccer_teams
CREATE POLICY "Anyone can view soccer teams"
  ON soccer_teams FOR SELECT
  TO authenticated
  USING (true);

-- RLS Policies for soccer_fixtures
CREATE POLICY "Anyone can view soccer fixtures"
  ON soccer_fixtures FOR SELECT
  TO authenticated
  USING (true);

-- RLS Policies for soccer_odds
CREATE POLICY "Anyone can view soccer odds"
  ON soccer_odds FOR SELECT
  TO authenticated
  USING (true);

-- RLS Policies for soccer_bets
CREATE POLICY "Users can view own soccer bets"
  ON soccer_bets FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can create soccer bets"
  ON soccer_bets FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

-- Function to validate and process soccer bet
CREATE OR REPLACE FUNCTION process_soccer_bet()
RETURNS TRIGGER AS $$
DECLARE
  user_balance integer;
  fixture_status text;
  fixture_start timestamptz;
BEGIN
  -- Check fixture exists and is upcoming
  SELECT status, start_time INTO fixture_status, fixture_start
  FROM soccer_fixtures
  WHERE id = NEW.fixture_id;
  
  IF fixture_status IS NULL THEN
    RAISE EXCEPTION 'Fixture not found';
  END IF;
  
  IF fixture_status != 'upcoming' THEN
    RAISE EXCEPTION 'Cannot bet on fixture with status: %', fixture_status;
  END IF;
  
  -- Check if fixture has already started
  IF fixture_start <= now() THEN
    RAISE EXCEPTION 'Cannot bet on fixture that has already started';
  END IF;
  
  -- Check user has sufficient token balance
  SELECT token_balance INTO user_balance
  FROM user_profiles
  WHERE id = NEW.user_id;
  
  IF user_balance < NEW.stake THEN
    RAISE EXCEPTION 'Insufficient token balance';
  END IF;
  
  -- Deduct stake from user balance
  UPDATE user_profiles
  SET token_balance = token_balance - NEW.stake
  WHERE id = NEW.user_id;
  
  -- Calculate potential return
  NEW.potential_return := FLOOR(NEW.stake * NEW.odds);
  
  -- Track analytics
  INSERT INTO user_analytics (user_id, event_type, metadata)
  VALUES (
    NEW.user_id,
    'soccer_bet_placed',
    jsonb_build_object(
      'bet_id', NEW.id,
      'fixture_id', NEW.fixture_id,
      'stake', NEW.stake,
      'odds', NEW.odds,
      'market_type', NEW.market_type
    )
  );
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Trigger for processing soccer bets
DROP TRIGGER IF EXISTS validate_soccer_bet_trigger ON soccer_bets;
CREATE TRIGGER validate_soccer_bet_trigger
  BEFORE INSERT ON soccer_bets
  FOR EACH ROW
  EXECUTE FUNCTION process_soccer_bet();

-- Function to settle soccer bets
CREATE OR REPLACE FUNCTION settle_soccer_bets(p_fixture_id bigint)
RETURNS TABLE(
  settled_count integer,
  winning_bets integer,
  losing_bets integer,
  total_payout bigint
) AS $$
DECLARE
  v_fixture_status text;
  v_home_score integer;
  v_away_score integer;
  v_settled_count integer := 0;
  v_winning_bets integer := 0;
  v_losing_bets integer := 0;
  v_total_payout bigint := 0;
  bet_record RECORD;
  is_winner boolean;
BEGIN
  -- Get fixture details
  SELECT status, home_score, away_score
  INTO v_fixture_status, v_home_score, v_away_score
  FROM soccer_fixtures
  WHERE id = p_fixture_id;
  
  IF v_fixture_status != 'finished' THEN
    RAISE EXCEPTION 'Fixture is not finished';
  END IF;
  
  IF v_home_score IS NULL OR v_away_score IS NULL THEN
    RAISE EXCEPTION 'Fixture scores not available';
  END IF;
  
  -- Loop through all pending bets for this fixture
  FOR bet_record IN
    SELECT * FROM soccer_bets
    WHERE fixture_id = p_fixture_id AND status = 'pending'
  LOOP
    is_winner := false;
    
    -- Determine if bet won based on market type
    CASE bet_record.market_type
      WHEN 'match_winner' THEN
        IF bet_record.selection = 'home' AND v_home_score > v_away_score THEN
          is_winner := true;
        ELSIF bet_record.selection = 'away' AND v_away_score > v_home_score THEN
          is_winner := true;
        ELSIF bet_record.selection = 'draw' AND v_home_score = v_away_score THEN
          is_winner := true;
        END IF;
        
      WHEN 'over_under_2.5' THEN
        IF bet_record.selection = 'over' AND (v_home_score + v_away_score) > 2 THEN
          is_winner := true;
        ELSIF bet_record.selection = 'under' AND (v_home_score + v_away_score) <= 2 THEN
          is_winner := true;
        END IF;
        
      WHEN 'both_teams_score' THEN
        IF bet_record.selection = 'yes' AND v_home_score > 0 AND v_away_score > 0 THEN
          is_winner := true;
        ELSIF bet_record.selection = 'no' AND (v_home_score = 0 OR v_away_score = 0) THEN
          is_winner := true;
        END IF;
    END CASE;
    
    -- Update bet status
    IF is_winner THEN
      UPDATE soccer_bets
      SET status = 'won', settled_at = now()
      WHERE id = bet_record.id;
      
      -- Credit winnings
      UPDATE user_profiles
      SET token_balance = token_balance + bet_record.potential_return
      WHERE id = bet_record.user_id;
      
      v_winning_bets := v_winning_bets + 1;
      v_total_payout := v_total_payout + bet_record.potential_return;
    ELSE
      UPDATE soccer_bets
      SET status = 'lost', settled_at = now()
      WHERE id = bet_record.id;
      
      v_losing_bets := v_losing_bets + 1;
    END IF;
    
    v_settled_count := v_settled_count + 1;
    
    -- Track analytics
    INSERT INTO user_analytics (user_id, event_type, metadata)
    VALUES (
      bet_record.user_id,
      'soccer_bet_settled',
      jsonb_build_object(
        'bet_id', bet_record.id,
        'result', CASE WHEN is_winner THEN 'won' ELSE 'lost' END,
        'payout', CASE WHEN is_winner THEN bet_record.potential_return ELSE 0 END
      )
    );
  END LOOP;
  
  RETURN QUERY SELECT v_settled_count, v_winning_bets, v_losing_bets, v_total_payout;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
