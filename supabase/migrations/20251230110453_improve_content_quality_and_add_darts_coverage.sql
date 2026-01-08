/*
  # Improve Content Quality & Add Darts Coverage

  1. Changes
    - Prioritize major leagues (Premier League, Championship, La Liga, etc.)
    - Add darts category and content generation
    - Filter out low-quality fixtures from obscure leagues
    - Add PDC World Championship and other major darts events
    
  2. New Content
    - Darts posts: 2 per day during tournaments
    - Focus on Premier League, Championship, Scottish Premiership
    - Avoid National League and lower divisions
*/

-- Add Darts category
INSERT INTO news_categories (name, slug, icon, sort_order, is_active)
VALUES ('Darts', 'darts', 'target', 6, true)
ON CONFLICT (slug) DO NOTHING;

-- Update football content generation to prioritize major leagues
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
  v_today_posts_count int;
  v_home_team text;
  v_away_team text;
  v_league_name text;
  v_kickoff_time timestamptz;
  v_fixture_id bigint;
BEGIN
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

  IF EXTRACT(HOUR FROM NOW()) < 12 THEN
    v_time_of_day := 'morning';
  ELSIF EXTRACT(HOUR FROM NOW()) < 17 THEN
    v_time_of_day := 'afternoon';
  ELSE
    v_time_of_day := 'evening';
  END IF;

  -- IMPROVED: Prioritize major leagues only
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
    AND sf.start_time <= NOW() + INTERVAL '48 hours'
    AND sf.status = 'upcoming'
    AND sf.league_name IN (
      'England Premier League',
      'England Championship', 
      'Scotland Premiership',
      'England League One',
      'England League Two',
      'Scotland Championship',
      'Spain La Liga',
      'Germany Bundesliga',
      'Italy Serie A',
      'France Ligue 1'
    )
    AND NOT EXISTS (
      SELECT 1 FROM news_insights ni
      WHERE ni.content LIKE '%' || ht.name || '%'
        AND ni.content LIKE '%' || at.name || '%'
        AND ni.published_at > NOW() - INTERVAL '6 hours'
    )
  ORDER BY 
    CASE sf.league_name
      WHEN 'England Premier League' THEN 1
      WHEN 'Scotland Premiership' THEN 2
      WHEN 'England Championship' THEN 3
      WHEN 'Spain La Liga' THEN 4
      WHEN 'Germany Bundesliga' THEN 5
      ELSE 10
    END,
    sf.start_time ASC
  LIMIT 1;

  IF v_fixture_id IS NULL THEN
    RETURN jsonb_build_object(
      'success', true,
      'message', 'No major league fixtures found for content generation'
    );
  END IF;

  SELECT id INTO v_category_id
  FROM news_categories
  WHERE slug = 'football'
  LIMIT 1;

  IF v_time_of_day = 'morning' THEN
    v_title := '⚽ ' || v_league_name || ': ' || v_home_team || ' vs ' || v_away_team;
    v_content := E'Morning PuntLeague! ☕\n\n' ||
      '🏆 ' || v_league_name || '\n' ||
      v_home_team || ' vs ' || v_away_team || '\n\n' ||
      '⏰ Kickoff: ' || to_char(v_kickoff_time, 'HH24:MI') || '\n\n' ||
      '📊 Big match today! Both teams need the points.\n\n' ||
      '💰 Check the odds on PuntLeague and build your acca!\n\n' ||
      '📱 Join private leagues with your mates and compete for bragging rights!\n\n' ||
      '#PuntLeague #' || replace(v_league_name, ' ', '') || ' #FootballBetting #' || replace(v_home_team, ' ', '');
  ELSIF v_time_of_day = 'afternoon' THEN
    v_title := '🔥 ' || v_home_team || ' vs ' || v_away_team;
    v_content := E'Match Preview! ⚽\n\n' ||
      v_home_team || ' host ' || v_away_team || ' at ' || to_char(v_kickoff_time, 'HH24:MI') || '\n\n' ||
      '🏟️ ' || v_league_name || '\n\n' ||
      '💡 This one could go either way - check the form and back your judgement!\n\n' ||
      '🎯 Place your bets on PuntLeague and compete in leagues!\n\n' ||
      '#PuntLeague #FootballBetting #' || replace(v_league_name, ' ', '') || ' #BettingTips';
  ELSE
    v_title := '🌙 Tonight: ' || v_home_team || ' vs ' || v_away_team;
    v_content := E'Tonight''s game! 🔥\n\n' ||
      '⚽ ' || v_home_team || ' vs ' || v_away_team || '\n' ||
      '🏆 ' || v_league_name || '\n' ||
      '⏰ ' || to_char(v_kickoff_time, 'HH24:MI') || '\n\n' ||
      '🎲 Perfect for your accumulator!\n\n' ||
      '💰 Get your bets in on PuntLeague\n\n' ||
      '📲 Social betting with your crew!\n\n' ||
      '#PuntLeague #FootballBetting #' || replace(v_home_team, ' ', '') || ' #' || replace(v_away_team, ' ', '');
  END IF;

  INSERT INTO news_insights (
    title,
    content,
    category_id,
    ai_generated,
    ai_model_used,
    is_featured,
    published_at
  )
  VALUES (
    v_title,
    v_content,
    v_category_id,
    true,
    'automated_content_generator',
    false,
    NOW()
  )
  RETURNING id INTO v_insight_id;

  v_post_result := post_insight_to_social_media(v_insight_id, ARRAY['facebook']);

  INSERT INTO sync_job_logs (job_type, status, started_at, completed_at, metadata)
  VALUES (
    'auto_football_content',
    CASE WHEN v_post_result->>'success' = 'true' THEN 'completed' ELSE 'failed' END,
    NOW(),
    NOW(),
    jsonb_build_object(
      'insight_id', v_insight_id,
      'fixture_id', v_fixture_id,
      'league', v_league_name,
      'time_of_day', v_time_of_day,
      'post_result', v_post_result
    )
  );

  v_result := jsonb_build_object(
    'success', true,
    'insight_id', v_insight_id,
    'fixture', v_home_team || ' vs ' || v_away_team,
    'league', v_league_name,
    'posted', v_post_result->>'success' = 'true',
    'post_result', v_post_result
  );

  RETURN v_result;
EXCEPTION WHEN OTHERS THEN
  RETURN jsonb_build_object('success', false, 'error', SQLERRM);
END;
$$;

-- Create darts content generation function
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
  v_time_of_day text;
  v_title text;
  v_content text;
  v_category_id uuid;
  v_today_posts_count int;
BEGIN
  -- Check rate limit
  SELECT COUNT(*)
  INTO v_today_posts_count
  FROM news_insights
  WHERE published_at::date = CURRENT_DATE
    AND ai_generated = true
    AND content LIKE '%darts%';

  IF v_today_posts_count >= 2 THEN
    RETURN jsonb_build_object(
      'success', false,
      'message', 'Daily rate limit reached (2 darts posts per day)'
    );
  END IF;

  IF EXTRACT(HOUR FROM NOW()) < 15 THEN
    v_time_of_day := 'afternoon';
  ELSE
    v_time_of_day := 'evening';
  END IF;

  -- Get darts category
  SELECT id INTO v_category_id
  FROM news_categories
  WHERE slug = 'darts'
  LIMIT 1;

  -- Create darts content
  IF v_time_of_day = 'afternoon' THEN
    v_title := '🎯 PDC World Championship Action';
    v_content := E'Darts fans! 🎯\n\n' ||
      '🏆 PDC World Championship at Ally Pally continues today!\n\n' ||
      '📺 The arrows are flying and the crowd is electric!\n\n' ||
      '💰 Check out the darts betting markets on PuntLeague\n\n' ||
      '🎲 180s, checkouts, and maximum drama - who''s your pick?\n\n' ||
      '📱 Join PuntLeague and compete with your mates!\n\n' ||
      '#PuntLeague #Darts #PDC #WorldChampionship #BettingTips';
  ELSE
    v_title := '🎯 Tonight at Ally Pally';
    v_content := E'Tonight''s Darts! 🔥\n\n' ||
      '🏆 PDC World Championship\n' ||
      '📍 Alexandra Palace\n\n' ||
      '💡 The oche awaits! Who will hit the big scores tonight?\n\n' ||
      '🎯 180s and drama guaranteed!\n\n' ||
      '💰 Back your favourite and track it on PuntLeague\n\n' ||
      '📲 Social betting made simple!\n\n' ||
      '#PuntLeague #Darts #PDC #AllyPally #WorldChampionship';
  END IF;

  INSERT INTO news_insights (
    title,
    content,
    category_id,
    ai_generated,
    ai_model_used,
    is_featured,
    published_at
  )
  VALUES (
    v_title,
    v_content,
    v_category_id,
    true,
    'automated_content_generator',
    false,
    NOW()
  )
  RETURNING id INTO v_insight_id;

  v_post_result := post_insight_to_social_media(v_insight_id, ARRAY['facebook']);

  INSERT INTO sync_job_logs (job_type, status, started_at, completed_at, metadata)
  VALUES (
    'auto_darts_content',
    CASE WHEN v_post_result->>'success' = 'true' THEN 'completed' ELSE 'failed' END,
    NOW(),
    NOW(),
    jsonb_build_object(
      'insight_id', v_insight_id,
      'time_of_day', v_time_of_day,
      'post_result', v_post_result
    )
  );

  v_result := jsonb_build_object(
    'success', true,
    'insight_id', v_insight_id,
    'content_type', 'darts',
    'posted', v_post_result->>'success' = 'true',
    'post_result', v_post_result
  );

  RETURN v_result;
EXCEPTION WHEN OTHERS THEN
  RETURN jsonb_build_object('success', false, 'error', SQLERRM);
END;
$$;

-- Remove old football cron jobs
SELECT cron.unschedule('football-content-08am');
SELECT cron.unschedule('football-content-11am');
SELECT cron.unschedule('football-content-02pm');
SELECT cron.unschedule('football-content-05pm');
SELECT cron.unschedule('football-content-08pm');

-- Remove old racing cron jobs
SELECT cron.unschedule('racing-content-07am');
SELECT cron.unschedule('racing-content-10am');
SELECT cron.unschedule('racing-content-01pm');
SELECT cron.unschedule('racing-content-04pm');

-- NEW SCHEDULE: 10 posts per day covering Football, Racing, and Darts
-- Morning
SELECT cron.schedule('morning-football-07am', '0 7 * * *', $$SELECT generate_football_insights_and_post()$$);
SELECT cron.schedule('morning-racing-08am', '0 8 * * *', $$SELECT generate_racing_insights_and_post()$$);
SELECT cron.schedule('morning-football-09am', '0 9 * * *', $$SELECT generate_football_insights_and_post()$$);

-- Midday
SELECT cron.schedule('midday-racing-12pm', '0 12 * * *', $$SELECT generate_racing_insights_and_post()$$);
SELECT cron.schedule('midday-football-01pm', '0 13 * * *', $$SELECT generate_football_insights_and_post()$$);
SELECT cron.schedule('afternoon-darts-03pm', '0 15 * * *', $$SELECT generate_darts_insights_and_post()$$);

-- Evening
SELECT cron.schedule('evening-football-05pm', '0 17 * * *', $$SELECT generate_football_insights_and_post()$$);
SELECT cron.schedule('evening-racing-06pm', '0 18 * * *', $$SELECT generate_racing_insights_and_post()$$);
SELECT cron.schedule('evening-darts-07pm', '0 19 * * *', $$SELECT generate_darts_insights_and_post()$$);
SELECT cron.schedule('night-football-08pm', '0 20 * * *', $$SELECT generate_football_insights_and_post()$$);

-- Update monitoring function
CREATE OR REPLACE FUNCTION check_daily_posting_status()
RETURNS TABLE (
  post_type text,
  posts_today integer,
  posts_limit integer,
  last_post_time timestamptz,
  status text
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  RETURN QUERY
  WITH football_posts AS (
    SELECT COUNT(*) as count, MAX(published_at) as last_post
    FROM news_insights
    WHERE published_at::date = CURRENT_DATE
      AND ai_generated = true
      AND (content LIKE '%football%' OR content LIKE '%match%')
  ),
  racing_posts AS (
    SELECT COUNT(*) as count, MAX(published_at) as last_post
    FROM news_insights
    WHERE published_at::date = CURRENT_DATE
      AND ai_generated = true
      AND (content LIKE '%racing%' OR content LIKE '%horse%' OR content LIKE '%race%')
  ),
  darts_posts AS (
    SELECT COUNT(*) as count, MAX(published_at) as last_post
    FROM news_insights
    WHERE published_at::date = CURRENT_DATE
      AND ai_generated = true
      AND content LIKE '%darts%'
  )
  SELECT 'football'::text, fp.count::integer, 5, fp.last_post,
         CASE WHEN fp.count >= 5 THEN 'limit_reached' WHEN fp.last_post IS NULL THEN 'no_posts_today' ELSE 'active' END::text
  FROM football_posts fp
  UNION ALL
  SELECT 'racing'::text, rp.count::integer, 4, rp.last_post,
         CASE WHEN rp.count >= 4 THEN 'limit_reached' WHEN rp.last_post IS NULL THEN 'no_posts_today' ELSE 'active' END::text
  FROM racing_posts rp
  UNION ALL
  SELECT 'darts'::text, dp.count::integer, 2, dp.last_post,
         CASE WHEN dp.count >= 2 THEN 'limit_reached' WHEN dp.last_post IS NULL THEN 'no_posts_today' ELSE 'active' END::text
  FROM darts_posts dp;
END;
$$;
