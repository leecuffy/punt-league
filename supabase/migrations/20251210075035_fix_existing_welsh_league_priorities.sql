/*
  # Fix Existing Welsh League Priorities

  1. Updates
    - Update specific Welsh league entries that have incorrect priorities
    - Set Wales Premier League to priority 36
    - Set Wales Championship North and South to priority 40
    - Ensure they are marked as popular

  2. Important Notes
    - These leagues were previously mixed with English leagues at wrong priority levels
    - This migration fixes the exact league names found in the database
*/

-- Fix Wales Championship North (currently at priority 3, should be 40)
UPDATE league_info
SET priority = 40, is_popular = true
WHERE name = 'Wales Championship North';

-- Fix Wales Championship South (currently at priority 18, should be 40)
UPDATE league_info
SET priority = 40, is_popular = true
WHERE name = 'Wales Championship South';

-- Fix Wales Premier League (currently at priority 17, should be 36)
UPDATE league_info
SET priority = 36, is_popular = true
WHERE name = 'Wales Premier League';

-- Also catch any other variations with LIKE patterns
UPDATE league_info
SET priority = 40, is_popular = true
WHERE (
  name ILIKE '%wales championship%' OR
  name ILIKE '%cymru north%' OR
  name ILIKE '%cymru south%'
)
AND priority NOT IN (40, 999);

UPDATE league_info
SET priority = 36, is_popular = true
WHERE (
  name ILIKE '%wales premier%' OR
  name ILIKE '%cymru premier%'
)
AND priority != 36;