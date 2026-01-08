/*
  # Security Fix Part 2: Drop Unused Indexes

  1. Changes
    - Remove indexes that haven't been used
    - Reduces storage overhead and maintenance cost
    
  2. Purpose
    - Clean up unused database objects
    - Improve write performance by reducing index maintenance
*/

-- Drop unused indexes
DROP INDEX IF EXISTS idx_activity_log_user_time;
DROP INDEX IF EXISTS idx_activity_log_action;
DROP INDEX IF EXISTS idx_ad_impressions_time;
DROP INDEX IF EXISTS idx_ad_impressions_user;
DROP INDEX IF EXISTS idx_subscription_events_user;
DROP INDEX IF EXISTS idx_admin_notifications_user_id;
DROP INDEX IF EXISTS idx_affiliate_clicks_user;
DROP INDEX IF EXISTS idx_affiliate_clicks_bookmaker;
DROP INDEX IF EXISTS idx_odds_cache_bet_type;
DROP INDEX IF EXISTS idx_leaderboard_engagement_user;
DROP INDEX IF EXISTS idx_race_bets_runner_id;
DROP INDEX IF EXISTS idx_race_bets_status_race_id;
DROP INDEX IF EXISTS idx_referrals_referral_code;
DROP INDEX IF EXISTS idx_events_start_time;
DROP INDEX IF EXISTS idx_ad_watches_user_id;
DROP INDEX IF EXISTS idx_responsible_gambling_tools_user_id;
DROP INDEX IF EXISTS idx_responsible_gambling_tools_type;
DROP INDEX IF EXISTS idx_user_consents_user_id;
DROP INDEX IF EXISTS idx_user_consents_type;
DROP INDEX IF EXISTS idx_referrals_referrer_id;
DROP INDEX IF EXISTS idx_leagues_created_by;
DROP INDEX IF EXISTS idx_leagues_is_private;
DROP INDEX IF EXISTS idx_chat_rooms_event_id;
DROP INDEX IF EXISTS idx_chat_messages_created_at;
DROP INDEX IF EXISTS idx_banners_dates;
DROP INDEX IF EXISTS idx_league_prizes_status;
DROP INDEX IF EXISTS idx_league_rankings_user_id;
DROP INDEX IF EXISTS idx_league_rankings_rank;
DROP INDEX IF EXISTS idx_leagues_archived;
DROP INDEX IF EXISTS idx_user_badges_badge_id;
DROP INDEX IF EXISTS idx_user_badges_month;
DROP INDEX IF EXISTS idx_badges_type;
DROP INDEX IF EXISTS idx_leagues_active_end_date;
DROP INDEX IF EXISTS idx_reward_ad_clicks_user;
DROP INDEX IF EXISTS idx_excluded_leagues_id;
DROP INDEX IF EXISTS idx_sync_stats_started;
DROP INDEX IF EXISTS idx_sync_stats_status;
DROP INDEX IF EXISTS idx_soccer_fixtures_sync_priority;
DROP INDEX IF EXISTS idx_results_event_id;
DROP INDEX IF EXISTS idx_results_status;
DROP INDEX IF EXISTS idx_players_sport_id;
DROP INDEX IF EXISTS idx_players_team;
DROP INDEX IF EXISTS idx_player_stats_player_id;
DROP INDEX IF EXISTS idx_player_stats_event_id;
DROP INDEX IF EXISTS idx_player_stats_stat_type;
DROP INDEX IF EXISTS idx_accumulator_bets_parent_group;
DROP INDEX IF EXISTS idx_accumulator_bets_bet_reference;
DROP INDEX IF EXISTS idx_multiple_bet_groups_user_status;
DROP INDEX IF EXISTS idx_multiple_bet_groups_reference;
DROP INDEX IF EXISTS idx_accumulator_created;
DROP INDEX IF EXISTS idx_api_tracking_provider;
DROP INDEX IF EXISTS idx_race_bets_reference;
DROP INDEX IF EXISTS idx_mandatory_ad_views_user_date;
DROP INDEX IF EXISTS idx_bet_enquiries_status;
DROP INDEX IF EXISTS idx_bet_enquiries_bet_reference;
DROP INDEX IF EXISTS idx_bet_enquiries_admin_user;
DROP INDEX IF EXISTS idx_bet_enquiries_created_at;
DROP INDEX IF EXISTS idx_enquiry_responses_enquiry_id;
DROP INDEX IF EXISTS idx_admin_users_user_id;
DROP INDEX IF EXISTS idx_settlement_logs_job_name;
DROP INDEX IF EXISTS idx_subscription_plans_active;
DROP INDEX IF EXISTS idx_user_subscriptions_expires;
DROP INDEX IF EXISTS idx_user_subscriptions_transaction;
DROP INDEX IF EXISTS idx_subscription_receipts_user;
DROP INDEX IF EXISTS idx_subscription_receipts_subscription;
DROP INDEX IF EXISTS idx_multiple_bet_groups_created;
DROP INDEX IF EXISTS idx_social_bet_shares_user;
DROP INDEX IF EXISTS idx_social_bet_shares_bet;
DROP INDEX IF EXISTS idx_social_bet_shares_chat_room;
DROP INDEX IF EXISTS idx_social_bet_shares_platform;
DROP INDEX IF EXISTS idx_user_profiles_ext_facebook;
DROP INDEX IF EXISTS idx_reported_messages_status;
DROP INDEX IF EXISTS idx_reported_messages_message;
DROP INDEX IF EXISTS idx_reported_messages_reporter;
DROP INDEX IF EXISTS idx_chat_notif_prefs_user;
DROP INDEX IF EXISTS idx_chat_notif_prefs_room;
DROP INDEX IF EXISTS idx_user_blocks_user;
DROP INDEX IF EXISTS idx_user_blocks_blocked;
DROP INDEX IF EXISTS idx_chat_messages_retention;
DROP INDEX IF EXISTS idx_settlement_logs_completed_at;
DROP INDEX IF EXISTS idx_chat_rooms_league_type;
DROP INDEX IF EXISTS idx_chat_participants_room_user;
DROP INDEX IF EXISTS idx_settlement_queue_event;
DROP INDEX IF EXISTS idx_accumulator_bets_each_way;
