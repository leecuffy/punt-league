/*
  # Set Up Comprehensive Multi-Sport Automated Posting Schedule

  Ensures 6+ posts daily across all sports with images
*/

-- Safely unschedule old jobs
DO $$
DECLARE
  job_names text[] := ARRAY[
    'football-content-08am',
    'football-content-11am',
    'football-content-02pm',
    'football-content-05pm',
    'football-content-08pm',
    'racing-content-07am',
    'racing-content-10am',
    'racing-content-01pm',
    'racing-content-04pm',
    'morning-football-07am',
    'morning-racing-08am',
    'morning-football-09am',
    'midday-racing-12pm',
    'midday-football-01pm',
    'afternoon-darts-03pm',
    'afternoon-racing-03pm',
    'evening-football-05pm',
    'evening-racing-06pm',
    'evening-darts-06pm',
    'evening-darts-07pm',
    'night-football-08pm',
    'generate-daily-football-content',
    'generate-race-day-content'
  ];
  job_name text;
BEGIN
  FOREACH job_name IN ARRAY job_names
  LOOP
    IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = job_name) THEN
      PERFORM cron.unschedule(job_name);
    END IF;
  END LOOP;
END $$;

-- Schedule new jobs

-- Daily Planning
SELECT cron.unschedule('daily-content-routing') WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'daily-content-routing');
SELECT cron.schedule('daily-content-routing', '0 6 * * *', 'SELECT route_daily_content()');

-- Ensure Minimum Posts
SELECT cron.unschedule('ensure-minimum-posts') WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'ensure-minimum-posts');
SELECT cron.schedule('ensure-minimum-posts', '15 6 * * *', 'SELECT ensure_minimum_daily_posts()');

-- Execute Planned Content
SELECT cron.unschedule('execute-content-generation') WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'execute-content-generation');
SELECT cron.schedule('execute-content-generation', '*/30 7-23 * * *', 'SELECT execute_planned_content_generation()');

-- Morning Posts
SELECT cron.unschedule('morning-racing-post') WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'morning-racing-post');
SELECT cron.schedule('morning-racing-post', '0 7 * * *', 'SELECT generate_racing_insights_and_post()');

SELECT cron.unschedule('morning-football-post') WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'morning-football-post');
SELECT cron.schedule('morning-football-post', '0 8 * * *', 'SELECT generate_football_insights_and_post()');

SELECT cron.unschedule('morning-multi-sport-post') WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'morning-multi-sport-post');
SELECT cron.schedule('morning-multi-sport-post', '0 9 * * *', 'SELECT generate_rugby_insights_and_post()');

-- Midday Posts
SELECT cron.unschedule('midday-racing-tips') WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'midday-racing-tips');
SELECT cron.schedule('midday-racing-tips', '0 12 * * *', 'SELECT generate_racing_insights_and_post()');

SELECT cron.unschedule('midday-football-accumulator') WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'midday-football-accumulator');
SELECT cron.schedule('midday-football-accumulator', '0 13 * * *', 'SELECT generate_football_insights_and_post()');

SELECT cron.unschedule('afternoon-sport-rotation') WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'afternoon-sport-rotation');
SELECT cron.schedule('afternoon-sport-rotation', '30 14 * * *', 'SELECT generate_cricket_insights_and_post()');

-- Evening Posts
SELECT cron.unschedule('evening-football-preview') WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'evening-football-preview');
SELECT cron.schedule('evening-football-preview', '0 17 * * *', 'SELECT generate_football_insights_and_post()');

SELECT cron.unschedule('evening-combat-sports') WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'evening-combat-sports');
SELECT cron.schedule('evening-combat-sports', '0 19 * * *', 'SELECT generate_boxing_ufc_insights_and_post()');

SELECT cron.unschedule('night-multi-sport') WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'night-multi-sport');
SELECT cron.schedule('night-multi-sport', '0 20 * * *', 'SELECT generate_darts_insights_and_post()');

-- Check Requirements
SELECT cron.unschedule('check-posting-requirements') WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'check-posting-requirements');
SELECT cron.schedule('check-posting-requirements', '0 */2 8-22 * * *', 'SELECT check_daily_posting_requirements()');

-- Create monitoring view
CREATE OR REPLACE VIEW content_posting_schedule AS
SELECT
  jobname,
  schedule,
  command,
  active,
  CASE
    WHEN jobname LIKE '%morning%' THEN '1-Morning'
    WHEN jobname LIKE '%midday%' OR jobname LIKE '%afternoon%' THEN '2-Afternoon'
    WHEN jobname LIKE '%evening%' OR jobname LIKE '%night%' THEN '3-Evening'
    WHEN jobname = 'daily-content-routing' THEN '0-Planning'
    ELSE '4-Other'
  END as time_period
FROM cron.job
WHERE jobname IN (
  'daily-content-routing',
  'ensure-minimum-posts',
  'execute-content-generation',
  'morning-racing-post',
  'morning-football-post',
  'morning-multi-sport-post',
  'midday-racing-tips',
  'midday-football-accumulator',
  'afternoon-sport-rotation',
  'evening-football-preview',
  'evening-combat-sports',
  'night-multi-sport',
  'check-posting-requirements'
)
ORDER BY time_period, jobname;

-- Function to get today's posting summary
CREATE OR REPLACE FUNCTION get_todays_posting_summary()
RETURNS TABLE (
  total_planned integer,
  total_queued integer,
  total_published integer,
  total_failed integer,
  posts_with_images integer,
  posts_by_sport jsonb,
  next_post_time timestamptz
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  RETURN QUERY
  SELECT
    COUNT(*) FILTER (WHERE status = 'planned')::integer,
    COUNT(*) FILTER (WHERE status = 'queued')::integer,
    COUNT(*) FILTER (WHERE status = 'published')::integer,
    COUNT(*) FILTER (WHERE status = 'failed')::integer,
    COUNT(*) FILTER (WHERE image_url IS NOT NULL)::integer,
    (
      SELECT jsonb_object_agg(sport_type, sport_count)
      FROM (
        SELECT sport_type, COUNT(*) as sport_count
        FROM daily_content_calendar
        WHERE scheduled_date = CURRENT_DATE
        GROUP BY sport_type
      ) counts
    ),
    (
      SELECT MIN(scheduled_datetime)
      FROM daily_content_calendar
      WHERE scheduled_date = CURRENT_DATE
        AND status IN ('planned', 'queued')
        AND scheduled_datetime > now()
    )
  FROM daily_content_calendar
  WHERE scheduled_date = CURRENT_DATE;
END;
$$;
