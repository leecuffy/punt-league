/*
  # Update League Priorities and Add Indexes for Next Matches Feature

  1. Updates
    - Update league_info table with comprehensive priority mappings
    - English leagues: Priority 1-10
    - Scottish leagues: Priority 11-20
    - Top 5 European leagues: Priority 21-30
    - UEFA competitions: Priority 31-35
    - Other popular leagues: Priority 40-70
    - Default unmapped leagues: Priority 999

  2. Indexes
    - Add composite index on soccer_fixtures for efficient time + league priority sorting
    - Add index on league_info for priority lookups

  3. Important Notes
    - Lower priority number = higher importance
    - Enables dual sorting: by league hierarchy or by time with league tiebreaker
    - Supports filtering by region (England, Scotland, Top 5)
*/

-- Update existing popular leagues with proper priorities
UPDATE league_info SET priority = 1, is_popular = true WHERE league_id = '1' AND name = 'Premier League';
UPDATE league_info SET priority = 21, is_popular = true WHERE league_id = '2' AND name = 'La Liga';
UPDATE league_info SET priority = 23, is_popular = true WHERE league_id = '3' AND name = 'Serie A';
UPDATE league_info SET priority = 22, is_popular = true WHERE league_id = '4' AND name = 'Bundesliga';
UPDATE league_info SET priority = 24, is_popular = true WHERE league_id = '5' AND name = 'Ligue 1';
UPDATE league_info SET priority = 31, is_popular = true WHERE league_id = '7' AND name = 'Champions League';
UPDATE league_info SET priority = 32, is_popular = true WHERE league_id = '8' AND name = 'Europa League';

-- Insert/update comprehensive league mappings with proper priorities
-- English Leagues (Priority 1-10)
INSERT INTO league_info (league_id, name, country, priority, is_popular) VALUES
  ('8', 'Championship', 'England', 2, true),
  ('9', 'FA Cup', 'England', 3, true),
  ('10', 'EFL Cup', 'England', 4, true),
  ('11', 'League One', 'England', 5, true),
  ('12', 'League Two', 'England', 6, true),
  ('13', 'Community Shield', 'England', 7, true),
  ('14', 'National League', 'England', 8, true)
ON CONFLICT (league_id) DO UPDATE SET
  priority = EXCLUDED.priority,
  is_popular = EXCLUDED.is_popular,
  country = EXCLUDED.country;

-- Scottish Leagues (Priority 11-20)
INSERT INTO league_info (league_id, name, country, priority, is_popular) VALUES
  ('179', 'Scottish Premiership', 'Scotland', 11, true),
  ('180', 'Scottish Championship', 'Scotland', 12, true),
  ('181', 'Scottish Cup', 'Scotland', 13, true),
  ('182', 'Scottish League Cup', 'Scotland', 14, true),
  ('183', 'Scottish League One', 'Scotland', 15, true),
  ('184', 'Scottish League Two', 'Scotland', 16, true)
ON CONFLICT (league_id) DO UPDATE SET
  priority = EXCLUDED.priority,
  is_popular = EXCLUDED.is_popular,
  country = EXCLUDED.country;

-- Top 5 European Leagues (Priority 21-30)
INSERT INTO league_info (league_id, name, country, priority, is_popular) VALUES
  ('30', 'Copa del Rey', 'Spain', 25, true),
  ('35', 'DFB Pokal', 'Germany', 26, true),
  ('37', 'Coppa Italia', 'Italy', 27, true),
  ('34', 'Coupe de France', 'France', 28, true)
ON CONFLICT (league_id) DO UPDATE SET
  priority = EXCLUDED.priority,
  is_popular = EXCLUDED.is_popular,
  country = EXCLUDED.country;

-- UEFA Competitions (Priority 31-35)
INSERT INTO league_info (league_id, name, country, priority, is_popular) VALUES
  ('848', 'Conference League', 'Europe', 33, true)
ON CONFLICT (league_id) DO UPDATE SET
  priority = EXCLUDED.priority,
  is_popular = EXCLUDED.is_popular,
  country = EXCLUDED.country;

-- Other Popular Leagues (Priority 40-70)
INSERT INTO league_info (league_id, name, country, priority, is_popular) VALUES
  ('88', 'Eredivisie', 'Netherlands', 40, true),
  ('94', 'Primeira Liga', 'Portugal', 41, true),
  ('144', 'Belgian Pro League', 'Belgium', 42, true),
  ('203', 'Turkish Super Lig', 'Turkey', 43, true),
  ('384', 'Copa Libertadores', 'South America', 50, true),
  ('325', 'Brazilian Serie A', 'Brazil', 51, true),
  ('128', 'Argentine Primera', 'Argentina', 52, true),
  ('332', 'MLS', 'USA', 60, true),
  ('352', 'Liga MX', 'Mexico', 61, true),
  ('106', 'J-League', 'Japan', 65, true),
  ('955', 'Saudi Pro League', 'Saudi Arabia', 66, true)
ON CONFLICT (league_id) DO UPDATE SET
  priority = EXCLUDED.priority,
  is_popular = EXCLUDED.is_popular,
  country = EXCLUDED.country;

-- Add composite index for efficient sorting by start_time with league priority
CREATE INDEX IF NOT EXISTS idx_soccer_fixtures_time_league
  ON soccer_fixtures(start_time ASC, league_name);

-- Add index on league_info for fast priority lookups
CREATE INDEX IF NOT EXISTS idx_league_info_league_id
  ON league_info(league_id);

-- Create a view for fixtures with league priorities for easier querying
CREATE OR REPLACE VIEW soccer_fixtures_with_priority AS
SELECT
  sf.*,
  COALESCE(li.priority, 999) as league_priority,
  COALESCE(li.is_popular, false) as is_popular_league,
  li.country as league_country_full
FROM soccer_fixtures sf
LEFT JOIN league_info li ON sf.league_name = li.name;

-- Grant access to the view
GRANT SELECT ON soccer_fixtures_with_priority TO authenticated;