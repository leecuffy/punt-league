/*
  # Security Fix Part 8: Optimize RLS Policies - Admin & Support Tables

  1. Changes
    - Optimize auth.uid() calls in admin, support, and subscription RLS policies
    
  2. Tables Updated
    - banners, api_credentials, admin_users, bet_enquiries
    - enquiry_responses, settlement_job_logs, sync_job_logs
    - alert_logs, admin_notifications, automation_metrics
    - mandatory_ad_views, user_subscriptions, subscription_receipts
    - multiple_bet_groups, social_bet_shares, user_profiles_extended
    - reported_messages, chat_notification_preferences
    - user_blocks, settlement_queue, settlement_alerts
*/

-- banners
DROP POLICY IF EXISTS "Authenticated users can create banners" ON banners;
CREATE POLICY "Authenticated users can create banners" ON banners
  FOR INSERT TO authenticated
  WITH CHECK ((SELECT auth.uid()) IS NOT NULL);

-- api_credentials
DROP POLICY IF EXISTS "Users can view own API credentials" ON api_credentials;
DROP POLICY IF EXISTS "Users can insert own API credentials" ON api_credentials;
DROP POLICY IF EXISTS "Users can update own API credentials" ON api_credentials;
DROP POLICY IF EXISTS "Users can delete own API credentials" ON api_credentials;

CREATE POLICY "Users can view own API credentials" ON api_credentials
  FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()));

CREATE POLICY "Users can insert own API credentials" ON api_credentials
  FOR INSERT TO authenticated
  WITH CHECK (user_id = (SELECT auth.uid()));

CREATE POLICY "Users can update own API credentials" ON api_credentials
  FOR UPDATE TO authenticated
  USING (user_id = (SELECT auth.uid()));

CREATE POLICY "Users can delete own API credentials" ON api_credentials
  FOR DELETE TO authenticated
  USING (user_id = (SELECT auth.uid()));

-- admin_users
DROP POLICY IF EXISTS "Users can view their own admin status" ON admin_users;
CREATE POLICY "Users can view their own admin status" ON admin_users
  FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()));

-- bet_enquiries
DROP POLICY IF EXISTS "Users can view their own enquiries" ON bet_enquiries;
DROP POLICY IF EXISTS "Users can create their own enquiries" ON bet_enquiries;
DROP POLICY IF EXISTS "Users can update their own open enquiries" ON bet_enquiries;
DROP POLICY IF EXISTS "Admin users can view all enquiries" ON bet_enquiries;
DROP POLICY IF EXISTS "Admin users can update all enquiries" ON bet_enquiries;

CREATE POLICY "Users can view their own enquiries" ON bet_enquiries
  FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()));

CREATE POLICY "Users can create their own enquiries" ON bet_enquiries
  FOR INSERT TO authenticated
  WITH CHECK (user_id = (SELECT auth.uid()));

CREATE POLICY "Users can update their own open enquiries" ON bet_enquiries
  FOR UPDATE TO authenticated
  USING (user_id = (SELECT auth.uid()) AND status = 'open');

CREATE POLICY "Admin users can view all enquiries" ON bet_enquiries
  FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM admin_users WHERE user_id = (SELECT auth.uid())));

CREATE POLICY "Admin users can update all enquiries" ON bet_enquiries
  FOR UPDATE TO authenticated
  USING (EXISTS (SELECT 1 FROM admin_users WHERE user_id = (SELECT auth.uid())));

-- enquiry_responses
DROP POLICY IF EXISTS "Users can view responses to their enquiries" ON enquiry_responses;
DROP POLICY IF EXISTS "Users can create responses to their enquiries" ON enquiry_responses;
DROP POLICY IF EXISTS "Admin users can view all responses" ON enquiry_responses;
DROP POLICY IF EXISTS "Admin users can create responses" ON enquiry_responses;

CREATE POLICY "Users can view responses to their enquiries" ON enquiry_responses
  FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM bet_enquiries 
    WHERE bet_enquiries.id = enquiry_responses.enquiry_id 
    AND bet_enquiries.user_id = (SELECT auth.uid())
  ));

CREATE POLICY "Users can create responses to their enquiries" ON enquiry_responses
  FOR INSERT TO authenticated
  WITH CHECK (
    user_id = (SELECT auth.uid())
    AND EXISTS (
      SELECT 1 FROM bet_enquiries 
      WHERE bet_enquiries.id = enquiry_responses.enquiry_id 
      AND bet_enquiries.user_id = (SELECT auth.uid())
    )
  );

CREATE POLICY "Admin users can view all responses" ON enquiry_responses
  FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM admin_users WHERE user_id = (SELECT auth.uid())));

CREATE POLICY "Admin users can create responses" ON enquiry_responses
  FOR INSERT TO authenticated
  WITH CHECK (EXISTS (SELECT 1 FROM admin_users WHERE user_id = (SELECT auth.uid())));

-- settlement_job_logs
DROP POLICY IF EXISTS "Admin users can view settlement logs" ON settlement_job_logs;
CREATE POLICY "Admin users can view settlement logs" ON settlement_job_logs
  FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM admin_users WHERE user_id = (SELECT auth.uid())));

-- sync_job_logs
DROP POLICY IF EXISTS "Admins can view all sync logs" ON sync_job_logs;
CREATE POLICY "Admins can view all sync logs" ON sync_job_logs
  FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM admin_users WHERE user_id = (SELECT auth.uid())));

-- alert_logs
DROP POLICY IF EXISTS "Admins can view all alerts" ON alert_logs;
DROP POLICY IF EXISTS "Admins can update alerts" ON alert_logs;

CREATE POLICY "Admins can view all alerts" ON alert_logs
  FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM admin_users WHERE user_id = (SELECT auth.uid())));

CREATE POLICY "Admins can update alerts" ON alert_logs
  FOR UPDATE TO authenticated
  USING (EXISTS (SELECT 1 FROM admin_users WHERE user_id = (SELECT auth.uid())));

-- admin_notifications
DROP POLICY IF EXISTS "Users can view own notifications" ON admin_notifications;
DROP POLICY IF EXISTS "Users can update own notifications" ON admin_notifications;

CREATE POLICY "Users can view own notifications" ON admin_notifications
  FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()));

CREATE POLICY "Users can update own notifications" ON admin_notifications
  FOR UPDATE TO authenticated
  USING (user_id = (SELECT auth.uid()));

-- automation_metrics
DROP POLICY IF EXISTS "Admins can view all metrics" ON automation_metrics;
CREATE POLICY "Admins can view all metrics" ON automation_metrics
  FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM admin_users WHERE user_id = (SELECT auth.uid())));

-- mandatory_ad_views
DROP POLICY IF EXISTS "Users can view own mandatory ad views" ON mandatory_ad_views;
DROP POLICY IF EXISTS "Users can create own mandatory ad views" ON mandatory_ad_views;

CREATE POLICY "Users can view own mandatory ad views" ON mandatory_ad_views
  FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()));

CREATE POLICY "Users can create own mandatory ad views" ON mandatory_ad_views
  FOR INSERT TO authenticated
  WITH CHECK (user_id = (SELECT auth.uid()));

-- user_subscriptions
DROP POLICY IF EXISTS "Users can view own subscriptions" ON user_subscriptions;
DROP POLICY IF EXISTS "Users can insert own subscriptions" ON user_subscriptions;
DROP POLICY IF EXISTS "Users can update own subscriptions" ON user_subscriptions;

CREATE POLICY "Users can view own subscriptions" ON user_subscriptions
  FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()));

CREATE POLICY "Users can insert own subscriptions" ON user_subscriptions
  FOR INSERT TO authenticated
  WITH CHECK (user_id = (SELECT auth.uid()));

CREATE POLICY "Users can update own subscriptions" ON user_subscriptions
  FOR UPDATE TO authenticated
  USING (user_id = (SELECT auth.uid()));

-- subscription_receipts
DROP POLICY IF EXISTS "Users can view own receipts" ON subscription_receipts;
DROP POLICY IF EXISTS "Users can insert own receipts" ON subscription_receipts;

CREATE POLICY "Users can view own receipts" ON subscription_receipts
  FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()));

CREATE POLICY "Users can insert own receipts" ON subscription_receipts
  FOR INSERT TO authenticated
  WITH CHECK (user_id = (SELECT auth.uid()));

-- multiple_bet_groups
DROP POLICY IF EXISTS "Users can view own multiple bet groups" ON multiple_bet_groups;
DROP POLICY IF EXISTS "Users can insert own multiple bet groups" ON multiple_bet_groups;
DROP POLICY IF EXISTS "Users can update own pending multiple bet groups" ON multiple_bet_groups;

CREATE POLICY "Users can view own multiple bet groups" ON multiple_bet_groups
  FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()));

CREATE POLICY "Users can insert own multiple bet groups" ON multiple_bet_groups
  FOR INSERT TO authenticated
  WITH CHECK (user_id = (SELECT auth.uid()));

CREATE POLICY "Users can update own pending multiple bet groups" ON multiple_bet_groups
  FOR UPDATE TO authenticated
  USING (user_id = (SELECT auth.uid()) AND status = 'pending');

-- social_bet_shares
DROP POLICY IF EXISTS "Users can create own bet shares" ON social_bet_shares;
DROP POLICY IF EXISTS "Users can update own bet shares" ON social_bet_shares;
DROP POLICY IF EXISTS "Users can delete own bet shares" ON social_bet_shares;

CREATE POLICY "Users can create own bet shares" ON social_bet_shares
  FOR INSERT TO authenticated
  WITH CHECK (user_id = (SELECT auth.uid()));

CREATE POLICY "Users can update own bet shares" ON social_bet_shares
  FOR UPDATE TO authenticated
  USING (user_id = (SELECT auth.uid()));

CREATE POLICY "Users can delete own bet shares" ON social_bet_shares
  FOR DELETE TO authenticated
  USING (user_id = (SELECT auth.uid()));

-- user_profiles_extended
DROP POLICY IF EXISTS "Users can insert own profile" ON user_profiles_extended;
DROP POLICY IF EXISTS "Users can update own profile" ON user_profiles_extended;

CREATE POLICY "Users can insert own profile" ON user_profiles_extended
  FOR INSERT TO authenticated
  WITH CHECK (user_id = (SELECT auth.uid()));

CREATE POLICY "Users can update own profile" ON user_profiles_extended
  FOR UPDATE TO authenticated
  USING (user_id = (SELECT auth.uid()));

-- reported_messages
DROP POLICY IF EXISTS "Users can view own reports" ON reported_messages;
DROP POLICY IF EXISTS "Users can create message reports" ON reported_messages;

CREATE POLICY "Users can view own reports" ON reported_messages
  FOR SELECT TO authenticated
  USING (reported_by = (SELECT auth.uid()));

CREATE POLICY "Users can create message reports" ON reported_messages
  FOR INSERT TO authenticated
  WITH CHECK (reported_by = (SELECT auth.uid()));

-- chat_notification_preferences
DROP POLICY IF EXISTS "Users can view own notification preferences" ON chat_notification_preferences;
DROP POLICY IF EXISTS "Users can insert own notification preferences" ON chat_notification_preferences;
DROP POLICY IF EXISTS "Users can update own notification preferences" ON chat_notification_preferences;
DROP POLICY IF EXISTS "Users can delete own notification preferences" ON chat_notification_preferences;

CREATE POLICY "Users can view own notification preferences" ON chat_notification_preferences
  FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()));

CREATE POLICY "Users can insert own notification preferences" ON chat_notification_preferences
  FOR INSERT TO authenticated
  WITH CHECK (user_id = (SELECT auth.uid()));

CREATE POLICY "Users can update own notification preferences" ON chat_notification_preferences
  FOR UPDATE TO authenticated
  USING (user_id = (SELECT auth.uid()));

CREATE POLICY "Users can delete own notification preferences" ON chat_notification_preferences
  FOR DELETE TO authenticated
  USING (user_id = (SELECT auth.uid()));

-- user_blocks
DROP POLICY IF EXISTS "Users can view own blocks" ON user_blocks;
DROP POLICY IF EXISTS "Users can create own blocks" ON user_blocks;
DROP POLICY IF EXISTS "Users can delete own blocks" ON user_blocks;

CREATE POLICY "Users can view own blocks" ON user_blocks
  FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()));

CREATE POLICY "Users can create own blocks" ON user_blocks
  FOR INSERT TO authenticated
  WITH CHECK (user_id = (SELECT auth.uid()));

CREATE POLICY "Users can delete own blocks" ON user_blocks
  FOR DELETE TO authenticated
  USING (user_id = (SELECT auth.uid()));

-- settlement_queue
DROP POLICY IF EXISTS "Admins can manage settlement queue" ON settlement_queue;
CREATE POLICY "Admins can manage settlement queue" ON settlement_queue
  FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM admin_users WHERE user_id = (SELECT auth.uid())));

-- settlement_alerts
DROP POLICY IF EXISTS "Admins can manage settlement alerts" ON settlement_alerts;
CREATE POLICY "Admins can manage settlement alerts" ON settlement_alerts
  FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM admin_users WHERE user_id = (SELECT auth.uid())));
