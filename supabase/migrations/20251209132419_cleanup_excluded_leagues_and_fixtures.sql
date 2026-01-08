/*
  # Cleanup Excluded Leagues and Fixtures

  1. Data Cleanup
    - Delete fixtures from lower tier English leagues (National League North/South and below)
    - Delete fixtures from leagues with priority > 40 or priority = 999
    - Update league_info to mark lower tier leagues as excluded
    - Remove sync queue entries for deleted fixtures

  2. League Priority Updates
    - Set correct priorities for Welsh leagues (36-39)
    - Mark lower tier leagues as excluded (priority 999)

  3. Affected Tables
    - soccer_fixtures: Remove fixtures from excluded leagues
    - soccer_sync_queue: Remove queue entries for deleted fixtures
    - league_info: Update priorities
    - soccer_excluded_leagues: Add newly identified excluded leagues
*/

DO $$
DECLARE
  deleted_fixtures_count INTEGER := 0;
  excluded_leagues_count INTEGER := 0;
BEGIN
  DELETE FROM soccer_sync_queue
  WHERE fixture_id IN (
    SELECT id FROM soccer_fixtures
    WHERE LOWER(league_name) LIKE '%national league north%'
       OR LOWER(league_name) LIKE '%national league south%'
       OR LOWER(league_name) LIKE '%isthmian%'
       OR LOWER(league_name) LIKE '%northern premier%'
       OR LOWER(league_name) LIKE '%southern premier%'
       OR LOWER(league_name) LIKE '%southern league%'
       OR LOWER(league_name) LIKE '%southern central%'
       OR LOWER(league_name) LIKE '%southern south%'
       OR LOWER(league_name) LIKE '%evo-stik%'
       OR LOWER(league_name) LIKE '%pitching in%'
       OR LOWER(league_name) LIKE '%vanarama south%'
       OR LOWER(league_name) LIKE '%vanarama north%'
       OR LOWER(league_name) LIKE '%combined counties%'
       OR LOWER(league_name) LIKE '%midland league%'
       OR LOWER(league_name) LIKE '%eastern counties%'
       OR LOWER(league_name) LIKE '%united counties%'
       OR LOWER(league_name) LIKE '%hellenic league%'
       OR LOWER(league_name) LIKE '%wessex league%'
       OR LOWER(league_name) LIKE '%western league%'
       OR LOWER(league_name) LIKE '%spartan south%'
       OR LOWER(league_name) LIKE '%north west counties%'
       OR LOWER(league_name) LIKE '%highland league%'
       OR LOWER(league_name) LIKE '%lowland league%'
  );

  DELETE FROM soccer_fixtures
  WHERE LOWER(league_name) LIKE '%national league north%'
     OR LOWER(league_name) LIKE '%national league south%'
     OR LOWER(league_name) LIKE '%isthmian%'
     OR LOWER(league_name) LIKE '%northern premier%'
     OR LOWER(league_name) LIKE '%southern premier%'
     OR LOWER(league_name) LIKE '%southern league%'
     OR LOWER(league_name) LIKE '%southern central%'
     OR LOWER(league_name) LIKE '%southern south%'
     OR LOWER(league_name) LIKE '%evo-stik%'
     OR LOWER(league_name) LIKE '%pitching in%'
     OR LOWER(league_name) LIKE '%vanarama south%'
     OR LOWER(league_name) LIKE '%vanarama north%'
     OR LOWER(league_name) LIKE '%combined counties%'
     OR LOWER(league_name) LIKE '%midland league%'
     OR LOWER(league_name) LIKE '%eastern counties%'
     OR LOWER(league_name) LIKE '%united counties%'
     OR LOWER(league_name) LIKE '%hellenic league%'
     OR LOWER(league_name) LIKE '%wessex league%'
     OR LOWER(league_name) LIKE '%western league%'
     OR LOWER(league_name) LIKE '%spartan south%'
     OR LOWER(league_name) LIKE '%north west counties%'
     OR LOWER(league_name) LIKE '%highland league%'
     OR LOWER(league_name) LIKE '%lowland league%';
  
  GET DIAGNOSTICS deleted_fixtures_count = ROW_COUNT;
  RAISE NOTICE 'Deleted % fixtures from lower tier leagues', deleted_fixtures_count;

  UPDATE league_info
  SET priority = 999, is_popular = false
  WHERE LOWER(name) LIKE '%national league north%'
     OR LOWER(name) LIKE '%national league south%'
     OR LOWER(name) LIKE '%isthmian%'
     OR LOWER(name) LIKE '%northern premier%'
     OR LOWER(name) LIKE '%southern premier%'
     OR LOWER(name) LIKE '%southern league%'
     OR LOWER(name) LIKE '%evo-stik%'
     OR LOWER(name) LIKE '%pitching in%'
     OR LOWER(name) LIKE '%vanarama south%'
     OR LOWER(name) LIKE '%vanarama north%'
     OR LOWER(name) LIKE '%highland league%'
     OR LOWER(name) LIKE '%lowland league%';

  GET DIAGNOSTICS excluded_leagues_count = ROW_COUNT;
  RAISE NOTICE 'Marked % leagues as excluded (priority 999)', excluded_leagues_count;

  UPDATE league_info
  SET priority = 36, is_popular = true
  WHERE (LOWER(name) LIKE '%welsh premier%' OR LOWER(name) LIKE '%cymru premier%' OR LOWER(name) LIKE '%jd cymru premier%')
    AND priority != 36;

  UPDATE league_info
  SET priority = 37, is_popular = true
  WHERE (LOWER(name) LIKE '%cymru north%' OR LOWER(name) LIKE '%cymru south%' OR LOWER(name) LIKE '%welsh championship%')
    AND priority != 37;

  UPDATE league_info
  SET priority = 38, is_popular = true
  WHERE (LOWER(name) LIKE '%welsh cup%' OR LOWER(name) LIKE '%faw cup%')
    AND priority != 38;

  UPDATE league_info
  SET priority = 2, is_popular = true
  WHERE LOWER(name) LIKE '%champions league%'
    AND priority != 2;

  UPDATE league_info
  SET priority = 32, is_popular = true
  WHERE LOWER(name) LIKE '%europa league%'
    AND LOWER(name) NOT LIKE '%conference%'
    AND priority != 32;

  UPDATE league_info
  SET priority = 33, is_popular = true
  WHERE (LOWER(name) LIKE '%conference league%' OR LOWER(name) LIKE '%europa conference%')
    AND priority != 33;

  DELETE FROM soccer_sync_queue
  WHERE fixture_id IN (
    SELECT sf.id FROM soccer_fixtures sf
    JOIN league_info li ON li.name = sf.league_name
    WHERE li.priority = 999 OR li.priority > 50
  );

  DELETE FROM soccer_fixtures
  WHERE id IN (
    SELECT sf.id FROM soccer_fixtures sf
    JOIN league_info li ON li.name = sf.league_name
    WHERE li.priority = 999 OR li.priority > 50
  );
END $$;

INSERT INTO soccer_excluded_leagues (league_id, league_name, reason)
SELECT DISTINCT league_id::bigint, name, 'low_tier'
FROM league_info
WHERE priority = 999
ON CONFLICT (league_id) DO NOTHING;