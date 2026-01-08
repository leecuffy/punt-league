/*
  # Fix Security Issues - Part 2: Optimize RLS Auth Function Calls (Corrected)
  
  1. Performance Improvements
    - Replaces auth.uid() with (select auth.uid()) in RLS policies
    - Prevents re-evaluation of auth functions for each row
    - Significantly improves query performance at scale
    
  2. Tables Affected
    - news_reactions, news_bookmarks
    - ai_generation_jobs, ai_article_templates, ai_prompt_versions
    - article_content_sources, bet_disputes, ai_generation_costs
    - social_media_credentials, social_media_posts, social_post_analytics
    - publishing_queue, post_failures, social_media_templates
    
  3. Notes
    - Uses admin_users table for admin checks
    - Corrected table references
*/

-- news_reactions policies
DROP POLICY IF EXISTS "add_reaction" ON public.news_reactions;
CREATE POLICY "add_reaction" ON public.news_reactions
  FOR INSERT TO authenticated
  WITH CHECK (user_id = (select auth.uid()));

DROP POLICY IF EXISTS "delete_reaction" ON public.news_reactions;
CREATE POLICY "delete_reaction" ON public.news_reactions
  FOR DELETE TO authenticated
  USING (user_id = (select auth.uid()));

-- news_bookmarks policies
DROP POLICY IF EXISTS "add_bookmark" ON public.news_bookmarks;
CREATE POLICY "add_bookmark" ON public.news_bookmarks
  FOR INSERT TO authenticated
  WITH CHECK (user_id = (select auth.uid()));

DROP POLICY IF EXISTS "delete_bookmark" ON public.news_bookmarks;
CREATE POLICY "delete_bookmark" ON public.news_bookmarks
  FOR DELETE TO authenticated
  USING (user_id = (select auth.uid()));

DROP POLICY IF EXISTS "view_bookmarks" ON public.news_bookmarks;
CREATE POLICY "view_bookmarks" ON public.news_bookmarks
  FOR SELECT TO authenticated
  USING (user_id = (select auth.uid()));

-- ai_generation_jobs policies
DROP POLICY IF EXISTS "Admins can manage AI generation jobs" ON public.ai_generation_jobs;
CREATE POLICY "Admins can manage AI generation jobs" ON public.ai_generation_jobs
  FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.admin_users
      WHERE admin_users.user_id = (select auth.uid())
    )
  );

-- ai_article_templates policies
DROP POLICY IF EXISTS "Admins can manage article templates" ON public.ai_article_templates;
CREATE POLICY "Admins can manage article templates" ON public.ai_article_templates
  FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.admin_users
      WHERE admin_users.user_id = (select auth.uid())
    )
  );

-- ai_prompt_versions policies
DROP POLICY IF EXISTS "Admins can manage prompt versions" ON public.ai_prompt_versions;
CREATE POLICY "Admins can manage prompt versions" ON public.ai_prompt_versions
  FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.admin_users
      WHERE admin_users.user_id = (select auth.uid())
    )
  );

-- article_content_sources policies
DROP POLICY IF EXISTS "Admins can manage content sources" ON public.article_content_sources;
CREATE POLICY "Admins can manage content sources" ON public.article_content_sources
  FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.admin_users
      WHERE admin_users.user_id = (select auth.uid())
    )
  );

-- bet_disputes policies
DROP POLICY IF EXISTS "Users can create disputes" ON public.bet_disputes;
CREATE POLICY "Users can create disputes" ON public.bet_disputes
  FOR INSERT TO authenticated
  WITH CHECK (user_id = (select auth.uid()));

DROP POLICY IF EXISTS "Users can view own disputes" ON public.bet_disputes;
CREATE POLICY "Users can view own disputes" ON public.bet_disputes
  FOR SELECT TO authenticated
  USING (user_id = (select auth.uid()));

-- ai_generation_costs policies
DROP POLICY IF EXISTS "Admins can view generation costs" ON public.ai_generation_costs;
CREATE POLICY "Admins can view generation costs" ON public.ai_generation_costs
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.admin_users
      WHERE admin_users.user_id = (select auth.uid())
    )
  );

-- social_media_credentials policies
DROP POLICY IF EXISTS "Admins can manage social media credentials" ON public.social_media_credentials;
CREATE POLICY "Admins can manage social media credentials" ON public.social_media_credentials
  FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.admin_users
      WHERE admin_users.user_id = (select auth.uid())
    )
  );

-- social_media_posts policies
DROP POLICY IF EXISTS "Admins can manage social media posts" ON public.social_media_posts;
CREATE POLICY "Admins can manage social media posts" ON public.social_media_posts
  FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.admin_users
      WHERE admin_users.user_id = (select auth.uid())
    )
  );

-- social_post_analytics policies
DROP POLICY IF EXISTS "Admins can manage social post analytics" ON public.social_post_analytics;
CREATE POLICY "Admins can manage social post analytics" ON public.social_post_analytics
  FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.admin_users
      WHERE admin_users.user_id = (select auth.uid())
    )
  );

-- publishing_queue policies
DROP POLICY IF EXISTS "Admins can manage publishing queue" ON public.publishing_queue;
CREATE POLICY "Admins can manage publishing queue" ON public.publishing_queue
  FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.admin_users
      WHERE admin_users.user_id = (select auth.uid())
    )
  );

-- post_failures policies
DROP POLICY IF EXISTS "Admins can manage post failures" ON public.post_failures;
CREATE POLICY "Admins can manage post failures" ON public.post_failures
  FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.admin_users
      WHERE admin_users.user_id = (select auth.uid())
    )
  );

-- social_media_templates policies
DROP POLICY IF EXISTS "Admins can manage social media templates" ON public.social_media_templates;
CREATE POLICY "Admins can manage social media templates" ON public.social_media_templates
  FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.admin_users
      WHERE admin_users.user_id = (select auth.uid())
    )
  );
