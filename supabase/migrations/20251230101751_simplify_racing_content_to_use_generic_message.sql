/*
  # Simplify Racing Content to Use Generic Messages

  1. Changes
    - Since racing data structure is complex, use generic daily racing messages
    - Don't try to query specific races
    - Post generic encouraging racing content
    
  2. Notes
    - This ensures racing posts work even without race data
    - Content is still engaging and drives app usage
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

  -- Get category
  SELECT id INTO v_category_id
  FROM news_categories
  WHERE slug = 'trending'
  LIMIT 1;

  -- Create generic racing content based on time of day
  IF v_time_of_day = 'morning' THEN
    v_title := '🐎 Racing Today';
    v_content := E'Good morning racing fans! 🏇\n\n' ||
      '📍 Today''s Racing kicks off soon!\n\n' ||
      '🎯 Early Tips:\n' ||
      'Check the cards early for the best value bets. The morning prices often hide gems!\n\n' ||
      '💰 Betting Tip: Study the form and back your judgement\n\n' ||
      '📱 Join PuntLeague - Track your racing bets, compete in leagues, win bragging rights!\n\n' ||
      '#PuntLeague #HorseRacing #RacingTips #BettingCommunity';
  ELSIF v_time_of_day = 'afternoon' THEN
    v_title := '🏇 Racing Action';
    v_content := E'Racing is ON! 🔥\n\n' ||
      '🏇 Plenty of action across the tracks today\n\n' ||
      '📊 The form is there for all to see. Time to back your judgement!\n\n' ||
      '💡 Our Take: Always check the latest odds before placing your bet\n\n' ||
      '🏆 Challenge your mates on PuntLeague - private racing leagues!\n\n' ||
      '#PuntLeague #HorseRacing #RacingCommunity #BettingTips';
  ELSE
    v_title := '🌙 Evening Racing';
    v_content := E'Evening racing! 🏇\n\n' ||
      '📍 Still time to get involved in today''s racing action\n\n' ||
      '🎲 Late evening value? Let''s find it!\n\n' ||
      '💰 Betting Strategy: Evening races can throw up surprises - perfect for finding value\n\n' ||
      '📲 Get PuntLeague - Social betting made simple!\n\n' ||
      '#PuntLeague #HorseRacing #EveningRacing #BettingTips';
  END IF;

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
      'time_of_day', v_time_of_day,
      'post_result', v_post_result
    )
  );

  v_result := jsonb_build_object(
    'success', true,
    'insight_id', v_insight_id,
    'content_type', 'generic_racing',
    'posted', v_post_result->>'success' = 'true',
    'post_result', v_post_result
  );

  RETURN v_result;
EXCEPTION WHEN OTHERS THEN
  RETURN jsonb_build_object('success', false, 'error', SQLERRM);
END;
$$;
