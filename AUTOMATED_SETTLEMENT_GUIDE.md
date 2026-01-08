# Automated Race Settlement Guide

## Overview

The betting system now has **fully automated race settlement** that works like a real bookies. It automatically:

✅ Fetches results from The Racing API every 5 minutes
✅ Matches finished races to your database
✅ Updates runner positions and final odds
✅ Settles all pending bets automatically
✅ Credits winning tokens to user wallets
✅ Uses **best_odds priority** (best_odds → current_odds → locked_odds)

## How It Works

### The Racing API Results Endpoint

```
GET https://api.theracingapi.com/v1/results/YYYY-MM-DD
```

Returns all finished races for the day with:
- `race_id` - Unique identifier
- `race_name` - Name of the race
- `positions[]` - Array of finishing positions
  - `position` - 1, 2, 3, etc.
  - `horse` - Horse name
  - `starting_price` - Official SP

### Auto-Settlement Logic

The `auto-settle-races` edge function:

1. **Fetches today's results** from The Racing API
2. **Matches races** by `external_id` or race name
3. **Updates race status** to 'result' with winner data
4. **Updates runner positions** in `race_runners` table
5. **Settles pending bets** using best odds priority:
   ```typescript
   // Priority system
   const odds = runner.best_odds || runner.odds_decimal || parseFractional(runner.odds)
   ```
6. **Credits wallets** for winning bets
7. **Creates transaction records** for audit trail

### Bet Settlement Rules

| Bet Type | Win Condition | Payout Calculation |
|----------|---------------|-------------------|
| **Win** | Horse finishes 1st | `stake × decimal_odds` |
| **Place** | Horse finishes 1-3 | `stake × (1 + (decimal_odds - 1) × 0.25)` |
| **Each Way** | 1st place | `(stake × decimal_odds) + (stake × place_odds)` |
| **Each Way** | 2nd-3rd place | `stake × place_odds` |

## Manual Testing

You can test the auto-settlement in the app:

1. Go to the **Admin/My Bets** tab
2. Click the **"Auto-Settle All Races"** button
3. The system will check all races and settle any with results

## Production Automation

### Recommended Schedule

Like your Replit app, run this every 5 minutes during racing hours:

```
*/5 10-22 * * * - Every 5 minutes from 10 AM to 10 PM (UK time)
```

### Option 1: Cron Job (Linux/Unix Server)

Create a cron job that calls the edge function:

```bash
# Edit crontab
crontab -e

# Add this line (runs every 5 minutes, 10 AM - 10 PM)
*/5 10-22 * * * curl -X POST "https://fixupnjlcfkdbjehkbjk.supabase.co/functions/v1/auto-settle-races" -H "Authorization: Bearer YOUR_ANON_KEY"
```

### Option 2: GitHub Actions (Free Automation)

Create `.github/workflows/settle-races.yml`:

```yaml
name: Auto-Settle Races

on:
  schedule:
    # Every 5 minutes from 10 AM - 10 PM UTC (adjust for your timezone)
    - cron: '*/5 10-22 * * *'
  workflow_dispatch: # Manual trigger

jobs:
  settle:
    runs-on: ubuntu-latest
    steps:
      - name: Call Auto-Settle Function
        run: |
          curl -X POST "${{ secrets.SUPABASE_URL }}/functions/v1/auto-settle-races" \
            -H "Authorization: Bearer ${{ secrets.SUPABASE_ANON_KEY }}" \
            -H "Content-Type: application/json"
```

Then add secrets in GitHub:
- `SUPABASE_URL`: `https://fixupnjlcfkdbjehkbjk.supabase.co`
- `SUPABASE_ANON_KEY`: Your anon key from Supabase

### Option 3: Supabase Cron Jobs (pg_cron)

If you have Supabase Pro, use built-in pg_cron:

```sql
-- Enable pg_cron extension
CREATE EXTENSION IF NOT EXISTS pg_cron;

-- Schedule auto-settlement every 5 minutes
SELECT cron.schedule(
  'auto-settle-races',
  '*/5 10-22 * * *',
  $$
  SELECT net.http_post(
    url := 'https://fixupnjlcfkdbjehkbjk.supabase.co/functions/v1/auto-settle-races',
    headers := '{"Authorization": "Bearer YOUR_SERVICE_ROLE_KEY", "Content-Type": "application/json"}'::jsonb
  );
  $$
);
```

### Option 4: Cloud Scheduler Services

**AWS CloudWatch Events:**
```json
{
  "schedule": "rate(5 minutes)",
  "input": {
    "url": "https://fixupnjlcfkdbjehkbjk.supabase.co/functions/v1/auto-settle-races",
    "headers": {
      "Authorization": "Bearer YOUR_ANON_KEY"
    }
  }
}
```

**Vercel Cron:**
```json
{
  "crons": [{
    "path": "/api/settle-races",
    "schedule": "*/5 * * * *"
  }]
}
```

Then create an API route that calls your edge function.

### Option 5: Node.js with node-cron

```javascript
const cron = require('node-cron');

// Every 5 minutes, 10 AM - 10 PM
cron.schedule('*/5 10-22 * * *', async () => {
  try {
    const response = await fetch(
      'https://fixupnjlcfkdbjehkbjk.supabase.co/functions/v1/auto-settle-races',
      {
        method: 'POST',
        headers: {
          'Authorization': 'Bearer YOUR_ANON_KEY',
          'Content-Type': 'application/json'
        }
      }
    );

    const result = await response.json();
    console.log('Settlement:', result);
  } catch (error) {
    console.error('Settlement error:', error);
  }
}, {
  timezone: "Europe/London"
});
```

## Best Odds Priority System

The system automatically uses the best odds available for each bet:

```typescript
function getBestDecimalOdds(runner) {
  // 1. Highest odds from all bookmakers (stored when bet is placed)
  if (runner.best_odds) return parseFloat(runner.best_odds);

  // 2. Current live odds
  if (runner.odds_decimal) return parseFloat(runner.odds_decimal);

  // 3. Parse from fractional odds
  if (runner.odds) {
    const [num, den] = runner.odds.split('/');
    return (num / den) + 1;
  }

  // 4. Default to evens
  return 1.0;
}
```

## Database Fields

### Races Table
- `external_id` - The Racing API's race ID for matching
- `status` - 'scheduled' → 'live' → 'result'
- `result_data` - JSON with winner, placed horses, full positions

### Race Runners Table
- `best_odds` - Highest odds available (for best_odds priority)
- `starting_price` - Official SP when race starts
- `finish_position` - Final position (1, 2, 3, etc.)

### Race Bets Table
- `final_odds_used` - Tracks which odds were actually used for settlement
- `return_tokens` - Amount credited to wallet
- `settled_at` - Timestamp of settlement

## Monitoring

Check logs in Supabase Dashboard → Edge Functions → auto-settle-races:

```
✅ Settled Kempton Park - Race 3: Winner Thunder Storm, 12 bets settled
✅ Settled Cheltenham - Race 5: Winner Lightning Bolt, 8 bets settled
```

## API Response Format

```json
{
  "success": true,
  "date": "2025-12-06",
  "racesChecked": 45,
  "racesSettled": 12,
  "betsSettled": 143,
  "details": [
    {
      "raceId": "uuid",
      "raceName": "3:30 Kempton",
      "winner": "Thunder Storm",
      "betsSettled": 12
    }
  ],
  "timestamp": "2025-12-06T15:35:00Z"
}
```

## Testing

1. **Place a test bet** on an upcoming race
2. **Wait for race to finish** (or use past races for testing)
3. **Run auto-settlement** via the button or cron job
4. **Check your wallet** - tokens should be credited if you won
5. **View transaction history** to see the settlement record

## Troubleshooting

**No results found:**
- Results may not be available immediately after the race
- The Racing API updates results within 5-10 minutes of race finish

**Race not matched:**
- Check if `external_id` is populated in the database
- Fallback matching uses race name and venue

**Bets not settling:**
- Verify runner names match exactly between bet and result
- Check `finish_position` is populated in `race_runners`

**Wrong odds used:**
- Check the `final_odds_used` field in settled bets
- Verify `best_odds` is being populated when odds are updated

## Next Steps

1. ✅ Auto-settlement is deployed and ready
2. Choose your automation method (GitHub Actions recommended for free tier)
3. Set up monitoring/alerts for failures
4. Consider adding a daily summary email with settlement stats
5. Implement AI learning cycle (adjust prediction weights based on results)

---

**Your betting platform now runs 24/7 like a real bookies!** 🏇💰
