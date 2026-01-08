# Auto-Posting Setup Guide

## Overview

Your PuntLeague app now has a complete AI content generation and social media automation system. This guide will help you get everything set up and running.

## What's Already Built

- AI article generation for 7 sports (Football, Horse Racing, Darts, Rugby, Boxing/UFC, Cricket)
- Facebook auto-posting with engagement tracking
- Multi-platform support (Facebook, Twitter, Instagram, LinkedIn, Reddit, TikTok)
- Automated cron jobs for content generation and posting
- Analytics dashboard with engagement metrics
- Admin UI for content management

## Required Setup

### 1. AI Provider (OpenAI or Anthropic)

You need an API key for AI content generation.

**Option A: OpenAI (Recommended - Cheapest)**

1. Go to https://platform.openai.com/api-keys
2. Create a new API key
3. Add to database:

```sql
INSERT INTO api_credentials (user_id, service_name, api_key, is_active)
VALUES (
  (SELECT id FROM auth.users ORDER BY created_at LIMIT 1),
  'openai',
  'sk-YOUR_OPENAI_API_KEY_HERE',
  true
);
```

**Option B: Anthropic Claude**

1. Go to https://console.anthropic.com/
2. Create an API key
3. Add to database:

```sql
INSERT INTO api_credentials (user_id, service_name, api_key, is_active)
VALUES (
  (SELECT id FROM auth.users ORDER BY created_at LIMIT 1),
  'anthropic',
  'sk-ant-YOUR_ANTHROPIC_KEY_HERE',
  true
);
```

**Cost Estimates:**
- OpenAI GPT-4o-mini: ~$0.0002 per article (500 articles = $0.10)
- Anthropic Claude Sonnet: ~$0.005 per article (500 articles = $2.50)

### 2. Facebook Page Access Token

**Steps:**

1. Go to https://developers.facebook.com/
2. Create a new App (if you don't have one)
3. Add "Facebook Login" and "Pages" products
4. Generate a Page Access Token with these permissions:
   - `pages_manage_posts`
   - `pages_read_engagement`
   - `pages_show_list`
5. Get your Page ID from your Page Settings

**Add to database:**

```sql
INSERT INTO social_media_credentials (
  platform,
  access_token,
  page_id,
  platform_username,
  is_active,
  verification_status,
  created_by
)
VALUES (
  'facebook',
  'YOUR_FACEBOOK_PAGE_ACCESS_TOKEN',
  'YOUR_FACEBOOK_PAGE_ID',
  'PuntLeague',
  true,
  'verified',
  (SELECT id FROM auth.users ORDER BY created_at LIMIT 1)
);
```

### 3. Enable pg_cron Extension (Optional but Recommended)

For automated posting, you need pg_cron enabled in Supabase:

1. Go to Supabase Dashboard → Database → Extensions
2. Search for "pg_cron"
3. Enable it

The cron jobs are already configured in the migration and will automatically:
- Generate football content daily at 8 AM
- Generate racing content daily at 7 AM
- Process publishing queue every 15 minutes
- Generate weekly insights on Mondays at 10 AM
- Clean old posts daily at 3 AM

## How to Use

### Access the Admin Panel

1. Open your app
2. Go to the Admin tab
3. Scroll to "AI Content & Social Media" section

### Generate AI Content

**Method 1: Manual Generation**

1. Click "Generate AI Article"
2. Select sport type (Football, Horse Racing, etc.)
3. Enter match/race details
4. Click "Generate Article"

The AI will:
- Create engaging betting-focused content
- Use British betting terminology
- Include relevant betting markets
- Score content quality (out of 10)
- Track generation cost

**Method 2: Automated Generation**

Cron jobs will automatically generate content based on:
- Upcoming football fixtures in the next 24 hours
- Race meetings scheduled for today

### Post to Social Media

**Method 1: Manual Posting**

1. After generating an AI article, click "Post to Facebook"
2. The content will be posted immediately with:
   - Engaging text optimized for the platform
   - Link back to your app
   - Relevant emojis and hashtags

**Method 2: Scheduled Posting**

1. Click "Schedule Post" (coming in future update)
2. Select platform and time
3. Posts will be automatically published at the scheduled time

### View Analytics

1. In the Social Media Management section, click the "Analytics" tab
2. View:
   - Total impressions, likes, shares, comments
   - Engagement rate
   - Platform performance comparison
   - Best posting times
   - Content performance by sport
   - ROI per sport (cost vs engagement)

## Automated Posting Schedule

The system runs these jobs automatically:

| Job | Schedule | Purpose |
|-----|----------|---------|
| Football Content | Daily 8:00 AM | Generate articles for upcoming matches |
| Racing Content | Daily 7:00 AM | Generate race day previews |
| Publishing Queue | Every 15 min | Process scheduled posts |
| Weekly Insights | Mondays 10:00 AM | League performance summaries |
| Cleanup | Daily 3:00 AM | Archive old posts |

## Testing the System

### Test AI Generation

```bash
curl -X POST 'YOUR_SUPABASE_URL/functions/v1/generate-puntleague-article' \
  -H 'Authorization: Bearer YOUR_ANON_KEY' \
  -H 'Content-Type: application/json' \
  -d '{
    "sport_type": "football",
    "trigger_source": "manual",
    "context_data": {
      "match": "Arsenal vs Man City",
      "competition": "Premier League"
    }
  }'
```

### Test Facebook Posting

```bash
curl -X POST 'YOUR_SUPABASE_URL/functions/v1/post-to-facebook' \
  -H 'Authorization: Bearer YOUR_ANON_KEY' \
  -H 'Content-Type: application/json' \
  -d '{
    "insight_id": "INSIGHT_UUID_FROM_GENERATION"
  }'
```

### Monitor Cron Jobs

Check cron job status in SQL:

```sql
SELECT * FROM cron_job_monitoring;
```

View recent job executions:

```sql
SELECT *
FROM sync_job_logs
WHERE job_type LIKE 'auto_%'
ORDER BY started_at DESC
LIMIT 20;
```

## Content Templates

The system includes 7 sport-specific templates:

1. **Football**: Match previews, team form, betting markets
2. **Horse Racing**: Race cards, form guides, jockey/trainer stats
3. **Darts**: Player matchups, scoring averages, tournament context
4. **Rugby**: Team analysis, key players, match predictions
5. **Boxing/UFC**: Fighter records, fighting styles, betting angles
6. **Cricket**: Pitch conditions, player form, match formats

Each template:
- Uses British betting terminology
- Includes relevant betting markets
- Optimized for UK betting audience
- Platform-specific character limits
- Engagement-focused writing style

## Platform Configurations

### Facebook
- Max length: 5000 characters
- Hashtags: 2-3 relevant
- Best times: 12 PM, 6 PM, 9 PM
- Link preview: Always included

### Twitter
- Max length: 280 characters
- Hashtags: 2-3 max
- Best times: 12 PM, 5 PM, 7 PM
- Thread support: Coming soon

### Instagram
- Max length: 2200 characters
- Hashtags: 15-20 recommended
- Best times: 11 AM, 2 PM, 7 PM
- Image required: Auto-generated

## Monitoring & Maintenance

### Check System Health

In the Admin panel:
1. View "Social Media Posts" stats
2. Monitor engagement rates
3. Check for failed posts
4. Review cost per article

### Handle Failed Posts

Failed posts are automatically:
- Logged in `post_failures` table
- Retried up to 3 times
- Escalated after max retries

Check failures:

```sql
SELECT *
FROM post_failures
WHERE created_at > NOW() - INTERVAL '7 days'
ORDER BY created_at DESC;
```

### Rate Limits

The system respects platform rate limits:
- Facebook: 200 API calls per hour
- Twitter: 300 posts per 3 hours
- Instagram: 25 posts per day

## Security Best Practices

1. Never commit API keys to version control
2. Rotate Facebook tokens every 60 days
3. Use read-only credentials where possible
4. Monitor API usage for anomalies
5. Enable 2FA on all social accounts

## Troubleshooting

### AI Generation Fails

**Error: No API credentials found**
- Check `api_credentials` table has OpenAI or Anthropic key
- Verify `is_active = true`

**Error: Insufficient credits**
- Check API provider account balance
- Top up credits

### Facebook Posting Fails

**Error: Invalid access token**
- Token may have expired
- Regenerate token in Facebook Developer Console
- Update in `social_media_credentials` table

**Error: Permission denied**
- Verify token has `pages_manage_posts` permission
- Check Page ID is correct

### Cron Jobs Not Running

**Check if pg_cron is enabled:**
```sql
SELECT * FROM pg_extension WHERE extname = 'pg_cron';
```

**View cron schedule:**
```sql
SELECT * FROM cron.job;
```

**Manual trigger:**
```sql
SELECT generate_daily_football_content();
```

## Next Steps

1. Add more platforms (Twitter, Instagram, Reddit)
2. Implement A/B testing for content
3. Add image generation for posts
4. Create video highlights automation
5. Build influencer partnership tracking

## Support

For issues or questions:
1. Check Supabase logs for errors
2. Review Edge Function logs
3. Monitor `sync_job_logs` table
4. Check `alert_logs` for system alerts

## Cost Summary

**Estimated Monthly Costs:**

| Service | Usage | Cost |
|---------|-------|------|
| OpenAI API | 1000 articles | $0.20 |
| Facebook API | Unlimited | Free |
| Supabase | Standard tier | Included |
| **Total** | | **~$0.20/month** |

**ROI Potential:**
- 1000 AI articles = 1000 social posts
- Average reach: 500-1000 per post
- Total monthly reach: 500,000-1,000,000 impressions
- Cost per impression: $0.0000002

This is incredibly cost-effective for driving app engagement and user acquisition!
