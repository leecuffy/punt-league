/*
  # Add Message Reactions and Reply Functionality

  ## Overview
  Adds emoji reactions and threaded replies to the chat system for a better messaging experience.

  ## New Tables
  
  1. `message_reactions` - Store emoji reactions on messages
    - `id` (uuid, primary key)
    - `message_id` (uuid, FK to chat_messages)
    - `user_id` (uuid, FK to auth.users)
    - `emoji` (text) - The emoji used for reaction
    - `created_at` (timestamptz)
    - UNIQUE constraint on (message_id, user_id, emoji)

  ## Modified Tables
  
  - `chat_messages` - Add reply tracking columns
    - `reply_to_message_id` (uuid, nullable, FK to chat_messages)
    - `reply_to_message_text` (text, nullable)
    - `reply_to_user_name` (text, nullable)

  ## Security
  - RLS enabled on message_reactions
  - Users can add/remove their own reactions
  - Anyone can view all reactions
  - Indexes for efficient querying

  ## Indexes
  - Fast reaction lookups by message
  - Fast reply thread lookups
*/

-- ========================================
-- STEP 1: CREATE MESSAGE_REACTIONS TABLE
-- ========================================

CREATE TABLE IF NOT EXISTS message_reactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  message_id uuid REFERENCES chat_messages(id) ON DELETE CASCADE NOT NULL,
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  emoji text NOT NULL CHECK (emoji IN ('👍', '❤️', '😂', '😮', '😢', '😠')),
  created_at timestamptz DEFAULT now() NOT NULL,
  CONSTRAINT unique_user_message_reaction UNIQUE (message_id, user_id, emoji)
);

-- ========================================
-- STEP 2: ADD REPLY COLUMNS TO CHAT_MESSAGES
-- ========================================

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'chat_messages' AND column_name = 'reply_to_message_id'
  ) THEN
    ALTER TABLE chat_messages ADD COLUMN reply_to_message_id uuid REFERENCES chat_messages(id) ON DELETE SET NULL;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'chat_messages' AND column_name = 'reply_to_message_text'
  ) THEN
    ALTER TABLE chat_messages ADD COLUMN reply_to_message_text text;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'chat_messages' AND column_name = 'reply_to_user_name'
  ) THEN
    ALTER TABLE chat_messages ADD COLUMN reply_to_user_name text;
  END IF;
END $$;

-- ========================================
-- STEP 3: CREATE INDEXES
-- ========================================

CREATE INDEX IF NOT EXISTS idx_message_reactions_message ON message_reactions(message_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_message_reactions_user ON message_reactions(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_message_reactions_emoji ON message_reactions(emoji, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_chat_messages_reply_to ON chat_messages(reply_to_message_id) WHERE reply_to_message_id IS NOT NULL;

-- ========================================
-- STEP 4: ENABLE RLS
-- ========================================

ALTER TABLE message_reactions ENABLE ROW LEVEL SECURITY;

-- ========================================
-- STEP 5: CREATE RLS POLICIES
-- ========================================

-- Anyone can view reactions
CREATE POLICY "Anyone can view message reactions"
  ON message_reactions FOR SELECT
  TO authenticated
  USING (true);

-- Users can add their own reactions
CREATE POLICY "Users can add their own reactions"
  ON message_reactions FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

-- Users can remove their own reactions
CREATE POLICY "Users can delete their own reactions"
  ON message_reactions FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- ========================================
-- STEP 6: CREATE HELPER FUNCTION
-- ========================================

-- Function to get reaction counts for a message
CREATE OR REPLACE FUNCTION get_reaction_counts(p_message_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  reaction_data jsonb;
BEGIN
  SELECT jsonb_object_agg(emoji, count)
  INTO reaction_data
  FROM (
    SELECT emoji, COUNT(*)::integer as count
    FROM message_reactions
    WHERE message_id = p_message_id
    GROUP BY emoji
  ) counts;

  RETURN COALESCE(reaction_data, '{}'::jsonb);
END;
$$;

-- Function to check if user has reacted with specific emoji
CREATE OR REPLACE FUNCTION user_has_reacted(p_message_id uuid, p_user_id uuid, p_emoji text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  has_reaction boolean;
BEGIN
  SELECT EXISTS(
    SELECT 1
    FROM message_reactions
    WHERE message_id = p_message_id
      AND user_id = p_user_id
      AND emoji = p_emoji
  ) INTO has_reaction;

  RETURN has_reaction;
END;
$$;