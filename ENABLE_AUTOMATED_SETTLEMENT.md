# Enable Automated Bet Settlement

This guide will help you enable fully automated bet settlement that runs every 5 minutes.

## Prerequisites

Before you begin, make sure:
- You have access to your Supabase dashboard
- Your edge functions are deployed
- Your database migrations are up to date

## Step 1: Enable Required Extensions

The automated settlement system requires two PostgreSQL extensions: `pg_cron` and `pg_net`. These MUST be enabled manually in the Supabase Dashboard.

### Enable pg_cron

1. Log into your Supabase Dashboard at https://supabase.com
2. Select your project
3. Navigate to **Database** in the left sidebar
4. Click on the **Extensions** tab
5. Find **pg_cron** in the list
6. Toggle it to **ON**
7. Wait for the extension to be enabled (usually takes a few seconds)

### Enable pg_net

1. In the same Extensions tab
2. Find **pg_net** in the list
3. Toggle it to **ON**
4. Wait for the extension to be enabled

## Step 2: Verify Extensions Are Enabled

Run this SQL query in the SQL Editor:

```sql
SELECT * FROM pg_extension WHERE extname IN ('pg_cron', 'pg_net');
```

You should see both extensions listed.

## Step 3: Run the Migration

The migration has already been applied and will verify the extensions are enabled and set up the cron jobs.

To verify it worked, run:

```sql
SELECT check_system_health();
```

This should return a JSON object showing the health of all automation systems, including settlement.

## Step 4: Verify Cron Jobs Are Scheduled

Run this query to see the scheduled cron jobs:

```sql
SELECT * FROM cron.job;
```

You should see jobs for:
- `settle-all-bets-auto` - Runs every 5 minutes
- `sync-racing-data-auto` - Runs every 15 minutes
- `sync-soccer-data-auto` - Runs every 10 minutes

## Step 5: Monitor Settlement

### Via Admin Panel

1. Open your app
2. Navigate to the Admin tab
3. View the automation health status
4. Check settlement logs
5. Manually trigger settlement if needed

### Via SQL

Check recent settlement runs:

```sql
SELECT *
FROM settlement_job_logs
ORDER BY started_at DESC
LIMIT 10;
```

Check system health:

```sql
SELECT check_automation_health();
```

## How Automated Settlement Works

1. **Every 5 minutes**, the `settle-all-bets` edge function runs automatically
2. It checks all pending bets for races and soccer matches
3. For completed events with results, it settles the bets
4. Winners receive tokens automatically
5. Logs are created for each settlement run
6. Alerts are created if settlement fails

## Troubleshooting

### Extensions Not Enabling

If pg_cron or pg_net won't enable:
- Make sure you're on a paid Supabase plan (extensions may not be available on free tier)
- Contact Supabase support if the toggle doesn't work

### Cron Jobs Not Running

If settlement isn't running automatically:

1. Check the cron jobs exist:
   ```sql
   SELECT * FROM cron.job;
   ```

2. If no jobs exist, run the setup function:
   ```sql
   SELECT setup_automated_settlement();
   ```

3. Check for errors in job logs:
   ```sql
   SELECT * FROM settlement_job_logs
   WHERE status = 'failed'
   ORDER BY started_at DESC;
   ```

### Manual Settlement

You can always manually trigger settlement:

1. Via Admin Panel:
   - Navigate to Admin tab
   - Click "Trigger Settlement" button

2. Via SQL:
   ```sql
   SELECT settle_all_pending_bets();
   ```

3. Via Edge Function:
   Call the `settle-all-bets` edge function directly

## Verification Checklist

- [ ] pg_cron extension is enabled
- [ ] pg_net extension is enabled
- [ ] Migration has been run successfully
- [ ] Cron jobs are scheduled
- [ ] Admin panel shows settlement as "healthy"
- [ ] Test bet settles correctly after event finishes

## Need Help?

If you encounter issues:
1. Check the troubleshooting section above
2. Review the settlement logs in the admin panel
3. Run `SELECT check_system_health();` to see status
4. Check alert_logs table for any critical alerts
