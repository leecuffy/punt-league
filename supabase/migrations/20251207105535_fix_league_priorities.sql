/*
  # Fix League Priorities to Match UI Filters

  1. Changes
    - Realign league priorities to match UI filter ranges:
      - England leagues: priorities 1-10
      - Scotland leagues: priorities 11-20
      - Top 5 European leagues: priorities 21-30
      - UEFA competitions: priorities 31-39

  2. Priority Mapping
    - Premier League: 1 (was 1, no change)
    - Championship: 2 (was 9)
    - League One: 3 (new)
    - League Two: 4 (new)
    - Scottish Premiership: 11 (was 8)
    - Scottish Championship: 12 (new)
    - La Liga: 21 (was 3)
    - Bundesliga: 22 (was 2)
    - Serie A: 23 (was 4)
    - Ligue 1: 24 (was 5)
    - Eredivisie: 25 (was 6)
    - Primeira Liga: 26 (was 7)
    - Segunda Division: 27 (new)
    - 2. Bundesliga: 28 (new)
    - Serie B: 29 (new)
    - Ligue 2: 30 (new)
    - Champions League: 31 (was 31, no change)
    - Europa League: 32 (was 32, no change)
    - Conference League: 33 (was 33, no change)

  3. Notes
    - This fixes the issue where clicking England/Scotland/Top 5 filters showed no matches
    - All existing league priorities are updated to match the expected ranges
*/

-- Update England leagues (1-10)
UPDATE league_info SET priority = 1 WHERE name ILIKE '%Premier League%' AND name ILIKE '%English%';
UPDATE league_info SET priority = 1 WHERE name = 'Premier League' AND country IN ('gb', 'england');
UPDATE league_info SET priority = 2 WHERE name ILIKE '%Championship%' AND (name ILIKE '%EFL%' OR country IN ('gb', 'england'));
UPDATE league_info SET priority = 3 WHERE name ILIKE '%League One%' AND (name ILIKE '%EFL%' OR country IN ('gb', 'england'));
UPDATE league_info SET priority = 4 WHERE name ILIKE '%League Two%' AND (name ILIKE '%EFL%' OR country IN ('gb', 'england'));
UPDATE league_info SET priority = 5 WHERE name ILIKE '%National League%' AND country IN ('gb', 'england');

-- Update Scotland leagues (11-20)
UPDATE league_info SET priority = 11 WHERE name ILIKE '%Scottish Premiership%' OR name ILIKE '%Scotland Premiership%';
UPDATE league_info SET priority = 12 WHERE name ILIKE '%Scottish Championship%';
UPDATE league_info SET priority = 13 WHERE name ILIKE '%Scottish League One%';
UPDATE league_info SET priority = 14 WHERE name ILIKE '%Scottish League Two%';

-- Update Top 5 European leagues (21-30)
UPDATE league_info SET priority = 21 WHERE name ILIKE '%La Liga%' OR (name ILIKE '%Primera Division%' AND country IN ('es', 'spain'));
UPDATE league_info SET priority = 22 WHERE name ILIKE '%Bundesliga%' AND NOT name ILIKE '%2.%' AND country IN ('de', 'germany');
UPDATE league_info SET priority = 23 WHERE name ILIKE '%Serie A%' AND NOT name ILIKE '%B%' AND country IN ('it', 'italy');
UPDATE league_info SET priority = 24 WHERE name ILIKE '%Ligue 1%' AND NOT name ILIKE '%2%' AND country IN ('fr', 'france');
UPDATE league_info SET priority = 25 WHERE name ILIKE '%Eredivisie%' AND country IN ('nl', 'netherlands');
UPDATE league_info SET priority = 26 WHERE (name ILIKE '%Primeira Liga%' OR name ILIKE '%Portugal Liga%') AND country IN ('pt', 'portugal');
UPDATE league_info SET priority = 27 WHERE name ILIKE '%Segunda Division%' OR name ILIKE '%Segunda División%';
UPDATE league_info SET priority = 28 WHERE name ILIKE '%2. Bundesliga%';
UPDATE league_info SET priority = 29 WHERE name ILIKE '%Serie B%' AND country IN ('it', 'italy');
UPDATE league_info SET priority = 30 WHERE name ILIKE '%Ligue 2%' AND country IN ('fr', 'france');

-- Update UEFA competitions (31-39) - these should already be correct, but ensuring consistency
UPDATE league_info SET priority = 31 WHERE name ILIKE '%Champions League%';
UPDATE league_info SET priority = 32 WHERE name ILIKE '%Europa League%' AND NOT name ILIKE '%Conference%';
UPDATE league_info SET priority = 33 WHERE name ILIKE '%Conference League%' OR name ILIKE '%Europa Conference%';

-- Log the changes
DO $$
DECLARE
  england_count INTEGER;
  scotland_count INTEGER;
  top5_count INTEGER;
  uefa_count INTEGER;
BEGIN
  SELECT COUNT(*) INTO england_count FROM league_info WHERE priority >= 1 AND priority <= 10;
  SELECT COUNT(*) INTO scotland_count FROM league_info WHERE priority >= 11 AND priority <= 20;
  SELECT COUNT(*) INTO top5_count FROM league_info WHERE priority >= 21 AND priority <= 30;
  SELECT COUNT(*) INTO uefa_count FROM league_info WHERE priority >= 31 AND priority <= 39;

  RAISE NOTICE 'League priority update complete:';
  RAISE NOTICE '  England leagues (1-10): % leagues', england_count;
  RAISE NOTICE '  Scotland leagues (11-20): % leagues', scotland_count;
  RAISE NOTICE '  Top 5 European leagues (21-30): % leagues', top5_count;
  RAISE NOTICE '  UEFA competitions (31-39): % leagues', uefa_count;
END $$;
