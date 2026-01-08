# Reward Ads Setup Guide

This guide explains how to set up and manage reward ads in your application.

## Overview

The reward ads system allows users to watch ads and earn tokens. Ads are stored in the `reward_ads` table in your Supabase database.

## Quick Setup

### Method 1: Using Supabase Dashboard (Easiest)

1. Go to your Supabase Dashboard: https://supabase.com/dashboard
2. Select your project
3. Navigate to **Table Editor**
4. Find the `reward_ads` table
5. Click **Insert row** to add a new ad

### Method 2: Direct SQL Insert

Run this SQL in your Supabase SQL Editor:

```sql
INSERT INTO reward_ads (
  title,
  description,
  image_url,
  click_url,
  ad_type,
  duration_seconds,
  token_reward,
  priority,
  daily_view_limit,
  is_active
) VALUES (
  'Earn 50 Tokens!',
  'Watch this 30-second video to earn 50 tokens',
  'https://images.pexels.com/photos/3756767/pexels-photo-3756767.jpeg',
  'https://your-advertiser-url.com',
  'video',
  30,
  50,
  10,
  10,
  true
);
```

## Ad Fields Explained

| Field | Type | Description |
|-------|------|-------------|
| `title` | Text | Ad headline (e.g., "Earn 50 Tokens!") |
| `description` | Text | Longer description of the ad |
| `image_url` | Text | URL to the ad image (use Pexels or any image URL) |
| `click_url` | Text | URL users visit when clicking the ad |
| `ad_type` | Text | Type of ad: 'video', 'interactive', or 'image' |
| `duration_seconds` | Number | How long users must watch (in seconds) |
| `token_reward` | Number | How many tokens users earn |
| `priority` | Number | Display order (higher = shown first) |
| `daily_view_limit` | Number | Max times a user can watch per day |
| `is_active` | Boolean | Whether the ad is currently available |

## Ad Types

- **video**: Requires users to watch for the full duration
- **interactive**: Interactive content with viewing requirement
- **image**: Static image ad with minimal viewing time

## Best Practices

1. **Token Rewards**: Balance between user engagement and token economy
   - Quick ads (5-10s): 10-25 tokens
   - Medium ads (15-20s): 25-40 tokens
   - Long ads (30s+): 50+ tokens

2. **Daily Limits**: Prevent abuse while allowing engagement
   - Recommended: 5-10 views per ad per day

3. **Image URLs**: Use high-quality images
   - Pexels: https://pexels.com (free stock photos)
   - Unsplash: https://unsplash.com (free stock photos)
   - Your own CDN/hosting

4. **Priority**: Use to control ad rotation
   - High priority (8-10): Premium ads
   - Medium priority (4-7): Standard ads
   - Low priority (1-3): Filler ads

## Sample Ads

### Quick Bonus Ad
```sql
INSERT INTO reward_ads VALUES (
  gen_random_uuid(),
  'Quick 10 Token Bonus',
  'View this special offer for instant tokens',
  'https://images.pexels.com/photos/5632402/pexels-photo-5632402.jpeg',
  'https://example.com/offer',
  'image',
  5,
  10,
  true,
  15,
  1,
  now(),
  now()
);
```

### Video Ad
```sql
INSERT INTO reward_ads VALUES (
  gen_random_uuid(),
  'Watch & Earn 50 Tokens',
  'Watch this 30-second video about our partner',
  'https://images.pexels.com/photos/3756767/pexels-photo-3756767.jpeg',
  'https://partner-site.com',
  'video',
  30,
  50,
  true,
  5,
  10,
  now(),
  now()
);
```

## Using the Management Component

You can add the `RewardAdsManagement` component to any admin screen:

```typescript
import RewardAdsManagement from '@/components/RewardAdsManagement';

export default function AdminScreen() {
  return (
    <ScrollView>
      <RewardAdsManagement />
    </ScrollView>
  );
}
```

## Checking Ad Performance

View ad statistics with SQL:

```sql
-- View total views per ad
SELECT
  ra.title,
  COUNT(rav.id) as total_views,
  COUNT(CASE WHEN rav.completed THEN 1 END) as completed_views,
  SUM(rav.tokens_earned) as total_tokens_paid
FROM reward_ads ra
LEFT JOIN reward_ad_views rav ON ra.id = rav.ad_id
GROUP BY ra.id, ra.title
ORDER BY total_views DESC;

-- View user engagement
SELECT
  DATE(viewed_at) as date,
  COUNT(DISTINCT user_id) as unique_viewers,
  COUNT(*) as total_views,
  SUM(tokens_earned) as tokens_distributed
FROM reward_ad_views
WHERE completed = true
GROUP BY DATE(viewed_at)
ORDER BY date DESC;
```

## Troubleshooting

### Users can't see ads
- Check `is_active = true` in database
- Verify they haven't exceeded `daily_view_limit`
- Ensure image URLs are valid and accessible

### Tokens not being awarded
- Verify user watched full `duration_seconds`
- Check database function `complete_reward_ad_view()` is working
- Ensure `user_wallets` table exists

### Ad images not loading
- Use HTTPS URLs only
- Test image URL in browser first
- Consider hosting on CDN for reliability

## Support

For issues or questions:
1. Check Supabase logs in dashboard
2. Verify database tables and functions are properly set up
3. Test with sample ads first before production ads
