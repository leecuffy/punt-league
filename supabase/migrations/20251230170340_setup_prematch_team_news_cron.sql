/*
  # Set Up Pre-Match Team News Cron Job

  1. Cron Job
    - Name: prematch-team-news-checker
    - Schedule: Every 10 minutes
    - Function: generate_prematch_team_news_post()
    - Active: 24/7 (function handles timing logic)

  2. Monitoring
    - Logs to sync_job_logs table
    - Tracks success/failure
    - Records posts created count
    - Monitors rate limits

  3. Rate Limiting
    - Max 10 pre-match posts per day
    - Only posts for fixtures 50-70 minutes before kickoff
    - Prioritizes major matches
    - Avoids duplicate posts
*/

-- Unschedule existing prematch job if it exists
SELECT cron.unschedule('prematch-team-news-checker')
WHERE EXISTS (
  SELECT 1 FROM cron.job WHERE jobname = 'prematch-team-news-checker'
);

-- Schedule pre-match team news checker to run every 10 minutes
SELECT cron.schedule(
  'prematch-team-news-checker',
  '*/10 * * * *',
  $$
    SELECT generate_prematch_team_news_post();
  $$
);

-- Log the setup
INSERT INTO sync_job_logs (job_type, status, metadata)
VALUES (
  'prematch_cron_setup',
  'success',
  jsonb_build_object(
    'message', 'Pre-match team news cron job configured',
    'schedule', 'every 10 minutes',
    'function', 'generate_prematch_team_news_post()',
    'max_posts_per_day', 10,
    'timing_window', '50-70 minutes before kickoff'
  )
);
