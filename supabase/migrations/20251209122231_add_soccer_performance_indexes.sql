/*
  # Add Soccer Performance Indexes

  ## Summary
  Adds database indexes to optimize soccer fixture queries and improve overall performance
  for league filtering, priority sorting, and fixture display operations.

  ## Indexes Created

  ### league_info Table
  1. `idx_league_info_priority` - Index on priority for quick league lookups by priority

  ### soccer_fixtures Table
  1. `idx_soccer_fixtures_sync_priority_time` - Composite index on (sync_priority, start_time)
     for efficient sorted queries
  2. `idx_soccer_fixtures_status_time` - Composite index on (status, start_time) for filtering
     upcoming/completed fixtures

  ### soccer_odds Table
  1. `idx_soccer_odds_fixture_market` - Composite index on (fixture_id, market_type) for fast
     odds lookups by fixture and market type

  ## Performance Benefits
  - Faster league filtering by priority in frontend
  - Improved fixture list sorting by priority and time
  - Optimized odds lookups for betting operations
  - Better query performance for upcoming matches display

  ## Important Notes
  - All indexes use IF NOT EXISTS to prevent errors on re-run
  - Indexes are designed for read-heavy workloads (display, filtering, sorting)
  - Minimal impact on write performance due to low write frequency
*/

-- Index on league_info.priority for quick priority-based lookups
CREATE INDEX IF NOT EXISTS idx_league_info_priority
  ON league_info(priority);

-- Composite index on soccer_fixtures for efficient league filtering and time sorting
CREATE INDEX IF NOT EXISTS idx_soccer_fixtures_sync_priority_time
  ON soccer_fixtures(sync_priority, start_time)
  WHERE status = 'upcoming';

-- Index on soccer_fixtures for status-based filtering with time sorting
CREATE INDEX IF NOT EXISTS idx_soccer_fixtures_status_time
  ON soccer_fixtures(status, start_time);

-- Composite index on soccer_odds for fast fixture + market lookups
CREATE INDEX IF NOT EXISTS idx_soccer_odds_fixture_market
  ON soccer_odds(fixture_id, market_type);

-- Index on soccer_odds for quick fixture_id lookups (checking if odds exist)
CREATE INDEX IF NOT EXISTS idx_soccer_odds_fixture_id_only
  ON soccer_odds(fixture_id);

-- Partial index for fixtures awaiting odds (performance optimization)
CREATE INDEX IF NOT EXISTS idx_soccer_fixtures_awaiting_odds
  ON soccer_fixtures(id, start_time)
  WHERE odds_fetched_at IS NULL AND status = 'upcoming';
