# Enhanced Match Preview System - Setup Guide

This guide will help you set up the automated match preview system that posts detailed match previews to Facebook at 9am on matchday.

## System Overview

The system automatically:
1. **Fetches league standings** from BetsAPI daily
2. **Calculates team form** based on recent match results
3. **Generates detailed match previews** with league context, form, and injuries
4. **Posts to Facebook at 9am** on matchday with images

## Features

Each match preview includes:
- ⚽ League positions and points for both teams
- 📈 Recent form (last 5 matches) with win/draw/loss streaks
- 🏥 Key injuries and suspensions
- 💡 Betting insights based on form and position
- 📱 Professional formatting with emojis and hashtags
- 🖼️ Team badge images in VS format (optional)

## Database Tables

The system uses these new tables:

- `league_standings` - Current league table positions
- `team_form_detailed` - Recent match performance data
- `team_injuries` - Current injuries/suspensions
- `match_preview_data` - Generated preview content
- `match_preview_images` - Generated match images

## Edge Functions

### 1. fetch-league-standings
Fetches league standings from BetsAPI for Premier League, Championship, League One, League Two, and Scottish Premiership.

**Run manually:**
```sql
SELECT trigger_standings_fetch();
```

### 2. fetch-team-form
Analyzes recent match results to calculate team form, streaks, and goals statistics.

**Run manually:**
```sql
SELECT trigger_team_form_fetch();
```

### 3. compose-match-preview
Generates detailed match preview content combining standings, form, and injury data.

**API call:**
```javascript
await fetch(`${SUPABASE_URL}/functions/v1/compose-match-preview`, {
  method: 'POST',
  headers: {
    'Authorization': `Bearer ${SERVICE_ROLE_KEY}`,
    'Content-Type': 'application/json',
  },
  body: JSON.stringify({
    fixture_id: 12345,
    schedule_for_9am: true,
  }),
});
```

### 4. schedule-match-previews
Finds all matches happening today at 9am or later and schedules previews for them.

**Run manually:**
```sql
SELECT trigger_preview_scheduling();
```

### 5. post-scheduled-previews
Posts all previews scheduled for the current time to Facebook.

**Run manually:**
```sql
SELECT trigger_preview_posting();
```

### 6. post-to-facebook (updated)
Now supports posting match previews with images directly from match_preview_data.

**API call:**
```javascript
await fetch(`${SUPABASE_URL}/functions/v1/post-to-facebook`, {
  method: 'POST',
  headers: {
    'Authorization': `Bearer ${SERVICE_ROLE_KEY}`,
    'Content-Type': 'application/json',
  },
  body: JSON.stringify({
    fixture_id: 12345,  // or preview_id
  }),
});
```

## Automated Schedule

### Recommended Cron Jobs

Set up these cron jobs in your Supabase Dashboard:

#### 1. Daily League Standings Update
- **Schedule:** `0 0 * * *` (midnight UTC)
- **Function:** `fetch-league-standings`
- **Purpose:** Keep league table up to date

#### 2. Daily Team Form Calculation
- **Schedule:** `0 1 * * *` (1am UTC)
- **Function:** `fetch-team-form`
- **Purpose:** Calculate form from latest results

#### 3. Daily Match Preview Generation
- **Schedule:** `0 8 * * *` (8am UTC / 9am BST)
- **Function:** `schedule-match-previews`
- **Purpose:** Generate previews for today's matches

#### 4. Scheduled Preview Posting
- **Schedule:** `45,0,15 8,9 * * *` (every 15 mins from 8:45am-9:15am UTC)
- **Function:** `post-scheduled-previews`
- **Purpose:** Post previews at scheduled 9am time

### Setting Up Cron Jobs

1. Go to Supabase Dashboard → Database → Cron
2. Create a new cron job for each schedule above
3. Use this SQL template:

```sql
SELECT
  net.http_post(
    url := 'YOUR_SUPABASE_URL/functions/v1/FUNCTION_NAME',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer YOUR_SERVICE_ROLE_KEY'
    ),
    body := '{}'::jsonb
  );
```

## Manual Testing

### Test the Complete Flow

1. **Fetch latest standings:**
```sql
SELECT trigger_standings_fetch();
```

2. **Calculate team form:**
```sql
SELECT trigger_team_form_fetch();
```

3. **Schedule previews for today's matches:**
```sql
SELECT trigger_preview_scheduling();
```

4. **Check scheduled previews:**
```sql
SELECT * FROM match_preview_data WHERE status = 'scheduled';
```

5. **Post a preview immediately (for testing):**
```sql
SELECT trigger_preview_posting();
```

### Test Individual Match Preview

```sql
-- Compose a preview for a specific fixture
SELECT
  net.http_post(
    url := 'YOUR_SUPABASE_URL/functions/v1/compose-match-preview',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer YOUR_SERVICE_ROLE_KEY'
    ),
    body := jsonb_build_object(
      'fixture_id', 12345,
      'schedule_for_9am', false
    )
  );
```

## Example Match Preview Output

```
⚽ PREMIER LEAGUE PREVIEW

West Ham United 🆚 Nottingham Forest
📅 Saturday, 6th January
⏰ 15:00

📊 LEAGUE POSITIONS
🏠 West Ham United: 14th (23 pts)
✈️ Nottingham Forest: 17th (21 pts)

🔥 CRUCIAL MATCH: Both teams in relegation battle!

📈 RECENT FORM (Last 5)
🏠 West Ham United: ❌ ✅ 🟨 ❌ ❌
   3 game losing streak
✈️ Nottingham Forest: ❌ ❌ ✅ 🟨 ❌

🏥 TEAM NEWS
🏠 West Ham United: Paquetá, Antonio unavailable
✈️ Nottingham Forest: Gibbs-White out

💡 BETTING INSIGHT
A closely matched contest - expect a tight affair with both teams fighting for every point.

📱 Get all the latest odds and place your bets on PuntLeague!

#PremierLeague #WestHam #Forest #WestHamForest #Football #PuntLeague #MatchPreview #BettingTips
```

## Monitoring

### Check Cron Job Status
```sql
SELECT * FROM get_match_preview_cron_status();
```

### View Recent Previews
```sql
SELECT
  mpd.preview_title,
  mpd.status,
  mpd.scheduled_post_time,
  mpd.posted_at,
  sf.home_team_id,
  sf.away_team_id
FROM match_preview_data mpd
JOIN soccer_fixtures sf ON sf.id = mpd.fixture_id
ORDER BY mpd.created_at DESC
LIMIT 10;
```

### Check League Standings Freshness
```sql
SELECT
  league_name,
  COUNT(*) as teams,
  MAX(last_updated) as last_updated
FROM league_standings
GROUP BY league_name;
```

## Troubleshooting

### No previews being generated
- Check if fixtures exist: `SELECT * FROM soccer_fixtures WHERE status = 'upcoming' AND start_time >= NOW();`
- Check if standings are populated: `SELECT * FROM league_standings LIMIT 5;`
- Check if form data exists: `SELECT * FROM team_form_detailed LIMIT 5;`

### Previews not posting to Facebook
- Verify Facebook credentials: `SELECT * FROM social_media_credentials WHERE platform = 'facebook';`
- Check for failed posts: `SELECT * FROM match_preview_data WHERE status = 'failed';`
- Review post failures: `SELECT * FROM post_failures ORDER BY created_at DESC LIMIT 10;`

### Missing team data
- Ensure teams have badge URLs: `UPDATE soccer_teams SET badge_url = 'URL' WHERE id = TEAM_ID;`
- Re-fetch standings to populate badges: `SELECT trigger_standings_fetch();`

## Next Steps

1. **Set up BetsAPI credentials** (already done)
2. **Run initial data fetch:**
   ```sql
   SELECT trigger_standings_fetch();
   SELECT trigger_team_form_fetch();
   ```
3. **Configure cron jobs** in Supabase Dashboard
4. **Test with upcoming fixture:**
   ```sql
   SELECT trigger_preview_scheduling();
   ```
5. **Monitor first automated post** at 9am matchday

## Support

For issues or questions, check:
- Edge Function logs in Supabase Dashboard
- Database query results for data availability
- Facebook API error messages in `post_failures` table
