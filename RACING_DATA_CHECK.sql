-- Racing Data Diagnostic Queries
-- Run these in Supabase SQL Editor to check racing data integrity

-- 1. Check if we have any race_runners at all
SELECT
  COUNT(*) as total_runners,
  COUNT(DISTINCT race_id) as races_with_runners
FROM race_runners;

-- 2. Check races without runners
SELECT
  r.id,
  r.race_number,
  r.race_name,
  r.post_time,
  r.status,
  rm.meeting_date,
  rv.name as venue_name
FROM races r
JOIN race_meetings rm ON rm.id = r.meeting_id
JOIN racing_venues rv ON rv.id = rm.venue_id
LEFT JOIN race_runners rr ON rr.race_id = r.id
WHERE rr.id IS NULL
  AND r.status = 'upcoming'
  AND r.post_time > NOW()
ORDER BY r.post_time
LIMIT 10;

-- 3. Check today's races with runner counts
SELECT
  r.id,
  r.race_number,
  rv.name as venue_name,
  r.post_time,
  r.status,
  COUNT(rr.id) as runner_count
FROM races r
JOIN race_meetings rm ON rm.id = r.meeting_id
JOIN racing_venues rv ON rv.id = rm.venue_id
LEFT JOIN race_runners rr ON rr.race_id = r.id
WHERE rm.meeting_date = CURRENT_DATE
GROUP BY r.id, r.race_number, rv.name, r.post_time, r.status
ORDER BY r.post_time;

-- 4. Check race_runners table structure
SELECT
  column_name,
  data_type,
  is_nullable
FROM information_schema.columns
WHERE table_name = 'race_runners'
ORDER BY ordinal_position;

-- 5. Sample of race_runners data (if any exists)
SELECT
  rr.*,
  r.race_number,
  rv.name as venue_name
FROM race_runners rr
JOIN races r ON r.id = rr.race_id
JOIN race_meetings rm ON rm.id = r.meeting_id
JOIN racing_venues rv ON rv.id = rm.venue_id
LIMIT 5;

-- 6. Check foreign key constraints on race_bets
SELECT
  tc.constraint_name,
  tc.table_name,
  kcu.column_name,
  ccu.table_name AS foreign_table_name,
  ccu.column_name AS foreign_column_name
FROM information_schema.table_constraints AS tc
JOIN information_schema.key_column_usage AS kcu
  ON tc.constraint_name = kcu.constraint_name
  AND tc.table_schema = kcu.table_schema
JOIN information_schema.constraint_column_usage AS ccu
  ON ccu.constraint_name = tc.constraint_name
  AND ccu.table_schema = tc.table_schema
WHERE tc.constraint_type = 'FOREIGN KEY'
  AND tc.table_name = 'race_bets';
