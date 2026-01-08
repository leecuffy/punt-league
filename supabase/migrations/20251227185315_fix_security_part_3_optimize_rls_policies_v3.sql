/*
  # Fix Security Issues Part 3: Optimize RLS Policies (Fixed v3)

  This migration fixes RLS policies that re-evaluate auth.uid() for each row by
  wrapping the function call in a subquery. This significantly improves query
  performance at scale by evaluating the auth function once instead of per row.

  ## Policies Fixed
  
  1. user_retention_cohorts: "Admin can view retention"
  2. manual_settlement_logs: "Admins can insert manual settlement logs"
  3. manual_settlement_logs: "Admins can view all manual settlement logs"
  4. chat_messages: "Users can send messages in rooms they're part of"
  5. chat_messages: "Users can view messages in their chat rooms"
  6. chat_participants: "Users can view participants in their rooms v3"
  7. message_reactions: "Users can add their own reactions"
  8. message_reactions: "Users can delete their own reactions"
  9. chat_rooms: "Users can view accessible chat rooms"
*/

-- Fix user_retention_cohorts policy
DROP POLICY IF EXISTS "Admin can view retention" ON public.user_retention_cohorts;
CREATE POLICY "Admin can view retention"
  ON public.user_retention_cohorts
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.admin_users
      WHERE user_id = (SELECT auth.uid())
    )
  );

-- Fix manual_settlement_logs INSERT policy
DROP POLICY IF EXISTS "Admins can insert manual settlement logs" ON public.manual_settlement_logs;
CREATE POLICY "Admins can insert manual settlement logs"
  ON public.manual_settlement_logs
  FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.admin_users
      WHERE user_id = (SELECT auth.uid())
    )
  );

-- Fix manual_settlement_logs SELECT policy
DROP POLICY IF EXISTS "Admins can view all manual settlement logs" ON public.manual_settlement_logs;
CREATE POLICY "Admins can view all manual settlement logs"
  ON public.manual_settlement_logs
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.admin_users
      WHERE user_id = (SELECT auth.uid())
    )
  );

-- Fix chat_messages INSERT policy
DROP POLICY IF EXISTS "Users can send messages in rooms they're part of" ON public.chat_messages;
CREATE POLICY "Users can send messages in rooms they're part of"
  ON public.chat_messages
  FOR INSERT
  TO authenticated
  WITH CHECK (
    user_id = (SELECT auth.uid()) AND
    EXISTS (
      SELECT 1 FROM public.chat_participants
      WHERE chat_room_id = chat_messages.chat_room_id
      AND user_id = (SELECT auth.uid())
    )
  );

-- Fix chat_messages SELECT policy
DROP POLICY IF EXISTS "Users can view messages in their chat rooms" ON public.chat_messages;
CREATE POLICY "Users can view messages in their chat rooms"
  ON public.chat_messages
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.chat_participants
      WHERE chat_room_id = chat_messages.chat_room_id
      AND user_id = (SELECT auth.uid())
    )
  );

-- Fix chat_participants SELECT policy
DROP POLICY IF EXISTS "Users can view participants in their rooms v3" ON public.chat_participants;
CREATE POLICY "Users can view participants in their rooms v3"
  ON public.chat_participants
  FOR SELECT
  TO authenticated
  USING (
    chat_room_id IN (
      SELECT chat_room_id FROM public.chat_participants
      WHERE user_id = (SELECT auth.uid())
    )
  );

-- Fix message_reactions INSERT policy
DROP POLICY IF EXISTS "Users can add their own reactions" ON public.message_reactions;
CREATE POLICY "Users can add their own reactions"
  ON public.message_reactions
  FOR INSERT
  TO authenticated
  WITH CHECK (
    user_id = (SELECT auth.uid()) AND
    EXISTS (
      SELECT 1 FROM public.chat_messages cm
      JOIN public.chat_participants cp ON cp.chat_room_id = cm.chat_room_id
      WHERE cm.id = message_reactions.message_id
      AND cp.user_id = (SELECT auth.uid())
    )
  );

-- Fix message_reactions DELETE policy
DROP POLICY IF EXISTS "Users can delete their own reactions" ON public.message_reactions;
CREATE POLICY "Users can delete their own reactions"
  ON public.message_reactions
  FOR DELETE
  TO authenticated
  USING (user_id = (SELECT auth.uid()));

-- Fix chat_rooms SELECT policy (uses room_type='global' not is_global)
DROP POLICY IF EXISTS "Users can view accessible chat rooms" ON public.chat_rooms;
CREATE POLICY "Users can view accessible chat rooms"
  ON public.chat_rooms
  FOR SELECT
  TO authenticated
  USING (
    room_type = 'global' OR
    id IN (
      SELECT chat_room_id FROM public.chat_participants
      WHERE user_id = (SELECT auth.uid())
    )
  );
