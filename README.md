# Token Gaming Platform

Complete token-based gaming platform with analytics, leagues, badges, automated betting settlement, and integrated support system.

## Features

### Token Economy
- **Token Wallet**: Virtual currency system with no real-money value
- **Reward Ads**: Users earn tokens by watching video ads
- **Daily Rewards**: Automatic token bonuses for active users
- **Token Limits**: League-based daily earning caps to maintain balance

### Leagues & Competition
- **Global Leagues**: Automatic enrollment in time-limited competitions
- **League Tiers**: Bronze, Silver, Gold, Platinum, Diamond
- **Leaderboards**: Real-time rankings and position tracking
- **League Archiving**: Completed leagues automatically archived with winner history

### Badges & Achievements
- **Achievement System**: 20+ unique badges to unlock
- **Badge Categories**: Beginner, Earning, Social, League, Special
- **Progress Tracking**: Automatic badge awarding based on user activity
- **Badge Display**: Showcase earned badges on profile

### Reward Ads System
- **Video Ads**: 5-30 second ads with token rewards
- **Interactive Ads**: Engaging content with higher rewards
- **Image Ads**: Quick view ads for instant tokens
- **Daily Limits**: Per-ad view limits to prevent abuse
- **Ad Management**: Full admin interface in Settings

### Chat & Social
- **League Chat**: Chat rooms for each league
- **Global Chat**: Community-wide discussions
- **Direct Messages**: Private user-to-user messaging
- **Message History**: Persistent chat storage

### Analytics Dashboard
- **User Metrics**: DAU, MAU, retention tracking
- **Token Economy**: Track token distribution and usage
- **Engagement Analytics**: Leaderboard activity, session duration
- **Ad Performance**: View metrics, completion rates, token payouts

### Betting System
- **Horse Racing**: UK, Ireland, Australia & USA coverage
- **Soccer Betting**: Major leagues with live odds
- **Accumulator Bets**: Multi-selection bet slips
- **Automated Settlement**: Bets settled automatically every 5 minutes
- **Bet References**: Unique tracking IDs for all bets (BTxxxxxx format)
- **Token Betting**: All bets use virtual tokens only

### Support System
- **Built-in Help Desk**: Users can report issues directly in the app
- **Bet Issue Reporting**: Link enquiries to specific bets
- **Admin Management**: Full ticketing system with status tracking
- **Response Tracking**: 5-day response time SLA
- **Message Threads**: Two-way communication between users and support
- **Auto-Admin Assignment**: First user automatically becomes admin

## Project Structure

```
/lib
  supabase.ts           - Supabase client singleton
  analytics.ts          - Analytics tracking service
  badgeTracking.ts      - Badge unlock tracking
  racingApi.ts          - Racing API client

/components
  AdsViewer.tsx         - Reward ads display and viewing
  RewardAdsManagement.tsx - Admin interface for managing ads
  BadgesDisplay.tsx     - User badges showcase
  BannerManagement.tsx  - Banner system management
  EventCard.tsx         - Event display cards

/app/(tabs)
  index.tsx             - Home screen
  racing.tsx            - Horse racing with live odds
  earn.tsx              - Reward ads browsing
  wallet.tsx            - Token balance and history
  leagues.tsx           - League info and leaderboard
  badges.tsx            - Badge collection display
  admin.tsx             - My bets tracking
  settings.tsx          - App settings and ad management

/supabase/functions
  racing-api/           - Edge function proxy for Racing API

/supabase/migrations
  - Complete database schema with RLS policies
  - Token system, leagues, badges, ads
  - Chat and messaging system
  - Racing and betting system
```

## Quick Start

### 1. Automated System Setup (2 minutes)
See **[QUICK_SETUP.md](./QUICK_SETUP.md)** for automated setup guide.

**What's Automated:**
- ✅ First user automatically becomes admin
- ✅ Bet references auto-generated
- ✅ Support system ready immediately

**Quick Steps:**
1. Enable `pg_cron` and `pg_net` extensions in Supabase Dashboard
2. Run: `SELECT setup_automated_settlement();`
3. Done! System monitors and settles bets automatically

### 2. Set Up Authentication
Users can sign up and log in using email/password through Supabase Auth.

### 3. Configure Racing API (Optional)
See **[RACING_API_SETUP.md](./RACING_API_SETUP.md)** for complete guide.

Quick steps:
1. Get API key from [The Racing API](https://www.theracingapi.com/)
2. Add `RACING_API_KEY` secret in Supabase Dashboard
3. Racing tab will show live horse racing data

### 4. Add Reward Ads
See **[QUICK_START_ADS.md](./QUICK_START_ADS.md)** for step-by-step guide.

Quick method:
1. Go to Settings tab in app
2. Scroll to "Reward Ads" section
3. Click "+ Add Ad"
4. Fill in ad details and save

### 5. Test the System
1. Go to Racing tab to view live races
2. Go to Earn tab and watch an ad
3. Check Wallet tab for tokens
4. Join a league in Leagues tab
5. Earn badges in Badges tab

## Database Schema

### Core Tables
- `user_wallets` - Token balances
- `token_transactions` - Transaction history
- `reward_ads` - Ad definitions
- `reward_ad_views` - View tracking

### Leagues System
- `leagues` - League definitions and settings
- `league_members` - User enrollments
- `leaderboards` - Rankings and positions

### Badges System
- `badges` - Badge definitions
- `user_badges` - Earned badges
- `badge_progress` - Progress tracking

### Betting System
- `race_bets` - Horse racing bets with references
- `soccer_bets` - Soccer bets with references
- `accumulator_bets` - Multi-selection bets
- `settlement_job_logs` - Automated settlement tracking

### Support System
- `bet_enquiries` - User support tickets
- `enquiry_responses` - Message threads
- `admin_users` - Admin permissions and roles

### Social Features
- `league_chat_messages` - League chat
- `global_chat_messages` - Global chat
- `direct_messages` - Private messages

### Analytics
- `user_sessions` - Session tracking
- `user_activity_log` - Event logging
- `daily_active_users` - DAU metrics

## Usage Examples

### Tracking Events

```typescript
import { analytics } from '@/lib/analytics';

// Track screen views
await analytics.trackScreenView('earn');

// Track ad views
await analytics.trackAdImpression('ad-123', 'custom', 'earn_tab', 50);

// Track token transactions
// (Automatic via database functions)
```

### Tracking Badge Progress

```typescript
import { badgeTracking } from '@/lib/badgeTracking';

// Track ad watching
await badgeTracking.trackAdWatch(userId);

// Track token earning
await badgeTracking.trackTokensEarned(userId, 100);

// Track league joining
await badgeTracking.trackLeagueJoined(userId);
```

### Managing Ads

See **[ADS_SETUP_GUIDE.md](./ADS_SETUP_GUIDE.md)** for complete documentation.

```sql
-- Quick SQL insert
INSERT INTO reward_ads (title, description, image_url, ad_type, duration_seconds, token_reward)
VALUES ('Earn 50 Tokens!', 'Watch this video', 'https://...', 'video', 30, 50);
```

### Using the Support System

```typescript
// Users can create enquiries from the app
// Navigate to Support tab → New Enquiry

// Check system status (SQL)
SELECT check_system_status();

// Manually trigger settlement as admin
SELECT manual_trigger_settlement();

// View settlement logs
SELECT * FROM settlement_job_logs
ORDER BY executed_at DESC
LIMIT 10;
```

### Automated Settlement

```sql
-- Schedule automated settlement (one-time setup)
SELECT setup_automated_settlement();

-- Check settlement statistics
SELECT * FROM get_settlement_statistics(7);  -- Last 7 days

-- View all cron jobs
SELECT * FROM cron.job;
```

## Token Economy

### Earning Tokens
- Watch reward ads (5-75 tokens)
- Daily login bonuses (10-25 tokens)
- League participation rewards
- Achievement unlocks

### Using Tokens
- Currently cosmetic/status only
- No real-money value
- Cannot be exchanged or transferred

### Daily Limits
Leagues enforce daily token earning limits:
- Bronze: 500 tokens/day
- Silver: 750 tokens/day
- Gold: 1000 tokens/day
- Platinum: 1500 tokens/day
- Diamond: 2000 tokens/day

## Security

### Row Level Security (RLS)
All tables protected with RLS policies:
- Users can only access their own data
- Public read for leagues and badges
- Admin-only access for analytics

### Token Safety
- All transactions logged and auditable
- Daily limits prevent abuse
- Server-side validation for all rewards

## Best Practices

### Ad Setup
1. Start with 3-5 test ads
2. Use varied rewards (10-75 tokens)
3. Mix ad types (video, interactive, image)
4. Set reasonable daily limits (5-10 views)
5. Monitor completion rates

### Token Balance
1. Keep earning opportunities balanced
2. Monitor daily token distribution
3. Adjust league limits as needed
4. Track token velocity in analytics

### User Engagement
1. Promote badge collection
2. Highlight league rankings
3. Keep ads fresh and updated
4. Reward consistent daily users

## Documentation

- **[RACING_API_SETUP.md](./RACING_API_SETUP.md)** - Horse racing API integration guide
- **[QUICK_START_ADS.md](./QUICK_START_ADS.md)** - Fast ad setup guide
- **[ADS_SETUP_GUIDE.md](./ADS_SETUP_GUIDE.md)** - Complete ads documentation
- **[BADGES_GUIDE.md](./BADGES_GUIDE.md)** - Badge system guide
- **[LEAGUE_TOKEN_LIMITS.md](./LEAGUE_TOKEN_LIMITS.md)** - Token limits info
- **[USAGE_GUIDE.md](./USAGE_GUIDE.md)** - App usage guide

## Support

For issues or questions about the platform, check the documentation files or contact support.

## Important Notes

- Tokens have NO real-money value
- This is NOT real-money gambling
- All features use virtual currency only
- Age verification not required for token-only system
