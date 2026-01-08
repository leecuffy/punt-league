# Quick Start: Setting Up Ads

## 3 Ways to Add Ads

### ⚡ Option 1: Use the App (Easiest)
1. Open your app
2. Go to **Settings** tab
3. Scroll down to **Reward Ads** section
4. Click **+ Add Ad**
5. Fill in the form:
   - **Title**: "Earn 50 Tokens!"
   - **Description**: "Watch this video and earn tokens"
   - **Image URL**: Copy from [Pexels](https://pexels.com)
   - **Ad Type**: Choose video, interactive, or image
   - **Duration**: 30 seconds
   - **Token Reward**: 50 tokens
   - **Daily Limit**: 10 views per day
6. Click **Create Ad**

### 💻 Option 2: Use Supabase Dashboard
1. Go to [supabase.com/dashboard](https://supabase.com/dashboard)
2. Select your project
3. Click **Table Editor** in sidebar
4. Find `reward_ads` table
5. Click **Insert row** button
6. Fill in the fields and save

### 🔧 Option 3: Run SQL
Open Supabase SQL Editor and run:

```sql
INSERT INTO reward_ads (
  title, description, image_url, ad_type,
  duration_seconds, token_reward, priority
) VALUES (
  'Earn 50 Tokens!',
  'Watch this video to earn tokens',
  'https://images.pexels.com/photos/3756767/pexels-photo-3756767.jpeg',
  'video',
  30,
  50,
  10
);
```

## Where Users See Ads

Users tap the **Earn** tab (gift icon) in the bottom navigation to browse and watch ads.

## Key Settings

- **Token Reward**: How many tokens users earn (10-100 recommended)
- **Duration**: How long to watch in seconds (5-30 recommended)
- **Daily Limit**: Max views per user per day (5-15 recommended)
- **Priority**: Higher numbers show first (1-10 scale)
- **Active**: Toggle to enable/disable ads

## Free Stock Image Sources

- [Pexels](https://pexels.com) - Free high-quality photos
- [Unsplash](https://unsplash.com) - Free beautiful images
- Use the image URL directly in your ads

## Recommended Token Values

| Duration | Token Reward |
|----------|--------------|
| 5-10s    | 10-25 tokens |
| 15-20s   | 25-40 tokens |
| 30s+     | 50-75 tokens |

## Testing

1. Add a test ad with 5 tokens, 5 seconds
2. Go to Earn tab
3. Watch the ad
4. Verify tokens appear in Wallet tab

## Need Help?

See the full [ADS_SETUP_GUIDE.md](./ADS_SETUP_GUIDE.md) for detailed documentation.
