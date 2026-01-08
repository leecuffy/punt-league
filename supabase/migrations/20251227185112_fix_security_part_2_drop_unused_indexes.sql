/*
  # Fix Security Issues Part 2: Drop Unused Indexes

  This migration removes indexes that are not being used by any queries.
  Unused indexes consume disk space and slow down write operations without
  providing any performance benefit.

  ## Indexes Removed
  
  - Manual settlement logs indexes (3)
  - Message reactions indexes (2)
  - Chat messages reply index (1)
  - Sync job logs index (1)
  - Ad clicks impression index (1)
  - Admin notifications alert index (1)
  - Affiliate conversions click index (1)
  - Alert logs indexes (3)
  - Odds bookmaker index (1)
  - Various other unused indexes (13)
*/

-- Drop unused indexes on manual_settlement_logs
DROP INDEX IF EXISTS public.idx_manual_settlement_logs_admin;
DROP INDEX IF EXISTS public.idx_manual_settlement_logs_bet;
DROP INDEX IF EXISTS public.idx_manual_settlement_logs_user;

-- Drop unused indexes on message_reactions
DROP INDEX IF EXISTS public.idx_message_reactions_user;
DROP INDEX IF EXISTS public.idx_message_reactions_emoji;

-- Drop unused index on chat_messages
DROP INDEX IF EXISTS public.idx_chat_messages_reply_to;

-- Drop unused index on sync_job_logs
DROP INDEX IF EXISTS public.idx_sync_job_logs_job_type_started;

-- Drop unused indexes on ad_clicks
DROP INDEX IF EXISTS public.idx_ad_clicks_impression_id;

-- Drop unused indexes on admin_notifications
DROP INDEX IF EXISTS public.idx_admin_notifications_alert_id;

-- Drop unused indexes on affiliate_conversions
DROP INDEX IF EXISTS public.idx_affiliate_conversions_click_id;

-- Drop unused indexes on alert_logs
DROP INDEX IF EXISTS public.idx_alert_logs_acknowledged_by;
DROP INDEX IF EXISTS public.idx_alert_logs_related_job_id;
DROP INDEX IF EXISTS public.idx_alert_logs_related_settlement_id;

-- Drop unused index on odds
DROP INDEX IF EXISTS public.idx_odds_bookmaker_id;

-- Drop unused index on banners
DROP INDEX IF EXISTS public.idx_banners_created_by;

-- Drop unused index on bets
DROP INDEX IF EXISTS public.idx_bets_bookmaker_id;
DROP INDEX IF EXISTS public.idx_bets_event_id;

-- Drop unused index on chat_messages
DROP INDEX IF EXISTS public.idx_chat_messages_user_id;

-- Drop unused index on enquiry_responses
DROP INDEX IF EXISTS public.idx_enquiry_responses_user_id;

-- Drop unused index on events
DROP INDEX IF EXISTS public.idx_events_sport_id;

-- Drop unused index on follows
DROP INDEX IF EXISTS public.idx_follows_following_id;

-- Drop unused index on mandatory_ad_views
DROP INDEX IF EXISTS public.idx_mandatory_ad_views_ad_id;

-- Drop unused index on odds_comparison_cache
DROP INDEX IF EXISTS public.idx_odds_comparison_cache_bookmaker_id;

-- Drop unused index on reported_messages
DROP INDEX IF EXISTS public.idx_reported_messages_reviewed_by;

-- Drop unused indexes on reward_ad_clicks
DROP INDEX IF EXISTS public.idx_reward_ad_clicks_ad_id;
DROP INDEX IF EXISTS public.idx_reward_ad_clicks_view_id;

-- Drop unused index on settlement_alerts
DROP INDEX IF EXISTS public.idx_settlement_alerts_acknowledged_by;
