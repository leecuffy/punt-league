/*
  # Fix Security Critical Issues - Part 2: Drop All Unused Indexes
  
  1. Performance Improvements
    - Removes all 48 unused indexes from previous migrations
    - Reduces storage overhead
    - Improves write performance
    
  2. Indexes Removed
    - All covering indexes that haven't been utilized by queries
*/

-- Drop all unused indexes
DROP INDEX IF EXISTS public.idx_odds_bookmaker_id_covering;
DROP INDEX IF EXISTS public.idx_ad_clicks_impression_id_covering;
DROP INDEX IF EXISTS public.idx_admin_notifications_alert_id_covering;
DROP INDEX IF EXISTS public.idx_affiliate_clicks_user_id_covering;
DROP INDEX IF EXISTS public.idx_ai_article_templates_created_by_covering;
DROP INDEX IF EXISTS public.idx_ai_generation_jobs_published_insight_id_covering;
DROP INDEX IF EXISTS public.idx_ai_generation_jobs_reviewed_by_covering;
DROP INDEX IF EXISTS public.idx_ai_prompt_versions_created_by_covering;
DROP INDEX IF EXISTS public.idx_ai_prompt_versions_template_id_covering;
DROP INDEX IF EXISTS public.idx_alert_logs_acknowledged_by_covering;
DROP INDEX IF EXISTS public.idx_alert_logs_related_job_id_covering;
DROP INDEX IF EXISTS public.idx_alert_logs_related_settlement_id_covering;
DROP INDEX IF EXISTS public.idx_article_content_sources_ai_job_id_covering;
DROP INDEX IF EXISTS public.idx_banners_created_by_covering;
DROP INDEX IF EXISTS public.idx_bet_disputes_resolved_by_covering;
DROP INDEX IF EXISTS public.idx_bets_bookmaker_id_covering;
DROP INDEX IF EXISTS public.idx_bets_event_id_covering;
DROP INDEX IF EXISTS public.idx_chat_messages_reply_to_message_id_covering;
DROP INDEX IF EXISTS public.idx_chat_messages_user_id_covering;
DROP INDEX IF EXISTS public.idx_enquiry_responses_user_id_covering;
DROP INDEX IF EXISTS public.idx_events_sport_id_covering;
DROP INDEX IF EXISTS public.idx_follows_following_id_covering;
DROP INDEX IF EXISTS public.idx_mandatory_ad_views_ad_id_covering;
DROP INDEX IF EXISTS public.idx_manual_settlement_logs_admin_user_id_covering;
DROP INDEX IF EXISTS public.idx_manual_settlement_logs_user_id_covering;
DROP INDEX IF EXISTS public.idx_message_reactions_user_id_covering;
DROP INDEX IF EXISTS public.idx_news_impressions_user_id_covering;
DROP INDEX IF EXISTS public.idx_news_insights_ai_job_id_covering;
DROP INDEX IF EXISTS public.idx_news_insights_author_id_covering;
DROP INDEX IF EXISTS public.idx_news_insights_category_id_covering;
DROP INDEX IF EXISTS public.idx_odds_comparison_cache_bookmaker_id_covering;
DROP INDEX IF EXISTS public.idx_post_failures_post_id_covering;
DROP INDEX IF EXISTS public.idx_post_failures_queue_id_covering;
DROP INDEX IF EXISTS public.idx_post_failures_resolved_by_covering;
DROP INDEX IF EXISTS public.idx_publishing_queue_ai_job_id_covering;
DROP INDEX IF EXISTS public.idx_publishing_queue_created_by_covering;
DROP INDEX IF EXISTS public.idx_publishing_queue_insight_id_covering;
DROP INDEX IF EXISTS public.idx_quick_bites_category_id_covering;
DROP INDEX IF EXISTS public.idx_reported_messages_reviewed_by_covering;
DROP INDEX IF EXISTS public.idx_reward_ad_clicks_ad_id_covering;
DROP INDEX IF EXISTS public.idx_reward_ad_clicks_view_id_covering;
DROP INDEX IF EXISTS public.idx_settlement_alerts_acknowledged_by_covering;
DROP INDEX IF EXISTS public.idx_social_media_credentials_created_by_covering;
DROP INDEX IF EXISTS public.idx_social_media_posts_ai_job_id_covering;
DROP INDEX IF EXISTS public.idx_social_media_posts_created_by_covering;
DROP INDEX IF EXISTS public.idx_social_media_posts_credential_id_covering;
DROP INDEX IF EXISTS public.idx_social_media_templates_created_by_covering;
DROP INDEX IF EXISTS public.idx_sponsored_posts_category_id_covering;
