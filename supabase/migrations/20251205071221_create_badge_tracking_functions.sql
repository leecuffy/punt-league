/*
  # Badge Tracking Functions

  1. Functions
    - `update_login_streak()` - Updates user login streak
    - `check_and_award_streak_badges()` - Awards streak badges
    - `update_monthly_stats()` - Resets monthly stats
    - `check_and_award_monthly_badges()` - Awards monthly badges
    - `process_bet_win()` - Processes bet wins and checks for badges

  2. Notes
    - Functions handle badge awarding automatically
    - Monthly badges are reset each month
    - Streak tracking is date-based
*/

-- Function to update login streak
CREATE OR REPLACE FUNCTION update_login_streak(p_user_id uuid)
RETURNS void AS $$
DECLARE
  v_last_login date;
  v_current_streak integer;
  v_longest_streak integer;
BEGIN
  -- Get or create user stats
  INSERT INTO user_stats (user_id, current_streak, longest_streak, last_login_date)
  VALUES (p_user_id, 0, 0, NULL)
  ON CONFLICT (user_id) DO NOTHING;

  -- Get current stats
  SELECT last_login_date, current_streak, longest_streak
  INTO v_last_login, v_current_streak, v_longest_streak
  FROM user_stats
  WHERE user_id = p_user_id;

  -- Update streak
  IF v_last_login IS NULL THEN
    -- First login
    v_current_streak := 1;
  ELSIF v_last_login = CURRENT_DATE THEN
    -- Already logged in today, no change
    RETURN;
  ELSIF v_last_login = CURRENT_DATE - INTERVAL '1 day' THEN
    -- Consecutive day
    v_current_streak := v_current_streak + 1;
  ELSE
    -- Streak broken
    v_current_streak := 1;
  END IF;

  -- Update longest streak
  IF v_current_streak > v_longest_streak THEN
    v_longest_streak := v_current_streak;
  END IF;

  -- Update user stats
  UPDATE user_stats
  SET 
    current_streak = v_current_streak,
    longest_streak = v_longest_streak,
    last_login_date = CURRENT_DATE,
    updated_at = now()
  WHERE user_id = p_user_id;

  -- Check and award streak badges
  PERFORM check_and_award_streak_badges(p_user_id, v_longest_streak);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to check and award streak badges
CREATE OR REPLACE FUNCTION check_and_award_streak_badges(p_user_id uuid, p_streak integer)
RETURNS void AS $$
DECLARE
  v_badge record;
BEGIN
  -- Loop through streak badges that user qualifies for
  FOR v_badge IN 
    SELECT id, criteria_value
    FROM badges
    WHERE badge_type = 'streak'
      AND criteria_value <= p_streak
      AND id NOT IN (
        SELECT badge_id 
        FROM user_badges 
        WHERE user_id = p_user_id AND month_earned IS NULL
      )
  LOOP
    -- Award badge
    INSERT INTO user_badges (user_id, badge_id, achievement_value, month_earned)
    VALUES (p_user_id, v_badge.id, p_streak, NULL)
    ON CONFLICT DO NOTHING;
  END LOOP;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to update monthly stats (reset at month start)
CREATE OR REPLACE FUNCTION update_monthly_stats()
RETURNS void AS $$
BEGIN
  -- Reset monthly stats if new month
  UPDATE user_stats
  SET 
    current_month_biggest_win = 0,
    current_month_biggest_odds = 0,
    current_month_tokens_won = 0,
    updated_at = now()
  WHERE DATE_TRUNC('month', updated_at) < DATE_TRUNC('month', CURRENT_DATE);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to process bet wins and check for badges
CREATE OR REPLACE FUNCTION process_bet_win(
  p_user_id uuid,
  p_tokens_won numeric,
  p_odds numeric
)
RETURNS void AS $$
DECLARE
  v_current_month text;
  v_badge record;
BEGIN
  v_current_month := TO_CHAR(CURRENT_DATE, 'YYYY-MM');

  -- Ensure user stats exist
  INSERT INTO user_stats (user_id)
  VALUES (p_user_id)
  ON CONFLICT (user_id) DO NOTHING;

  -- Update monthly stats
  UPDATE user_stats
  SET 
    current_month_biggest_win = GREATEST(current_month_biggest_win, p_tokens_won),
    current_month_biggest_odds = GREATEST(current_month_biggest_odds, p_odds),
    current_month_tokens_won = current_month_tokens_won + p_tokens_won,
    updated_at = now()
  WHERE user_id = p_user_id;

  -- Check for win badges
  FOR v_badge IN
    SELECT id, criteria_value, badge_type
    FROM badges
    WHERE badge_type IN ('win', 'odds', 'tokens')
  LOOP
    IF v_badge.badge_type = 'win' AND p_tokens_won >= v_badge.criteria_value THEN
      -- Award win badge for this month if not already awarded
      INSERT INTO user_badges (user_id, badge_id, achievement_value, month_earned)
      VALUES (p_user_id, v_badge.id, p_tokens_won, v_current_month)
      ON CONFLICT DO NOTHING;
    ELSIF v_badge.badge_type = 'odds' AND p_odds >= v_badge.criteria_value THEN
      -- Award odds badge for this month if not already awarded
      INSERT INTO user_badges (user_id, badge_id, achievement_value, month_earned)
      VALUES (p_user_id, v_badge.id, p_odds, v_current_month)
      ON CONFLICT DO NOTHING;
    END IF;
  END LOOP;

  -- Check for total tokens badge
  DECLARE
    v_total_tokens numeric;
  BEGIN
    SELECT current_month_tokens_won INTO v_total_tokens
    FROM user_stats
    WHERE user_id = p_user_id;

    FOR v_badge IN
      SELECT id, criteria_value
      FROM badges
      WHERE badge_type = 'tokens'
        AND criteria_value <= v_total_tokens
    LOOP
      INSERT INTO user_badges (user_id, badge_id, achievement_value, month_earned)
      VALUES (p_user_id, v_badge.id, v_total_tokens, v_current_month)
      ON CONFLICT DO NOTHING;
    END LOOP;
  END;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;