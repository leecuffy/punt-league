/*
  # Fix Security Issues - Part 3: Drop Unused Indexes
  
  1. Performance Improvements
    - Removes indexes that are not being used
    - Reduces storage overhead
    - Improves insert/update performance
    
  2. Indexes Removed
    - Various unused indexes across multiple tables
    - Keeps essential indexes for foreign keys and frequently queried columns
*/

-- Drop unused indexes from various tables
DROP INDEX IF EXISTS public.idx_sponsored_active;
DROP INDEX IF EXISTS public.idx_impressions_content;
DROP INDEX IF EXISTS public.idx_ai_jobs_status;
DROP INDEX IF EXISTS public.idx_ai_jobs_sport;
DROP INDEX IF EXISTS public.idx_ai_jobs_created;
DROP INDEX IF EXISTS public.idx_ai_templates_sport;
DROP INDEX IF EXISTS public.idx_content_sources_insight;
DROP INDEX IF EXISTS public.idx_ai_costs_date;
DROP INDEX IF EXISTS public.idx_bet_disputes_user_id;
DROP INDEX IF EXISTS public.idx_bet_disputes_bet_reference;
DROP INDEX IF EXISTS public.idx_bet_disputes_status;
DROP INDEX IF EXISTS public.idx_bet_disputes_created_at;
DROP INDEX IF EXISTS public.idx_bet_disputes_priority;
DROP INDEX IF EXISTS public.idx_news_trending;
DROP INDEX IF EXISTS public.idx_race_bets_archived;
DROP INDEX IF EXISTS public.idx_soccer_bets_archived;
DROP INDEX IF EXISTS public.idx_race_bets_archived_status;
DROP INDEX IF EXISTS public.idx_bet_enquiries_admin_user_id;
DROP INDEX IF EXISTS public.idx_chat_notification_preferences_chat_room_id;
DROP INDEX IF EXISTS public.idx_chat_rooms_event_id;
DROP INDEX IF EXISTS public.idx_enquiry_responses_enquiry_id;
DROP INDEX IF EXISTS public.idx_league_rankings_user_id;
DROP INDEX IF EXISTS public.idx_leagues_created_by;
DROP INDEX IF EXISTS public.idx_mandatory_ad_views_user_id_fk;
DROP INDEX IF EXISTS public.idx_ad_watches_user_id;
DROP INDEX IF EXISTS public.idx_admin_notifications_user_id;
DROP INDEX IF EXISTS public.idx_multiple_bet_groups_user_id;
DROP INDEX IF EXISTS public.idx_player_stats_event_id;
DROP INDEX IF EXISTS public.idx_player_stats_player_id;
DROP INDEX IF EXISTS public.idx_players_sport_id;
DROP INDEX IF EXISTS public.idx_race_bets_runner_id;
DROP INDEX IF EXISTS public.idx_referrals_referrer_id;
DROP INDEX IF EXISTS public.idx_reported_messages_message_id;
DROP INDEX IF EXISTS public.idx_reported_messages_reported_by;
DROP INDEX IF EXISTS public.idx_responsible_gambling_tools_user_id;
DROP INDEX IF EXISTS public.idx_reward_ad_clicks_user_id_fk;
DROP INDEX IF EXISTS public.idx_social_bet_shares_chat_room_id;
DROP INDEX IF EXISTS public.idx_social_bet_shares_user_id;
DROP INDEX IF EXISTS public.idx_subscription_receipts_subscription_id;
DROP INDEX IF EXISTS public.idx_subscription_receipts_user_id;
DROP INDEX IF EXISTS public.idx_user_badges_badge_id;
DROP INDEX IF EXISTS public.idx_user_blocks_blocked_user_id;
DROP INDEX IF EXISTS public.idx_user_consents_user_id;
DROP INDEX IF EXISTS public.idx_social_posts_platform;
DROP INDEX IF EXISTS public.idx_social_posts_status;
DROP INDEX IF EXISTS public.idx_social_posts_insight;
DROP INDEX IF EXISTS public.idx_queue_priority;
DROP INDEX IF EXISTS public.idx_analytics_post;
DROP INDEX IF EXISTS public.idx_failures_unresolved;
