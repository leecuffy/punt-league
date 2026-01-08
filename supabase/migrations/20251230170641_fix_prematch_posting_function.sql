/*
  # Fix Pre-Match Team News Posting Function

  1. Changes
    - Fix social_media_posts insert to use correct column names
    - Remove metadata column (doesn't exist)
    - Use media_urls instead for image URL
    - Store fixture info in link_url as JSON

  2. Updates
    - Use post_type column for categorization
    - Store image in media_urls array
*/

-- Update the main function to use correct column names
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
    AND post_type = 'prematch_team_news';
  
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
    post_type,
    content,
    status,
    scheduled_for,
    media_urls,
    link_url
  )
  VALUES (
    'facebook',
    'prematch_team_news',
    v_post_content,
    'queued',
    NOW(),
    CASE 
      WHEN v_image_url IS NOT NULL THEN jsonb_build_array(v_image_url)
      ELSE NULL
    END,
    jsonb_build_object(
      'fixture_id', v_fixture.id,
      'home_team', v_fixture.home_team,
      'away_team', v_fixture.away_team,
      'kickoff_time', v_fixture.start_time,
      'has_team_news', v_fixture.team_news IS NOT NULL,
      'is_major_match', v_fixture.is_major_match
    )::text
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
