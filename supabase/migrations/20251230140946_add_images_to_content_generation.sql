/*
  # Add Images to Content Generation Functions
  
  1. Changes
    - Update generate_football_insights_and_post() to include images
    - Update generate_darts_insights_and_post() to include images
    - Update generate_racing_insights_and_post() to include images
    - Use get_category_image() function to get relevant sport images
    
  2. Notes
    - Each article now gets a relevant image from the stock_images library
    - Images rotate based on random selection from category pool
*/

-- Update Football Content Generation with Images
CREATE OR REPLACE FUNCTION generate_football_insights_and_post()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_result jsonb;
  v_insight_id uuid;
  v_post_result jsonb;
  v_time_of_day text;
  v_title text;
  v_content text;
  v_category_id uuid;
  v_image_url text;
  v_today_posts_count int;
  v_home_team text;
  v_away_team text;
  v_league_name text;
  v_kickoff_time timestamptz;
  v_fixture_id bigint;
BEGIN
  -- Check if we've already posted 5 times today (rate limit)
  SELECT COUNT(*)
  INTO v_today_posts_count
  FROM news_insights
  WHERE published_at::date = CURRENT_DATE
    AND ai_generated = true
    AND (content LIKE '%football%' OR content LIKE '%match%');

  IF v_today_posts_count >= 5 THEN
    RETURN jsonb_build_object(
      'success', false,
      'message', 'Daily rate limit reached (5 football posts per day)'
    );
  END IF;

  -- Determine time of day for content variation
  IF EXTRACT(HOUR FROM NOW()) < 12 THEN
    v_time_of_day := 'morning';
  ELSIF EXTRACT(HOUR FROM NOW()) < 17 THEN
    v_time_of_day := 'afternoon';
  ELSE
    v_time_of_day := 'evening';
  END IF;

  -- Get a fixture happening in the next 24 hours
  SELECT 
    sf.id,
    ht.name,
    at.name,
    sf.league_name,
    sf.start_time
  INTO 
    v_fixture_id,
    v_home_team,
    v_away_team,
    v_league_name,
    v_kickoff_time
  FROM soccer_fixtures sf
  JOIN soccer_teams ht ON sf.home_team_id = ht.id
  JOIN soccer_teams at ON sf.away_team_id = at.id
  WHERE sf.start_time >= NOW()
    AND sf.start_time <= NOW() + INTERVAL '24 hours'
    AND sf.status = 'upcoming'
    AND EXISTS(SELECT 1 FROM soccer_odds so WHERE so.fixture_id = sf.id)
    AND NOT EXISTS (
      SELECT 1 FROM news_insights ni
      WHERE ni.content LIKE '%' || ht.name || '%'
        AND ni.content LIKE '%' || at.name || '%'
        AND ni.published_at > NOW() - INTERVAL '6 hours'
    )
  ORDER BY sf.start_time ASC
  LIMIT 1;

  IF v_fixture_id IS NULL THEN
    RETURN jsonb_build_object(
      'success', true,
      'message', 'No upcoming fixtures found for content generation'
    );
  END IF;

  -- Get Football category ID
  SELECT id INTO v_category_id
  FROM news_categories
  WHERE slug = 'football'
  LIMIT 1;

  -- Get relevant football image
  v_image_url := get_category_image(v_category_id);

  -- Generate content based on time of day
  IF v_time_of_day = 'morning' THEN
    v_title := '🌅 Today''s Big Match: ' || v_home_team || ' vs ' || v_away_team;
    v_content := E'Good morning, PuntLeague! 🔥\n\n' ||
      'Big match alert for today:\n' ||
      v_home_team || ' vs ' || v_away_team || '\n\n' ||
      '📅 Kickoff: ' || to_char(v_kickoff_time, 'HH24:MI') || '\n\n' ||
      '💡 Early Analysis:\n' ||
      'Both teams looking for points today. ' ||
      v_home_team || ' have home advantage, but ' || v_away_team || ' are in good form.\n\n' ||
      '🎯 Betting Angle: This could be a tight one. Both teams to score looks interesting!\n\n' ||
      '📱 Join PuntLeague to place your bets and compete in private leagues with your mates!\n\n' ||
      '#PuntLeague #' || replace(v_home_team, ' ', '') || ' #' || replace(v_away_team, ' ', '') || ' #FootballBetting #BettingTips';
  ELSIF v_time_of_day = 'afternoon' THEN
    v_title := '⚡ Match Preview: ' || v_home_team || ' vs ' || v_away_team;
    v_content := E'Match Alert! ⚽\n\n' ||
      v_home_team || ' take on ' || v_away_team || ' today at ' || to_char(v_kickoff_time, 'HH24:MI') || '\n\n' ||
      '📊 The Stats:\n' ||
      'This fixture has history and both sides will be up for it!\n\n' ||
      '💰 Value Bet: Keep an eye on the over 2.5 goals market\n\n' ||
      '🏆 Create your own private league on PuntLeague and compete with friends for bragging rights!\n\n' ||
      '#PuntLeague #FootballBetting #' || COALESCE(replace(v_league_name, ' ', ''), 'Football') || ' #BettingCommunity';
  ELSE
    v_title := '🌙 Tonight''s Showdown: ' || v_home_team || ' vs ' || v_away_team;
    v_content := E'Tonight''s big game! 🔥\n\n' ||
      v_home_team || ' 🆚 ' || v_away_team || '\n' ||
      '⏰ ' || to_char(v_kickoff_time, 'HH24:MI') || '\n\n' ||
      '🎲 Tonight''s Accumulator Idea:\n' ||
      'Looking for an acca? This match could be the banker you need!\n\n' ||
      '💡 Our Tip: Check the odds and get your bet in before kickoff\n\n' ||
      '📲 Download PuntLeague - Social betting with your crew!\n\n' ||
      '#PuntLeague #FootballBetting #AccaBets #' || replace(v_home_team, ' ', '');
  END IF;

  -- Create the insight with image
  INSERT INTO news_insights (
    title,
    content,
    image_url,
    category_id,
    ai_generated,
    ai_model_used,
    is_featured,
    published_at
  )
  VALUES (
    v_title,
    v_content,
    v_image_url,
    v_category_id,
    true,
    'automated_content_generator',
    false,
    NOW()
  )
  RETURNING id INTO v_insight_id;

  -- Post to social media
  v_post_result := post_insight_to_social_media(v_insight_id, ARRAY['facebook']);

  -- Log the generation
  INSERT INTO sync_job_logs (job_type, status, started_at, completed_at, details)
  VALUES (
    'auto_football_content',
    CASE WHEN v_post_result->>'success' = 'true' THEN 'completed' ELSE 'failed' END,
    NOW(),
    NOW(),
    jsonb_build_object(
      'insight_id', v_insight_id,
      'fixture_id', v_fixture_id,
      'time_of_day', v_time_of_day,
      'image_url', v_image_url,
      'post_result', v_post_result
    )
  );

  v_result := jsonb_build_object(
    'success', true,
    'insight_id', v_insight_id,
    'fixture', v_home_team || ' vs ' || v_away_team,
    'image_url', v_image_url,
    'posted', v_post_result->>'success' = 'true',
    'post_result', v_post_result
  );

  RETURN v_result;
EXCEPTION WHEN OTHERS THEN
  RETURN jsonb_build_object('success', false, 'error', SQLERRM);
END;
$$;

-- Update Darts Content Generation with Images
CREATE OR REPLACE FUNCTION generate_darts_insights_and_post()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_result jsonb;
  v_insight_id uuid;
  v_post_result jsonb;
  v_title text;
  v_content text;
  v_category_id uuid;
  v_image_url text;
  v_today_posts_count int;
BEGIN
  -- Check daily rate limit
  SELECT COUNT(*)
  INTO v_today_posts_count
  FROM news_insights
  WHERE published_at::date = CURRENT_DATE
    AND ai_generated = true
    AND content LIKE '%darts%';

  IF v_today_posts_count >= 3 THEN
    RETURN jsonb_build_object(
      'success', false,
      'message', 'Daily rate limit reached (3 darts posts per day)'
    );
  END IF;

  -- Get Darts category ID
  SELECT id INTO v_category_id
  FROM news_categories
  WHERE slug = 'darts'
  LIMIT 1;

  -- Get relevant darts image (could be Luke Littler themed)
  v_image_url := get_category_image(v_category_id);

  -- Generate darts content
  v_title := '🎯 PDC World Championship Action';
  v_content := E'Darts fever at Ally Pally! 🎯\n\n' ||
    '🏆 The PDC World Championship continues with more thrilling matches!\n\n' ||
    '🎲 Betting Tips: Look for value in the 180s markets and checkout finishes\n\n' ||
    '💡 Players hitting form can go deep in this tournament\n\n' ||
    '📱 Back your picks on PuntLeague and compete with mates!\n\n' ||
    '#PuntLeague #PDC #Darts #WorldChampionship #BettingTips';

  -- Create the insight with image
  INSERT INTO news_insights (
    title,
    content,
    image_url,
    category_id,
    ai_generated,
    ai_model_used,
    is_featured,
    published_at
  )
  VALUES (
    v_title,
    v_content,
    v_image_url,
    v_category_id,
    true,
    'automated_content_generator',
    false,
    NOW()
  )
  RETURNING id INTO v_insight_id;

  -- Post to social media
  v_post_result := post_insight_to_social_media(v_insight_id, ARRAY['facebook']);

  -- Log
  INSERT INTO sync_job_logs (job_type, status, started_at, completed_at, details)
  VALUES (
    'auto_darts_content',
    CASE WHEN v_post_result->>'success' = 'true' THEN 'completed' ELSE 'failed' END,
    NOW(),
    NOW(),
    jsonb_build_object(
      'insight_id', v_insight_id,
      'image_url', v_image_url,
      'post_result', v_post_result
    )
  );

  v_result := jsonb_build_object(
    'success', true,
    'insight_id', v_insight_id,
    'image_url', v_image_url,
    'posted', v_post_result->>'success' = 'true',
    'post_result', v_post_result
  );

  RETURN v_result;
EXCEPTION WHEN OTHERS THEN
  RETURN jsonb_build_object('success', false, 'error', SQLERRM);
END;
$$;

-- Update Racing Content Generation with Images
CREATE OR REPLACE FUNCTION generate_racing_insights_and_post()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_result jsonb;
  v_insight_id uuid;
  v_post_result jsonb;
  v_title text;
  v_content text;
  v_category_id uuid;
  v_image_url text;
  v_today_posts_count int;
BEGIN
  -- Check daily rate limit
  SELECT COUNT(*)
  INTO v_today_posts_count
  FROM news_insights
  WHERE published_at::date = CURRENT_DATE
    AND ai_generated = true
    AND content LIKE '%racing%';

  IF v_today_posts_count >= 3 THEN
    RETURN jsonb_build_object(
      'success', false,
      'message', 'Daily rate limit reached (3 racing posts per day)'
    );
  END IF;

  -- Get Trending category ID (racing uses trending)
  SELECT id INTO v_category_id
  FROM news_categories
  WHERE slug = 'trending'
  LIMIT 1;

  -- Get relevant racing image
  v_image_url := get_category_image(v_category_id);

  -- Generate racing content
  v_title := '🏇 Racing Action';
  v_content := E'Today''s Racing Tips! 🐎\n\n' ||
    '🏇 Great racing action across UK and Ireland today\n\n' ||
    '💰 Value Bets: Check the odds for today''s meetings\n\n' ||
    '🎯 Look for horses with good recent form and favourable going\n\n' ||
    '📱 Place your racing bets on PuntLeague!\n\n' ||
    '#PuntLeague #HorseRacing #RacingTips #BettingCommunity';

  -- Create the insight with image
  INSERT INTO news_insights (
    title,
    content,
    image_url,
    category_id,
    ai_generated,
    ai_model_used,
    is_featured,
    published_at
  )
  VALUES (
    v_title,
    v_content,
    v_image_url,
    v_category_id,
    true,
    'automated_content_generator',
    false,
    NOW()
  )
  RETURNING id INTO v_insight_id;

  -- Post to social media
  v_post_result := post_insight_to_social_media(v_insight_id, ARRAY['facebook']);

  -- Log
  INSERT INTO sync_job_logs (job_type, status, started_at, completed_at, details)
  VALUES (
    'auto_racing_content',
    CASE WHEN v_post_result->>'success' = 'true' THEN 'completed' ELSE 'failed' END,
    NOW(),
    NOW(),
    jsonb_build_object(
      'insight_id', v_insight_id,
      'image_url', v_image_url,
      'post_result', v_post_result
    )
  );

  v_result := jsonb_build_object(
    'success', true,
    'insight_id', v_insight_id,
    'image_url', v_image_url,
    'posted', v_post_result->>'success' = 'true',
    'post_result', v_post_result
  );

  RETURN v_result;
EXCEPTION WHEN OTHERS THEN
  RETURN jsonb_build_object('success', false, 'error', SQLERRM);
END;
$$;
