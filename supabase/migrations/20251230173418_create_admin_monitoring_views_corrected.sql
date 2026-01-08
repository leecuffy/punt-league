/*
  # Create Admin Monitoring and Performance Tracking System

  Admin dashboard views and functions for monitoring multi-sport posting system
*/

-- View: Today's Content Overview
CREATE OR REPLACE VIEW todays_content_overview AS
SELECT
  CURRENT_DATE as scheduled_date,
  COUNT(*) as total_posts,
  COUNT(*) FILTER (WHERE status = 'planned') as planned,
  COUNT(*) FILTER (WHERE status = 'generating') as generating,
  COUNT(*) FILTER (WHERE status = 'queued') as queued,
  COUNT(*) FILTER (WHERE status = 'published') as published,
  COUNT(*) FILTER (WHERE status = 'failed') as failed,
  COUNT(*) FILTER (WHERE image_url IS NOT NULL) as with_images,
  COUNT(*) FILTER (WHERE image_url IS NULL) as without_images,
  ROUND(100.0 * COUNT(*) FILTER (WHERE image_url IS NOT NULL) / NULLIF(COUNT(*), 0), 1) as image_compliance_percent
FROM daily_content_calendar
WHERE scheduled_date = CURRENT_DATE;

-- View: Sport Breakdown Today
CREATE OR REPLACE VIEW todays_sport_breakdown AS
SELECT
  sport_type,
  COUNT(*) as total,
  COUNT(*) FILTER (WHERE status = 'published') as published,
  COUNT(*) FILTER (WHERE status IN ('planned', 'queued')) as pending,
  COUNT(*) FILTER (WHERE status = 'failed') as failed,
  COUNT(*) FILTER (WHERE image_url IS NOT NULL) as with_images
FROM daily_content_calendar
WHERE scheduled_date = CURRENT_DATE
GROUP BY sport_type
ORDER BY total DESC;

-- View: This Week's Performance
CREATE OR REPLACE VIEW weekly_content_performance AS
SELECT
  DATE_TRUNC('week', scheduled_date) as week_start,
  COUNT(*) as total_posts,
  COUNT(DISTINCT scheduled_date) as days_with_posts,
  ROUND(COUNT(*)::numeric / NULLIF(COUNT(DISTINCT scheduled_date), 0), 1) as avg_posts_per_day,
  COUNT(*) FILTER (WHERE status = 'published') as published,
  COUNT(*) FILTER (WHERE status = 'failed') as failed,
  COUNT(*) FILTER (WHERE image_url IS NOT NULL) as with_images,
  ROUND(100.0 * COUNT(*) FILTER (WHERE status = 'published') / NULLIF(COUNT(*), 0), 1) as success_rate,
  ROUND(100.0 * COUNT(*) FILTER (WHERE image_url IS NOT NULL) / NULLIF(COUNT(*), 0), 1) as image_rate
FROM daily_content_calendar
WHERE scheduled_date >= CURRENT_DATE - INTERVAL '7 days'
GROUP BY DATE_TRUNC('week', scheduled_date)
ORDER BY week_start DESC;

-- View: Sport Priority Status
CREATE OR REPLACE VIEW sport_priority_status AS
SELECT
  cpc.sport_type,
  cpc.base_weight,
  cpc.season_active,
  cpc.season_boost_multiplier,
  cpc.target_percentage,
  cpc.min_posts_per_day,
  cpc.max_posts_per_day,
  COALESCE(today.posts_today, 0) as posts_today,
  COALESCE(week.posts_this_week, 0) as posts_this_week,
  CASE
    WHEN COALESCE(today.posts_today, 0) >= cpc.min_posts_per_day THEN 'On Track'
    WHEN COALESCE(today.posts_today, 0) > 0 THEN 'Below Target'
    ELSE 'No Posts'
  END as status
FROM content_priority_config cpc
LEFT JOIN (
  SELECT sport_type, COUNT(*) as posts_today
  FROM daily_content_calendar
  WHERE scheduled_date = CURRENT_DATE
  GROUP BY sport_type
) today ON cpc.sport_type = today.sport_type
LEFT JOIN (
  SELECT sport_type, COUNT(*) as posts_this_week
  FROM daily_content_calendar
  WHERE scheduled_date >= CURRENT_DATE - INTERVAL '7 days'
  GROUP BY sport_type
) week ON cpc.sport_type = week.sport_type
ORDER BY cpc.base_weight DESC, cpc.sport_type;

-- View: Image Library Status
CREATE OR REPLACE VIEW image_library_status AS
SELECT
  sport_type,
  category,
  COUNT(*) as total_images,
  COUNT(*) FILTER (WHERE is_active = true) as active_images,
  COUNT(*) FILTER (WHERE is_default = true) as default_images,
  SUM(usage_count) as total_usage,
  MAX(last_used_at) as last_used,
  ROUND(AVG(usage_count), 1) as avg_usage_per_image
FROM sport_images
GROUP BY sport_type, category
ORDER BY sport_type, category;

-- View: Recent Posting Activity
CREATE OR REPLACE VIEW recent_posting_activity AS
SELECT
  dcc.id,
  dcc.scheduled_datetime,
  dcc.sport_type,
  dcc.content_type,
  dcc.status,
  dcc.image_url IS NOT NULL as has_image,
  dcc.priority_score,
  dcc.generated_at,
  dcc.published_at,
  dcc.failure_reason,
  pq.platforms,
  pq.status as queue_status
FROM daily_content_calendar dcc
LEFT JOIN publishing_queue pq ON dcc.post_id = pq.id
WHERE dcc.scheduled_date >= CURRENT_DATE - INTERVAL '2 days'
ORDER BY dcc.scheduled_datetime DESC
LIMIT 50;

-- Function: Get Comprehensive Dashboard
CREATE OR REPLACE FUNCTION get_content_dashboard()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_dashboard jsonb;
BEGIN
  SELECT jsonb_build_object(
    'timestamp', now(),
    'today', (
      SELECT row_to_json(t)
      FROM todays_content_overview t
    ),
    'by_sport', (
      SELECT jsonb_agg(row_to_json(s))
      FROM todays_sport_breakdown s
    ),
    'this_week', (
      SELECT row_to_json(w)
      FROM weekly_content_performance w
      ORDER BY week_start DESC
      LIMIT 1
    ),
    'sport_priorities', (
      SELECT jsonb_agg(row_to_json(sp))
      FROM sport_priority_status sp
    ),
    'alerts', (
      SELECT jsonb_agg(alert)
      FROM (
        SELECT jsonb_build_object(
          'type', 'warning',
          'message', 'Less than 6 posts scheduled for today',
          'severity', 'high'
        ) as alert
        WHERE (SELECT COUNT(*) FROM daily_content_calendar WHERE scheduled_date = CURRENT_DATE) < 6
        
        UNION ALL
        
        SELECT jsonb_build_object(
          'type', 'warning',
          'message', 'Posts without images: ' || COUNT(*)::text,
          'severity', 'medium'
        )
        FROM daily_content_calendar
        WHERE scheduled_date = CURRENT_DATE AND image_url IS NULL
        HAVING COUNT(*) > 0
        
        UNION ALL
        
        SELECT jsonb_build_object(
          'type', 'error',
          'message', 'Failed posts in last 24 hours: ' || COUNT(*)::text,
          'severity', 'high'
        )
        FROM daily_content_calendar
        WHERE scheduled_date >= CURRENT_DATE - INTERVAL '1 day' AND status = 'failed'
        HAVING COUNT(*) > 0
      ) alerts
    )
  ) INTO v_dashboard;

  RETURN v_dashboard;
END;
$$;

-- Function: Fix Missing Images
CREATE OR REPLACE FUNCTION fix_missing_images()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_fixed_count integer := 0;
  v_record RECORD;
  v_image_url text;
BEGIN
  FOR v_record IN
    SELECT id, sport_type, content_type, post_id
    FROM daily_content_calendar
    WHERE scheduled_date >= CURRENT_DATE
      AND image_url IS NULL
      AND status IN ('planned', 'queued')
  LOOP
    SELECT get_default_sport_image(v_record.sport_type, 'action_shot')
    INTO v_image_url;

    IF v_image_url IS NOT NULL THEN
      UPDATE daily_content_calendar
      SET image_url = v_image_url
      WHERE id = v_record.id;

      v_fixed_count := v_fixed_count + 1;
    END IF;
  END LOOP;

  RETURN jsonb_build_object(
    'success', true,
    'images_added', v_fixed_count
  );
END;
$$;

-- Function: Manual Content Trigger
CREATE OR REPLACE FUNCTION trigger_manual_content_generation(p_sport_type text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_result jsonb;
BEGIN
  CASE p_sport_type
    WHEN 'football' THEN
      SELECT generate_football_insights_and_post() INTO v_result;
    WHEN 'horse_racing' THEN
      SELECT generate_racing_insights_and_post() INTO v_result;
    WHEN 'darts' THEN
      SELECT generate_darts_insights_and_post() INTO v_result;
    WHEN 'rugby' THEN
      SELECT generate_rugby_insights_and_post() INTO v_result;
    WHEN 'boxing', 'ufc' THEN
      SELECT generate_boxing_ufc_insights_and_post() INTO v_result;
    WHEN 'cricket' THEN
      SELECT generate_cricket_insights_and_post() INTO v_result;
    ELSE
      v_result := jsonb_build_object('success', false, 'error', 'Unknown sport type');
  END CASE;

  RETURN v_result;
END;
$$;

-- Grant permissions
GRANT SELECT ON todays_content_overview TO authenticated;
GRANT SELECT ON todays_sport_breakdown TO authenticated;
GRANT SELECT ON weekly_content_performance TO authenticated;
GRANT SELECT ON sport_priority_status TO authenticated;
GRANT SELECT ON image_library_status TO authenticated;
GRANT SELECT ON recent_posting_activity TO authenticated;
