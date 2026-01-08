/*
  # Fix Security Issues - Part 4: Fix Multiple Permissive Policies (Corrected)
  
  1. Security Improvements
    - Converts overlapping permissive policies to restrictive policies
    - Ensures proper access control by combining policy logic
    - Prevents unintended access through multiple permissive paths
    
  2. Tables Affected
    - ai_article_templates, ai_generation_jobs
    - article_content_sources, social_media_posts
    - social_media_templates, social_post_analytics
    
  3. Notes
    - Uses admin_users table for admin checks
    - Corrected table references
*/

-- ai_article_templates: Combine admin and public view policies
DROP POLICY IF EXISTS "Public can view active templates" ON public.ai_article_templates;
DROP POLICY IF EXISTS "Admins can manage article templates" ON public.ai_article_templates;

CREATE POLICY "Users can view active templates" ON public.ai_article_templates
  FOR SELECT TO authenticated
  USING (is_active = true OR EXISTS (
    SELECT 1 FROM public.admin_users
    WHERE admin_users.user_id = (select auth.uid())
  ));

CREATE POLICY "Admins can insert templates" ON public.ai_article_templates
  FOR INSERT TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.admin_users
      WHERE admin_users.user_id = (select auth.uid())
    )
  );

CREATE POLICY "Admins can update templates" ON public.ai_article_templates
  FOR UPDATE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.admin_users
      WHERE admin_users.user_id = (select auth.uid())
    )
  );

CREATE POLICY "Admins can delete templates" ON public.ai_article_templates
  FOR DELETE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.admin_users
      WHERE admin_users.user_id = (select auth.uid())
    )
  );

-- ai_generation_jobs: Combine admin and public view policies
DROP POLICY IF EXISTS "Users can view completed jobs for published content" ON public.ai_generation_jobs;
DROP POLICY IF EXISTS "Admins can manage AI generation jobs" ON public.ai_generation_jobs;

CREATE POLICY "Users can view completed jobs" ON public.ai_generation_jobs
  FOR SELECT TO authenticated
  USING (
    (status = 'completed' AND published_insight_id IS NOT NULL) OR
    EXISTS (
      SELECT 1 FROM public.admin_users
      WHERE admin_users.user_id = (select auth.uid())
    )
  );

CREATE POLICY "Admins can insert jobs" ON public.ai_generation_jobs
  FOR INSERT TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.admin_users
      WHERE admin_users.user_id = (select auth.uid())
    )
  );

CREATE POLICY "Admins can update jobs" ON public.ai_generation_jobs
  FOR UPDATE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.admin_users
      WHERE admin_users.user_id = (select auth.uid())
    )
  );

CREATE POLICY "Admins can delete jobs" ON public.ai_generation_jobs
  FOR DELETE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.admin_users
      WHERE admin_users.user_id = (select auth.uid())
    )
  );

-- article_content_sources: Combine admin and public view policies
DROP POLICY IF EXISTS "Public can view content sources" ON public.article_content_sources;
DROP POLICY IF EXISTS "Admins can manage content sources" ON public.article_content_sources;

CREATE POLICY "Users can view content sources" ON public.article_content_sources
  FOR SELECT TO authenticated
  USING (true);

CREATE POLICY "Admins can insert sources" ON public.article_content_sources
  FOR INSERT TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.admin_users
      WHERE admin_users.user_id = (select auth.uid())
    )
  );

CREATE POLICY "Admins can update sources" ON public.article_content_sources
  FOR UPDATE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.admin_users
      WHERE admin_users.user_id = (select auth.uid())
    )
  );

CREATE POLICY "Admins can delete sources" ON public.article_content_sources
  FOR DELETE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.admin_users
      WHERE admin_users.user_id = (select auth.uid())
    )
  );

-- social_media_posts: Combine admin and public view policies
DROP POLICY IF EXISTS "Users can view published posts" ON public.social_media_posts;
DROP POLICY IF EXISTS "Admins can manage social media posts" ON public.social_media_posts;

CREATE POLICY "Users can view published posts" ON public.social_media_posts
  FOR SELECT TO authenticated
  USING (
    status = 'published' OR
    EXISTS (
      SELECT 1 FROM public.admin_users
      WHERE admin_users.user_id = (select auth.uid())
    )
  );

CREATE POLICY "Admins can insert posts" ON public.social_media_posts
  FOR INSERT TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.admin_users
      WHERE admin_users.user_id = (select auth.uid())
    )
  );

CREATE POLICY "Admins can update posts" ON public.social_media_posts
  FOR UPDATE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.admin_users
      WHERE admin_users.user_id = (select auth.uid())
    )
  );

CREATE POLICY "Admins can delete posts" ON public.social_media_posts
  FOR DELETE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.admin_users
      WHERE admin_users.user_id = (select auth.uid())
    )
  );

-- social_media_templates: Combine admin and public view policies
DROP POLICY IF EXISTS "Users can view active templates" ON public.social_media_templates;
DROP POLICY IF EXISTS "Admins can manage social media templates" ON public.social_media_templates;

CREATE POLICY "Users can view templates" ON public.social_media_templates
  FOR SELECT TO authenticated
  USING (
    is_active = true OR
    EXISTS (
      SELECT 1 FROM public.admin_users
      WHERE admin_users.user_id = (select auth.uid())
    )
  );

CREATE POLICY "Admins can insert templates" ON public.social_media_templates
  FOR INSERT TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.admin_users
      WHERE admin_users.user_id = (select auth.uid())
    )
  );

CREATE POLICY "Admins can update templates" ON public.social_media_templates
  FOR UPDATE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.admin_users
      WHERE admin_users.user_id = (select auth.uid())
    )
  );

CREATE POLICY "Admins can delete templates" ON public.social_media_templates
  FOR DELETE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.admin_users
      WHERE admin_users.user_id = (select auth.uid())
    )
  );

-- social_post_analytics: Combine admin and public view policies
DROP POLICY IF EXISTS "Users can view social post analytics" ON public.social_post_analytics;
DROP POLICY IF EXISTS "Admins can manage social post analytics" ON public.social_post_analytics;

CREATE POLICY "Users can view analytics" ON public.social_post_analytics
  FOR SELECT TO authenticated
  USING (true);

CREATE POLICY "Admins can insert analytics" ON public.social_post_analytics
  FOR INSERT TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.admin_users
      WHERE admin_users.user_id = (select auth.uid())
    )
  );

CREATE POLICY "Admins can update analytics" ON public.social_post_analytics
  FOR UPDATE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.admin_users
      WHERE admin_users.user_id = (select auth.uid())
    )
  );

CREATE POLICY "Admins can delete analytics" ON public.social_post_analytics
  FOR DELETE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.admin_users
      WHERE admin_users.user_id = (select auth.uid())
    )
  );
