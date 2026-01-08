# BetsAPI Integration - Quick SQL Commands

This is a quick reference for common SQL commands you'll need when managing your BetsAPI integration.

---

## Initial Setup

### 1. Clear All Test Data
```sql
SELECT cleanup_soccer_test_data();
```

**Expected Output**:
```json
{
  "success": true,
  "bets_deleted": 0,
  "odds_deleted": 0,
  "fixtures_deleted": 0,
  "teams_deleted": 0,
  "message": "All soccer test data has been cleared. Ready for fresh sync from BetsAPI."
}
```

---

## Monitoring & Verification

### 2. Check Sync Status
```sql
SELECT get_last_sync_info();
```

**Output**:
```json
{
  "last_sync": "2025-12-07T12:30:00Z",
  "total_fixtures": 150,
  "today_fixtures": 25,
  "next_5_days_fixtures": 150,
  "minutes_since_sync": 5
}
```

### 3. Count All Upcoming Fixtures
```sql
SELECT COUNT(*) as total_fixtures
FROM soccer_fixtures
WHERE status = 'upcoming';
```

### 4. Count Today's Fixtures
```sql
SELECT COUNT(*) as today_fixtures
FROM soccer_fixtures
WHERE status = 'upcoming'
  AND DATE(start_time) = CURRENT_DATE;
```

### 5. View Today's Matches
```sql
SELECT
  sf.id,
  sf.league_name,
  ht.name as home_team,
  at.name as away_team,
  sf.start_time
FROM soccer_fixtures sf
JOIN soccer_teams ht ON sf.home_team_id = ht.id
JOIN soccer_teams at ON sf.away_team_id = at.id
WHERE sf.status = 'upcoming'
  AND DATE(sf.start_time) = CURRENT_DATE
ORDER BY sf.start_time;
```

### 6. View Next 5 Days Fixtures by League
```sql
SELECT
  sf.league_name,
  COUNT(*) as match_count,
  MIN(sf.start_time) as first_match,
  MAX(sf.start_time) as last_match
FROM soccer_fixtures sf
WHERE sf.status = 'upcoming'
  AND sf.start_time BETWEEN NOW() AND NOW() + INTERVAL '5 days'
GROUP BY sf.league_name
ORDER BY match_count DESC;
```

### 7. Check Odds Coverage
```sql
SELECT
  COUNT(DISTINCT sf.id) as fixtures_with_odds,
  (SELECT COUNT(*) FROM soccer_fixtures WHERE status = 'upcoming') as total_fixtures
FROM soccer_fixtures sf
INNER JOIN soccer_odds so ON sf.id = so.fixture_id
WHERE sf.status = 'upcoming';
```

### 8. View Sample Fixture with All Details
```sql
SELECT
  sf.id,
  sf.league_name,
  ht.name as home_team,
  at.name as away_team,
  sf.start_time,
  sf.status,
  sf.last_updated,
  json_agg(
    json_build_object(
      'market', so.market_type,
      'selection', so.selection,
      'odds', so.odds
    )
  ) as odds
FROM soccer_fixtures sf
JOIN soccer_teams ht ON sf.home_team_id = ht.id
JOIN soccer_teams at ON sf.away_team_id = at.id
LEFT JOIN soccer_odds so ON sf.id = so.fixture_id
WHERE sf.status = 'upcoming'
GROUP BY sf.id, sf.league_name, ht.name, at.name, sf.start_time, sf.status, sf.last_updated
ORDER BY sf.start_time
LIMIT 1;
```

---

## Data Management

### 9. Clean Up Old Fixtures (7+ days old)
```sql
SELECT cleanup_old_soccer_fixtures();
```

### 10. View All Leagues with Priorities
```sql
SELECT
  league_id,
  name,
  country,
  priority,
  is_popular
FROM league_info
ORDER BY priority;
```

### 11. Count Fixtures by Status
```sql
SELECT
  status,
  COUNT(*) as count
FROM soccer_fixtures
GROUP BY status;
```

### 12. Find Fixtures Without Odds
```sql
SELECT
  sf.id,
  sf.league_name,
  ht.name as home_team,
  at.name as away_team,
  sf.start_time
FROM soccer_fixtures sf
JOIN soccer_teams ht ON sf.home_team_id = ht.id
JOIN soccer_teams at ON sf.away_team_id = at.id
LEFT JOIN soccer_odds so ON sf.id = so.fixture_id
WHERE sf.status = 'upcoming'
  AND so.id IS NULL
ORDER BY sf.start_time
LIMIT 10;
```

---

## Advanced Queries

### 13. Fixtures by Date Range
```sql
SELECT
  DATE(sf.start_time) as match_date,
  COUNT(*) as match_count,
  string_agg(DISTINCT sf.league_name, ', ') as leagues
FROM soccer_fixtures sf
WHERE sf.status = 'upcoming'
  AND sf.start_time BETWEEN NOW() AND NOW() + INTERVAL '5 days'
GROUP BY DATE(sf.start_time)
ORDER BY match_date;
```

### 14. Most Popular Leagues (by fixture count)
```sql
SELECT
  sf.league_name,
  sf.league_country,
  COUNT(*) as fixtures,
  COALESCE(li.priority, 999) as priority
FROM soccer_fixtures sf
LEFT JOIN league_info li ON sf.league_name = li.name
WHERE sf.status = 'upcoming'
GROUP BY sf.league_name, sf.league_country, li.priority
ORDER BY fixtures DESC
LIMIT 10;
```

### 15. View Fixtures with Priority (using the view)
```sql
SELECT
  id,
  league_name,
  league_priority,
  is_popular_league,
  start_time
FROM soccer_fixtures_with_priority
WHERE status = 'upcoming'
ORDER BY league_priority, start_time
LIMIT 20;
```

### 16. Check Team Coverage
```sql
SELECT
  COUNT(DISTINCT id) as total_teams,
  COUNT(DISTINCT CASE WHEN logo_url IS NOT NULL THEN id END) as teams_with_logos
FROM soccer_teams;
```

### 17. Odds Freshness Check
```sql
SELECT
  market_type,
  COUNT(*) as total_odds,
  MAX(last_updated) as most_recent_update,
  EXTRACT(EPOCH FROM (NOW() - MAX(last_updated))) / 60 as minutes_since_update
FROM soccer_odds
GROUP BY market_type;
```

---

## Debugging

### 18. Find Recent Errors in Edge Functions
This requires access to Edge Function logs in Supabase Dashboard.
Go to: **Edge Functions** > **sync-soccer-data** > **Logs**

### 19. Check for Duplicate Fixtures
```sql
SELECT
  id,
  league_name,
  home_team_id,
  away_team_id,
  start_time,
  COUNT(*)
FROM soccer_fixtures
GROUP BY id, league_name, home_team_id, away_team_id, start_time
HAVING COUNT(*) > 1;
```

### 20. View Most Recent Sync Activity
```sql
SELECT
  id,
  league_name,
  home_team_id,
  away_team_id,
  start_time,
  last_updated
FROM soccer_fixtures
ORDER BY last_updated DESC
LIMIT 10;
```

---

## Maintenance

### 21. Reset Everything (Use with Caution!)
```sql
-- This will clear ALL soccer data including teams and leagues
SELECT cleanup_soccer_test_data();

-- To also reset league priorities, run:
DELETE FROM league_info;

-- Note: League priorities will be repopulated on next sync
-- But manual priority mappings will be lost!
```

### 22. Update League Priority Manually
```sql
UPDATE league_info
SET priority = 1, is_popular = true
WHERE league_id = '1' AND name = 'Premier League';
```

### 23. Find Leagues Without Priority Mapping
```sql
SELECT DISTINCT
  sf.league_name,
  COUNT(*) as fixture_count
FROM soccer_fixtures sf
LEFT JOIN league_info li ON sf.league_name = li.name
WHERE li.league_id IS NULL
  AND sf.status = 'upcoming'
GROUP BY sf.league_name
ORDER BY fixture_count DESC;
```

---

## Performance Monitoring

### 24. Database Size Check
```sql
SELECT
  schemaname,
  tablename,
  pg_size_pretty(pg_total_relation_size(schemaname||'.'||tablename)) AS size
FROM pg_tables
WHERE schemaname = 'public'
  AND tablename LIKE 'soccer%'
ORDER BY pg_total_relation_size(schemaname||'.'||tablename) DESC;
```

### 25. Index Usage Statistics
```sql
SELECT
  schemaname,
  tablename,
  indexname,
  idx_scan as times_used,
  idx_tup_read as rows_read
FROM pg_stat_user_indexes
WHERE schemaname = 'public'
  AND tablename LIKE 'soccer%'
ORDER BY idx_scan DESC;
```

---

## Tips

- **Run queries in Supabase SQL Editor**: Dashboard > SQL Editor
- **Use LIMIT**: Add `LIMIT 10` to queries that might return many rows
- **Check timestamps**: All times are stored in UTC
- **Monitor API credits**: BetsAPI usage visible at https://betsapi.com/mm/profile
- **Regular cleanup**: Run `cleanup_old_soccer_fixtures()` daily or weekly

---

## Common Workflows

### Before First Sync
```sql
-- 1. Clear test data
SELECT cleanup_soccer_test_data();

-- 2. Verify tables are empty
SELECT COUNT(*) FROM soccer_fixtures;
SELECT COUNT(*) FROM soccer_teams;
SELECT COUNT(*) FROM soccer_odds;
```

### After Each Sync
```sql
-- 1. Check sync status
SELECT get_last_sync_info();

-- 2. Verify data quality
SELECT COUNT(*) FROM soccer_fixtures WHERE status = 'upcoming';
SELECT COUNT(DISTINCT fixture_id) FROM soccer_odds;

-- 3. Check today's matches
SELECT COUNT(*) FROM soccer_fixtures
WHERE status = 'upcoming' AND DATE(start_time) = CURRENT_DATE;
```

### Weekly Maintenance
```sql
-- 1. Clean up old fixtures
SELECT cleanup_old_soccer_fixtures();

-- 2. Check data freshness
SELECT get_last_sync_info();

-- 3. Verify odds coverage
SELECT
  COUNT(DISTINCT sf.id) as fixtures_with_odds,
  (SELECT COUNT(*) FROM soccer_fixtures WHERE status = 'upcoming') as total_fixtures
FROM soccer_fixtures sf
INNER JOIN soccer_odds so ON sf.id = so.fixture_id
WHERE sf.status = 'upcoming';
```

---

**Save this file for quick reference when working with your BetsAPI integration!**
