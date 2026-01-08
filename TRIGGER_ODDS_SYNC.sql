/*
  Manual Trigger for Odds Sync

  Use this SQL command to manually trigger the odds queue processor.
  This will process all pending fixtures, starting with the highest priority
  (Premier League, Champions League, etc.) first.

  After the priority fix, this will ensure top-tier matches get odds first.
*/

-- Trigger odds queue processor immediately
SELECT trigger_odds_queue_processor();

-- OR check which fixtures are in the queue and their priorities
SELECT
  sq.fixture_id,
  sq.priority,
  sq.status,
  sq.created_at,
  sq.retry_count,
  sf.league_name,
  ht.name as home_team,
  at.name as away_team,
  sf.start_time
FROM soccer_sync_queue sq
JOIN soccer_fixtures sf ON sq.fixture_id = sf.id
LEFT JOIN soccer_teams ht ON sf.home_team_id = ht.id
LEFT JOIN soccer_teams at ON sf.away_team_id = at.id
WHERE sq.status IN ('pending', 'processing')
ORDER BY sq.priority ASC, sq.created_at ASC  -- Lower priority number = processed first
LIMIT 50;

-- Check today's fixtures and their odds status
SELECT
  sf.id,
  sf.league_name,
  ht.name as home_team,
  at.name as away_team,
  sf.start_time,
  sf.status,
  sf.odds_fetched_at,
  sf.odds_fetch_attempts,
  COUNT(DISTINCT so.id) as odds_count
FROM soccer_fixtures sf
LEFT JOIN soccer_teams ht ON sf.home_team_id = ht.id
LEFT JOIN soccer_teams at ON sf.away_team_id = at.id
LEFT JOIN soccer_odds so ON sf.id = so.fixture_id
WHERE DATE(sf.start_time) = CURRENT_DATE
  AND sf.status = 'upcoming'
GROUP BY sf.id, sf.league_name, ht.name, at.name, sf.start_time, sf.status, sf.odds_fetched_at, sf.odds_fetch_attempts
ORDER BY sf.start_time;
