/*
  # Fix News Insights Function - Remove has_odds check

  Updates to not rely on has_odds column which may not exist
*/

CREATE OR REPLACE FUNCTION generate_app_news_insights()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_insights_created integer := 0;
  v_category_id uuid;
  v_image_url text;
  v_fixture record;
  v_title text;
  v_content text;
  v_insights_today integer;
BEGIN
  SELECT COUNT(*) INTO v_insights_today
  FROM news_insights
  WHERE published_at::date = CURRENT_DATE;

  IF v_insights_today >= 15 THEN
    RETURN jsonb_build_object('success', true, 'message', 'Daily limit reached', 'insights_today', v_insights_today);
  END IF;

  -- Generate football insights
  FOR v_fixture IN
    SELECT sf.*, ht.name as home_team_name, at.name as away_team_name
    FROM soccer_fixtures sf
    JOIN soccer_teams ht ON sf.home_team_id = ht.id
    JOIN soccer_teams at ON sf.away_team_id = at.id
    WHERE sf.start_time >= NOW()
      AND sf.start_time <= NOW() + INTERVAL '48 hours'
      AND sf.status = 'upcoming'
    ORDER BY sf.start_time ASC
    LIMIT 3
  LOOP
    SELECT id INTO v_category_id FROM news_categories WHERE slug = 'football' LIMIT 1;
    v_image_url := get_news_image_for_content('football', v_fixture.home_team_name);
    v_title := v_fixture.home_team_name || ' vs ' || v_fixture.away_team_name || ' - Betting Preview';
    
    v_content := 'Match Details: ' || v_fixture.league_name || ' - ' || to_char(v_fixture.start_time, 'DD Mon at HH24:MI') || chr(10) || chr(10) ||
      'This clash promises to be an intriguing encounter. Both sides will be looking to secure points.' || chr(10) || chr(10) ||
      'Key factors: Home advantage, recent form, head-to-head record, team news.' || chr(10) || chr(10) ||
      'Betting markets: Match Result, Both Teams to Score, Over/Under Goals.' || chr(10) || chr(10) ||
      'Place your bets on PuntLeague and compete with friends!';

    INSERT INTO news_insights (title, content, image_url, category_id, is_featured, published_at)
    VALUES (v_title, v_content, v_image_url, v_category_id, false, NOW());

    v_insights_created := v_insights_created + 1;
  END LOOP;

  -- Generic content if no fixtures
  IF v_insights_created = 0 THEN
    SELECT id INTO v_category_id FROM news_categories WHERE slug = 'community' LIMIT 1;
    v_image_url := get_news_image_for_content('community', 'betting tips');
    v_title := 'Daily Betting Tips - ' || to_char(NOW(), 'DD Mon YYYY');
    v_content := 'Golden Rules: Research thoroughly, manage your bankroll, look for value, track bets with PuntLeague, stay disciplined.' || chr(10) || chr(10) ||
      'Join PuntLeague to compete with friends!';

    INSERT INTO news_insights (title, content, image_url, category_id, is_featured, published_at)
    VALUES (v_title, v_content, v_image_url, v_category_id, false, NOW());
    v_insights_created := v_insights_created + 1;
  END IF;

  INSERT INTO sync_job_logs (job_type, status, started_at, completed_at, records_created)
  VALUES ('app_news_insights_generation', 'success', NOW(), NOW(), v_insights_created);

  RETURN jsonb_build_object('success', true, 'insights_created', v_insights_created);
END;
$$;

-- Now generate initial content
DO $$
DECLARE
  v_result jsonb;
BEGIN
  SELECT generate_app_news_insights() INTO v_result;
  SELECT generate_fallback_news_articles() INTO v_result;
  SELECT ensure_minimum_daily_news() INTO v_result;
END $$;

-- Set hero article
DO $$
DECLARE
  v_article_id uuid;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM news_articles WHERE is_hero = true) THEN
    SELECT id INTO v_article_id FROM news_articles WHERE image_url IS NOT NULL ORDER BY published_at DESC LIMIT 1;
    IF v_article_id IS NOT NULL THEN
      UPDATE news_articles SET is_hero = true WHERE id = v_article_id;
    END IF;
  END IF;
END $$;

-- Mark trending
UPDATE news_articles SET is_trending = true
WHERE id IN (
  SELECT id FROM news_articles
  WHERE image_url IS NOT NULL AND is_hero = false
  ORDER BY RANDOM() LIMIT 3
);

INSERT INTO sync_job_logs (job_type, status, started_at, completed_at)
VALUES ('initial_news_content_generated', 'success', NOW(), NOW());
