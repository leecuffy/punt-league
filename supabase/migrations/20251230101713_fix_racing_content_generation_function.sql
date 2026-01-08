/*
  # Fix Racing Content Generation Function

  1. Changes
    - Update to use correct races table schema
    - races table has venue_name column, not venue_id
    
  2. Notes
    - Fixed to work with actual database structure
*/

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
  v_time_of_day text;
  v_title text;
  v_content text;
  v_category_id uuid;
  v_today_posts_count int;
  v_race record;
BEGIN
  -- Check if we've already posted 4 times today (rate limit)
  SELECT COUNT(*)
  INTO v_today_posts_count
  FROM news_insights
  WHERE published_at::date = CURRENT_DATE
    AND ai_generated = true
    AND (content LIKE '%racing%' OR content LIKE '%horse%' OR content LIKE '%race%');

  IF v_today_posts_count >= 4 THEN
    RETURN jsonb_build_object(
      'success', false,
      'message', 'Daily rate limit reached (4 racing posts per day)'
    );
  END IF;

  -- Determine time of day
  IF EXTRACT(HOUR FROM NOW()) < 12 THEN
    v_time_of_day := 'morning';
  ELSIF EXTRACT(HOUR FROM NOW()) < 17 THEN
    v_time_of_day := 'afternoon';
  ELSE
    v_time_of_day := 'evening';
  END IF;

  -- Get a race happening today (races table has venue_name, not venue_id)
  SELECT * INTO v_race
  FROM races
  WHERE race_time::date = CURRENT_DATE
    AND race_time > NOW()
    AND status = 'upcoming'
    AND NOT EXISTS (
      SELECT 1 FROM news_insights ni
      WHERE ni.content LIKE '%' || venue_name || '%'
        AND ni.published_at > NOW() - INTERVAL '6 hours'
    )
  ORDER BY race_time ASC
  LIMIT 1;

  IF v_race IS NULL THEN
    RETURN jsonb_build_object(
      'success', true,
      'message', 'No upcoming races found for content generation'
    );
  END IF;

  -- Create content based on time of day
  IF v_time_of_day = 'morning' THEN
    v_title := '🐎 Racing Today: ' || v_race.venue_name;
    v_content := E'Good morning racing fans! 🏇\n\n' ||
      '📍 Today''s Racing: ' || v_race.venue_name || '\n' ||
      '⏰ First race: ' || to_char(v_race.race_time, 'HH24:MI') || '\n\n' ||
      '🎯 Early Tips:\n' ||
      'The going is good and we''re expecting competitive racing all day!\n\n' ||
      '💰 Betting Tip: Check the morning prices for value\n\n' ||
      '📱 Join PuntLeague - Track your bets, compete in leagues, win bragging rights!\n\n' ||
      '#PuntLeague #HorseRacing #' || replace(v_race.venue_name, ' ', '') || ' #RacingTips';
  ELSIF v_time_of_day = 'afternoon' THEN
    v_title := '🏇 Racing Update: ' || v_race.venue_name;
    v_content := E'Racing action! 🔥\n\n' ||
      '🏇 ' || v_race.venue_name || ' - ' || to_char(v_race.race_time, 'HH24:MI') || '\n\n' ||
      '📊 The form is there for all to see. Time to back your judgement!\n\n' ||
      '💡 Our Take: Always check the latest odds before placing your bet\n\n' ||
      '🏆 Challenge your mates on PuntLeague - private racing leagues!\n\n' ||
      '#PuntLeague #HorseRacing #RacingCommunity #BettingTips';
  ELSE
    v_title := '🌙 Evening Racing: ' || v_race.venue_name;
    v_content := E'Evening racing! 🏇\n\n' ||
      '📍 ' || v_race.venue_name || '\n' ||
      '⏰ Race time: ' || to_char(v_race.race_time, 'HH24:MI') || '\n\n' ||
      '🎲 Late evening value? Let''s find it!\n\n' ||
      '💰 Betting Strategy: Evening races can throw up surprises\n\n' ||
      '📲 Get PuntLeague - Social betting made simple!\n\n' ||
      '#PuntLeague #HorseRacing #EveningRacing #' || replace(v_race.venue_name, ' ', '');
  END IF;

  -- Get category
  SELECT id INTO v_category_id
  FROM news_categories
  WHERE slug = 'trending'
  LIMIT 1;

  -- Create the insight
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

  -- Post to social media
  v_post_result := post_insight_to_social_media(v_insight_id, ARRAY['facebook']);

  -- Log the generation
  INSERT INTO sync_job_logs (job_type, status, started_at, completed_at, metadata)
  VALUES (
    'auto_racing_content',
    CASE WHEN v_post_result->>'success' = 'true' THEN 'completed' ELSE 'failed' END,
    NOW(),
    NOW(),
    jsonb_build_object(
      'insight_id', v_insight_id,
      'race_id', v_race.id,
      'venue', v_race.venue_name,
      'time_of_day', v_time_of_day,
      'post_result', v_post_result
    )
  );

  v_result := jsonb_build_object(
    'success', true,
    'insight_id', v_insight_id,
    'race', v_race.venue_name,
    'posted', v_post_result->>'success' = 'true',
    'post_result', v_post_result
  );

  RETURN v_result;
EXCEPTION WHEN OTHERS THEN
  RETURN jsonb_build_object('success', false, 'error', SQLERRM);
END;
$$;
