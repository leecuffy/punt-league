/*
  # Security Fix Part 3: Remove Duplicate Indexes

  1. Changes
    - Drop duplicate indexes on soccer_fixtures and soccer_odds
    - Keep the most appropriately named index
    
  2. Purpose
    - Eliminate redundant indexes
    - Reduce storage and maintenance overhead
*/

-- Drop duplicate indexes, keeping the better named ones
DROP INDEX IF EXISTS idx_soccer_fixtures_league_name;
DROP INDEX IF EXISTS idx_soccer_odds_fixture_id_only;
