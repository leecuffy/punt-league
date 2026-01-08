# BetsAPI Setup Guide - Complete Configuration

This guide will walk you through setting up BetsAPI integration to get live soccer match data and odds.

## Prerequisites

- BetsAPI Token: `240538-RYzrwwSBZg4vSY`
- Supabase Project: `fixupnjlcfkdbjehkbjk`
- Access to Supabase Dashboard

---

## Step 1: Configure BetsAPI Token in Supabase

### 1.1 Navigate to Supabase Dashboard

1. Go to: https://supabase.com/dashboard/project/fixupnjlcfkdbjehkbjk
2. Log in with your Supabase account

### 1.2 Add Environment Variable

1. Click on **Settings** in the left sidebar
2. Click on **Edge Functions**
3. Scroll down to **Secrets** section
4. Click **Add New Secret**
5. Enter:
   - **Name**: `BETSAPI_TOKEN`
   - **Value**: `240538-RYzrwwSBZg4vSY`
6. Click **Add Secret**

### 1.3 Verify Environment Variable

The token will now be available to all your Edge Functions automatically.

---

## Step 2: Clear Test Data

Before syncing real data from BetsAPI, clear any existing test data.

### 2.1 Run Cleanup Function

1. In Supabase Dashboard, go to **SQL Editor**
2. Run this command:

```sql
SELECT cleanup_soccer_test_data();
```

3. You should see a response like:
```json
{
  "success": true,
  "bets_deleted": X,
  "odds_deleted": X,
  "fixtures_deleted": X,
  "teams_deleted": X,
  "message": "All soccer test data has been cleared. Ready for fresh sync from BetsAPI."
}
```

---

## Step 3: Test BetsAPI Connection

### 3.1 Manual API Test (Optional)

Test the BetsAPI token directly in your browser or via curl:

```bash
curl "https://api.betsapi.com/v1/events/upcoming?sport_id=1&token=240538-RYzrwwSBZg4vSY"
```

You should see a JSON response with upcoming soccer fixtures.

### 3.2 Check API Credits

1. Go to: https://betsapi.com/mm/profile
2. Log in with your BetsAPI account
3. Verify you have API credits available
4. Note: Each API call consumes 1 credit

---

## Step 4: Initial Data Sync

### 4.1 Trigger First Sync via Edge Function

1. In your app, go to the **Soccer** tab
2. Tap the **Sync** button (refresh icon)
3. Wait for the sync to complete (this may take 2-3 minutes)

Or manually call the Edge Function:

```bash
curl -X GET \
  "https://fixupnjlcfkdbjehkbjk.supabase.co/functions/v1/sync-soccer-data" \
  -H "Authorization: Bearer YOUR_SUPABASE_ANON_KEY"
```

### 4.2 Monitor Sync Progress

Check the Edge Function logs:
1. Go to Supabase Dashboard > **Edge Functions**
2. Click on **sync-soccer-data**
3. View the **Logs** tab
4. Look for messages like:
   - "Starting sync: sport=soccer, maxFixtures=200, daysAhead=5"
   - "Filtered fixtures: X total, Y within 5 days"
   - "Sync completed - Fixtures: X, Teams: Y, Odds: Z"

### 4.3 Verify Data in Database

Run this query to check synced data:

```sql
-- Check fixtures count
SELECT COUNT(*) FROM soccer_fixtures WHERE status = 'upcoming';

-- Check today's fixtures
SELECT COUNT(*) FROM soccer_fixtures
WHERE status = 'upcoming'
AND DATE(start_time) = CURRENT_DATE;

-- Check sync info
SELECT get_last_sync_info();
```

---

## Step 5: Setup Automated Syncing (Optional)

For continuous updates, set up cron jobs using Supabase Dashboard.

### 5.1 Enable pg_cron Extension

1. In Supabase Dashboard, go to **Database** > **Extensions**
2. Search for **pg_cron**
3. Click **Enable**

### 5.2 Create Cron Jobs

Run these SQL commands in the SQL Editor:

```sql
-- Sync soccer data every 30 minutes
SELECT cron.schedule(
  'sync-soccer-data-30min',
  '*/30 * * * *',
  $$
  SELECT net.http_post(
    url := 'https://fixupnjlcfkdbjehkbjk.supabase.co/functions/v1/sync-soccer-data',
    headers := jsonb_build_object(
      'Authorization', 'Bearer YOUR_SERVICE_ROLE_KEY'
    )
  );
  $$
);

-- Settle completed bets every 15 minutes
SELECT cron.schedule(
  'settle-soccer-bets-15min',
  '*/15 * * * *',
  $$
  SELECT net.http_post(
    url := 'https://fixupnjlcfkdbjehkbjk.supabase.co/functions/v1/settle-soccer-bets',
    headers := jsonb_build_object(
      'Authorization', 'Bearer YOUR_SERVICE_ROLE_KEY'
    )
  );
  $$
);

-- Update odds every 10 minutes for matches starting within 3 hours
SELECT cron.schedule(
  'update-odds-10min',
  '*/10 * * * *',
  $$
  WITH upcoming AS (
    SELECT ARRAY_AGG(id) as ids
    FROM soccer_fixtures
    WHERE status = 'upcoming'
    AND start_time BETWEEN NOW() AND NOW() + INTERVAL '3 hours'
  )
  SELECT net.http_post(
    url := 'https://fixupnjlcfkdbjehkbjk.supabase.co/functions/v1/bulk-update-odds',
    headers := jsonb_build_object(
      'Authorization', 'Bearer YOUR_SERVICE_ROLE_KEY',
      'Content-Type', 'application/json'
    ),
    body := jsonb_build_object(
      'sport', 'soccer',
      'fixture_ids', (SELECT ids FROM upcoming)
    )
  )
  FROM upcoming
  WHERE ids IS NOT NULL;
  $$
);
```

Replace `YOUR_SERVICE_ROLE_KEY` with your actual service role key from Supabase Dashboard > Settings > API.

### 5.3 Verify Cron Jobs

```sql
-- View all scheduled jobs
SELECT * FROM cron.job ORDER BY jobname;

-- Check job execution history
SELECT * FROM cron.job_run_details
ORDER BY start_time DESC
LIMIT 10;
```

---

## Step 6: Using the App

### 6.1 Date Filters

The Soccer tab now has date filtering options:
- **Today**: Shows only today's matches
- **Tomorrow**: Shows only tomorrow's matches
- **Next 3 Days**: Shows matches from today to 3 days ahead
- **All (5 Days)**: Shows all matches in the next 5 days (default)

### 6.2 League Filters

Filter by region/competition:
- **All Leagues**: Shows all available matches
- **England**: Premier League, Championship, FA Cup, etc. (Priority 1-10)
- **Scotland**: Scottish Premiership, Championship, etc. (Priority 11-20)
- **Top 5**: La Liga, Bundesliga, Serie A, Ligue 1 (Priority 21-30)

### 6.3 View Modes

Toggle between two viewing modes:
- **By Time**: Sorts matches chronologically
- **By League**: Groups matches by league with priority sorting

### 6.4 Sync Info Display

At the top of the list, you'll see:
- Number of fixtures today
- Number of fixtures in next 5 days
- Minutes since last sync

---

## Troubleshooting

### Problem: "BETSAPI_TOKEN environment variable is not set"

**Solution**: Ensure you've added the BETSAPI_TOKEN secret in Supabase Edge Functions settings (Step 1).

### Problem: No fixtures after sync

**Possible causes**:
1. BetsAPI has no upcoming matches in the next 5 days
2. API credits exhausted
3. Network error

**Solution**: Check BetsAPI logs and verify your account has credits.

### Problem: Sync is slow

**Expected behavior**: First sync takes 2-3 minutes as it fetches 200+ fixtures and odds.

**Tips**:
- Reduce `maxFixtures` parameter if needed
- Subsequent syncs are faster (only updates changed fixtures)

### Problem: Old fixtures still showing

**Solution**: Run the cleanup function:

```sql
SELECT cleanup_old_soccer_fixtures();
```

This removes fixtures older than 7 days.

---

## API Rate Limits

BetsAPI has rate limits:
- **Free tier**: Limited credits per day
- **Paid tier**: Higher limits

Monitor your usage at: https://betsapi.com/mm/profile

To optimize credits:
- Sync every 30 minutes instead of every 5 minutes
- Update odds only for matches starting within 3 hours
- Use bulk update endpoints when possible

---

## Support

If you encounter issues:
1. Check Supabase Edge Function logs
2. Verify BetsAPI token is valid
3. Check API credits on BetsAPI dashboard
4. Run `SELECT get_last_sync_info();` to see sync status

---

## What's Next?

Your BetsAPI integration is now configured! The app will:
- Fetch live soccer fixtures from BetsAPI
- Update odds automatically
- Filter by date and league
- Show today's matches prominently
- Track the last sync time

Enjoy your fully-functional soccer betting app!
