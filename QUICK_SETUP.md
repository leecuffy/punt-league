# Quick Automated Setup

Your system now has automated setup! Here's what happens automatically and what you need to do manually.

## ✅ What's Already Automated

### 1. Automatic Admin Assignment
**No action needed!** The first user who signs up automatically becomes a super admin.

- Just create an account in your app
- You'll automatically get full admin permissions
- Can manage enquiries, bets, and other users

### 2. Bet Reference Generation
**Already working!** All bets automatically get unique reference numbers (BTxxxxxx).

### 3. Support System
**Already active!** The support tab is ready to use immediately.

---

## ⚡ Quick Setup (2 Steps)

### Step 1: Enable Extensions (2 minutes)

Go to your Supabase Dashboard:

1. Click **Database** → **Extensions**
2. Search and enable:
   - `pg_cron` ✓
   - `pg_net` ✓

### Step 2: Run Auto-Setup (30 seconds)

In Supabase SQL Editor, run this ONE command:

```sql
SELECT setup_automated_settlement();
```

That's it! The system will:
- Schedule automated bet settlement (every 5 minutes)
- Start logging all settlement runs
- Return a success message

---

## 🔍 Check Your Setup Status

Want to see if everything is working? Run:

```sql
SELECT check_system_status();
```

This returns a complete status report showing:
- ✓ Extensions enabled
- ✓ Cron job scheduled
- ✓ Number of admins
- ✓ Pending bets count
- ✓ Recent settlement runs

Example output:
```json
{
  "extensions": {
    "pg_cron": true,
    "pg_net": true
  },
  "automated_settlement": {
    "enabled": true,
    "recent_runs": 12
  },
  "admin_users": 1,
  "pending_bets": 5,
  "system_status": "fully_operational",
  "next_steps": "System is ready!"
}
```

---

## 📊 Monitor Your System

### View Settlement Logs

```sql
-- Recent settlement runs
SELECT * FROM settlement_job_logs
ORDER BY executed_at DESC
LIMIT 10;

-- Statistics (last 7 days)
SELECT * FROM get_settlement_statistics(7);
```

### View Admin Users

```sql
SELECT * FROM admin_dashboard;
```

### Manually Trigger Settlement (Testing)

```sql
SELECT manual_trigger_settlement();
```

---

## 🎯 What Happens Automatically

### When Someone Signs Up:
1. ✓ User account created
2. ✓ If first user → Made admin automatically
3. ✓ Added to global league
4. ✓ Given starting tokens
5. ✓ Ready to use support system

### When Someone Places a Bet:
1. ✓ Unique reference generated (BTxxxxxx)
2. ✓ Bet recorded in database
3. ✓ Visible in My Bets screen
4. ✓ Can report issues via Support

### Every 5 Minutes (After Setup):
1. ✓ System checks for finished events
2. ✓ Settles completed bets automatically
3. ✓ Updates user balances
4. ✓ Logs all activities
5. ✓ Updates league standings

---

## 🆘 Troubleshooting

### Extensions Not Showing?
- Supabase Free Tier: All extensions included
- Supabase Pro: All extensions included
- Self-hosted: May need to install manually

### Cron Job Not Running?
```sql
-- Check if job exists
SELECT * FROM cron.job WHERE jobname = 'auto_settle_bets_every_5min';

-- If it doesn't exist, run setup again
SELECT setup_automated_settlement();
```

### Not Made Admin?
Only the FIRST user is made admin automatically. To add more admins:

```sql
INSERT INTO admin_users (user_id, role, can_manage_enquiries)
VALUES ('USER-ID-HERE', 'admin', true);
```

---

## 📱 Using the Support System

### As a User:
1. Go to **Support** tab
2. Tap **New Enquiry**
3. Enter bet reference (optional)
4. Describe your issue
5. Submit and track status

### As an Admin:
1. Open **Support** tab
2. See ALL enquiries (not just yours)
3. Tap any enquiry to view details
4. Respond to users
5. Update status as needed

---

## 🔄 Making Changes

### Change Settlement Frequency

```sql
-- First, remove old job
SELECT cron.unschedule('auto_settle_bets_every_5min');

-- Then create new one with different schedule
SELECT cron.schedule(
  'auto_settle_bets_every_5min',
  '*/10 * * * *',  -- Every 10 minutes
  'SELECT trigger_settlement_job();'
);
```

Common schedules:
- `*/1 * * * *` - Every minute
- `*/5 * * * *` - Every 5 minutes (default)
- `*/15 * * * *` - Every 15 minutes
- `0 * * * *` - Every hour

### Add More Admins

```sql
INSERT INTO admin_users (user_id, role, can_manage_enquiries, can_manage_bets)
VALUES
  ('user-id-1', 'admin', true, true),
  ('user-id-2', 'support', true, false);
```

Roles:
- `support` - Can only manage enquiries
- `admin` - Can manage enquiries and bets
- `super_admin` - Can do everything

---

## ✨ That's It!

Your automated betting platform is now set up and ready to go. The system will:

- ✅ Automatically assign admins
- ✅ Generate bet references
- ✅ Settle bets every 5 minutes
- ✅ Track all activities
- ✅ Support your users

No manual intervention needed after the initial 2-step setup!
