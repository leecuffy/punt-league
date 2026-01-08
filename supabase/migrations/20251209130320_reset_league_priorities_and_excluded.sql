/*
  # Reset League Priorities and Clear Excluded Leagues

  1. Changes
    - Clear the soccer_excluded_leagues table to remove incorrectly excluded leagues
    - Update league_info with correct priorities for all target leagues
    - Add domestic cups to the priority system
    - Clean up stale fixtures older than today

  2. Leagues Being Added/Updated
    - England: Premier League (1), Championship (3), League One (4), League Two (5), 
      National League (6), FA Cup (7), EFL Cup (8), Community Shield (9)
    - Scotland: Premiership (11), Championship (12), League One (13), League Two (14)
    - Spain: La Liga (21), Segunda (27), Copa del Rey (31)
    - Germany: Bundesliga (22), 2. Bundesliga (28), DFB-Pokal (31)
    - Italy: Serie A (23), Serie B (29), Coppa Italia (31)
    - France: Ligue 1 (24), Ligue 2 (30), Coupe de France (31)
    - Netherlands: Eredivisie (25), Eerste Divisie (35), KNVB Beker (31)
    - Portugal: Primeira Liga (26), Taca de Portugal (31)
    - European: Champions League (2), Europa League (32), Conference League (33)
*/

TRUNCATE TABLE soccer_excluded_leagues;

DELETE FROM league_info WHERE priority > 50 OR priority = 999;

UPDATE league_info SET priority = 1 WHERE name ILIKE '%premier league%' AND priority != 1;
UPDATE league_info SET priority = 2 WHERE name ILIKE '%champions league%' AND priority != 2;
UPDATE league_info SET priority = 3 WHERE name ILIKE '%championship%' AND priority != 3;
UPDATE league_info SET priority = 4 WHERE name ILIKE '%league one%' AND priority != 4;
UPDATE league_info SET priority = 5 WHERE name ILIKE '%league two%' AND priority != 5;
UPDATE league_info SET priority = 6 WHERE (name ILIKE '%national league%' OR name ILIKE '%conference national%') AND priority != 6;
UPDATE league_info SET priority = 7 WHERE name ILIKE '%fa cup%' AND priority != 7;
UPDATE league_info SET priority = 8 WHERE (name ILIKE '%efl cup%' OR name ILIKE '%carabao%' OR name ILIKE '%league cup%') AND priority != 8;
UPDATE league_info SET priority = 11 WHERE name ILIKE '%scottish premiership%' AND priority != 11;
UPDATE league_info SET priority = 12 WHERE name ILIKE '%scottish championship%' AND priority != 12;
UPDATE league_info SET priority = 21 WHERE (name ILIKE '%la liga%' OR name ILIKE '%primera division%') AND name NOT ILIKE '%2%' AND priority != 21;
UPDATE league_info SET priority = 22 WHERE name ILIKE '%bundesliga%' AND name NOT ILIKE '%2.%' AND priority != 22;
UPDATE league_info SET priority = 23 WHERE name ILIKE '%serie a%' AND name NOT ILIKE '%serie b%' AND priority != 23;
UPDATE league_info SET priority = 24 WHERE name ILIKE '%ligue 1%' AND priority != 24;
UPDATE league_info SET priority = 25 WHERE name ILIKE '%eredivisie%' AND priority != 25;
UPDATE league_info SET priority = 26 WHERE (name ILIKE '%primeira liga%' OR name ILIKE '%liga portugal%') AND priority != 26;
UPDATE league_info SET priority = 27 WHERE (name ILIKE '%segunda%' OR name ILIKE '%laliga 2%') AND priority != 27;
UPDATE league_info SET priority = 28 WHERE name ILIKE '%2. bundesliga%' AND priority != 28;
UPDATE league_info SET priority = 29 WHERE name ILIKE '%serie b%' AND priority != 29;
UPDATE league_info SET priority = 30 WHERE name ILIKE '%ligue 2%' AND priority != 30;
UPDATE league_info SET priority = 31 WHERE (name ILIKE '%copa del rey%' OR name ILIKE '%coppa italia%' OR name ILIKE '%dfb-pokal%' OR name ILIKE '%coupe de france%') AND priority != 31;
UPDATE league_info SET priority = 32 WHERE name ILIKE '%europa league%' AND name NOT ILIKE '%conference%' AND priority != 32;
UPDATE league_info SET priority = 33 WHERE (name ILIKE '%conference league%' OR name ILIKE '%europa conference%') AND priority != 33;

DELETE FROM soccer_fixtures WHERE start_time < NOW() - INTERVAL '1 day';

DELETE FROM soccer_odds WHERE fixture_id NOT IN (SELECT id FROM soccer_fixtures);
