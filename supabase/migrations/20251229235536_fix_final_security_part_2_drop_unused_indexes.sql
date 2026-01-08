/*
  # Fix Final Security Issues - Part 2: Drop All Unused Indexes
  
  1. Performance Improvements
    - Removes all unused indexes from previous migrations
    - Reduces storage overhead and improves write performance
    
  2. Indexes Removed
    - 30 unused indexes that were created but not utilized by queries
*/

-- Drop all unused indexes from previous migration
DROP INDEX IF EXISTS public.idx_referrals_referrer_id_fk;
DROP INDEX IF EXISTS public.idx_reported_messages_message_id_fk;
DROP INDEX IF EXISTS public.idx_reported_messages_reported_by_fk;
DROP INDEX IF EXISTS public.idx_responsible_gambling_tools_user_id_fk;
DROP INDEX IF EXISTS public.idx_ad_watches_user_id_fk;
DROP INDEX IF EXISTS public.idx_admin_notifications_user_id_fk;
DROP INDEX IF EXISTS public.idx_article_content_sources_insight_id;
DROP INDEX IF EXISTS public.idx_bet_disputes_user_id_fk;
DROP INDEX IF EXISTS public.idx_bet_enquiries_admin_user_id_fk;
DROP INDEX IF EXISTS public.idx_chat_notification_preferences_chat_room_id_fk;
DROP INDEX IF EXISTS public.idx_chat_rooms_event_id_fk;
DROP INDEX IF EXISTS public.idx_enquiry_responses_enquiry_id_fk;
DROP INDEX IF EXISTS public.idx_league_rankings_user_id_fk;
DROP INDEX IF EXISTS public.idx_leagues_created_by_fk;
DROP INDEX IF EXISTS public.idx_mandatory_ad_views_user_id_fk;
DROP INDEX IF EXISTS public.idx_multiple_bet_groups_user_id_fk;
DROP INDEX IF EXISTS public.idx_player_stats_event_id_fk;
DROP INDEX IF EXISTS public.idx_player_stats_player_id_fk;
DROP INDEX IF EXISTS public.idx_players_sport_id_fk;
DROP INDEX IF EXISTS public.idx_race_bets_runner_id_fk;
DROP INDEX IF EXISTS public.idx_reward_ad_clicks_user_id_fk;
DROP INDEX IF EXISTS public.idx_social_bet_shares_chat_room_id_fk;
DROP INDEX IF EXISTS public.idx_social_bet_shares_user_id_fk;
DROP INDEX IF EXISTS public.idx_social_media_posts_insight_id_fk;
DROP INDEX IF EXISTS public.idx_social_post_analytics_post_id_fk;
DROP INDEX IF EXISTS public.idx_subscription_receipts_subscription_id_fk;
DROP INDEX IF EXISTS public.idx_subscription_receipts_user_id_fk;
DROP INDEX IF EXISTS public.idx_user_badges_badge_id_fk;
DROP INDEX IF EXISTS public.idx_user_blocks_blocked_user_id_fk;
DROP INDEX IF EXISTS public.idx_user_consents_user_id_fk;
