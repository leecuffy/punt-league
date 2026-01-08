# Mock Data Setup for Testing

This guide provides SQL scripts to populate your database with realistic demo data for comprehensive testing and App Store screenshots.

## Prerequisites

1. Access to your Supabase SQL Editor
2. A test user account created (or use the script to create one)
3. Backup your database before running these scripts (if using production data)

## Step 1: Create Demo User

Run this in Supabase SQL Editor:

```sql
-- Create demo user in auth.users
-- Note: You may need to create this user via the app's sign-up flow instead
-- Use email: demo@puntleague.com
-- Password: DemoUser123!

-- After creating via app, get the user ID:
SELECT id, email FROM auth.users WHERE email = 'demo@puntleague.com';

-- Store this ID for the next steps, replace 'YOUR_USER_ID' with actual ID
```

## Step 2: Set Up User Profile with Premium Balance

```sql
-- Replace YOUR_USER_ID with the actual user ID from Step 1
DO $$
DECLARE
  demo_user_id UUID := 'YOUR_USER_ID'; -- Replace with actual user ID
BEGIN
  -- Create/update user profile with premium balance
  INSERT INTO user_profiles (id, username, total_tokens, created_at)
  VALUES (
    demo_user_id,
    'DemoChampion',
    5000, -- Starting balance for demo
    NOW()
  )
  ON CONFLICT (id) DO UPDATE SET
    username = 'DemoChampion',
    total_tokens = 5000;

  -- Add premium subscription
  INSERT INTO user_subscriptions (
    user_id,
    subscription_type,
    status,
    current_period_start,
    current_period_end,
    created_at
  )
  VALUES (
    demo_user_id,
    'monthly',
    'active',
    NOW(),
    NOW() + INTERVAL '1 year',
    NOW()
  )
  ON CONFLICT (user_id) DO UPDATE SET
    status = 'active',
    current_period_end = NOW() + INTERVAL '1 year';

  -- Create extended profile for social features
  INSERT INTO user_profiles_extended (
    user_id,
    bio,
    favorite_sport,
    online_status,
    last_seen_at
  )
  VALUES (
    demo_user_id,
    'Top bettor in the league! 🏆',
    'Horse Racing',
    true,
    NOW()
  )
  ON CONFLICT (user_id) DO UPDATE SET
    bio = 'Top bettor in the league! 🏆',
    online_status = true,
    last_seen_at = NOW();

  RAISE NOTICE 'Demo user profile created successfully';
END $$;
```

## Step 3: Enroll in Global League with Top Position

```sql
-- Replace YOUR_USER_ID
DO $$
DECLARE
  demo_user_id UUID := 'YOUR_USER_ID';
  global_league_id UUID;
BEGIN
  -- Get global league ID
  SELECT id INTO global_league_id
  FROM leagues
  WHERE is_global = true
  LIMIT 1;

  -- Enroll in global league
  INSERT INTO league_members (league_id, user_id, joined_at)
  VALUES (global_league_id, demo_user_id, NOW() - INTERVAL '30 days')
  ON CONFLICT (league_id, user_id) DO NOTHING;

  -- Create impressive leaderboard position
  INSERT INTO league_leaderboards (
    league_id,
    user_id,
    total_wagered,
    total_won,
    total_lost,
    net_profit,
    win_rate,
    total_bets,
    current_streak,
    best_streak,
    rank,
    last_updated
  )
  VALUES (
    global_league_id,
    demo_user_id,
    25000, -- Total wagered
    18000, -- Total won
    7000,  -- Total lost
    11000, -- Net profit
    68.5,  -- Win rate percentage
    147,   -- Total bets
    8,     -- Current streak
    15,    -- Best streak
    2,     -- Rank (2nd place looks good for screenshots)
    NOW()
  )
  ON CONFLICT (league_id, user_id) DO UPDATE SET
    total_wagered = 25000,
    total_won = 18000,
    total_lost = 7000,
    net_profit = 11000,
    win_rate = 68.5,
    total_bets = 147,
    current_streak = 8,
    best_streak = 15,
    rank = 2,
    last_updated = NOW();

  RAISE NOTICE 'League enrollment and leaderboard position set';
END $$;
```

## Step 4: Add Winning Bet History

```sql
-- Replace YOUR_USER_ID
DO $$
DECLARE
  demo_user_id UUID := 'YOUR_USER_ID';
  global_league_id UUID;
BEGIN
  SELECT id INTO global_league_id FROM leagues WHERE is_global = true LIMIT 1;

  -- Insert sample winning race bets
  INSERT INTO race_bets (
    user_id,
    league_id,
    race_id,
    runner_id,
    bet_type,
    stake,
    odds,
    potential_return,
    status,
    result,
    placed_at,
    settled_at,
    bet_reference
  )
  VALUES
    -- Recent big win
    (
      demo_user_id, global_league_id, 1, 1,
      'win', 500, 4.5, 2250, 'settled', 'won',
      NOW() - INTERVAL '2 hours', NOW() - INTERVAL '1 hour',
      'RB-' || SUBSTRING(MD5(RANDOM()::TEXT) FROM 1 FOR 8)
    ),
    -- Another win
    (
      demo_user_id, global_league_id, 2, 3,
      'win', 200, 3.2, 640, 'settled', 'won',
      NOW() - INTERVAL '1 day', NOW() - INTERVAL '23 hours',
      'RB-' || SUBSTRING(MD5(RANDOM()::TEXT) FROM 1 FOR 8)
    ),
    -- Pending bet (exciting!)
    (
      demo_user_id, global_league_id, 5, 7,
      'win', 300, 5.0, 1500, 'pending', NULL,
      NOW() - INTERVAL '30 minutes', NULL,
      'RB-' || SUBSTRING(MD5(RANDOM()::TEXT) FROM 1 FOR 8)
    );

  -- Insert sample winning soccer bets
  INSERT INTO soccer_bets (
    user_id,
    league_id,
    fixture_id,
    market_type,
    selection,
    stake,
    odds,
    potential_return,
    status,
    result,
    placed_at,
    settled_at,
    bet_reference
  )
  VALUES
    -- Match winner win
    (
      demo_user_id, global_league_id, 100,
      'match_winner', 'home', 400, 2.1, 840, 'settled', 'won',
      NOW() - INTERVAL '3 hours', NOW() - INTERVAL '1 hour',
      'SB-' || SUBSTRING(MD5(RANDOM()::TEXT) FROM 1 FOR 8)
    ),
    -- BTTS win
    (
      demo_user_id, global_league_id, 101,
      'btts', 'yes', 250, 1.8, 450, 'settled', 'won',
      NOW() - INTERVAL '2 days', NOW() - INTERVAL '1 day',
      'SB-' || SUBSTRING(MD5(RANDOM()::TEXT) FROM 1 FOR 8)
    );

  RAISE NOTICE 'Sample bet history created';
END $$;
```

## Step 5: Create Accumulator Bet

```sql
-- Replace YOUR_USER_ID
DO $$
DECLARE
  demo_user_id UUID := 'YOUR_USER_ID';
  global_league_id UUID;
  acc_bet_id UUID;
BEGIN
  SELECT id INTO global_league_id FROM leagues WHERE is_global = true LIMIT 1;

  -- Create accumulator bet
  INSERT INTO accumulator_bets (
    user_id,
    league_id,
    stake,
    total_odds,
    potential_return,
    status,
    placed_at,
    bet_reference
  )
  VALUES (
    demo_user_id,
    global_league_id,
    100,  -- £100 stake
    12.5, -- Combined odds
    1250, -- Potential return
    'pending',
    NOW() - INTERVAL '1 hour',
    'AB-' || SUBSTRING(MD5(RANDOM()::TEXT) FROM 1 FOR 8)
  )
  RETURNING id INTO acc_bet_id;

  -- Add accumulator legs
  INSERT INTO accumulator_legs (
    accumulator_bet_id,
    fixture_id,
    race_id,
    selection,
    odds,
    status,
    result
  )
  VALUES
    -- First leg (already won)
    (acc_bet_id, 200, NULL, 'Man City to win', 1.5, 'settled', 'won'),
    -- Second leg (already won)
    (acc_bet_id, 201, NULL, 'Liverpool to win', 2.0, 'settled', 'won'),
    -- Third leg (pending - exciting!)
    (acc_bet_id, 202, NULL, 'Arsenal to win', 2.5, 'pending', NULL),
    -- Fourth leg (pending)
    (acc_bet_id, 203, NULL, 'Chelsea BTTS Yes', 1.67, 'pending', NULL);

  RAISE NOTICE 'Sample accumulator created';
END $$;
```

## Step 6: Award Badges and Achievements

```sql
-- Replace YOUR_USER_ID
DO $$
DECLARE
  demo_user_id UUID := 'YOUR_USER_ID';
  badge_rec RECORD;
BEGIN
  -- Give user multiple completed badges
  -- First Bet badge
  INSERT INTO user_badge_progress (user_id, badge_id, current_value, is_completed, completed_at)
  SELECT demo_user_id, id, requirement_value, true, NOW() - INTERVAL '25 days'
  FROM badges WHERE badge_key = 'first_bet'
  ON CONFLICT (user_id, badge_id) DO UPDATE SET
    current_value = EXCLUDED.current_value,
    is_completed = true,
    completed_at = NOW() - INTERVAL '25 days';

  -- High Roller badge (100 bets)
  INSERT INTO user_badge_progress (user_id, badge_id, current_value, is_completed, completed_at)
  SELECT demo_user_id, id, requirement_value, true, NOW() - INTERVAL '10 days'
  FROM badges WHERE badge_key = 'high_roller'
  ON CONFLICT (user_id, badge_id) DO UPDATE SET
    current_value = EXCLUDED.current_value,
    is_completed = true,
    completed_at = NOW() - INTERVAL '10 days';

  -- Lucky Streak badge
  INSERT INTO user_badge_progress (user_id, badge_id, current_value, is_completed, completed_at)
  SELECT demo_user_id, id, requirement_value, true, NOW() - INTERVAL '5 days'
  FROM badges WHERE badge_key = 'lucky_streak'
  ON CONFLICT (user_id, badge_id) DO UPDATE SET
    current_value = EXCLUDED.current_value,
    is_completed = true,
    completed_at = NOW() - INTERVAL '5 days';

  -- Big Winner badge
  INSERT INTO user_badge_progress (user_id, badge_id, current_value, is_completed, completed_at)
  SELECT demo_user_id, id, requirement_value, true, NOW() - INTERVAL '2 days'
  FROM badges WHERE badge_key = 'big_winner'
  ON CONFLICT (user_id, badge_id) DO UPDATE SET
    current_value = EXCLUDED.current_value,
    is_completed = true,
    completed_at = NOW() - INTERVAL '2 days';

  -- Accumulator Master badge
  INSERT INTO user_badge_progress (user_id, badge_id, current_value, is_completed, completed_at)
  SELECT demo_user_id, id, requirement_value, true, NOW() - INTERVAL '1 day'
  FROM badges WHERE badge_key = 'accumulator_master'
  ON CONFLICT (user_id, badge_id) DO UPDATE SET
    current_value = EXCLUDED.current_value,
    is_completed = true,
    completed_at = NOW() - INTERVAL '1 day';

  -- Add some in-progress badges
  INSERT INTO user_badge_progress (user_id, badge_id, current_value, is_completed)
  SELECT demo_user_id, id, requirement_value * 0.75, false
  FROM badges WHERE badge_key = 'legendary_bettor'
  ON CONFLICT (user_id, badge_id) DO UPDATE SET
    current_value = EXCLUDED.current_value;

  RAISE NOTICE 'Badges and achievements awarded';
END $$;
```

## Step 7: Add League Chat History

```sql
-- Replace YOUR_USER_ID
DO $$
DECLARE
  demo_user_id UUID := 'YOUR_USER_ID';
  global_league_id UUID;
  chat_room_id UUID;
BEGIN
  SELECT id INTO global_league_id FROM leagues WHERE is_global = true LIMIT 1;

  -- Get or create global league chat room
  SELECT id INTO chat_room_id
  FROM chat_rooms
  WHERE league_id = global_league_id
  LIMIT 1;

  IF chat_room_id IS NULL THEN
    INSERT INTO chat_rooms (league_id, name, created_at)
    VALUES (global_league_id, 'Global League Chat', NOW())
    RETURNING id INTO chat_room_id;

    -- Add user as participant
    INSERT INTO chat_participants (chat_room_id, user_id)
    VALUES (chat_room_id, demo_user_id);
  END IF;

  -- Add sample messages from demo user
  INSERT INTO chat_messages (chat_room_id, user_id, message, created_at)
  VALUES
    (chat_room_id, demo_user_id, 'Just placed a big accumulator! 🔥', NOW() - INTERVAL '2 hours'),
    (chat_room_id, demo_user_id, 'Who else is backing Arsenal today?', NOW() - INTERVAL '1 hour'),
    (chat_room_id, demo_user_id, 'That race was insane! What a finish!', NOW() - INTERVAL '30 minutes');

  RAISE NOTICE 'Chat history created';
END $$;
```

## Step 8: Add Token Transaction History

```sql
-- Replace YOUR_USER_ID
DO $$
DECLARE
  demo_user_id UUID := 'YOUR_USER_ID';
BEGIN
  -- Daily rewards
  INSERT INTO token_transactions (user_id, amount, transaction_type, description, created_at)
  VALUES
    (demo_user_id, 50, 'daily_reward', 'Daily login reward', NOW() - INTERVAL '1 day'),
    (demo_user_id, 50, 'daily_reward', 'Daily login reward', NOW() - INTERVAL '2 days'),
    (demo_user_id, 50, 'daily_reward', 'Daily login reward', NOW() - INTERVAL '3 days');

  -- Bet winnings
  INSERT INTO token_transactions (user_id, amount, transaction_type, description, created_at)
  VALUES
    (demo_user_id, 1750, 'bet_win', 'Winning bet payout', NOW() - INTERVAL '1 hour'),
    (demo_user_id, 440, 'bet_win', 'Winning bet payout', NOW() - INTERVAL '23 hours'),
    (demo_user_id, 250, 'bet_win', 'Winning bet payout', NOW() - INTERVAL '2 days');

  -- Bet stakes (negative)
  INSERT INTO token_transactions (user_id, amount, transaction_type, description, created_at)
  VALUES
    (demo_user_id, -500, 'bet_stake', 'Bet placed', NOW() - INTERVAL '2 hours'),
    (demo_user_id, -200, 'bet_stake', 'Bet placed', NOW() - INTERVAL '1 day'),
    (demo_user_id, -100, 'bet_stake', 'Accumulator bet placed', NOW() - INTERVAL '1 hour');

  RAISE NOTICE 'Transaction history created';
END $$;
```

## Step 9: Verify Demo Data

```sql
-- Replace YOUR_USER_ID
DO $$
DECLARE
  demo_user_id UUID := 'YOUR_USER_ID';
BEGIN
  -- Check user profile
  RAISE NOTICE 'User Profile:';
  RAISE NOTICE '  Tokens: %', (SELECT total_tokens FROM user_profiles WHERE id = demo_user_id);
  RAISE NOTICE '  Username: %', (SELECT username FROM user_profiles WHERE id = demo_user_id);

  -- Check leaderboard position
  RAISE NOTICE 'Leaderboard:';
  RAISE NOTICE '  Rank: %', (SELECT rank FROM league_leaderboards WHERE user_id = demo_user_id LIMIT 1);
  RAISE NOTICE '  Net Profit: %', (SELECT net_profit FROM league_leaderboards WHERE user_id = demo_user_id LIMIT 1);

  -- Check bets
  RAISE NOTICE 'Bets:';
  RAISE NOTICE '  Race Bets: %', (SELECT COUNT(*) FROM race_bets WHERE user_id = demo_user_id);
  RAISE NOTICE '  Soccer Bets: %', (SELECT COUNT(*) FROM soccer_bets WHERE user_id = demo_user_id);
  RAISE NOTICE '  Accumulators: %', (SELECT COUNT(*) FROM accumulator_bets WHERE user_id = demo_user_id);

  -- Check badges
  RAISE NOTICE 'Badges:';
  RAISE NOTICE '  Completed: %', (SELECT COUNT(*) FROM user_badge_progress WHERE user_id = demo_user_id AND is_completed = true);
  RAISE NOTICE '  In Progress: %', (SELECT COUNT(*) FROM user_badge_progress WHERE user_id = demo_user_id AND is_completed = false);

  RAISE NOTICE 'Demo data verification complete!';
END $$;
```

## Quick Setup (All-in-One Script)

```sql
-- Replace YOUR_USER_ID throughout this entire script
-- Run this after creating the demo user account via the app

DO $$
DECLARE
  demo_user_id UUID := 'YOUR_USER_ID'; -- ⚠️ REPLACE THIS
  global_league_id UUID;
  chat_room_id UUID;
  acc_bet_id UUID;
BEGIN
  -- Verify user exists
  IF NOT EXISTS (SELECT 1 FROM auth.users WHERE id = demo_user_id) THEN
    RAISE EXCEPTION 'User ID not found. Please create user via app first.';
  END IF;

  -- Get global league
  SELECT id INTO global_league_id FROM leagues WHERE is_global = true LIMIT 1;

  -- 1. User Profile
  INSERT INTO user_profiles (id, username, total_tokens)
  VALUES (demo_user_id, 'DemoChampion', 5000)
  ON CONFLICT (id) DO UPDATE SET username = 'DemoChampion', total_tokens = 5000;

  -- 2. Premium Subscription
  INSERT INTO user_subscriptions (user_id, subscription_type, status, current_period_start, current_period_end)
  VALUES (demo_user_id, 'monthly', 'active', NOW(), NOW() + INTERVAL '1 year')
  ON CONFLICT (user_id) DO UPDATE SET status = 'active', current_period_end = NOW() + INTERVAL '1 year';

  -- 3. League Enrollment
  INSERT INTO league_members (league_id, user_id, joined_at)
  VALUES (global_league_id, demo_user_id, NOW() - INTERVAL '30 days')
  ON CONFLICT DO NOTHING;

  -- 4. Leaderboard Position
  INSERT INTO league_leaderboards (league_id, user_id, total_wagered, total_won, net_profit, win_rate, total_bets, rank)
  VALUES (global_league_id, demo_user_id, 25000, 18000, 11000, 68.5, 147, 2)
  ON CONFLICT (league_id, user_id) DO UPDATE SET
    total_wagered = 25000, total_won = 18000, net_profit = 11000, win_rate = 68.5, total_bets = 147, rank = 2;

  RAISE NOTICE '✅ Demo account setup complete!';
  RAISE NOTICE 'Email: demo@puntleague.com';
  RAISE NOTICE 'Password: DemoUser123!';
  RAISE NOTICE 'Tokens: 5000';
  RAISE NOTICE 'Leaderboard Rank: 2';
  RAISE NOTICE 'Premium: Active';
END $$;
```

## Usage Instructions

1. **Create user account** in the app with email `demo@puntleague.com`
2. **Get the user ID** from Supabase auth.users table
3. **Replace `YOUR_USER_ID`** in the scripts above
4. **Run scripts** in order (or use the all-in-one script)
5. **Log in** with demo credentials
6. **Navigate through app** - all data should be populated

## What You'll See

After running these scripts, your demo account will have:

- ✅ 5,000 tokens in wallet
- ✅ Premium subscription active
- ✅ Rank #2 on global leaderboard
- ✅ 68.5% win rate with 147 total bets
- ✅ Multiple winning bets in history
- ✅ 1 active accumulator with 2 legs won
- ✅ 5+ badges unlocked
- ✅ Recent chat messages
- ✅ Realistic transaction history

## Screenshot Ready

This data is perfect for:
- App Store screenshots
- Marketing materials
- Demo videos
- Feature testing
- User acceptance testing

## Cleanup

To reset the demo account:

```sql
-- Replace YOUR_USER_ID
DO $$
DECLARE
  demo_user_id UUID := 'YOUR_USER_ID';
BEGIN
  DELETE FROM user_badge_progress WHERE user_id = demo_user_id;
  DELETE FROM accumulator_legs WHERE accumulator_bet_id IN (SELECT id FROM accumulator_bets WHERE user_id = demo_user_id);
  DELETE FROM accumulator_bets WHERE user_id = demo_user_id;
  DELETE FROM race_bets WHERE user_id = demo_user_id;
  DELETE FROM soccer_bets WHERE user_id = demo_user_id;
  DELETE FROM chat_messages WHERE user_id = demo_user_id;
  DELETE FROM token_transactions WHERE user_id = demo_user_id;
  DELETE FROM league_leaderboards WHERE user_id = demo_user_id;
  DELETE FROM league_members WHERE user_id = demo_user_id;
  DELETE FROM user_subscriptions WHERE user_id = demo_user_id;
  DELETE FROM user_profiles_extended WHERE user_id = demo_user_id;
  UPDATE user_profiles SET total_tokens = 100 WHERE id = demo_user_id;

  RAISE NOTICE 'Demo account reset complete';
END $$;
```
