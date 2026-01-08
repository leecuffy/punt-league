# Pre-Match Team News Posting System

Automatically post Premier League team news to Facebook 1 hour before kickoff.

## Overview

The system monitors upcoming Premier League fixtures and automatically creates Facebook posts 50-70 minutes before kickoff. Posts include team lineups, injuries, form guides, and betting insights.

## How It Works

### 1. Automatic Detection
- A cron job runs every 10 minutes checking for fixtures starting in 50-70 minutes
- Only Premier League matches are included
- Prioritizes major matches (derbies, top 6 clashes)
- Rate limited to max 10 posts per day

### 2. Post Generation
Two types of posts are created:

**A) Detailed Team News Post** (when team news is available):
- Team lineups for both sides
- Injury and suspension list
- Recent form guide
- Betting insights and value bets
- Manager quotes and tactical notes

**B) Generic Pre-Match Post** (for major matches without detailed news):
- Match details and countdown
- League information
- Call-to-action to place bets
- Relevant hashtags

### 3. Smart Posting Logic
- Fixtures marked as `is_major_match = true` are prioritized
- Each fixture is posted only once (tracked via `team_news_posted` flag)
- Posts are queued immediately when conditions are met
- Existing `process-scheduled-posts` cron job publishes to Facebook

## Admin Interface

### Accessing Team News Management

1. Navigate to Admin tab in the app
2. Scroll to "Team News Management" section
3. View upcoming Premier League fixtures (next 7 days)

### Adding Team News

1. Click "Add News" or "Edit News" on any fixture
2. Fill in available information:
   - **Home Lineup**: Formation, starting XI, substitutes
   - **Away Lineup**: Formation, starting XI, substitutes
   - **Injuries & Suspensions**: List affected players
   - **Form Guide**: Recent results, statistics
   - **Betting Insights**: Value bets, odds analysis
   - **Additional Notes**: Manager quotes, tactical analysis
3. Click "Save Team News"

### Managing Fixtures

**Mark as Major Match**
- Click "Mark Major" to prioritize the fixture
- System will post even without detailed team news
- Major matches: Premier League derbies, top 6 clashes

**Reset Post Status**
- Click "Reset Post" if fixture was already posted
- Allows the fixture to be posted again
- Useful if you add more team news after initial post

## Database Tables

### `soccer_fixtures` - New Columns

| Column | Type | Description |
|--------|------|-------------|
| `team_news` | JSONB | Stores lineup, injuries, form data |
| `team_news_posted` | boolean | Tracks if pre-match post was made |
| `team_news_updated_at` | timestamp | When team news was last updated |
| `is_major_match` | boolean | Prioritizes important fixtures |

### Team News JSON Structure

```json
{
  "home_lineup": "4-3-3: Player1, Player2...",
  "away_lineup": "4-2-3-1: Player1, Player2...",
  "injuries": "Smith (hamstring), Jones (suspension)",
  "form_guide": "Home: WWLDW, Away: DWLLL",
  "betting_insights": "Over 2.5 goals looks value at 2.10",
  "notes": "Manager confirms rotation for midweek game",
  "updated_at": "2025-12-30T12:00:00Z"
}
```

## Functions

### `generate_prematch_team_news_post()`
Main function that:
- Finds fixtures in 50-70 minute window
- Checks rate limits (10/day)
- Creates Facebook post
- Marks fixture as posted
- Logs to `sync_job_logs`

### `format_team_news_content()`
Helper function that:
- Takes team news JSON
- Formats into Facebook post content
- Adds hashtags and call-to-action

### `mark_major_matches()`
Utility function that:
- Auto-marks all Premier League matches as major
- Identifies top 6 clashes and derbies
- Runs on migration and can be triggered manually

## Cron Job

**Name**: `prematch-team-news-checker`
**Schedule**: `*/10 * * * *` (every 10 minutes)
**Function**: `generate_prematch_team_news_post()`
**Active**: 24/7

## Monitoring

### Check Recent Posts
```sql
SELECT
  post_type,
  content,
  status,
  scheduled_for,
  created_at
FROM social_media_posts
WHERE post_type = 'prematch_team_news'
ORDER BY created_at DESC
LIMIT 10;
```

### Check Cron Job Status
```sql
SELECT * FROM sync_job_logs
WHERE job_type = 'prematch_team_news_post'
ORDER BY started_at DESC
LIMIT 10;
```

### View Fixtures Awaiting Posts
```sql
SELECT
  sf.id,
  ht.name as home_team,
  at.name as away_team,
  sf.start_time,
  sf.is_major_match,
  sf.team_news IS NOT NULL as has_team_news,
  sf.team_news_posted,
  EXTRACT(EPOCH FROM (sf.start_time - NOW())) / 60 as minutes_until
FROM soccer_fixtures sf
JOIN soccer_teams ht ON sf.home_team_id = ht.id
JOIN soccer_teams at ON sf.away_team_id = at.id
WHERE sf.league_name = 'England Premier League'
  AND sf.status = 'upcoming'
  AND sf.team_news_posted = false
  AND sf.start_time >= NOW()
ORDER BY sf.start_time ASC;
```

## Manual Testing

### Trigger Post Immediately
```sql
SELECT generate_prematch_team_news_post();
```

### Reset Fixture for Re-Posting
```sql
UPDATE soccer_fixtures
SET team_news_posted = false
WHERE id = YOUR_FIXTURE_ID;
```

### Mark Match as Major
```sql
UPDATE soccer_fixtures
SET is_major_match = true
WHERE id = YOUR_FIXTURE_ID;
```

## Rate Limiting

- **Daily Limit**: 10 pre-match posts per day
- **Cooldown**: None (relies on daily limit only)
- **Priority**: Major matches with team news posted first
- **Fallback**: Major matches without team news if quota available

## Troubleshooting

### No Posts Being Created

1. Check fixtures exist in 50-70 minute window:
   ```sql
   SELECT * FROM soccer_fixtures
   WHERE start_time BETWEEN NOW() + INTERVAL '50 minutes'
   AND NOW() + INTERVAL '70 minutes'
   AND league_name = 'England Premier League';
   ```

2. Check if daily limit reached:
   ```sql
   SELECT COUNT(*) FROM social_media_posts
   WHERE created_at > NOW() - INTERVAL '24 hours'
   AND post_type = 'prematch_team_news';
   ```

3. Check cron job is running:
   ```sql
   SELECT * FROM cron.job WHERE jobname = 'prematch-team-news-checker';
   ```

4. Check recent errors:
   ```sql
   SELECT * FROM sync_job_logs
   WHERE job_type = 'prematch_team_news_post'
   AND status = 'error'
   ORDER BY started_at DESC
   LIMIT 5;
   ```

### Posts Not Publishing to Facebook

- Posts are queued with `status = 'queued'`
- Existing `process-scheduled-posts` cron job publishes them
- Check Facebook credentials are configured
- Verify `scheduled_for` time is in the past

## Best Practices

1. **Add Team News Early**: Input team news as soon as lineups are announced
2. **Mark Important Matches**: Use "Mark Major" for derbies and big games
3. **Review Generated Posts**: Check `social_media_posts` table after posting
4. **Monitor Engagement**: Track which post types get better engagement
5. **Update Information**: Edit team news if lineup changes before kickoff

## Future Enhancements

Potential improvements:
- Auto-fetch team news from external API
- Support for Championship and other leagues
- Custom timing per fixture (e.g., 2 hours for major games)
- A/B testing different post formats
- Integration with team news RSS feeds
- Automatic posting to Twitter/X and Instagram
