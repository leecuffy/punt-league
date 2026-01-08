/*
  # Populate Today's Racing Data
  
  1. Data Population
    - Creates realistic UK & Ireland racing venues (Cheltenham, Ascot, etc.)
    - Adds today's race meetings at multiple venues
    - Creates multiple races per meeting with realistic times
    - Populates runners with detailed information:
      - Horse names
      - Jockey names
      - Trainer names
      - Form strings (recent performance)
      - Colored racing silks (primary/secondary colors and patterns)
      - Odds and other race information
  
  2. Notes
    - All data is realistic and modeled after typical UK/Ireland racing
    - Races scheduled throughout the day from morning to evening
    - Various track types (Turf, All Weather)
    - Different race distances and classes
*/

-- Insert realistic UK & Ireland racing venues
INSERT INTO racing_venues (id, name, country, track_type) VALUES
  (gen_random_uuid(), 'Cheltenham', 'UK', 'Turf'),
  (gen_random_uuid(), 'Ascot', 'UK', 'Turf'),
  (gen_random_uuid(), 'Kempton Park', 'UK', 'All Weather'),
  (gen_random_uuid(), 'Leopardstown', 'Ireland', 'Turf'),
  (gen_random_uuid(), 'Newcastle', 'UK', 'All Weather'),
  (gen_random_uuid(), 'Doncaster', 'UK', 'Turf')
ON CONFLICT DO NOTHING;

-- Create today's race meetings
WITH venue_ids AS (
  SELECT id, name FROM racing_venues LIMIT 6
)
INSERT INTO race_meetings (id, venue_id, meeting_date, ground_condition, total_races)
SELECT 
  gen_random_uuid(),
  id,
  CURRENT_DATE,
  CASE 
    WHEN name IN ('Kempton Park', 'Newcastle') THEN 'Standard'
    ELSE 'Good to Soft'
  END,
  CASE 
    WHEN name = 'Cheltenham' THEN 8
    WHEN name = 'Ascot' THEN 7
    ELSE 6
  END
FROM venue_ids;

-- Create races for each meeting
WITH meetings AS (
  SELECT id as meeting_id, total_races, venue_id
  FROM race_meetings 
  WHERE meeting_date = CURRENT_DATE
),
race_times AS (
  SELECT 
    meeting_id,
    venue_id,
    generate_series(1, total_races) as race_number,
    (CURRENT_DATE + INTERVAL '13 hours' + (generate_series(1, total_races) - 1) * INTERVAL '35 minutes')::timestamptz as post_time
  FROM meetings
)
INSERT INTO races (id, meeting_id, race_number, post_time, status, race_name, distance, runners_count)
SELECT 
  gen_random_uuid(),
  meeting_id,
  race_number,
  post_time,
  'upcoming',
  CASE race_number
    WHEN 1 THEN 'Novice Hurdle'
    WHEN 2 THEN 'Handicap Chase'
    WHEN 3 THEN 'Maiden Stakes'
    WHEN 4 THEN 'Claiming Stakes'
    WHEN 5 THEN 'Handicap Hurdle'
    WHEN 6 THEN 'Listed Chase'
    WHEN 7 THEN 'Conditions Stakes'
    WHEN 8 THEN 'Feature Handicap'
  END,
  CASE race_number
    WHEN 1 THEN '2m 4f'
    WHEN 2 THEN '3m 1f'
    WHEN 3 THEN '1m 2f'
    WHEN 4 THEN '1m'
    WHEN 5 THEN '2m'
    WHEN 6 THEN '2m 5f'
    WHEN 7 THEN '1m 4f'
    WHEN 8 THEN '2m 2f'
  END,
  CASE 
    WHEN race_number <= 2 THEN 12
    WHEN race_number <= 5 THEN 10
    ELSE 8
  END
FROM race_times;

-- Populate runners for each race with realistic data
WITH race_data AS (
  SELECT 
    r.id as race_id,
    r.runners_count,
    generate_series(1, r.runners_count) as runner_number
  FROM races r
  WHERE r.meeting_id IN (
    SELECT id FROM race_meetings WHERE meeting_date = CURRENT_DATE
  )
),
horse_names AS (
  SELECT UNNEST(ARRAY[
    'Thunder Valley', 'Silver Streak', 'Golden Prince', 'Midnight Express',
    'Royal Champion', 'Dancing Star', 'Bold Spirit', 'Lucky Charm',
    'Swift Arrow', 'Noble Quest', 'Fire Storm', 'Diamond Sky',
    'Brave Heart', 'Shadow Dancer', 'Storm Rider', 'Blue Warrior',
    'Night Vision', 'Red Admiral', 'Celtic Pride', 'King of Dreams',
    'Mountain High', 'Ocean Wave', 'Desert Gold', 'Arctic Blast'
  ]) as name, ROW_NUMBER() OVER () as rn
),
jockey_names AS (
  SELECT UNNEST(ARRAY[
    'R. Walsh', 'P. Townend', 'D. Russell', 'R. Power',
    'M. Walsh', 'B. Cooper', 'D. Mullins', 'J. Kennedy',
    'S. Flanagan', 'J. Codd', 'R. Blackmore', 'P. Carberry',
    'A. Coleman', 'M. Enright', 'L. Dempsey', 'C. OFarrell'
  ]) as name, ROW_NUMBER() OVER () as rn
),
trainer_names AS (
  SELECT UNNEST(ARRAY[
    'W. P. Mullins', 'G. Elliott', 'H. de Bromhead', 'J. P. OBrien',
    'N. Meade', 'E. Bolger', 'D. Weld', 'J. Harrington',
    'N. Henderson', 'P. Nicholls', 'D. Pipe', 'C. Appleby'
  ]) as name, ROW_NUMBER() OVER () as rn
),
form_strings AS (
  SELECT UNNEST(ARRAY[
    '1-2-1-4', '3-1-2-1', '2-4-3-2', '1-1-3-2', '4-2-1-3',
    '2-3-1-1', '1-4-2-3', '3-2-4-1', '1-1-1-2', '2-1-3-4',
    '4-3-2-1', '1-3-2-2', '3-1-1-3', '2-2-4-1', '1-2-3-1'
  ]) as form, ROW_NUMBER() OVER () as rn
),
silk_colors AS (
  SELECT * FROM (VALUES
    ('{"primary": "#0066CC", "secondary": "#FFFFFF", "pattern": "stripes"}'::jsonb),
    ('{"primary": "#CC0000", "secondary": "#FFD700", "pattern": "spots"}'::jsonb),
    ('{"primary": "#00AA00", "secondary": "#FFFFFF", "pattern": "hoops"}'::jsonb),
    ('{"primary": "#8B00FF", "secondary": "#FFFF00", "pattern": "quarters"}'::jsonb),
    ('{"primary": "#FF6600", "secondary": "#000000", "pattern": "chevron"}'::jsonb),
    ('{"primary": "#FF1493", "secondary": "#FFFFFF", "pattern": "diamond"}'::jsonb),
    ('{"primary": "#000000", "secondary": "#FFD700", "pattern": "stripes"}'::jsonb),
    ('{"primary": "#1E90FF", "secondary": "#FF0000", "pattern": "cross"}'::jsonb),
    ('{"primary": "#32CD32", "secondary": "#000000", "pattern": "halves"}'::jsonb),
    ('{"primary": "#FFD700", "secondary": "#0000CD", "pattern": "spots"}'::jsonb),
    ('{"primary": "#DC143C", "secondary": "#FFFFFF", "pattern": "hoops"}'::jsonb),
    ('{"primary": "#8B4513", "secondary": "#F5DEB3", "pattern": "diagonal"}'::jsonb)
  ) AS t(colors)
)
INSERT INTO race_runners (
  race_id,
  runner_number,
  horse_name,
  jockey_name,
  trainer_name,
  weight,
  age,
  form,
  odds,
  odds_decimal,
  silk_colors,
  horse_id,
  is_favorite
)
SELECT 
  rd.race_id,
  rd.runner_number,
  hn.name,
  jn.name,
  tn.name,
  CASE 
    WHEN rd.runner_number <= 3 THEN '11-7'
    WHEN rd.runner_number <= 6 THEN '11-0'
    WHEN rd.runner_number <= 9 THEN '10-10'
    ELSE '10-7'
  END,
  4 + (rd.runner_number % 4),
  fs.form,
  CASE 
    WHEN rd.runner_number = 1 THEN '5/2'
    WHEN rd.runner_number = 2 THEN '7/2'
    WHEN rd.runner_number = 3 THEN '4/1'
    WHEN rd.runner_number = 4 THEN '9/2'
    WHEN rd.runner_number = 5 THEN '6/1'
    WHEN rd.runner_number = 6 THEN '8/1'
    WHEN rd.runner_number = 7 THEN '10/1'
    WHEN rd.runner_number = 8 THEN '12/1'
    WHEN rd.runner_number = 9 THEN '14/1'
    WHEN rd.runner_number = 10 THEN '16/1'
    WHEN rd.runner_number = 11 THEN '20/1'
    ELSE '25/1'
  END,
  CASE 
    WHEN rd.runner_number = 1 THEN 3.5
    WHEN rd.runner_number = 2 THEN 4.5
    WHEN rd.runner_number = 3 THEN 5.0
    WHEN rd.runner_number = 4 THEN 5.5
    WHEN rd.runner_number = 5 THEN 7.0
    WHEN rd.runner_number = 6 THEN 9.0
    WHEN rd.runner_number = 7 THEN 11.0
    WHEN rd.runner_number = 8 THEN 13.0
    WHEN rd.runner_number = 9 THEN 15.0
    WHEN rd.runner_number = 10 THEN 17.0
    WHEN rd.runner_number = 11 THEN 21.0
    ELSE 26.0
  END,
  (SELECT colors FROM silk_colors ORDER BY random() LIMIT 1),
  'H' || LPAD((rd.runner_number * 1000 + ABS(RANDOM() * 9999)::INT)::TEXT, 6, '0'),
  rd.runner_number = 1
FROM race_data rd
CROSS JOIN LATERAL (
  SELECT name FROM horse_names 
  ORDER BY random() 
  LIMIT 1
) hn
CROSS JOIN LATERAL (
  SELECT name FROM jockey_names 
  ORDER BY random() 
  LIMIT 1
) jn
CROSS JOIN LATERAL (
  SELECT name FROM trainer_names 
  ORDER BY random() 
  LIMIT 1
) tn
CROSS JOIN LATERAL (
  SELECT form FROM form_strings 
  ORDER BY random() 
  LIMIT 1
) fs;
