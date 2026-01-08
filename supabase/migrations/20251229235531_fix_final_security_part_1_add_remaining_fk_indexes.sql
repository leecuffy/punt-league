/*
  # Fix Final Security Issues - Part 1: Add Remaining Foreign Key Indexes
  
  1. Performance Improvements
    - Adds covering indexes for 48 additional foreign keys
    
  2. Tables Affected
    - ad_clicks, admin_notifications, affiliate_clicks
    - ai_article_templates, ai_generation_jobs, ai_prompt_versions
    - alert_logs, article_content_sources, banners
    - bet_disputes, bets, chat_messages
    - enquiry_responses, events, follows
    - mandatory_ad_views, manual_settlement_logs, message_reactions
    - news_impressions, news_insights, odds
    - odds_comparison_cache, post_failures, publishing_queue
    - quick_bites, reported_messages, reward_ad_clicks
    - settlement_alerts, social_media_credentials, social_media_posts
    - social_media_templates, sponsored_posts
*/

-- ad_clicks
CREATE INDEX IF NOT EXISTS idx_ad_clicks_impression_id_covering 
  ON public.ad_clicks(impression_id);

-- admin_notifications
CREATE INDEX IF NOT EXISTS idx_admin_notifications_alert_id_covering 
  ON public.admin_notifications(alert_id);

-- affiliate_clicks
CREATE INDEX IF NOT EXISTS idx_affiliate_clicks_user_id_covering 
  ON public.affiliate_clicks(user_id);

-- ai_article_templates
CREATE INDEX IF NOT EXISTS idx_ai_article_templates_created_by_covering 
  ON public.ai_article_templates(created_by);

-- ai_generation_jobs (2 foreign keys)
CREATE INDEX IF NOT EXISTS idx_ai_generation_jobs_published_insight_id_covering 
  ON public.ai_generation_jobs(published_insight_id);
CREATE INDEX IF NOT EXISTS idx_ai_generation_jobs_reviewed_by_covering 
  ON public.ai_generation_jobs(reviewed_by);

-- ai_prompt_versions (2 foreign keys)
CREATE INDEX IF NOT EXISTS idx_ai_prompt_versions_created_by_covering 
  ON public.ai_prompt_versions(created_by);
CREATE INDEX IF NOT EXISTS idx_ai_prompt_versions_template_id_covering 
  ON public.ai_prompt_versions(template_id);

-- alert_logs (3 foreign keys)
CREATE INDEX IF NOT EXISTS idx_alert_logs_acknowledged_by_covering 
  ON public.alert_logs(acknowledged_by);
CREATE INDEX IF NOT EXISTS idx_alert_logs_related_job_id_covering 
  ON public.alert_logs(related_job_id);
CREATE INDEX IF NOT EXISTS idx_alert_logs_related_settlement_id_covering 
  ON public.alert_logs(related_settlement_id);

-- article_content_sources
CREATE INDEX IF NOT EXISTS idx_article_content_sources_ai_job_id_covering 
  ON public.article_content_sources(ai_job_id);

-- banners
CREATE INDEX IF NOT EXISTS idx_banners_created_by_covering 
  ON public.banners(created_by);

-- bet_disputes
CREATE INDEX IF NOT EXISTS idx_bet_disputes_resolved_by_covering 
  ON public.bet_disputes(resolved_by);

-- bets (2 foreign keys)
CREATE INDEX IF NOT EXISTS idx_bets_bookmaker_id_covering 
  ON public.bets(bookmaker_id);
CREATE INDEX IF NOT EXISTS idx_bets_event_id_covering 
  ON public.bets(event_id);

-- chat_messages (2 foreign keys)
CREATE INDEX IF NOT EXISTS idx_chat_messages_reply_to_message_id_covering 
  ON public.chat_messages(reply_to_message_id);
CREATE INDEX IF NOT EXISTS idx_chat_messages_user_id_covering 
  ON public.chat_messages(user_id);

-- enquiry_responses
CREATE INDEX IF NOT EXISTS idx_enquiry_responses_user_id_covering 
  ON public.enquiry_responses(user_id);

-- events
CREATE INDEX IF NOT EXISTS idx_events_sport_id_covering 
  ON public.events(sport_id);

-- follows
CREATE INDEX IF NOT EXISTS idx_follows_following_id_covering 
  ON public.follows(following_id);

-- mandatory_ad_views
CREATE INDEX IF NOT EXISTS idx_mandatory_ad_views_ad_id_covering 
  ON public.mandatory_ad_views(ad_id);

-- manual_settlement_logs (2 foreign keys)
CREATE INDEX IF NOT EXISTS idx_manual_settlement_logs_admin_user_id_covering 
  ON public.manual_settlement_logs(admin_user_id);
CREATE INDEX IF NOT EXISTS idx_manual_settlement_logs_user_id_covering 
  ON public.manual_settlement_logs(user_id);

-- message_reactions
CREATE INDEX IF NOT EXISTS idx_message_reactions_user_id_covering 
  ON public.message_reactions(user_id);

-- news_impressions
CREATE INDEX IF NOT EXISTS idx_news_impressions_user_id_covering 
  ON public.news_impressions(user_id);

-- news_insights (3 foreign keys)
CREATE INDEX IF NOT EXISTS idx_news_insights_ai_job_id_covering 
  ON public.news_insights(ai_job_id);
CREATE INDEX IF NOT EXISTS idx_news_insights_author_id_covering 
  ON public.news_insights(author_id);
CREATE INDEX IF NOT EXISTS idx_news_insights_category_id_covering 
  ON public.news_insights(category_id);

-- odds
CREATE INDEX IF NOT EXISTS idx_odds_bookmaker_id_covering 
  ON public.odds(bookmaker_id);

-- odds_comparison_cache
CREATE INDEX IF NOT EXISTS idx_odds_comparison_cache_bookmaker_id_covering 
  ON public.odds_comparison_cache(bookmaker_id);

-- post_failures (3 foreign keys)
CREATE INDEX IF NOT EXISTS idx_post_failures_post_id_covering 
  ON public.post_failures(post_id);
CREATE INDEX IF NOT EXISTS idx_post_failures_queue_id_covering 
  ON public.post_failures(queue_id);
CREATE INDEX IF NOT EXISTS idx_post_failures_resolved_by_covering 
  ON public.post_failures(resolved_by);

-- publishing_queue (3 foreign keys)
CREATE INDEX IF NOT EXISTS idx_publishing_queue_ai_job_id_covering 
  ON public.publishing_queue(ai_job_id);
CREATE INDEX IF NOT EXISTS idx_publishing_queue_created_by_covering 
  ON public.publishing_queue(created_by);
CREATE INDEX IF NOT EXISTS idx_publishing_queue_insight_id_covering 
  ON public.publishing_queue(insight_id);

-- quick_bites
CREATE INDEX IF NOT EXISTS idx_quick_bites_category_id_covering 
  ON public.quick_bites(category_id);

-- reported_messages
CREATE INDEX IF NOT EXISTS idx_reported_messages_reviewed_by_covering 
  ON public.reported_messages(reviewed_by);

-- reward_ad_clicks (2 foreign keys)
CREATE INDEX IF NOT EXISTS idx_reward_ad_clicks_ad_id_covering 
  ON public.reward_ad_clicks(ad_id);
CREATE INDEX IF NOT EXISTS idx_reward_ad_clicks_view_id_covering 
  ON public.reward_ad_clicks(view_id);

-- settlement_alerts
CREATE INDEX IF NOT EXISTS idx_settlement_alerts_acknowledged_by_covering 
  ON public.settlement_alerts(acknowledged_by);

-- social_media_credentials
CREATE INDEX IF NOT EXISTS idx_social_media_credentials_created_by_covering 
  ON public.social_media_credentials(created_by);

-- social_media_posts (3 foreign keys)
CREATE INDEX IF NOT EXISTS idx_social_media_posts_ai_job_id_covering 
  ON public.social_media_posts(ai_job_id);
CREATE INDEX IF NOT EXISTS idx_social_media_posts_created_by_covering 
  ON public.social_media_posts(created_by);
CREATE INDEX IF NOT EXISTS idx_social_media_posts_credential_id_covering 
  ON public.social_media_posts(credential_id);

-- social_media_templates
CREATE INDEX IF NOT EXISTS idx_social_media_templates_created_by_covering 
  ON public.social_media_templates(created_by);

-- sponsored_posts
CREATE INDEX IF NOT EXISTS idx_sponsored_posts_category_id_covering 
  ON public.sponsored_posts(category_id);
