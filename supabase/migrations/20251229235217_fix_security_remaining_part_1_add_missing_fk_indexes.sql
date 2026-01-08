/*
  # Fix Security Issues - Remaining Part 1: Add Missing Foreign Key Indexes
  
  1. Performance Improvements
    - Adds covering indexes for foreign keys that are still missing
    - These are different from the previous migration
    
  2. Tables Affected
    - ad_watches, admin_notifications, article_content_sources
    - bet_disputes, bet_enquiries, chat_notification_preferences
    - chat_rooms, enquiry_responses, league_rankings
    - leagues, mandatory_ad_views, multiple_bet_groups
    - player_stats, players, race_bets
    - referrals, reported_messages, responsible_gambling_tools
    - reward_ad_clicks, social_bet_shares, social_media_posts
    - social_post_analytics, subscription_receipts, user_badges
    - user_blocks, user_consents
*/

-- ad_watches
CREATE INDEX IF NOT EXISTS idx_ad_watches_user_id_fk 
  ON public.ad_watches(user_id);

-- admin_notifications
CREATE INDEX IF NOT EXISTS idx_admin_notifications_user_id_fk 
  ON public.admin_notifications(user_id);

-- article_content_sources
CREATE INDEX IF NOT EXISTS idx_article_content_sources_insight_id 
  ON public.article_content_sources(insight_id);

-- bet_disputes
CREATE INDEX IF NOT EXISTS idx_bet_disputes_user_id_fk 
  ON public.bet_disputes(user_id);

-- bet_enquiries
CREATE INDEX IF NOT EXISTS idx_bet_enquiries_admin_user_id_fk 
  ON public.bet_enquiries(admin_user_id);

-- chat_notification_preferences
CREATE INDEX IF NOT EXISTS idx_chat_notification_preferences_chat_room_id_fk 
  ON public.chat_notification_preferences(chat_room_id);

-- chat_rooms
CREATE INDEX IF NOT EXISTS idx_chat_rooms_event_id_fk 
  ON public.chat_rooms(event_id);

-- enquiry_responses
CREATE INDEX IF NOT EXISTS idx_enquiry_responses_enquiry_id_fk 
  ON public.enquiry_responses(enquiry_id);

-- league_rankings
CREATE INDEX IF NOT EXISTS idx_league_rankings_user_id_fk 
  ON public.league_rankings(user_id);

-- leagues
CREATE INDEX IF NOT EXISTS idx_leagues_created_by_fk 
  ON public.leagues(created_by);

-- mandatory_ad_views
CREATE INDEX IF NOT EXISTS idx_mandatory_ad_views_user_id_fk 
  ON public.mandatory_ad_views(user_id);

-- multiple_bet_groups
CREATE INDEX IF NOT EXISTS idx_multiple_bet_groups_user_id_fk 
  ON public.multiple_bet_groups(user_id);

-- player_stats (two foreign keys)
CREATE INDEX IF NOT EXISTS idx_player_stats_event_id_fk 
  ON public.player_stats(event_id);
CREATE INDEX IF NOT EXISTS idx_player_stats_player_id_fk 
  ON public.player_stats(player_id);

-- players
CREATE INDEX IF NOT EXISTS idx_players_sport_id_fk 
  ON public.players(sport_id);

-- race_bets
CREATE INDEX IF NOT EXISTS idx_race_bets_runner_id_fk 
  ON public.race_bets(runner_id);

-- referrals
CREATE INDEX IF NOT EXISTS idx_referrals_referrer_id_fk 
  ON public.referrals(referrer_id);

-- reported_messages (two foreign keys)
CREATE INDEX IF NOT EXISTS idx_reported_messages_message_id_fk 
  ON public.reported_messages(message_id);
CREATE INDEX IF NOT EXISTS idx_reported_messages_reported_by_fk 
  ON public.reported_messages(reported_by);

-- responsible_gambling_tools
CREATE INDEX IF NOT EXISTS idx_responsible_gambling_tools_user_id_fk 
  ON public.responsible_gambling_tools(user_id);

-- reward_ad_clicks
CREATE INDEX IF NOT EXISTS idx_reward_ad_clicks_user_id_fk 
  ON public.reward_ad_clicks(user_id);

-- social_bet_shares (two foreign keys)
CREATE INDEX IF NOT EXISTS idx_social_bet_shares_chat_room_id_fk 
  ON public.social_bet_shares(chat_room_id);
CREATE INDEX IF NOT EXISTS idx_social_bet_shares_user_id_fk 
  ON public.social_bet_shares(user_id);

-- social_media_posts
CREATE INDEX IF NOT EXISTS idx_social_media_posts_insight_id_fk 
  ON public.social_media_posts(insight_id);

-- social_post_analytics
CREATE INDEX IF NOT EXISTS idx_social_post_analytics_post_id_fk 
  ON public.social_post_analytics(post_id);

-- subscription_receipts (two foreign keys)
CREATE INDEX IF NOT EXISTS idx_subscription_receipts_subscription_id_fk 
  ON public.subscription_receipts(subscription_id);
CREATE INDEX IF NOT EXISTS idx_subscription_receipts_user_id_fk 
  ON public.subscription_receipts(user_id);

-- user_badges
CREATE INDEX IF NOT EXISTS idx_user_badges_badge_id_fk 
  ON public.user_badges(badge_id);

-- user_blocks
CREATE INDEX IF NOT EXISTS idx_user_blocks_blocked_user_id_fk 
  ON public.user_blocks(blocked_user_id);

-- user_consents
CREATE INDEX IF NOT EXISTS idx_user_consents_user_id_fk 
  ON public.user_consents(user_id);
