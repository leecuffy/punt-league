# Odds Sync Fix - Complete Summary

## Problem Identified

Some soccer matches were appearing without odds due to a timing gap between fixture creation and odds fetching:

1. **Fixture Sync**: Ran daily at 6 AM
2. **Odds Processing**: Only ran during 11 AM - 10:30 PM
3. **Result**: 5-hour gap where matches existed without odds

## Solutions Implemented

### 1. Database Changes (Migration: `fix_odds_sync_timing_issues`)

#### Removed Time Restrictions
- **Updated `trigger_odds_queue_processor()`**: Now runs 24/7 instead of only during 11 AM - 10:30 PM
- This ensures odds are fetched within minutes of fixtures being created, regardless of time

#### More Aggressive Health Checks
- **Reduced threshold**: From 30 minutes to 10 minutes
- **Increased frequency**: Health check now runs every 5 minutes (was 15 minutes)
- **Smarter prioritization**: Matches starting soon get higher priority for odds fetching

#### Priority Boosting Logic
```
- Matches starting in < 12 hours: Priority boost of 10
- Matches starting in < 24 hours: Priority boost of 7
- Matches starting in < 48 hours: Priority boost of 5
- Other matches: Priority boost of 3
```

#### New Function: `immediate_fetch_odds_for_fixture()`
- Allows manual triggering of odds fetch for a specific fixture
- Adds fixture to queue with highest priority (0)
- Immediately calls the odds processor

### 2. Edge Function Updates

#### `sync-soccer-data` Function
- **Automatic Trigger**: Now automatically triggers the odds queue processor after fixture sync completes
- **Immediate Processing**: High-priority matches get their odds fetched within seconds of being added

### 3. UI Improvements

#### Filter Toggle
- **New Toggle Button**: "Show All Matches" / "Hide Matches Without Odds"
- **Default Behavior**: Hides matches without odds by default (cleaner UX)
- **User Control**: Users can toggle to see all matches including those waiting for odds

#### Manual Odds Fetch Button
- **"Get Odds" Button**: Appears on matches without odds
- **One-Click Fetch**: Users can manually trigger odds fetching for specific matches
- **Visual Feedback**: Shows "Fetching..." state while processing

## How It Works Now

### Automatic Flow
1. **Daily at 6 AM**: Fixtures are synced from BetsAPI
2. **Immediately After**: Odds queue processor is triggered automatically
3. **Every 5 Minutes (24/7)**: Odds queue processor runs to fetch odds for pending fixtures
4. **Every 5 Minutes (24/7)**: Health check re-queues any fixtures still missing odds after 10 minutes

### Manual Flow
1. User sees a match without odds
2. User clicks "Get Odds" button
3. System adds match to queue with highest priority
4. Odds are fetched within seconds
5. Match updates with odds automatically

## Expected Results

### Before
- Matches appeared without odds for 5+ hours
- No way to manually fetch odds
- All matches shown regardless of odds availability

### After
- Matches get odds within 10 minutes of creation (usually within seconds)
- Users can manually fetch odds for any match
- Clean UI showing only bettable matches by default
- Automatic recovery if odds fetching fails
- 24/7 odds processing ensures no timing gaps

## Key Benefits

1. **Faster Odds Availability**: From hours to seconds/minutes
2. **Better User Experience**: Clean UI with only bettable matches by default
3. **User Control**: Manual fetch option for power users
4. **Automatic Recovery**: Health checks catch and fix any missing odds
5. **Priority-Based**: Important matches (starting soon) get odds first
6. **24/7 Operation**: No time-based gaps in odds processing

## Monitoring

### Check System Status
```sql
-- View cron jobs status
SELECT * FROM automation_cron_jobs;

-- Check odds queue health
SELECT * FROM get_sync_statistics(24);

-- View recent sync logs
SELECT * FROM sync_job_logs
WHERE job_type = 'odds_queue_processor'
ORDER BY started_at DESC
LIMIT 10;
```

### Verify Fixtures Have Odds
```sql
-- Count fixtures with and without odds
SELECT
  COUNT(*) FILTER (WHERE odds_fetched_at IS NOT NULL) as with_odds,
  COUNT(*) FILTER (WHERE odds_fetched_at IS NULL) as without_odds,
  COUNT(*) as total
FROM soccer_fixtures
WHERE status = 'upcoming'
  AND start_time > now();
```

## Testing the Fix

1. **Check UI**: Open the Football tab - matches should have odds
2. **Toggle Test**: Click "Show All Matches" to see if any matches lack odds
3. **Manual Fetch**: If you see a match without odds, click "Get Odds"
4. **Wait Test**: Create a new fixture and verify odds appear within 10 minutes
5. **Priority Test**: Matches starting soon should get odds before distant matches

## Troubleshooting

### If matches still don't have odds:

1. **Check cron jobs are running**:
   ```sql
   SELECT * FROM automation_cron_jobs WHERE active = true;
   ```

2. **Check for errors in logs**:
   ```sql
   SELECT * FROM sync_job_logs
   WHERE status = 'failed'
   ORDER BY started_at DESC
   LIMIT 20;
   ```

3. **Check API call limits**:
   ```sql
   SELECT * FROM check_api_calls_available('betsapi', 10);
   ```

4. **Manually trigger odds processor**:
   - Use the "Odds" button in the UI
   - Or call: `SELECT trigger_odds_queue_processor();`

5. **Check queue status**:
   ```sql
   SELECT status, COUNT(*)
   FROM soccer_sync_queue
   GROUP BY status;
   ```

## Notes

- The odds processor now runs 24/7, consuming API calls around the clock
- Health checks ensure no matches slip through the cracks
- Priority system ensures important matches always get odds first
- UI filtering keeps the experience clean while maintaining full user control
