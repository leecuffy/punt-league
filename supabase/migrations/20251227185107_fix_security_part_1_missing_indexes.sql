/*
  # Fix Security Issues Part 1: Add Missing Foreign Key Indexes

  This migration adds indexes on all foreign key columns that were missing them.
  These indexes significantly improve query performance when joining tables or
  filtering by foreign key relationships.

  ## New Indexes Added
  
  - ad_watches(user_id)
  - admin_notifications(user_id)
  - affiliate_clicks(bookmaker_id)
  - bet_enquiries(admin_user_id)
  - chat_notification_preferences(chat_room_id)
  - chat_rooms(event_id)
  - enquiry_responses(enquiry_id)
  - league_rankings(user_id)
  - leagues(created_by)
  - mandatory_ad_views(user_id)
  - multiple_bet_groups(user_id)
  - player_stats(event_id, player_id)
  - players(sport_id)
  - race_bets(runner_id)
  - referrals(referrer_id)
  - reported_messages(message_id, reported_by)
  - responsible_gambling_tools(user_id)
  - reward_ad_clicks(user_id)
  - social_bet_shares(chat_room_id, user_id)
  - subscription_receipts(subscription_id, user_id)
  - user_badges(badge_id)
  - user_blocks(blocked_user_id)
  - user_consents(user_id)
*/

-- Add index on ad_watches(user_id)
CREATE INDEX IF NOT EXISTS idx_ad_watches_user_id ON public.ad_watches(user_id);

-- Add index on admin_notifications(user_id)
CREATE INDEX IF NOT EXISTS idx_admin_notifications_user_id ON public.admin_notifications(user_id);

-- Add index on affiliate_clicks(bookmaker_id)
CREATE INDEX IF NOT EXISTS idx_affiliate_clicks_bookmaker_id ON public.affiliate_clicks(bookmaker_id);

-- Add index on bet_enquiries(admin_user_id)
CREATE INDEX IF NOT EXISTS idx_bet_enquiries_admin_user_id ON public.bet_enquiries(admin_user_id);

-- Add index on chat_notification_preferences(chat_room_id)
CREATE INDEX IF NOT EXISTS idx_chat_notification_preferences_chat_room_id ON public.chat_notification_preferences(chat_room_id);

-- Add index on chat_rooms(event_id)
CREATE INDEX IF NOT EXISTS idx_chat_rooms_event_id ON public.chat_rooms(event_id);

-- Add index on enquiry_responses(enquiry_id)
CREATE INDEX IF NOT EXISTS idx_enquiry_responses_enquiry_id ON public.enquiry_responses(enquiry_id);

-- Add index on league_rankings(user_id)
CREATE INDEX IF NOT EXISTS idx_league_rankings_user_id ON public.league_rankings(user_id);

-- Add index on leagues(created_by)
CREATE INDEX IF NOT EXISTS idx_leagues_created_by ON public.leagues(created_by);

-- Add index on mandatory_ad_views(user_id)
CREATE INDEX IF NOT EXISTS idx_mandatory_ad_views_user_id_fk ON public.mandatory_ad_views(user_id);

-- Add index on multiple_bet_groups(user_id)
CREATE INDEX IF NOT EXISTS idx_multiple_bet_groups_user_id ON public.multiple_bet_groups(user_id);

-- Add index on player_stats(event_id)
CREATE INDEX IF NOT EXISTS idx_player_stats_event_id ON public.player_stats(event_id);

-- Add index on player_stats(player_id)
CREATE INDEX IF NOT EXISTS idx_player_stats_player_id ON public.player_stats(player_id);

-- Add index on players(sport_id)
CREATE INDEX IF NOT EXISTS idx_players_sport_id ON public.players(sport_id);

-- Add index on race_bets(runner_id)
CREATE INDEX IF NOT EXISTS idx_race_bets_runner_id ON public.race_bets(runner_id);

-- Add index on referrals(referrer_id)
CREATE INDEX IF NOT EXISTS idx_referrals_referrer_id ON public.referrals(referrer_id);

-- Add index on reported_messages(message_id)
CREATE INDEX IF NOT EXISTS idx_reported_messages_message_id ON public.reported_messages(message_id);

-- Add index on reported_messages(reported_by)
CREATE INDEX IF NOT EXISTS idx_reported_messages_reported_by ON public.reported_messages(reported_by);

-- Add index on responsible_gambling_tools(user_id)
CREATE INDEX IF NOT EXISTS idx_responsible_gambling_tools_user_id ON public.responsible_gambling_tools(user_id);

-- Add index on reward_ad_clicks(user_id)
CREATE INDEX IF NOT EXISTS idx_reward_ad_clicks_user_id_fk ON public.reward_ad_clicks(user_id);

-- Add index on social_bet_shares(chat_room_id)
CREATE INDEX IF NOT EXISTS idx_social_bet_shares_chat_room_id ON public.social_bet_shares(chat_room_id);

-- Add index on social_bet_shares(user_id)
CREATE INDEX IF NOT EXISTS idx_social_bet_shares_user_id ON public.social_bet_shares(user_id);

-- Add index on subscription_receipts(subscription_id)
CREATE INDEX IF NOT EXISTS idx_subscription_receipts_subscription_id ON public.subscription_receipts(subscription_id);

-- Add index on subscription_receipts(user_id)
CREATE INDEX IF NOT EXISTS idx_subscription_receipts_user_id ON public.subscription_receipts(user_id);

-- Add index on user_badges(badge_id)
CREATE INDEX IF NOT EXISTS idx_user_badges_badge_id ON public.user_badges(badge_id);

-- Add index on user_blocks(blocked_user_id)
CREATE INDEX IF NOT EXISTS idx_user_blocks_blocked_user_id ON public.user_blocks(blocked_user_id);

-- Add index on user_consents(user_id)
CREATE INDEX IF NOT EXISTS idx_user_consents_user_id ON public.user_consents(user_id);
