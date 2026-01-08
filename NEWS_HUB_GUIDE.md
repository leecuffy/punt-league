# LeaguePunt News Hub - Complete Guide

## Overview

The LeaguePunt News Hub is a complete, production-ready sports news platform with full monetization features, analytics tracking, and modern social feed UI. This guide covers setup, configuration, and all features.

---

## Features Implemented

### Core News Features
- Modern social feed layout with infinite scroll
- Hero story card (featured article)
- News articles from external APIs (Bing News)
- LeaguePunt Insights (original analysis)
- Quick Bites (short updates, max 280 chars)
- Category filtering (Football, Boxing, F1, Trending, Community)
- User reactions (like, love, fire, sad, angry)
- Bookmarking system
- Light/Dark mode support
- Smooth animations and lazy loading
- Auto-refresh feed every 30 minutes

### Monetization Features
- Sponsored posts with click tracking
- Ad impression tracking
- Affiliate link tracking (tickets, merch, gear, fantasy)
- Analytics dashboard for revenue tracking
- Performance metrics (DAU, impressions, clicks)

### Admin Features
- News management dashboard
- One-click news fetching
- Add custom insights and quick bites
- View analytics and performance metrics
- Sponsored content management (via database)

---

## Database Schema

### Tables Created

#### `news_categories`
Categories for organizing content (Football, Boxing, F1, Trending, Community).

#### `news_articles`
News articles fetched from external APIs with:
- Title, description, content
- Source information
- Image URLs
- Hero and trending flags
- View and reaction counts

#### `news_insights`
Original LeaguePunt analysis articles with:
- Title and content
- Author information
- Featured flag
- Engagement metrics

#### `quick_bites`
Short news updates (max 280 characters) for quick consumption.

#### `sponsored_posts`
Paid brand content with:
- Campaign tracking
- Impression/click counting
- Active date ranges
- Target impression goals

#### `news_reactions`
User engagement tracking for all content types.

#### `news_bookmarks`
Saved content for authenticated users.

#### `news_impressions`
View tracking for analytics (supports anonymous users).

#### `affiliate_clicks`
Affiliate link performance tracking.

---

## Setup Instructions

### 1. Get Bing News API Key

1. Go to [Azure Portal](https://portal.azure.com)
2. Create a Bing Search resource
3. Navigate to Keys and Endpoint
4. Copy your API key

### 2. Add API Key to Database

Run this SQL command in your Supabase SQL editor:

```sql
INSERT INTO api_credentials (service_name, api_key, is_active)
VALUES ('bing_news', 'YOUR_BING_NEWS_API_KEY_HERE', true)
ON CONFLICT (service_name) DO UPDATE
SET api_key = EXCLUDED.api_key, is_active = true;
```

Replace `YOUR_BING_NEWS_API_KEY_HERE` with your actual key.

### 3. Trigger Initial News Fetch

Go to the Admin panel in your app and click "Fetch Latest News" or run:

```sql
SELECT net.http_post(
  url := current_setting('app.supabase_url') || '/functions/v1/fetch-sports-news',
  headers := jsonb_build_object('Authorization', 'Bearer ' || current_setting('app.supabase_service_role_key'))
);
```

### 4. Verify Automation

The system automatically:
- Fetches news every 30 minutes
- Updates hero story based on latest articles
- Marks trending articles based on engagement
- Archives settled bets after 24 hours

---

## Using the News Hub

### For Users

1. **Browse News**: Open the app and scroll through the home page to see the latest sports news
2. **Filter by Category**: Tap category chips to filter content
3. **React to Posts**: Tap heart icon to like articles
4. **Bookmark Articles**: Tap bookmark icon to save for later
5. **View Full Articles**: Tap any article to open in browser

### For Admins

1. **Access Admin Panel**: Navigate to Admin tab
2. **View Statistics**:
   - Total articles, insights, quick bites
   - 24-hour impressions
   - Reaction counts
   - Affiliate click tracking

3. **Fetch Latest News**: Click "Fetch Latest News" button to manually trigger news sync

4. **Add LeaguePunt Insights**:
   - Click "Add Insight"
   - Enter title and content
   - Submit to publish

5. **Add Quick Bites**:
   - Click "Add Quick Bite"
   - Enter content (max 280 chars)
   - Submit to publish

---

## Monetization Strategy

### Revenue Streams

1. **Sponsored Posts**
   - Insert sponsored content into feed every 5 articles
   - Track impressions and clicks
   - Charge per impression or per click

2. **Affiliate Links**
   - Track clicks on tickets, merch, gear, fantasy links
   - Earn commission on conversions
   - View performance in admin dashboard

3. **Premium Subscriptions** (already implemented)
   - Ad-free experience
   - Exclusive insights
   - Early access to news

4. **Banner Ads** (infrastructure ready)
   - Existing banner system can display ad creatives
   - Track impressions via news_impressions table

### Analytics Available

- Daily Active Users (DAU)
- Impressions per user
- Engagement rate (reactions / impressions)
- Affiliate click-through rate
- Revenue per user (when monetization active)

---

## Adding Sponsored Content

To add a sponsored post, insert into database:

```sql
INSERT INTO sponsored_posts (
  title,
  description,
  image_url,
  link_url,
  sponsor_name,
  campaign_id,
  start_date,
  end_date,
  is_active,
  target_impressions
) VALUES (
  'Your Sponsored Title',
  'Compelling description',
  'https://example.com/image.jpg',
  'https://sponsor-landing-page.com',
  'Sponsor Brand Name',
  'CAMPAIGN_2025_Q1',
  NOW(),
  NOW() + INTERVAL '30 days',
  true,
  100000
);
```

---

## Customization

### Change News Categories

Update `news_categories` table:

```sql
UPDATE news_categories SET is_active = false WHERE slug = 'boxing';
INSERT INTO news_categories (name, slug, icon, sort_order)
VALUES ('Tennis', 'tennis', 'circle', 6);
```

### Adjust News Fetch Frequency

The cron job runs every 30 minutes. To change:

```sql
SELECT cron.unschedule('fetch-sports-news-job');
SELECT cron.schedule(
  'fetch-sports-news-job',
  '*/15 * * * *',  -- Every 15 minutes
  $$SELECT net.http_post(...)$$
);
```

### Change Ad Frequency

In `components/NewsFeed.tsx`, update:

```typescript
const AD_FREQUENCY = 5;  // Show ad every 5 articles
```

---

## Troubleshooting

### News Not Fetching

1. Check API key is active:
   ```sql
   SELECT * FROM api_credentials WHERE service_name = 'bing_news';
   ```

2. Check cron job status:
   ```sql
   SELECT * FROM cron.job WHERE jobname = 'fetch-sports-news-job';
   ```

3. View recent errors in admin dashboard

### No Articles Showing

1. Verify articles exist:
   ```sql
   SELECT COUNT(*) FROM news_articles;
   ```

2. Check categories are active:
   ```sql
   SELECT * FROM news_categories WHERE is_active = true;
   ```

### Sponsored Posts Not Showing

1. Check date ranges are valid
2. Verify `is_active = true`
3. Ensure `start_date <= NOW() AND end_date >= NOW()`

---

## Performance Optimization

### Database Indexes

All necessary indexes are created automatically. Key indexes:
- `idx_news_articles_published` - Fast article sorting
- `idx_news_articles_hero` - Quick hero article lookup
- `idx_news_impressions_content` - Efficient analytics queries

### Caching

- News feed uses React state caching
- Infinite scroll loads pages incrementally
- Images loaded lazily

### Rate Limiting

- Bing News API: 1000 calls/month (free tier)
- Edge function timeout: 50 seconds
- Delays between API calls to avoid rate limits

---

## API Reference

### Edge Functions

#### `fetch-sports-news`
Fetches latest news from Bing News API.

**Endpoint**: `POST /functions/v1/fetch-sports-news`

**Response**:
```json
{
  "success": true,
  "totalArticles": 95,
  "newArticles": 23,
  "categoriesProcessed": 5,
  "errors": []
}
```

---

## Future Enhancements

Potential additions:
- Push notifications for breaking news
- Personalized news feed based on user preferences
- Video content support
- Podcast integration
- Live scores integration with news
- Community-generated content
- News commenting system

---

## Support

For issues or questions:
1. Check admin dashboard for system status
2. Review error logs in Supabase dashboard
3. Verify all edge functions are deployed
4. Check database migrations are applied

---

## Summary

You now have a complete, production-ready sports news platform with:
- Automated news fetching every 30 minutes
- Modern social feed UI with engagement features
- Full monetization infrastructure
- Analytics and performance tracking
- Admin management dashboard
- Scalable architecture

The system is ready for launch and can generate revenue through sponsored content, affiliate links, and premium subscriptions immediately.
