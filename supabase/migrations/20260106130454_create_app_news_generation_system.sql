/*
  # Create App News Generation System

  Creates news generation for the app with images
*/

-- Function to get appropriate image for news content
CREATE OR REPLACE FUNCTION get_news_image_for_content(
  p_category_slug text,
  p_content text DEFAULT NULL
)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_category_id uuid;
  v_image_url text;
BEGIN
  SELECT id INTO v_category_id
  FROM news_categories
  WHERE slug = p_category_slug AND is_active = true
  LIMIT 1;

  IF v_category_id IS NULL THEN
    SELECT id INTO v_category_id FROM news_categories WHERE slug = 'football' LIMIT 1;
  END IF;

  SELECT image_url INTO v_image_url
  FROM stock_images
  WHERE category_id = v_category_id AND is_active = true
  ORDER BY RANDOM()
  LIMIT 1;

  IF v_image_url IS NULL THEN
    SELECT default_image_url INTO v_image_url
    FROM news_categories
    WHERE id = v_category_id;
  END IF;

  IF v_image_url IS NULL THEN
    v_image_url := 'https://images.pexels.com/photos/274506/pexels-photo-274506.jpeg';
  END IF;

  UPDATE stock_images SET usage_count = usage_count + 1 WHERE image_url = v_image_url;

  RETURN v_image_url;
END;
$$;

-- Function to generate app news insights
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
    WHERE sf.fixture_date >= NOW()
      AND sf.fixture_date <= NOW() + INTERVAL '48 hours'
      AND sf.status = 'upcoming'
      AND sf.has_odds = true
    ORDER BY sf.fixture_date ASC
    LIMIT 3
  LOOP
    SELECT id INTO v_category_id FROM news_categories WHERE slug = 'football' LIMIT 1;
    v_image_url := get_news_image_for_content('football', v_fixture.home_team_name);
    v_title := v_fixture.home_team_name || ' vs ' || v_fixture.away_team_name || ' - Betting Preview';
    
    v_content := 'Match Details: ' || v_fixture.league_name || ' - ' || to_char(v_fixture.fixture_date, 'DD Mon at HH24:MI') || chr(10) || chr(10) ||
      'This clash promises to be an intriguing encounter. Both sides will be looking to secure points.' || chr(10) || chr(10) ||
      'Key factors to consider: Home advantage, recent form, head-to-head record, and team news.' || chr(10) || chr(10) ||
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
    v_content := 'Golden Rules for Betting: Do your research, manage your bankroll, look for value, track your bets with PuntLeague, and stay disciplined.' || chr(10) || chr(10) ||
      'Join PuntLeague to compete with friends and track your performance!';

    INSERT INTO news_insights (title, content, image_url, category_id, is_featured, published_at)
    VALUES (v_title, v_content, v_image_url, v_category_id, false, NOW());
    v_insights_created := v_insights_created + 1;
  END IF;

  INSERT INTO sync_job_logs (job_type, status, started_at, completed_at, records_created)
  VALUES ('app_news_insights_generation', 'success', NOW(), NOW(), v_insights_created);

  RETURN jsonb_build_object('success', true, 'insights_created', v_insights_created);
END;
$$;

-- Function to generate fallback news articles
CREATE OR REPLACE FUNCTION generate_fallback_news_articles()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_articles_created integer := 0;
  v_articles_today integer;
  v_category_id uuid;
  v_image_url text;
  v_topics text[] := ARRAY[
    'Latest Premier League News and Updates',
    'Today''s Horse Racing Tips and Previews',
    'Boxing World Championship Updates',
    'Formula 1 Latest News',
    'International Football Breaking News'
  ];
  v_topic text;
BEGIN
  SELECT COUNT(*) INTO v_articles_today FROM news_articles WHERE published_at::date = CURRENT_DATE;

  IF v_articles_today >= 20 THEN
    RETURN jsonb_build_object('success', true, 'message', 'Daily article limit reached');
  END IF;

  FOR i IN 1..LEAST(5, 20 - v_articles_today) LOOP
    v_topic := v_topics[1 + floor(random() * array_length(v_topics, 1))];

    IF v_topic LIKE '%Football%' OR v_topic LIKE '%Premier League%' THEN
      SELECT id INTO v_category_id FROM news_categories WHERE slug = 'football' LIMIT 1;
      v_image_url := get_news_image_for_content('football', v_topic);
    ELSIF v_topic LIKE '%Racing%' THEN
      SELECT id INTO v_category_id FROM news_categories WHERE slug = 'trending' LIMIT 1;
      v_image_url := get_news_image_for_content('trending', v_topic);
    ELSIF v_topic LIKE '%Boxing%' THEN
      SELECT id INTO v_category_id FROM news_categories WHERE slug = 'boxing' LIMIT 1;
      v_image_url := get_news_image_for_content('boxing', v_topic);
    ELSIF v_topic LIKE '%Formula 1%' THEN
      SELECT id INTO v_category_id FROM news_categories WHERE slug = 'f1' LIMIT 1;
      v_image_url := get_news_image_for_content('f1', v_topic);
    ELSE
      SELECT id INTO v_category_id FROM news_categories WHERE slug = 'trending' LIMIT 1;
      v_image_url := get_news_image_for_content('trending', v_topic);
    END IF;

    INSERT INTO news_articles (title, description, content, image_url, source_name, source_url, category_id, published_at, is_hero, is_trending)
    VALUES (
      v_topic,
      'Stay updated with the latest sports news from PuntLeague.',
      'Check back regularly for updates. Join PuntLeague to track your bets.',
      v_image_url,
      'PuntLeague News',
      'https://puntleague.com',
      v_category_id,
      NOW() - (i || ' minutes')::interval,
      false,
      false
    );

    v_articles_created := v_articles_created + 1;
  END LOOP;

  RETURN jsonb_build_object('success', true, 'articles_created', v_articles_created);
END;
$$;

-- Function to ensure minimum daily news
CREATE OR REPLACE FUNCTION ensure_minimum_daily_news()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_insights_count integer;
  v_articles_count integer;
BEGIN
  SELECT COUNT(*) INTO v_insights_count FROM news_insights WHERE published_at::date = CURRENT_DATE;
  SELECT COUNT(*) INTO v_articles_count FROM news_articles WHERE published_at::date = CURRENT_DATE;

  IF v_insights_count < 10 THEN
    PERFORM generate_app_news_insights();
  END IF;

  IF v_articles_count < 10 THEN
    PERFORM generate_fallback_news_articles();
  END IF;

  SELECT COUNT(*) INTO v_insights_count FROM news_insights WHERE published_at::date = CURRENT_DATE;
  SELECT COUNT(*) INTO v_articles_count FROM news_articles WHERE published_at::date = CURRENT_DATE;

  RETURN jsonb_build_object(
    'success', true,
    'insights_count', v_insights_count,
    'articles_count', v_articles_count,
    'total_news_items', v_insights_count + v_articles_count
  );
END;
$$;

-- Update existing insights without images
UPDATE news_insights ni
SET image_url = (SELECT default_image_url FROM news_categories nc WHERE nc.id = ni.category_id LIMIT 1)
WHERE ni.image_url IS NULL AND ni.category_id IS NOT NULL;

-- Update insights without category
UPDATE news_insights
SET category_id = (SELECT id FROM news_categories WHERE slug = 'football' LIMIT 1)
WHERE category_id IS NULL;

-- Log setup
INSERT INTO sync_job_logs (job_type, status, started_at, completed_at)
VALUES ('app_news_system_setup', 'success', NOW(), NOW());
