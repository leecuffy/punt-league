/*
  # Security Fix Part 1: Add Missing Foreign Key Indexes

  1. Changes
    - Add indexes on all unindexed foreign keys
    - Improves query performance and join operations
    
  2. Security Impact
    - Better query performance prevents DoS through slow queries
    - Improves overall database security posture
*/

-- Add indexes for unindexed foreign keys
CREATE INDEX IF NOT EXISTS idx_ad_clicks_impression_id ON ad_clicks(impression_id);
CREATE INDEX IF NOT EXISTS idx_admin_notifications_alert_id ON admin_notifications(alert_id);
CREATE INDEX IF NOT EXISTS idx_affiliate_conversions_click_id ON affiliate_conversions(click_id);
CREATE INDEX IF NOT EXISTS idx_alert_logs_acknowledged_by ON alert_logs(acknowledged_by);
CREATE INDEX IF NOT EXISTS idx_alert_logs_related_job_id ON alert_logs(related_job_id);
CREATE INDEX IF NOT EXISTS idx_alert_logs_related_settlement_id ON alert_logs(related_settlement_id);
CREATE INDEX IF NOT EXISTS idx_banners_created_by ON banners(created_by);
CREATE INDEX IF NOT EXISTS idx_bets_bookmaker_id ON bets(bookmaker_id);
CREATE INDEX IF NOT EXISTS idx_bets_event_id ON bets(event_id);
CREATE INDEX IF NOT EXISTS idx_chat_messages_user_id ON chat_messages(user_id);
CREATE INDEX IF NOT EXISTS idx_enquiry_responses_user_id ON enquiry_responses(user_id);
CREATE INDEX IF NOT EXISTS idx_events_sport_id ON events(sport_id);
CREATE INDEX IF NOT EXISTS idx_follows_following_id ON follows(following_id);
CREATE INDEX IF NOT EXISTS idx_league_leaderboards_league_id ON league_leaderboards(league_id);
CREATE INDEX IF NOT EXISTS idx_mandatory_ad_views_ad_id ON mandatory_ad_views(ad_id);
CREATE INDEX IF NOT EXISTS idx_odds_bookmaker_id ON odds(bookmaker_id);
CREATE INDEX IF NOT EXISTS idx_odds_comparison_cache_bookmaker_id ON odds_comparison_cache(bookmaker_id);
CREATE INDEX IF NOT EXISTS idx_race_meetings_venue_id ON race_meetings(venue_id);
CREATE INDEX IF NOT EXISTS idx_races_meeting_id ON races(meeting_id);
CREATE INDEX IF NOT EXISTS idx_reported_messages_reviewed_by ON reported_messages(reviewed_by);
CREATE INDEX IF NOT EXISTS idx_reward_ad_clicks_ad_id ON reward_ad_clicks(ad_id);
CREATE INDEX IF NOT EXISTS idx_reward_ad_clicks_view_id ON reward_ad_clicks(view_id);
CREATE INDEX IF NOT EXISTS idx_settlement_alerts_acknowledged_by ON settlement_alerts(acknowledged_by);
CREATE INDEX IF NOT EXISTS idx_soccer_fixtures_away_team_id ON soccer_fixtures(away_team_id);
CREATE INDEX IF NOT EXISTS idx_soccer_fixtures_home_team_id ON soccer_fixtures(home_team_id);
