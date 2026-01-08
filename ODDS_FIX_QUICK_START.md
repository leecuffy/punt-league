# Odds Sync Fix - Quick Start Guide

## What Was Fixed

Matches were appearing without odds due to a 5-hour timing gap. This has been completely resolved.

## Key Changes

### 1. **24/7 Odds Processing** ✅
- Odds are now fetched around the clock (was: 11 AM - 10:30 PM only)
- Fixtures get odds within seconds to minutes of being created

### 2. **Aggressive Health Checks** ✅
- Every 5 minutes (was: 15 minutes)
- Re-queues fixtures missing odds after 10 minutes (was: 30 minutes)
- Smart prioritization for matches starting soon

### 3. **Automatic Trigger** ✅
- Fixture sync now automatically triggers odds fetching
- No more waiting for the next cron job

### 4. **Better UI** ✅
- Toggle to show/hide matches without odds
- Manual "Get Odds" button for individual matches
- Clean default view showing only bettable matches

## How to Use

### For Users

1. **Default Experience**: Only matches with odds are shown (clean, ready to bet)

2. **See All Matches**: Click "Show All Matches" toggle to see everything

3. **Manual Fetch**: If a match lacks odds, click the blue "Get Odds" button

### For Admins

#### Check System Health
```sql
-- View automation status
SELECT * FROM automation_cron_jobs;

-- Check recent sync logs
SELECT job_type, status, COUNT(*)
FROM sync_job_logs
WHERE started_at > now() - interval '1 hour'
GROUP BY job_type, status;

-- Verify fixtures have odds
SELECT
  COUNT(*) FILTER (WHERE odds_fetched_at IS NOT NULL) as with_odds,
  COUNT(*) FILTER (WHERE odds_fetched_at IS NULL) as without_odds
FROM soccer_fixtures
WHERE status = 'upcoming' AND start_time > now();
```

#### Manual Triggers
```sql
-- Trigger odds processing
SELECT trigger_odds_queue_processor();

-- Run health check
SELECT trigger_odds_health_check_job();

-- Fetch odds for specific fixture
SELECT immediate_fetch_odds_for_fixture(12345);
```

## Expected Behavior

| Time | What Happens |
|------|-------------|
| 6:00 AM | Daily fixture sync runs |
| 6:00 AM | Odds processor triggered automatically |
| 6:05 AM | Health check runs (first time) |
| Every 5 min | Odds processor & health check run |
| Within 10 min | All fixtures have odds |

## Troubleshooting

### Problem: Matches still don't have odds after 10 minutes

**Solutions:**
1. Click "Odds" button in the UI to manually trigger
2. Click "Get Odds" on the specific match
3. Check if API calls are available: `SELECT * FROM check_api_calls_available('betsapi', 10);`

### Problem: Cron jobs not running

**Check:**
```sql
SELECT * FROM automation_cron_jobs WHERE active = false;
```

**Fix:**
```sql
SELECT setup_auto_sync_cron_jobs();
```

### Problem: Queue stuck

**Check:**
```sql
SELECT status, COUNT(*) FROM soccer_sync_queue GROUP BY status;
```

**Clear stuck items:**
```sql
-- Re-queue failed items
UPDATE soccer_sync_queue
SET status = 'pending', next_retry_at = now()
WHERE status = 'failed';
```

## Files Changed

1. **Database Migration**: `fix_odds_sync_timing_issues`
   - Removed time restrictions
   - Improved health checks
   - Added manual fetch function

2. **Edge Function**: `sync-soccer-data/index.ts`
   - Added automatic odds trigger

3. **UI**: `app/(tabs)/soccer.tsx`
   - Added filter toggle
   - Added manual fetch button
   - Improved UX

## Testing

✅ **Verify it works:**
1. Open Football tab - should see matches with odds
2. Toggle "Show All Matches" - check if any need odds
3. Click "Get Odds" on a match - should work within seconds
4. Wait 10 minutes after fixture sync - all should have odds

## Support

For issues, check:
1. `sync_job_logs` table for errors
2. `automation_alerts` table for warnings
3. `soccer_sync_queue` for stuck items

Run health check: `SELECT check_and_requeue_stale_fixtures();`
