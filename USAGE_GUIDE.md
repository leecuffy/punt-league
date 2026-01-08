# Usage Guide

## Getting Started

### 1. Admin Dashboard Access

The analytics dashboard is admin-only. To set yourself as admin:

```sql
-- Run this in Supabase SQL Editor
UPDATE auth.users
SET raw_app_meta_data = raw_app_meta_data || '{"role": "admin"}'::jsonb
WHERE email = 'your-email@example.com';
```

Then navigate to the Analytics tab to view:
- Real-time metrics
- User growth charts
- Revenue breakdowns
- Affiliate performance

### 2. Testing Odds Comparison

1. Go to the Home tab
2. Click "Place Bet" button
3. Odds comparison modal will appear showing UK bookmakers
4. Click any bookmaker to track affiliate click
5. Click X to close

To disable odds comparison:
1. Go to Settings tab
2. Toggle off "Show Best Odds"
3. Place bet again - no modal will appear

### 3. Tracking Custom Events

In your bet placement code:

```typescript
import { analytics } from '@/lib/analytics';

// After user places bet
await analytics.trackBetPlaced({
  bet_id: generateBetId(),
  bet_type: 'single', // or 'accumulator', 'system', etc.
  legs: 1,
  odds: 2.5,
  stake: 20,
  potential_return: 50,
});
```

### 4. Monitoring User Activity

Track screen views automatically:

```typescript
import { analytics } from '@/lib/analytics';
import { useEffect } from 'react';

export default function MyScreen() {
  useEffect(() => {
    analytics.trackScreenView('my-screen');
  }, []);

  return <View>...</View>;
}
```

### 5. Ad Revenue Tracking

When showing ads:

```typescript
// On ad impression
await analytics.trackAdImpression(
  'banner-home-1',      // ad unit ID
  'AdMob',              // ad network
  'home_top_banner',    // placement
  0.02                  // estimated revenue
);

// On ad click
await analytics.trackAdClick(
  impressionId,         // from impression response
  'banner',             // ad type
  0.25                  // click revenue
);
```

### 6. Subscription Tracking

Track subscription lifecycle:

```typescript
// User starts trial
await analytics.trackSubscriptionEvent(
  'trial_start',
  'premium',
  0
);

// User subscribes
await analytics.trackSubscriptionEvent(
  'subscribe',
  'premium',
  9.99
);

// User cancels
await analytics.trackSubscriptionEvent(
  'cancel',
  'premium',
  0
);
```

### 7. Leaderboard Engagement

Track when users view leaderboards:

```typescript
// User enters leaderboard screen
const startTime = Date.now();

// User leaves leaderboard screen
const timeSpent = Math.floor((Date.now() - startTime) / 1000);
await analytics.trackLeaderboardView(leagueId, timeSpent);
```

### 8. Custom Odds Integration

To integrate real bookmaker odds (replace mock data):

```typescript
// In components/OddsComparisonModal.tsx, replace loadBookmakerOdds():

const loadBookmakerOdds = async () => {
  try {
    // Call your odds API
    const response = await fetch(`/api/odds?bet=${betId}`);
    const realOdds = await response.json();

    const { data: partners } = await supabase
      .from('affiliate_partners')
      .select('*')
      .eq('is_active', true);

    const oddsData = partners.map(partner => {
      const bookmakerOdds = realOdds.find(o => o.bookmaker_id === partner.id);
      return {
        id: partner.id,
        bookmaker_name: partner.bookmaker_name,
        odds: bookmakerOdds?.odds || betOdds,
        // ... rest of mapping
      };
    });

    setBookmakers(oddsData.sort((a, b) => b.odds - a.odds));
  } catch (error) {
    console.error('Failed to load odds:', error);
  }
};
```

### 9. Managing Bookmaker Partners

Add new bookmaker:

```sql
INSERT INTO affiliate_partners (
  partner_name,
  bookmaker_name,
  logo_url,
  commission_rate,
  tracking_url,
  is_active
) VALUES (
  'Coral',
  'Coral',
  'https://example.com/coral-logo.png',
  30.00,
  'https://coral.com?ref=yourapp',
  true
);
```

Disable bookmaker:

```sql
UPDATE affiliate_partners
SET is_active = false
WHERE bookmaker_name = 'Coral';
```

### 10. Handling Affiliate Conversions

When you receive conversion webhooks from bookmakers:

```sql
-- Match click to conversion
INSERT INTO affiliate_conversions (
  click_id,
  conversion_date,
  commission_amount,
  status
)
SELECT
  ac.id,
  NOW(),
  25.00,
  'pending'
FROM affiliate_clicks ac
WHERE ac.user_id = 'user-uuid'
  AND ac.bookmaker_id = 'bookmaker-uuid'
  AND ac.timestamp > NOW() - INTERVAL '30 days'
ORDER BY ac.timestamp DESC
LIMIT 1;
```

### 11. Data Retention & Cleanup

Clean old activity logs (run monthly):

```sql
-- Delete activity logs older than 90 days
DELETE FROM user_activity_log
WHERE timestamp < NOW() - INTERVAL '90 days';

-- Keep aggregated data
-- daily_active_users, revenue_daily_summary remain untouched
```

### 12. Exporting Analytics Data

Query for custom reports:

```sql
-- Revenue by source, last 30 days
SELECT
  date,
  ad_revenue,
  subscription_revenue,
  affiliate_revenue,
  total_revenue
FROM revenue_daily_summary
WHERE date >= CURRENT_DATE - INTERVAL '30 days'
ORDER BY date DESC;

-- Top performing bookmakers
SELECT
  ap.bookmaker_name,
  COUNT(ac.id) as total_clicks,
  COUNT(aconv.id) as conversions,
  SUM(aconv.commission_amount) as total_commission
FROM affiliate_partners ap
LEFT JOIN affiliate_clicks ac ON ap.id = ac.bookmaker_id
LEFT JOIN affiliate_conversions aconv ON ac.id = aconv.click_id
WHERE ac.timestamp >= CURRENT_DATE - INTERVAL '30 days'
GROUP BY ap.id, ap.bookmaker_name
ORDER BY total_commission DESC;
```

### 13. User Privacy & Data Deletion

Handle user data deletion requests:

```sql
-- Delete all user analytics data
DELETE FROM user_sessions WHERE user_id = 'user-uuid';
DELETE FROM user_activity_log WHERE user_id = 'user-uuid';
DELETE FROM ad_impressions WHERE user_id = 'user-uuid';
DELETE FROM ad_clicks WHERE user_id = 'user-uuid';
DELETE FROM subscription_events WHERE user_id = 'user-uuid';
DELETE FROM affiliate_clicks WHERE user_id = 'user-uuid';
DELETE FROM leaderboard_engagement WHERE user_id = 'user-uuid';
DELETE FROM user_preferences WHERE user_id = 'user-uuid';
```

### 14. Monitoring Dashboard Performance

Enable realtime updates in dashboard:

```typescript
// In app/admin.tsx, add subscription
useEffect(() => {
  const channel = supabase
    .channel('analytics-updates')
    .on(
      'postgres_changes',
      { event: 'INSERT', schema: 'public', table: 'daily_active_users' },
      (payload) => {
        // Refresh dashboard data
        loadDashboardData();
      }
    )
    .subscribe();

  return () => {
    supabase.removeChannel(channel);
  };
}, []);
```

### 15. Testing Checklist

Before production:
- [ ] Set admin role for your account
- [ ] Test odds comparison modal
- [ ] Verify user can disable affiliate offers
- [ ] Check analytics dashboard loads
- [ ] Confirm all charts render correctly
- [ ] Test on iOS, Android, and Web
- [ ] Verify RLS policies work (non-admin can't see dashboard)
- [ ] Test event tracking for all key actions
- [ ] Validate bookmaker links open correctly
- [ ] Check responsible gambling resources display

## Troubleshooting

### Dashboard shows no data
- Ensure your account has admin role
- Check if any events have been tracked
- Verify date range includes tracked events

### Odds comparison not showing
- Check user preferences (Settings tab)
- Ensure bookmakers are active in database
- Verify Supabase connection

### Events not being tracked
- Check Supabase connection
- Verify user is authenticated
- Look for errors in console
- Ensure RLS policies allow inserts

## Best Practices

1. **Batch Events**: Don't track every tiny action - batch meaningful events
2. **Privacy First**: Always respect user opt-out preferences
3. **Test Affiliates**: Use test/staging bookmaker accounts before production
4. **Monitor Costs**: Track Supabase database size and API usage
5. **Cache Aggressively**: Cache dashboard data to reduce database load
6. **Validate Data**: Sanity check metrics - 1000% growth might be a bug!
7. **Document Changes**: Keep track of bookmaker partnerships and commission rates
8. **Regular Backups**: Export important analytics data regularly
