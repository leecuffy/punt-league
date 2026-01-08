# Betting Platform Setup Guide

This guide will help you complete the setup of your automated betting platform with support system.

## Table of Contents

1. [Database Configuration](#database-configuration)
2. [Automated Settlement Setup](#automated-settlement-setup)
3. [Admin User Setup](#admin-user-setup)
4. [Support System Overview](#support-system-overview)
5. [Testing the System](#testing-the-system)

---

## Database Configuration

All database migrations have been applied automatically. Your database now includes:

- **Bet Reference IDs**: All bets (racing, soccer, accumulator) now have unique reference numbers (format: BTxxxxxx)
- **Support Tables**: `bet_enquiries`, `enquiry_responses`, `admin_users`
- **Settlement Logging**: `settlement_job_logs` for monitoring automated settlements

---

## Automated Settlement Setup

### Step 1: Enable Required Extensions

1. Go to your Supabase Dashboard
2. Navigate to **Database** → **Extensions**
3. Search for and enable the following extensions:
   - `pg_cron` - For scheduled tasks
   - `pg_net` - For HTTP requests to Edge Functions

### Step 2: Set Up the Cron Job

The settlement function has been created. Now you need to schedule it:

1. In your Supabase Dashboard, go to **Database** → **SQL Editor**
2. Create a new query and run the following SQL:

```sql
-- Schedule automated bet settlement every 5 minutes
SELECT cron.schedule(
  'auto_settle_bets_every_5min',  -- Job name
  '*/5 * * * *',                   -- Every 5 minutes
  $$SELECT trigger_settlement_job();$$
);
```

3. Verify the job was created:

```sql
SELECT * FROM cron.job;
```

You should see your `auto_settle_bets_every_5min` job listed.

### Step 3: Monitor Settlement Jobs

View settlement logs to ensure everything is working:

```sql
-- View recent settlement logs
SELECT * FROM settlement_job_logs
ORDER BY executed_at DESC
LIMIT 20;

-- Get settlement statistics (last 7 days)
SELECT * FROM get_settlement_statistics(7);
```

### Understanding the Cron Schedule

The expression `*/5 * * * *` means:
- `*/5` - Every 5 minutes
- `* * * *` - Every hour, every day, every month, every day of week

To change the frequency, modify the first value:
- `*/1 * * * *` - Every minute (fastest, use for testing)
- `*/10 * * * *` - Every 10 minutes
- `*/15 * * * *` - Every 15 minutes
- `0 * * * *` - Every hour on the hour

---

## Admin User Setup

### Make Yourself an Admin

To manage support tickets and access admin features, you need to add yourself to the admin_users table:

1. Get your user ID from the Authentication section or run:

```sql
-- Find your user ID (replace with your email)
SELECT id, email FROM auth.users WHERE email = 'your-email@example.com';
```

2. Add yourself as an admin:

```sql
-- Replace 'YOUR-USER-ID' with your actual user ID from step 1
INSERT INTO admin_users (user_id, role, can_manage_enquiries, can_manage_bets, can_manage_users)
VALUES (
  'YOUR-USER-ID',
  'super_admin',  -- Options: 'support', 'admin', 'super_admin'
  true,           -- Can manage support enquiries
  true,           -- Can manage bets
  true            -- Can manage other users
);
```

3. Verify your admin status:

```sql
SELECT u.email, au.role, au.can_manage_enquiries, au.can_manage_bets
FROM admin_users au
JOIN auth.users u ON u.id = au.user_id;
```

### Admin Roles Explained

- **support**: Can view and respond to enquiries only
- **admin**: Can manage enquiries and bets, view logs
- **super_admin**: Full access to all admin features

---

## Support System Overview

### User Features

Users can now:
- View all their bets with unique reference numbers (e.g., BT123456)
- Report issues with any bet using the "Report Issue" button
- Create support enquiries through the Support tab
- Track enquiry status (open, in_progress, resolved, closed)
- Receive and send messages in the enquiry thread
- Expected response time: 5 days

### Admin Features (When Logged in as Admin)

As an admin, you can:
- View all user enquiries in the Support tab
- Filter by status, priority, and date
- Respond to enquiries
- Update enquiry status and priority
- View linked bet details when bet reference is provided
- Access settlement logs and statistics

### Enquiry Types

- **question** - General questions
- **discrepancy** - Reporting incorrect information
- **settlement_issue** - Problems with bet settlement
- **bug** - System bugs or errors
- **payment_issue** - Token/wallet issues
- **other** - Other types of enquiries

---

## Testing the System

### Test Bet References

1. Check that all new bets get unique reference numbers:

```sql
-- Check recent bets with references
SELECT bet_reference, selection, status, created_at
FROM race_bets
ORDER BY created_at DESC
LIMIT 10;

SELECT bet_reference, selection, status, created_at
FROM soccer_bets
ORDER BY created_at DESC
LIMIT 10;
```

### Test Support System

1. Create a test enquiry from the mobile app:
   - Go to the **Support** tab
   - Tap **"New Enquiry"**
   - Enter a bet reference (optional)
   - Fill in the form
   - Submit

2. As an admin, view and respond to the enquiry:
   - Refresh the Support tab
   - You should see all enquiries (not just your own)
   - Tap on an enquiry to view details
   - Send a response

### Test Automated Settlement

1. Manually trigger a settlement to test:

```sql
-- As an admin, manually trigger settlement
SELECT manual_trigger_settlement();
```

2. Check the logs:

```sql
SELECT * FROM settlement_job_logs ORDER BY executed_at DESC LIMIT 5;
```

3. Verify that the cron job runs automatically:
   - Wait 5 minutes
   - Check the logs again
   - You should see a new entry every 5 minutes

### Test Settlement Statistics

```sql
-- Get 7-day statistics
SELECT * FROM get_settlement_statistics(7);

-- Get 30-day statistics
SELECT * FROM get_settlement_statistics(30);
```

---

## Navigation Changes

The bottom navigation has been updated:

**New Tab Order:**
1. Events (Home) - Browse all events
2. My Bets - View your bets with references
3. My Leagues - League management
4. Wallet - Token balance
5. Earn - Earn free tokens
6. Badges - Achievements
7. **Support** - New! Report issues and get help
8. Settings - Account settings

**Removed from Bottom Tabs:**
- Racing (still accessible from Events/Home)
- Soccer (still accessible from Events/Home)

---

## Troubleshooting

### Cron Job Not Running

Check if the job is active:

```sql
SELECT jobname, schedule, active, jobid
FROM cron.job
WHERE jobname = 'auto_settle_bets_every_5min';
```

If `active` is false, re-run the schedule command from Step 2.

### Settlement Errors

Check error logs:

```sql
SELECT executed_at, status, error_message, http_status_code
FROM settlement_job_logs
WHERE status = 'error'
ORDER BY executed_at DESC;
```

### Support System Not Working

Verify admin status:

```sql
-- Check if you're in the admin_users table
SELECT * FROM admin_users WHERE user_id = auth.uid();
```

If not found, add yourself using the [Admin User Setup](#admin-user-setup) steps.

### Bet References Not Showing

All existing bets have been backfilled with references. New bets get references automatically. To verify:

```sql
-- Check if any bets are missing references
SELECT COUNT(*) FROM race_bets WHERE bet_reference IS NULL;
SELECT COUNT(*) FROM soccer_bets WHERE bet_reference IS NULL;
SELECT COUNT(*) FROM accumulator_bets WHERE bet_reference IS NULL;
```

All counts should be 0.

---

## Maintenance Tasks

### View Cron Jobs

```sql
-- List all cron jobs
SELECT * FROM cron.job;

-- View cron job run history
SELECT * FROM cron.job_run_details
ORDER BY start_time DESC
LIMIT 20;
```

### Delete a Cron Job

```sql
-- If you need to remove the job
SELECT cron.unschedule('auto_settle_bets_every_5min');
```

### Update Cron Schedule

```sql
-- First unschedule the old job
SELECT cron.unschedule('auto_settle_bets_every_5min');

-- Then create a new one with different schedule
SELECT cron.schedule(
  'auto_settle_bets_every_5min',
  '*/10 * * * *',  -- Every 10 minutes instead
  $$SELECT trigger_settlement_job();$$
);
```

### Clean Up Old Logs

```sql
-- Delete logs older than 30 days
DELETE FROM settlement_job_logs
WHERE executed_at < NOW() - INTERVAL '30 days';
```

---

## Next Steps

1. ✅ Enable pg_cron and pg_net extensions
2. ✅ Schedule the automated settlement job
3. ✅ Make yourself an admin user
4. ✅ Test the support system
5. ✅ Monitor settlement logs

Your automated betting platform with support system is now fully operational!

For questions or issues, create an enquiry through the Support tab in the app.
