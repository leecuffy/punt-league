/*
  # Create Pre-Match Team News Posting System

  1. New Functions
    - `generate_prematch_team_news_post()`: Main function to check for upcoming matches and post team news
    - `format_team_news_content()`: Helper to format team news into Facebook post content

  2. Logic
    - Checks for Premier League matches starting in 50-70 minutes
    - Only posts if team news is available
    - Prioritizes major matches (is_major_match = true)
    - Rate limits to max 10 posts per day
    - Marks fixtures as posted to avoid duplicates
    - Falls back to generic pre-match post if no detailed team news

  3. Post Format
    - Match headline with countdown
    - Team lineups (if available)
    - Key injuries/suspensions
    - Recent form
    - Betting markets highlight
    - Call-to-action
    - Hashtags

  4. Security
    - Functions use SECURITY DEFINER with explicit search_path
*/

-- Helper function to format team news into post content
CREATE OR REPLACE FUNCTION format_team_news_content(
  p_home_team text,
  p_away_team text,
  p_league_name text,
  p_kickoff_time timestamptz,
  p_team_news jsonb
)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_content text;
  v_minutes_to_kickoff integer;
  v_home_lineup text;
  v_away_lineup text;
  v_injuries text;
BEGIN
  -- Calculate minutes until kickoff
  v_minutes_to_kickoff := EXTRACT(EPOCH FROM (p_kickoff_time - NOW())) / 60;
  
  -- Start with headline
  v_content := E'⚽ TEAM NEWS: ' || p_home_team || ' vs ' || p_away_team || E'\n\n';
  v_content := v_content || '⏰ Kickoff in ' || v_minutes_to_kickoff || E' minutes!\n';
  v_content := v_content || '🏆 ' || p_league_name || E'\n\n';
  
  -- Add home lineup if available
  IF p_team_news ? 'home_lineup' AND jsonb_array_length(p_team_news->'home_lineup') > 0 THEN
    v_content := v_content || E'🏠 ' || p_home_team || E' XI:\n';
    v_content := v_content || p_team_news->>'home_lineup' || E'\n\n';
  END IF;
  
  -- Add away lineup if available
  IF p_team_news ? 'away_lineup' AND jsonb_array_length(p_team_news->'away_lineup') > 0 THEN
    v_content := v_content || E'✈️ ' || p_away_team || E' XI:\n';
    v_content := v_content || p_team_news->>'away_lineup' || E'\n\n';
  END IF;
  
  -- Add injuries/suspensions
  IF p_team_news ? 'injuries' AND p_team_news->>'injuries' != '' THEN
    v_content := v_content || E'🏥 Injury News:\n';
    v_content := v_content || p_team_news->>'injuries' || E'\n\n';
  END IF;
  
  -- Add form guide
  IF p_team_news ? 'form_guide' AND p_team_news->>'form_guide' != '' THEN
    v_content := v_content || E'📊 Recent Form:\n';
    v_content := v_content || p_team_news->>'form_guide' || E'\n\n';
  END IF;
  
  -- Add betting insights
  IF p_team_news ? 'betting_insights' AND p_team_news->>'betting_insights' != '' THEN
    v_content := v_content || E'💰 Betting Angles:\n';
    v_content := v_content || p_team_news->>'betting_insights' || E'\n\n';
  END IF;
  
  -- Add call to action
  v_content := v_content || E'📱 Place your bets on PuntLeague now!\n';
  v_content := v_content || E'Join private leagues and compete with your mates!\n\n';
  
  -- Add hashtags
  v_content := v_content || '#PuntLeague #PremierLeague #' || replace(p_home_team, ' ', '') || ' #' || replace(p_away_team, ' ', '') || ' #FootballBetting #TeamNews';
  
  RETURN v_content;
END;
$$;

-- Main function to generate and post pre-match team news
CREATE OR REPLACE FUNCTION generate_prematch_team_news_post()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_fixture record;
  v_post_content text;
  v_title text;
  v_category_id uuid;
  v_post_id uuid;
  v_posts_today integer;
  v_max_posts_per_day integer := 10;
  v_image_url text;
BEGIN
  -- Check rate limit: max 10 pre-match posts per day
  SELECT COUNT(*) INTO v_posts_today
  FROM social_media_posts
  WHERE created_at > NOW() - INTERVAL '24 hours'
    AND metadata->>'post_type' = 'prematch_team_news';
  
  IF v_posts_today >= v_max_posts_per_day THEN
    RETURN jsonb_build_object(
      'success', true,
      'message', 'Daily rate limit reached (10 pre-match posts per day)',
      'posts_today', v_posts_today
    );
  END IF;
  
  -- Find Premier League fixtures starting in 50-70 minutes with team news
  SELECT 
    sf.id,
    sf.league_name,
    ht.name as home_team,
    at.name as away_team,
    sf.start_time,
    sf.team_news,
    sf.is_major_match
  INTO v_fixture
  FROM soccer_fixtures sf
  JOIN soccer_teams ht ON sf.home_team_id = ht.id
  JOIN soccer_teams at ON sf.away_team_id = at.id
  WHERE sf.league_name = 'England Premier League'
    AND sf.status = 'upcoming'
    AND sf.team_news_posted = false
    AND sf.start_time >= NOW() + INTERVAL '50 minutes'
    AND sf.start_time <= NOW() + INTERVAL '70 minutes'
    AND sf.team_news IS NOT NULL
  ORDER BY 
    sf.is_major_match DESC,
    sf.start_time ASC
  LIMIT 1;
  
  -- If no fixture found with team news, try without team news requirement but only for major matches
  IF v_fixture IS NULL THEN
    SELECT 
      sf.id,
      sf.league_name,
      ht.name as home_team,
      at.name as away_team,
      sf.start_time,
      sf.team_news,
      sf.is_major_match
    INTO v_fixture
    FROM soccer_fixtures sf
    JOIN soccer_teams ht ON sf.home_team_id = ht.id
    JOIN soccer_teams at ON sf.away_team_id = at.id
    WHERE sf.league_name = 'England Premier League'
      AND sf.status = 'upcoming'
      AND sf.team_news_posted = false
      AND sf.is_major_match = true
      AND sf.start_time >= NOW() + INTERVAL '50 minutes'
      AND sf.start_time <= NOW() + INTERVAL '70 minutes'
    ORDER BY sf.start_time ASC
    LIMIT 1;
  END IF;
  
  IF v_fixture IS NULL THEN
    RETURN jsonb_build_object(
      'success', true,
      'message', 'No fixtures found in pre-match window (50-70 minutes)',
      'posts_today', v_posts_today
    );
  END IF;
  
  -- Get football category ID
  SELECT id INTO v_category_id
  FROM news_categories
  WHERE slug = 'football'
  LIMIT 1;
  
  -- Generate post content
  IF v_fixture.team_news IS NOT NULL THEN
    -- Use detailed team news
    v_title := '⚽ TEAM NEWS: ' || v_fixture.home_team || ' vs ' || v_fixture.away_team;
    v_post_content := format_team_news_content(
      v_fixture.home_team,
      v_fixture.away_team,
      v_fixture.league_name,
      v_fixture.start_time,
      v_fixture.team_news
    );
  ELSE
    -- Generic pre-match post for major matches
    v_title := '🔥 ' || v_fixture.home_team || ' vs ' || v_fixture.away_team || ' - 1 Hour to Kickoff!';
    v_post_content := E'⚽ BIG MATCH ALERT!\n\n';
    v_post_content := v_post_content || v_fixture.home_team || ' vs ' || v_fixture.away_team || E'\n';
    v_post_content := v_post_content || '🏆 ' || v_fixture.league_name || E'\n';
    v_post_content := v_post_content || '⏰ Kickoff: ' || to_char(v_fixture.start_time, 'HH24:MI') || E'\n\n';
    v_post_content := v_post_content || E'💰 Get your bets in now on PuntLeague!\n';
    v_post_content := v_post_content || E'📱 Build your acca and compete in private leagues!\n\n';
    v_post_content := v_post_content || '#PuntLeague #PremierLeague #' || replace(v_fixture.home_team, ' ', '') || ' #' || replace(v_fixture.away_team, ' ', '') || ' #FootballBetting';
  END IF;
  
  -- Get appropriate stock image
  SELECT image_url INTO v_image_url
  FROM news_categories
  WHERE slug = 'football'
  LIMIT 1;
  
  -- Create social media post
  INSERT INTO social_media_posts (
    platform,
    content,
    status,
    scheduled_for,
    metadata
  )
  VALUES (
    'facebook',
    v_post_content,
    'queued',
    NOW(),
    jsonb_build_object(
      'post_type', 'prematch_team_news',
      'fixture_id', v_fixture.id,
      'home_team', v_fixture.home_team,
      'away_team', v_fixture.away_team,
      'kickoff_time', v_fixture.start_time,
      'has_team_news', v_fixture.team_news IS NOT NULL,
      'is_major_match', v_fixture.is_major_match,
      'image_url', v_image_url
    )
  )
  RETURNING id INTO v_post_id;
  
  -- Mark fixture as posted
  UPDATE soccer_fixtures
  SET team_news_posted = true
  WHERE id = v_fixture.id;
  
  -- Log success
  INSERT INTO sync_job_logs (job_type, status, metadata)
  VALUES (
    'prematch_team_news_post',
    'success',
    jsonb_build_object(
      'fixture_id', v_fixture.id,
      'home_team', v_fixture.home_team,
      'away_team', v_fixture.away_team,
      'post_id', v_post_id,
      'has_team_news', v_fixture.team_news IS NOT NULL,
      'posts_today', v_posts_today + 1
    )
  );
  
  RETURN jsonb_build_object(
    'success', true,
    'message', 'Pre-match post created',
    'fixture_id', v_fixture.id,
    'home_team', v_fixture.home_team,
    'away_team', v_fixture.away_team,
    'post_id', v_post_id,
    'has_team_news', v_fixture.team_news IS NOT NULL,
    'posts_today', v_posts_today + 1
  );
  
EXCEPTION WHEN OTHERS THEN
  -- Log error
  INSERT INTO sync_job_logs (job_type, status, error_message, metadata)
  VALUES (
    'prematch_team_news_post',
    'error',
    SQLERRM,
    jsonb_build_object('error_detail', SQLSTATE)
  );
  
  RETURN jsonb_build_object(
    'success', false,
    'error', SQLERRM
  );
END;
$$;
