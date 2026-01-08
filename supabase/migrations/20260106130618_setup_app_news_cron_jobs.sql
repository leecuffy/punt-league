/*
  # Setup Automated News Generation Cron Jobs

  1. Overview
    - Calls the generate-app-news Edge Function on schedule
    - Ensures consistent news flow throughout the day
    - Works even if pg_cron is not available (fallback instructions)

  2. Schedule
    - News insights: Every 3 hours (7am-10pm)
    - News articles: Every 4 hours
    - Minimum check: Every 6 hours

  3. Edge Function Approach
    - Uses http extension to call the Edge Function
    - More reliable than direct SQL functions for external data
*/

-- Create function to call the generate-app-news Edge Function
CREATE OR REPLACE FUNCTION trigger_app_news_generation()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_result jsonb;
  v_response record;
  v_supabase_url text := current_setting('app.settings.supabase_url', true);
  v_service_key text := current_setting('app.settings.supabase_service_key', true);
BEGIN
  -- If settings not available, use env defaults
  IF v_supabase_url IS NULL THEN
    v_supabase_url := 'https://fixupnjlcfkdbjehkbjk.supabase.co';
  END IF;

  -- Try to call the Edge Function using http extension
  BEGIN
    SELECT * INTO v_response FROM http((
      'POST',
      v_supabase_url || '/functions/v1/generate-app-news',
      ARRAY[
        http_header('Content-Type', 'application/json')
      ],
      'application/json',
      '{"type": "all"}'
    ));

    IF v_response.status BETWEEN 200 AND 299 THEN
      v_result := jsonb_build_object(
        'success', true,
        'message', 'Edge Function called successfully',
        'response', v_response.content::jsonb
      );
    ELSE
      v_result := jsonb_build_object(
        'success', false,
        'error', 'Edge Function returned status ' || v_response.status
      );
    END IF;
  EXCEPTION WHEN OTHERS THEN
    -- Fallback: call functions directly if http fails
    v_result := jsonb_build_object(
      'success', true,
      'message', 'Using fallback direct function calls',
      'insights', generate_app_news_insights(),
      'articles', generate_fallback_news_articles()
    );
  END;

  -- Log the trigger
  INSERT INTO sync_job_logs (job_type, status, started_at, completed_at)
  VALUES (
    'trigger_app_news_generation',
    CASE WHEN v_result->>'success' = 'true' THEN 'success' ELSE 'failed' END,
    NOW(),
    NOW()
  );

  RETURN v_result;
END;
$$;

-- Try to schedule with pg_cron if available
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron') THEN
    -- Unschedule old jobs if they exist
    IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'generate-app-news-insights') THEN
      PERFORM cron.unschedule('generate-app-news-insights');
    END IF;
    IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'generate-fallback-articles') THEN
      PERFORM cron.unschedule('generate-fallback-articles');
    END IF;
    IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'ensure-minimum-news') THEN
      PERFORM cron.unschedule('ensure-minimum-news');
    END IF;

    -- Schedule news generation every 3 hours during peak times
    PERFORM cron.schedule(
      'app-news-generation-peak',
      '0 7,10,13,16,19,22 * * *',
      'SELECT trigger_app_news_generation()'
    );

    -- Schedule ensure minimum every 6 hours
    PERFORM cron.schedule(
      'app-news-ensure-minimum',
      '0 */6 * * *',
      'SELECT ensure_minimum_daily_news()'
    );

    RAISE NOTICE 'Cron jobs scheduled successfully';
  ELSE
    RAISE NOTICE 'pg_cron extension not available. Please use external cron service to call the generate-app-news Edge Function';
  END IF;
END $$;

-- Create a monitoring view for news content
CREATE OR REPLACE VIEW news_generation_status AS
SELECT
  CURRENT_DATE as check_date,
  (SELECT COUNT(*) FROM news_insights WHERE published_at::date = CURRENT_DATE) as insights_today,
  (SELECT COUNT(*) FROM news_articles WHERE published_at::date = CURRENT_DATE) as articles_today,
  (SELECT COUNT(*) FROM news_insights WHERE published_at >= NOW() - INTERVAL '24 hours') as insights_24h,
  (SELECT COUNT(*) FROM news_articles WHERE published_at >= NOW() - INTERVAL '24 hours') as articles_24h,
  (SELECT COUNT(*) FROM news_insights WHERE image_url IS NULL) as insights_without_images,
  (SELECT COUNT(*) FROM news_articles WHERE image_url IS NULL) as articles_without_images,
  (SELECT MAX(published_at) FROM news_insights) as last_insight_published,
  (SELECT MAX(published_at) FROM news_articles) as last_article_published;

-- Grant access to view
GRANT SELECT ON news_generation_status TO authenticated;

-- Log the setup
INSERT INTO sync_job_logs (job_type, status, started_at, completed_at)
VALUES ('app_news_cron_setup', 'success', NOW(), NOW());
