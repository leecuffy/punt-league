# League Daily Loss Limit System

This guide explains how the daily loss limit system works in leagues and how to use it in your application.

## Overview

The league creator can set a daily loss cap that limits how much players can lose per day in league competition. This creates a fair playing field while still rewarding successful players.

## How It Works

### Player-Relative Days

Each player's "Day 1" begins when they join the league. This means:
- Player A joins on Monday → Monday is their Day 1
- Player B joins on Wednesday → Wednesday is their Day 1
- On Friday:
  - Player A is on Day 5
  - Player B is on Day 3

This allows players to join leagues at any time without being disadvantaged.

### The Rolling Balance System

The daily loss limit = **Current Wallet Balance + Daily Loss Cap**

Example:
- League daily cap: 100 tokens
- Day 1 (player's first day): Player starts with 10 tokens (from daily reward)
  - Can lose up to: 10 + 100 = 110 tokens
  - Player wins 50 tokens, now has 60 tokens
- Day 2 (player's second day): Player starts with 60 tokens
  - Can lose up to: 60 + 100 = 160 tokens
  - Player loses everything, back to 0 tokens
- Day 3 (player's third day): Player has 10 tokens (new daily reward)
  - Can lose up to: 10 + 100 = 110 tokens

### Key Points

1. **Players always get 10 tokens/day** - This doesn't change
2. **Limit grows with success** - Win more, risk more
3. **Limit resets based on balance** - Lose everything, back to base limit
4. **Bets always process** - Even beyond the limit
5. **Only league standings affected** - Bets beyond limit don't count

## Database Schema

### New Table: `league_daily_loss_tracking`

Tracks daily losses per user per league using player-relative days:

```sql
CREATE TABLE league_daily_loss_tracking (
  id uuid PRIMARY KEY,
  user_id uuid REFERENCES auth.users(id),
  league_id uuid REFERENCES leagues(id),
  league_day_number integer NOT NULL, -- Day 1, 2, 3... since joining
  tracking_date date DEFAULT CURRENT_DATE, -- Calendar date for audit
  total_losses_today numeric DEFAULT 0,
  starting_balance integer DEFAULT 0,
  last_updated timestamptz,
  UNIQUE(user_id, league_id, league_day_number)
);
```

The `league_day_number` is calculated from the player's `joined_at` date in `league_members`. Day 1 = join date, Day 2 = next day, etc.

### Updated Tables

**leagues**
- `max_tokens_per_day` renamed to `daily_loss_cap`
- Represents the base daily limit set by league creator
- Range: 10-100 tokens (nullable for unlimited)

**race_bets & soccer_bets**
- Added `league_id` field (links bet to a league)
- Added `counts_for_league` boolean flag
- `true` = bet counts towards league standings
- `false` = bet was beyond daily limit, doesn't count

## Functions Available

### 1. Get Player's Day Number

```sql
SELECT get_player_league_day_number(user_id, league_id);
```

Returns which day the player is on in the league (1, 2, 3, etc.).
Day 1 starts when they join. Returns 0 if not a member.

### 2. Get Daily Loss Limit

```sql
SELECT get_daily_loss_limit(user_id, league_id);
```

Returns the current daily loss limit for a user in a specific league.
Returns NULL if the league has no limit set.

### 3. Check If Bet Counts

```sql
SELECT check_bet_counts_for_league(user_id, league_id, stake_amount);
```

Returns `true` if placing this bet would still count towards the league.
Returns `false` if the bet would exceed the daily limit.

## Frontend Integration

### When Creating a League

```typescript
const createLeague = async (leagueName: string, dailyLossCap?: number) => {
  const { data, error } = await supabase
    .from('leagues')
    .insert({
      name: leagueName,
      daily_loss_cap: dailyLossCap, // 10-100 or null for unlimited
      created_by: userId,
      // ... other fields
    });
};
```

### Before Placing a Bet

```typescript
// Get current daily limit
const { data: limitData } = await supabase
  .rpc('get_daily_loss_limit', {
    p_user_id: userId,
    p_league_id: leagueId
  });

const dailyLimit = limitData; // null = unlimited

// Get today's losses
const { data: tracking } = await supabase
  .from('league_daily_loss_tracking')
  .select('total_losses_today')
  .eq('user_id', userId)
  .eq('league_id', leagueId)
  .eq('tracking_date', new Date().toISOString().split('T')[0])
  .maybeSingle();

const lossesToday = tracking?.total_losses_today || 0;

// Check if bet would count
const { data: willCount } = await supabase
  .rpc('check_bet_counts_for_league', {
    p_user_id: userId,
    p_league_id: leagueId,
    p_stake: betAmount
  });

// Show warning if bet won't count
if (!willCount) {
  alert('This bet is beyond your daily limit and will not count towards league standings.');
}
```

### Placing a Bet

```typescript
const placeBet = async (leagueId: uuid, stake: number, selection: string) => {
  // Check if bet counts
  const { data: countsForLeague } = await supabase
    .rpc('check_bet_counts_for_league', {
      p_user_id: userId,
      p_league_id: leagueId,
      p_stake: stake
    });

  // Place the bet - system automatically sets counts_for_league flag
  const { data, error } = await supabase
    .from('race_bets')
    .insert({
      user_id: userId,
      league_id: leagueId,
      stake_tokens: stake,
      selection: selection,
      counts_for_league: countsForLeague, // Explicitly set the flag
      // ... other fields
    });
};
```

### Displaying User's Status

```typescript
const LeagueLimitStatus = ({ userId, leagueId }) => {
  const [limit, setLimit] = useState<number | null>(null);
  const [used, setUsed] = useState(0);
  const [balance, setBalance] = useState(0);
  const [dayNumber, setDayNumber] = useState(0);

  useEffect(() => {
    const fetchStatus = async () => {
      // Get player's day number
      const { data: dayData } = await supabase
        .rpc('get_player_league_day_number', {
          p_user_id: userId,
          p_league_id: leagueId
        });

      // Get limit
      const { data: limitData } = await supabase
        .rpc('get_daily_loss_limit', {
          p_user_id: userId,
          p_league_id: leagueId
        });

      // Get today's losses for this player's current day
      const { data: tracking } = await supabase
        .from('league_daily_loss_tracking')
        .select('total_losses_today')
        .eq('user_id', userId)
        .eq('league_id', leagueId)
        .eq('league_day_number', dayData)
        .maybeSingle();

      // Get wallet balance
      const { data: wallet } = await supabase
        .from('user_wallets')
        .select('token_balance')
        .eq('user_id', userId)
        .single();

      setDayNumber(dayData || 0);
      setLimit(limitData);
      setUsed(tracking?.total_losses_today || 0);
      setBalance(wallet?.token_balance || 0);
    };

    fetchStatus();
  }, [userId, leagueId]);

  if (limit === null) {
    return <Text>No daily limit set</Text>;
  }

  const remaining = limit - used;
  const percentage = (used / limit) * 100;

  return (
    <View>
      <Text>League Day: {dayNumber}</Text>
      <Text>Daily Limit: {limit} tokens</Text>
      <Text>Used Today: {used} tokens</Text>
      <Text>Remaining: {remaining} tokens</Text>
      <Text>Wallet Balance: {balance} tokens</Text>
      <ProgressBar percentage={percentage} />
    </View>
  );
};
```

## Automatic Processing

The system automatically:

1. **Tracks losses** when bets are placed (via triggers)
2. **Adjusts for wins** when bets are settled (via triggers)
3. **Updates leaderboards** to only count eligible bets
4. **Resets tracking** each day (date-based)

## Testing the System

### Test Case 1: Normal Usage

1. Create league with 100 token daily cap
2. User has 50 tokens
3. User can lose up to 150 tokens today
4. Place 100 token bet - counts
5. Place 60 token bet - doesn't count (would exceed 150)

### Test Case 2: Winning Scenario

1. User has 50 tokens, cap is 100 (limit = 150)
2. Place 100 token bet, lose (losses = 100)
3. Place 50 token bet, WIN 100 tokens
4. Now has 150 tokens, losses = 50 (reduced)
5. Next day: can lose 150 + 100 = 250 tokens

### Test Case 3: Reset After Loss

1. User has 100 tokens, cap is 100 (limit = 200)
2. Loses all 100 tokens (losses = 100)
3. Next day: receives 10 tokens daily reward
4. Can lose 10 + 100 = 110 tokens

## Important Notes

1. **Tracking is per-league** - Each league tracks separately
2. **Player-relative days** - Each player's Day 1 starts when they join the league
3. **Daily reset** - Tracking resets for each player's new day (based on join date)
4. **Wallet balance matters** - Higher balance = higher limit
5. **Bets always process** - Even if they don't count for league
6. **Leaderboards auto-update** - No manual intervention needed
7. **Join anytime** - Players can join leagues at any time without disadvantage

## Troubleshooting

### Bet not counting when it should

Check:
1. Is `daily_loss_cap` set on the league?
2. Is the bet linked to the correct `league_id`?
3. Is today's tracking record correct in `league_daily_loss_tracking`?

### Leaderboard not updating

1. Check that `counts_for_league` is set correctly on bets
2. Verify triggers are enabled on betting tables
3. Manually refresh: `SELECT update_league_leaderboards(league_id);`

### User confused about their limit

Show them:
1. League's daily cap
2. Their current wallet balance
3. Today's losses so far
4. Calculation: balance + cap - losses = remaining
