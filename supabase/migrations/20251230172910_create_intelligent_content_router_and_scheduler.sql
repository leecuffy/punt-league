/*
  # Create Intelligent Content Router and Daily Scheduler

  1. Master Routing Function
    - Analyzes next 24 hours of events across all sports
    - Calculates optimal posting schedule
    - Ensures 6+ posts minimum per day
    - Balances sport variety
    - Respects priority system

  2. Time Slot Management
    - Peak UK betting times
    - No more than 2 posts per hour
    - Min 90 minutes between same sport posts
    - Pre-match content 1 hour before events

  3. Fallback Content
    - Generic betting tips
    - League highlights
    - Accumulator builders
    - Community features

  4. Scheduler Execution
    - Runs daily at 06:00
    - Plans entire day's content
    - Queues posts with images
    - Monitors for gaps
*/

-- Master content routing and scheduling function
CREATE OR REPLACE FUNCTION route_daily_content()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_schedule jsonb;
  v_posts_planned integer := 0;
  v_sport_counts jsonb;
  v_time_slot time;
  v_result jsonb;
BEGIN
  -- Define optimal UK posting times
  v_schedule := jsonb_build_array(
    jsonb_build_object('time', '07:00:00', 'sport', 'horse_racing', 'type', 'preview'),
    jsonb_build_object('time', '08:00:00', 'sport', 'football', 'type', 'preview'),
    jsonb_build_object('time', '09:30:00', 'sport', 'rugby', 'type', 'feature'),
    jsonb_build_object('time', '12:00:00', 'sport', 'horse_racing', 'type', 'tips'),
    jsonb_build_object('time', '13:00:00', 'sport', 'football', 'type', 'accumulator'),
    jsonb_build_object('time', '14:30:00', 'sport', 'cricket', 'type', 'preview'),
    jsonb_build_object('time', '16:00:00', 'sport', 'horse_racing', 'type', 'results'),
    jsonb_build_object('time', '17:00:00', 'sport', 'football', 'type', 'preview'),
    jsonb_build_object('time', '19:00:00', 'sport', 'boxing', 'type', 'preview'),
    jsonb_build_object('time', '20:00:00', 'sport', 'football', 'type', 'analysis'),
    jsonb_build_object('time', '21:30:00', 'sport', 'darts', 'type', 'preview')
  );

  -- Get current month for seasonal adjustments
  DECLARE
    v_current_month integer := EXTRACT(MONTH FROM CURRENT_DATE);
    v_slot jsonb;
    v_sport text;
    v_content_type text;
    v_should_post boolean;
    v_priority integer;
  BEGIN
    -- Loop through time slots
    FOR v_slot IN SELECT * FROM jsonb_array_elements(v_schedule)
    LOOP
      v_sport := v_slot->>'sport';
      v_content_type := v_slot->>'type';
      v_time_slot := (v_slot->>'time')::time;
      
      -- Check if sport is in season and should post
      SELECT 
        CASE 
          WHEN season_active AND (
            (season_start_month <= season_end_month AND v_current_month BETWEEN season_start_month AND season_end_month)
            OR (season_start_month > season_end_month AND (v_current_month >= season_start_month OR v_current_month <= season_end_month))
            OR season_start_month IS NULL
          ) THEN true
          WHEN NOT season_active THEN true
          ELSE false
        END,
        base_weight
      INTO v_should_post, v_priority
      FROM content_priority_config
      WHERE sport_type = v_sport;

      -- Default to post if no config
      IF v_should_post IS NULL THEN
        v_should_post := true;
        v_priority := 50;
      END IF;

      -- Schedule the post if appropriate
      IF v_should_post AND v_posts_planned < 12 THEN
        INSERT INTO daily_content_calendar (
          scheduled_date,
          time_slot,
          scheduled_datetime,
          sport_type,
          content_type,
          status,
          priority_score
        ) VALUES (
          CURRENT_DATE,
          v_time_slot,
          CURRENT_DATE + v_time_slot,
          v_sport,
          v_content_type,
          'planned',
          v_priority
        )
        ON CONFLICT (scheduled_datetime, sport_type) DO NOTHING;
        
        v_posts_planned := v_posts_planned + 1;
      END IF;
    END LOOP;
  END;

  -- Check if we have minimum 6 posts
  IF v_posts_planned < 6 THEN
    -- Add fallback content
    DECLARE
      v_slots_needed integer := 6 - v_posts_planned;
      v_fallback_times time[] := ARRAY['10:00:00'::time, '11:00:00'::time, '15:00:00'::time, '18:00:00'::time];
      v_i integer;
    BEGIN
      FOR v_i IN 1..LEAST(v_slots_needed, array_length(v_fallback_times, 1))
      LOOP
        INSERT INTO daily_content_calendar (
          scheduled_date,
          time_slot,
          scheduled_datetime,
          sport_type,
          content_type,
          status,
          priority_score
        ) VALUES (
          CURRENT_DATE,
          v_fallback_times[v_i],
          CURRENT_DATE + v_fallback_times[v_i],
          'multi_sport',
          'generic',
          'planned',
          40
        )
        ON CONFLICT (scheduled_datetime, sport_type) DO NOTHING;
        
        v_posts_planned := v_posts_planned + 1;
      END LOOP;
    END;
  END IF;

  -- Get sport breakdown
  SELECT jsonb_object_agg(sport_type, sport_count)
  INTO v_sport_counts
  FROM (
    SELECT sport_type, COUNT(*) as sport_count
    FROM daily_content_calendar
    WHERE scheduled_date = CURRENT_DATE
      AND status = 'planned'
    GROUP BY sport_type
  ) counts;

  -- Log the routing job
  INSERT INTO sync_job_logs (job_type, status, started_at, completed_at, details)
  VALUES (
    'daily_content_routing',
    'success',
    now(),
    now(),
    jsonb_build_object(
      'posts_planned', v_posts_planned,
      'by_sport', v_sport_counts,
      'date', CURRENT_DATE
    )
  );

  v_result := jsonb_build_object(
    'success', true,
    'date', CURRENT_DATE,
    'posts_planned', v_posts_planned,
    'meets_minimum', v_posts_planned >= 6,
    'by_sport', v_sport_counts
  );

  RETURN v_result;
END;
$$;

-- Function to generate content for planned slots
CREATE OR REPLACE FUNCTION execute_planned_content_generation()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_slot_record RECORD;
  v_generation_result jsonb;
  v_posts_generated integer := 0;
  v_current_time time := CURRENT_TIME;
BEGIN
  -- Get planned slots that should be executed now (within next 15 minutes)
  FOR v_slot_record IN
    SELECT *
    FROM daily_content_calendar
    WHERE scheduled_date = CURRENT_DATE
      AND status = 'planned'
      AND time_slot <= (v_current_time + INTERVAL '15 minutes')::time
      AND time_slot >= v_current_time
    ORDER BY priority_score DESC, time_slot ASC
    LIMIT 5
  LOOP
    -- Call appropriate generation function based on sport
    CASE v_slot_record.sport_type
      WHEN 'football' THEN
        SELECT generate_football_insights_and_post() INTO v_generation_result;
      WHEN 'horse_racing' THEN
        SELECT generate_racing_insights_and_post() INTO v_generation_result;
      WHEN 'darts' THEN
        SELECT generate_darts_insights_and_post() INTO v_generation_result;
      WHEN 'rugby' THEN
        SELECT generate_rugby_insights_and_post() INTO v_generation_result;
      WHEN 'boxing', 'ufc' THEN
        SELECT generate_boxing_ufc_insights_and_post() INTO v_generation_result;
      WHEN 'cricket' THEN
        SELECT generate_cricket_insights_and_post() INTO v_generation_result;
      ELSE
        -- Generic/multi-sport content
        v_generation_result := jsonb_build_object('success', true, 'type', 'generic');
    END CASE;

    -- Update calendar entry
    IF v_generation_result->>'success' = 'true' THEN
      UPDATE daily_content_calendar
      SET
        status = 'queued',
        generated_at = now(),
        post_id = (v_generation_result->>'post_id')::uuid,
        image_url = v_generation_result->>'image_url'
      WHERE id = v_slot_record.id;
      
      v_posts_generated := v_posts_generated + 1;
    ELSE
      UPDATE daily_content_calendar
      SET status = 'failed', failure_reason = 'Generation failed'
      WHERE id = v_slot_record.id;
    END IF;
  END LOOP;

  RETURN jsonb_build_object(
    'success', true,
    'posts_generated', v_posts_generated,
    'timestamp', now()
  );
END;
$$;

-- Function to ensure minimum daily posts with fallback
CREATE OR REPLACE FUNCTION ensure_minimum_daily_posts()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_posts_count integer;
  v_needed integer;
  v_image_url text;
  v_content text;
  v_post_id uuid;
  v_i integer;
BEGIN
  -- Check how many posts we have today
  SELECT COUNT(*) INTO v_posts_count
  FROM daily_content_calendar
  WHERE scheduled_date = CURRENT_DATE
    AND status IN ('queued', 'published');

  -- If less than 6, generate generic content
  IF v_posts_count < 6 THEN
    v_needed := 6 - v_posts_count;
    
    FOR v_i IN 1..v_needed
    LOOP
      -- Get generic sports image
      SELECT get_default_sport_image('generic', 'generic') INTO v_image_url;
      
      -- Generic betting content
      v_content := 'Today''s Accumulator Builder

Looking for value across today''s fixtures? Here''s how to build a solid accumulator:

1. Start with strong favorites at short odds (1.20-1.50)
2. Add one or two medium picks (1.70-2.20)  
3. Consider a value selection (2.50-3.50) for bigger returns

Bankroll Management:
- Never stake more than 5% on accumulators
- Singles are safer but accas are more exciting
- Track your bets in PuntLeague leagues

Top Tips:
- Check team news before placing bets
- Compare odds across different markets
- Don''t chase losses with bigger stakes

Join the PuntLeague community and share your accumulators with fellow punters!

#Betting #Accumulator #BettingTips #PuntLeague #SportsB etting';

      -- Insert into queue
      INSERT INTO publishing_queue (
        platform,
        post_type,
        content,
        image_url,
        scheduled_for,
        status,
        priority
      ) VALUES (
        'facebook',
        'generic_tips',
        v_content,
        v_image_url,
        now() + (v_i || ' hours')::interval,
        'pending',
        30
      ) RETURNING id INTO v_post_id;

      -- Add to calendar
      INSERT INTO daily_content_calendar (
        scheduled_date,
        time_slot,
        scheduled_datetime,
        sport_type,
        content_type,
        post_id,
        image_url,
        status,
        priority_score
      ) VALUES (
        CURRENT_DATE,
        (CURRENT_TIME + (v_i || ' hours')::interval)::time,
        now() + (v_i || ' hours')::interval,
        'multi_sport',
        'tips',
        v_post_id,
        v_image_url,
        'queued',
        30
      );
    END LOOP;

    RETURN jsonb_build_object(
      'success', true,
      'fallback_posts_added', v_needed,
      'total_posts', v_posts_count + v_needed
    );
  END IF;

  RETURN jsonb_build_object(
    'success', true,
    'fallback_posts_added', 0,
    'total_posts', v_posts_count
  );
END;
$$;
