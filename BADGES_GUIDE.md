# Badges & Achievements System

This guide explains how the badges and achievements system works and how to integrate bet win tracking.

## Overview

The badges system tracks four types of achievements:

1. **Login Streak Badges** - Awarded for consecutive daily logins
2. **Biggest Win Badges** (Monthly) - Awarded for winning large amounts in a single bet
3. **Highest Odds Badges** (Monthly) - Awarded for winning bets with high odds
4. **Total Tokens Won Badges** (Monthly) - Awarded for accumulating tokens over a month

## Database Structure

### Tables

- `badges` - Defines all available badges with criteria
- `user_badges` - Tracks which badges users have earned
- `user_stats` - Stores user achievement statistics

### Functions

- `update_login_streak(p_user_id)` - Updates login streak and awards streak badges
- `process_bet_win(p_user_id, p_tokens_won, p_odds)` - Processes bet wins and awards badges
- `check_and_award_streak_badges(p_user_id, p_streak)` - Internal function to award streak badges
- `update_monthly_stats()` - Resets monthly stats (should be called monthly)

## Badge Tiers

Each achievement type has 4 tiers:

### Login Streak
- Bronze: 7 days
- Silver: 30 days
- Gold: 90 days
- Platinum: 365 days

### Biggest Win (Monthly)
- Bronze: 1,000 tokens
- Silver: 5,000 tokens
- Gold: 10,000 tokens
- Platinum: 50,000 tokens

### Highest Odds (Monthly)
- Bronze: 5.0x odds
- Silver: 10.0x odds
- Gold: 20.0x odds
- Platinum: 50.0x odds

### Total Tokens Won (Monthly)
- Bronze: 10,000 tokens
- Silver: 50,000 tokens
- Gold: 100,000 tokens
- Platinum: 500,000 tokens

## Usage

### Tracking Login Streak

Login tracking is automatically handled when the home screen loads. The system:
1. Checks if the user logged in today
2. Updates the streak (increments or resets)
3. Awards any qualifying streak badges

```typescript
import { badgeTracking } from '@/lib/badgeTracking';

// Already integrated in app/(tabs)/index.tsx
await badgeTracking.trackLogin(userId);
```

### Tracking Bet Wins

When a bet is resolved as a win, call the `trackBetWin` function:

```typescript
import { badgeTracking } from '@/lib/badgeTracking';

// Example: When settling a winning bet
const tokensWon = bet.potential_payout - bet.stake_amount; // Or use potential_payout
const odds = bet.odds_value;

await badgeTracking.trackBetWin(userId, tokensWon, odds);
```

#### Integration Points

You need to integrate bet win tracking wherever bets are resolved. Common places:

1. **Admin Panel** - When manually settling bets
2. **Automated Settlement** - In a cron job or edge function that settles bets
3. **Bet Resolution Endpoint** - In any API that marks bets as won

Example integration in bet settlement:

```typescript
// When marking a bet as won
await supabase
  .from('bets')
  .update({ status: 'won', settled_at: new Date().toISOString() })
  .eq('id', betId);

// Get bet details
const { data: bet } = await supabase
  .from('bets')
  .select('*')
  .eq('id', betId)
  .single();

// Track the win for badges
if (bet) {
  const tokensWon = bet.potential_payout;
  await badgeTracking.trackBetWin(bet.user_id, tokensWon, bet.odds_value);
}
```

### Viewing User Stats

```typescript
import { badgeTracking } from '@/lib/badgeTracking';

const stats = await badgeTracking.getUserStats(userId);
console.log(stats);
// {
//   current_streak: 5,
//   longest_streak: 10,
//   current_month_biggest_win: 2500,
//   current_month_biggest_odds: 12.5,
//   current_month_tokens_won: 15000
// }
```

### Checking Newly Earned Badges

```typescript
import { badgeTracking } from '@/lib/badgeTracking';

// Get badges earned in the last 24 hours
const newBadges = await badgeTracking.getNewlyEarnedBadges(userId);

// Get badges earned since a specific date
const customDate = new Date('2024-01-01');
const recentBadges = await badgeTracking.getNewlyEarnedBadges(userId, customDate);
```

## UI Components

### BadgesDisplay Component

The main badges UI is in `components/BadgesDisplay.tsx`. It shows:
- All available badges grouped by type
- Earned vs locked badges
- Progress towards unearned badges
- Current user stats

### Badges Screen

Access badges via the "Badges" tab in the bottom navigation.

## Monthly Reset

Monthly badges (win, odds, tokens) reset at the start of each month. You should set up a cron job or scheduled edge function to call:

```sql
SELECT update_monthly_stats();
```

This resets all users' monthly statistics to prepare for the new month.

## Customization

### Adding New Badges

Insert new badges into the `badges` table:

```sql
INSERT INTO badges (name, description, badge_type, criteria_value, icon, tier)
VALUES ('Super Streak', 'Log in for 180 consecutive days', 'streak', 180, 'flame', 'gold');
```

### Modifying Criteria

Update existing badge criteria:

```sql
UPDATE badges
SET criteria_value = 100000
WHERE name = 'Epic Winner';
```

## Testing

To test the badge system:

1. **Login Streak**: Log in on consecutive days to earn streak badges
2. **Bet Wins**: Process bet wins with various amounts and odds using `badgeTracking.trackBetWin()`
3. **View Progress**: Check the Badges tab to see earned badges and progress

## Troubleshooting

If badges aren't being awarded:

1. Check that RLS policies allow badge insertions
2. Verify the user_stats table exists and has data
3. Check the database function logs for errors
4. Ensure `trackLogin()` is called on app load
5. Ensure `trackBetWin()` is called when bets are settled

## Database Queries

Get all earned badges for a user:

```sql
SELECT ub.*, b.*
FROM user_badges ub
JOIN badges b ON b.id = ub.badge_id
WHERE ub.user_id = 'user-id-here'
ORDER BY ub.earned_at DESC;
```

Get user's monthly progress:

```sql
SELECT
  current_month_biggest_win,
  current_month_biggest_odds,
  current_month_tokens_won
FROM user_stats
WHERE user_id = 'user-id-here';
```
