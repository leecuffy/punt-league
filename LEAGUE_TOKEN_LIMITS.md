# League Rules & Settings Guide

This document explains the league customization features including token limits, duration settings, and archiving.

## Overview

League creators can now customize their leagues with:
1. **Optional Daily Token Limit** (10-100 tokens) - Prevents players with larger bankrolls from dominating
2. **League Duration** (1-12 months) - Sets how long the league will run before ending
3. **Automatic Archiving** - Ended leagues are archived and preserved for viewing

These features create more balanced and time-bound competitions where strategy matters more than raw token count.

## Global League

The Global League is a special league where:
- All users are automatically enrolled upon signup
- Duration is always 1 month
- Cannot be left by users
- Automatically archives when the month ends
- A new Global League is created automatically when the previous one ends
- Historical Global Leagues are viewable in the "Archived" tab
- Preserves leaderboards and rankings for historical reference

## Feature Details

### Creating Leagues with Token Limits

When creating a league, users can:
1. Toggle the "Daily Token Limit" option
2. Set a value between 10 and 100 tokens
3. Leave it disabled for unlimited betting

The token limit is stored in the `leagues.max_tokens_per_day` column.

### How It Works

When enabled, each league member can only bet up to the specified amount per day within that league. For example:

- League has a 50 token daily limit
- Player has 1000 tokens total
- Player can only place bets totaling 50 tokens per day in this league
- Player can use remaining tokens in other leagues or outside of leagues

### League Duration

When creating a league, you must set a duration:
1. Range: 1-12 months
2. Default: 1 month
3. Cannot be changed after creation

The league automatically calculates and displays:
- Exact end date based on creation date + duration
- Time remaining (e.g., "15 days left", "2 months left")
- Status when ended ("Ended")

Duration benefits:
- **Defined Competition Period**: Clear start and end dates
- **Seasonal Leagues**: Create monthly, quarterly, or annual competitions
- **Fresh Starts**: Regularly refresh leaderboards and rankings
- **Time-Limited Goals**: Encourages consistent participation

### League Archiving

When a league's duration expires, it automatically gets archived:

**Archiving Process:**
1. League duration expires (created_at + duration_months passes)
2. System marks league as archived
3. League moves to "Archived" tab
4. All historical data is preserved (leaderboards, bets, members)
5. League becomes read-only

**Viewing Archived Leagues:**
- Navigate to the "Archived" tab in My Leagues
- See all ended leagues you participated in
- View final standings and statistics
- Archived leagues display an "ARCHIVED" badge
- Cannot place new bets in archived leagues

**Global League Archiving:**
- When the monthly Global League ends, it's automatically archived
- A new Global League is created immediately
- All users are auto-enrolled in the new Global League
- Previous Global Leagues remain viewable for historical reference

### Token Limit Benefits

- **Fair Competition**: Players with fewer tokens can compete fairly
- **Strategic Play**: Encourages careful bet selection rather than volume betting
- **Balanced Leagues**: Creates more engaging competition among friends
- **Optional**: League creators can choose whether to enforce this rule

## Implementation

### Database Schema

```sql
-- Token limit column (optional)
ALTER TABLE leagues
ADD COLUMN max_tokens_per_day integer
CHECK (max_tokens_per_day IS NULL OR (max_tokens_per_day >= 10 AND max_tokens_per_day <= 100));

-- Duration column (required, defaults to 1)
ALTER TABLE leagues
ADD COLUMN duration_months integer
DEFAULT 1
CHECK (duration_months >= 1 AND duration_months <= 12);

-- Archiving columns
ALTER TABLE leagues
ADD COLUMN archived boolean DEFAULT false NOT NULL,
ADD COLUMN archived_at timestamptz;

-- Indexes for performance
CREATE INDEX idx_leagues_archived ON leagues(archived);
CREATE INDEX idx_leagues_active_end_date ON leagues(created_at, duration_months) WHERE archived = false;
```

### Enforcing Token Limits

To enforce token limits when placing bets, you need to:

1. **Check if the bet is for a league**
2. **Check if that league has a token limit**
3. **Calculate tokens already used today**
4. **Validate the new bet doesn't exceed the limit**

### Example Enforcement Code

Add this validation to your bet placement logic:

```typescript
// In your bet placement function (e.g., in index.tsx handlePlaceBet)

async function validateLeagueBetLimit(
  userId: string,
  leagueId: string | null,
  stakeAmount: number
): Promise<{ valid: boolean; message?: string }> {
  if (!leagueId) {
    return { valid: true };
  }

  // Get league token limit
  const { data: league } = await supabase
    .from('leagues')
    .select('max_tokens_per_day')
    .eq('id', leagueId)
    .single();

  if (!league?.max_tokens_per_day) {
    return { valid: true };
  }

  // Calculate tokens used today in this league
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const { data: todaysBets } = await supabase
    .from('bets')
    .select('stake_amount')
    .eq('user_id', userId)
    .eq('league_id', leagueId)
    .gte('created_at', today.toISOString());

  const tokensUsedToday = todaysBets?.reduce(
    (sum, bet) => sum + bet.stake_amount,
    0
  ) || 0;

  const newTotal = tokensUsedToday + stakeAmount;

  if (newTotal > league.max_tokens_per_day) {
    return {
      valid: false,
      message: `League daily limit exceeded. You've used ${tokensUsedToday}/${league.max_tokens_per_day} tokens today. This bet would exceed the limit.`,
    };
  }

  return { valid: true };
}

// Use it before placing a bet:
const validation = await validateLeagueBetLimit(userId, leagueId, stake);
if (!validation.valid) {
  Alert.alert('Token Limit Exceeded', validation.message);
  return;
}
```

### Where to Add Validation

Add token limit validation in these locations:

1. **Frontend** (app/(tabs)/index.tsx)
   - In the `handlePlaceBet` function
   - Before inserting the bet into the database
   - Show user-friendly error message

2. **Backend/Edge Functions** (if you add bet processing)
   - Validate server-side for security
   - Prevent bypassing frontend validation

### Calculating League End Date

Calculate the league end date dynamically:

```typescript
function getLeagueEndDate(createdAt: string, durationMonths: number): Date {
  const created = new Date(createdAt);
  const endDate = new Date(created);
  endDate.setMonth(endDate.getMonth() + durationMonths);
  return endDate;
}

function getTimeRemaining(createdAt: string, durationMonths: number): string {
  const endDate = getLeagueEndDate(createdAt, durationMonths);
  const now = new Date();
  const daysRemaining = Math.ceil((endDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));

  if (daysRemaining < 0) return 'Ended';
  if (daysRemaining === 0) return 'Ends today';
  if (daysRemaining === 1) return '1 day left';
  if (daysRemaining < 30) return `${daysRemaining} days left`;

  const monthsRemaining = Math.floor(daysRemaining / 30);
  return monthsRemaining === 1 ? '1 month left' : `${monthsRemaining} months left`;
}
```

### Archive Management Functions

The system includes SQL functions to manage league archiving:

```sql
-- Function to archive all expired leagues
CREATE OR REPLACE FUNCTION archive_ended_leagues()
RETURNS void AS $$
BEGIN
  UPDATE leagues
  SET
    archived = true,
    archived_at = NOW()
  WHERE archived = false
    AND created_at + (duration_months || ' months')::interval < NOW();
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to get or create active global league
-- Automatically creates a new Global League if current one expired
CREATE OR REPLACE FUNCTION get_or_create_global_league()
RETURNS uuid AS $$
DECLARE
  active_global_id uuid;
  new_global_id uuid;
BEGIN
  -- Check for active global league (not archived)
  SELECT id INTO active_global_id
  FROM leagues
  WHERE name = 'Global League'
    AND created_by IS NULL
    AND archived = false
  LIMIT 1;

  -- If no active global league exists, create one
  IF active_global_id IS NULL THEN
    -- Archive old global leagues
    UPDATE leagues
    SET archived = true, archived_at = NOW()
    WHERE name = 'Global League'
      AND created_by IS NULL
      AND archived = false
      AND created_at + (duration_months || ' months')::interval < NOW();

    -- Create new global league
    new_global_id := gen_random_uuid();
    INSERT INTO leagues (id, name, description, created_by, is_private, entry_code, max_members, duration_months, archived, created_at)
    VALUES (new_global_id, 'Global League', 'Welcome to the Global League!', NULL, false, NULL, NULL, 1, false, NOW());

    -- Add all users to new global league
    INSERT INTO league_members (league_id, user_id, role, joined_at)
    SELECT new_global_id, id, 'member', NOW()
    FROM auth.users;

    active_global_id := new_global_id;
  END IF;

  RETURN active_global_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
```

**Usage:**
- Call `archive_ended_leagues()` periodically (e.g., via cron job) to archive expired leagues
- `get_or_create_global_league()` is called automatically when users sign up

## Database Queries

### Get league details including duration and archive status

```sql
SELECT
  id,
  name,
  max_tokens_per_day,
  duration_months,
  created_at,
  archived,
  archived_at,
  created_at + (duration_months || ' months')::interval as end_date
FROM leagues
WHERE id = 'league-id';
```

### Get active leagues (not archived)

```sql
SELECT *
FROM leagues
WHERE archived = false;
```

### Get archived leagues for a user

```sql
SELECT l.*
FROM leagues l
INNER JOIN league_members lm ON lm.league_id = l.id
WHERE lm.user_id = 'user-id'
  AND l.archived = true
ORDER BY l.archived_at DESC;
```

### Get league token limit

```sql
SELECT max_tokens_per_day
FROM leagues
WHERE id = 'league-id';
```

### Calculate user's daily usage

```sql
SELECT COALESCE(SUM(stake_amount), 0) as tokens_used_today
FROM bets
WHERE user_id = 'user-id'
  AND league_id = 'league-id'
  AND created_at >= CURRENT_DATE;
```

### Get leagues with token limits

```sql
SELECT *
FROM leagues
WHERE max_tokens_per_day IS NOT NULL;
```

## UI Display

### League Tabs

The My Leagues screen has two tabs:
1. **Active Tab** - Shows all active leagues (not archived)
2. **Archived Tab** - Shows all ended leagues for historical reference

### League Badges

Leagues display multiple types of badges:

1. **Token Limit Badge** (blue) - if token limit is set:
```
Daily Limit: 50 tokens
```

2. **Duration Badge** (orange) - always shown:
```
15 days left
2 months left
Ended
```

3. **Archived Badge** (gray) - shown on archived leagues:
```
ARCHIVED
```

These badges appear on:
- League cards in the "My Leagues" screen
- League details view
- Displayed side by side in a flexible row

### Archived League Display

Archived leagues are visually distinct:
- Slightly faded appearance (70% opacity)
- Gray border around the card
- "ARCHIVED" badge next to the league name
- Cannot join or place bets in archived leagues
- All historical data and leaderboards remain viewable

## Best Practices

1. **Default to No Limit**: Don't force token limits on all leagues
2. **Clear Communication**: Show remaining daily tokens to users
3. **Daily Reset**: Limits reset at midnight (00:00 local time)
4. **Validation**: Always validate limits server-side
5. **User Feedback**: Show clear error messages when limits are reached

## Future Enhancements

Consider adding:

- **Extended Duration Options**: Weekly limits or custom date ranges
- **Different Limits by Bet Type**: Higher limits for certain types of bets
- **Dynamic Limits**: Adjust based on league size or activity
- **Token Limit Presets**: Quick selection (e.g., "Casual: 20", "Competitive: 50", "Pro: 100")
- **Dashboard Widget**: Show remaining daily tokens per league
- **League Extensions**: Allow extending duration before it ends
- **End-of-League Reports**: Summary statistics when league ends
- **Recurring Leagues**: Auto-create new private league when one ends
- **Export Historical Data**: Download archived league data as CSV
- **Archive Search**: Search through archived leagues by name or date

## Testing

### Testing Token Limits

1. Create a league with a small limit (e.g., 10 tokens)
2. Place bets up to the limit
3. Try to exceed the limit - should be blocked
4. Wait until next day - limit should reset
5. Verify tokens can be used in other leagues without restriction

### Testing Duration

1. Create a league with 1 month duration
2. Verify the "time remaining" badge displays correctly
3. Check that the end date is calculated as created_at + 1 month
4. For testing ended leagues, you can manually update the created_at date in the database:
   ```sql
   UPDATE leagues
   SET created_at = NOW() - INTERVAL '2 months'
   WHERE id = 'test-league-id' AND duration_months = 1;
   ```
5. Verify "Ended" status displays for expired leagues
6. Test with different durations (1, 3, 6, 12 months)

### Testing Archiving

1. **Manual Archive Test:**
   ```sql
   -- Create a test league that ended
   UPDATE leagues
   SET created_at = NOW() - INTERVAL '2 months',
       duration_months = 1
   WHERE id = 'test-league-id';

   -- Run the archive function
   SELECT archive_ended_leagues();

   -- Verify league is archived
   SELECT archived, archived_at FROM leagues WHERE id = 'test-league-id';
   ```

2. **UI Archive Test:**
   - Go to My Leagues screen
   - Check that archived league appears in "Archived" tab
   - Verify "Active" tab count decreased
   - Confirm "ARCHIVED" badge displays on archived leagues
   - Verify archived league has faded appearance

3. **Global League Test:**
   - Manually archive the current Global League:
     ```sql
     UPDATE leagues
     SET archived = true, archived_at = NOW()
     WHERE name = 'Global League' AND created_by IS NULL AND archived = false;
     ```
   - Trigger user signup or call `get_or_create_global_league()`
   - Verify new Global League is created with 1 month duration
   - Check all users are enrolled in the new Global League
   - Confirm old Global League appears in Archived tab

4. **Historical Data Preservation:**
   - Archive a league with existing bets and leaderboard
   - Verify leaderboard data still displays in archived league
   - Confirm member list is preserved
   - Check that bet history remains accessible
