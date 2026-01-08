/*
  # Chat and Leagues System

  ## Overview
  Complete chat and messaging system supporting event-based chat rooms, private leagues with group chat, and direct messaging between users.

  ## 1. New Tables

  ### Leagues Tables
  - `leagues`
    - `id` (uuid, primary key)
    - `name` (text) - League name
    - `description` (text) - League description
    - `created_by` (uuid, FK to auth.users) - League creator
    - `is_private` (boolean) - Private or public league
    - `entry_code` (text) - Optional code to join private leagues
    - `max_members` (integer) - Maximum number of members
    - `created_at` (timestamptz)
  
  - `league_members`
    - `league_id` (uuid, FK to leagues)
    - `user_id` (uuid, FK to auth.users)
    - `role` (text) - "admin", "member"
    - `joined_at` (timestamptz)
    - PRIMARY KEY (league_id, user_id)

  ### Chat System Tables
  - `chat_rooms`
    - `id` (uuid, primary key)
    - `room_type` (text) - "event", "league", "direct"
    - `event_id` (uuid, FK to events) - For event chats
    - `league_id` (uuid, FK to leagues) - For league chats
    - `name` (text) - Room display name
    - `created_at` (timestamptz)
  
  - `chat_participants`
    - `chat_room_id` (uuid, FK to chat_rooms)
    - `user_id` (uuid, FK to auth.users)
    - `joined_at` (timestamptz)
    - `last_read_at` (timestamptz) - For unread message tracking
    - PRIMARY KEY (chat_room_id, user_id)
  
  - `chat_messages`
    - `id` (uuid, primary key)
    - `chat_room_id` (uuid, FK to chat_rooms)
    - `user_id` (uuid, FK to auth.users) - Message sender
    - `message` (text) - Message content
    - `message_type` (text) - "text", "bet_share", "system"
    - `metadata` (jsonb) - For storing bet references, etc.
    - `created_at` (timestamptz)
    - `edited_at` (timestamptz)
    - `is_deleted` (boolean)

  ## 2. Security
  - Enable RLS on all tables
  - League creators can manage their leagues
  - Only league members can view league content
  - Event chat rooms are public for authenticated users
  - Direct message rooms only visible to participants
  - Users can only send messages in rooms they're part of

  ## 3. Important Notes
  - Event chat rooms can be created when events go live
  - League chat rooms are created automatically when leagues are created
  - Direct message rooms are created when users first message each other
  - Use Supabase Realtime subscriptions for live chat updates
*/

-- ========================================
-- STEP 1: CREATE ALL TABLES
-- ========================================

-- Create leagues table
CREATE TABLE IF NOT EXISTS leagues (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  description text,
  created_by uuid REFERENCES auth.users(id) ON DELETE CASCADE,
  is_private boolean DEFAULT false,
  entry_code text,
  max_members integer DEFAULT 50,
  created_at timestamptz DEFAULT now()
);

-- Create league_members table
CREATE TABLE IF NOT EXISTS league_members (
  league_id uuid REFERENCES leagues(id) ON DELETE CASCADE,
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
  role text DEFAULT 'member',
  joined_at timestamptz DEFAULT now(),
  PRIMARY KEY (league_id, user_id)
);

-- Create chat_rooms table
CREATE TABLE IF NOT EXISTS chat_rooms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  room_type text NOT NULL CHECK (room_type IN ('event', 'league', 'direct')),
  event_id uuid REFERENCES events(id) ON DELETE CASCADE,
  league_id uuid REFERENCES leagues(id) ON DELETE CASCADE,
  name text,
  created_at timestamptz DEFAULT now()
);

-- Create chat_participants table
CREATE TABLE IF NOT EXISTS chat_participants (
  chat_room_id uuid REFERENCES chat_rooms(id) ON DELETE CASCADE,
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
  joined_at timestamptz DEFAULT now(),
  last_read_at timestamptz DEFAULT now(),
  PRIMARY KEY (chat_room_id, user_id)
);

-- Create chat_messages table
CREATE TABLE IF NOT EXISTS chat_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  chat_room_id uuid REFERENCES chat_rooms(id) ON DELETE CASCADE,
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
  message text NOT NULL,
  message_type text DEFAULT 'text' CHECK (message_type IN ('text', 'bet_share', 'system')),
  metadata jsonb,
  created_at timestamptz DEFAULT now(),
  edited_at timestamptz,
  is_deleted boolean DEFAULT false
);

-- ========================================
-- STEP 2: CREATE INDEXES
-- ========================================

CREATE INDEX IF NOT EXISTS idx_leagues_created_by ON leagues(created_by);
CREATE INDEX IF NOT EXISTS idx_leagues_is_private ON leagues(is_private);
CREATE INDEX IF NOT EXISTS idx_league_members_user_id ON league_members(user_id);
CREATE INDEX IF NOT EXISTS idx_league_members_league_id ON league_members(league_id);
CREATE INDEX IF NOT EXISTS idx_chat_rooms_room_type ON chat_rooms(room_type);
CREATE INDEX IF NOT EXISTS idx_chat_rooms_event_id ON chat_rooms(event_id);
CREATE INDEX IF NOT EXISTS idx_chat_rooms_league_id ON chat_rooms(league_id);
CREATE INDEX IF NOT EXISTS idx_chat_messages_room_id ON chat_messages(chat_room_id);
CREATE INDEX IF NOT EXISTS idx_chat_messages_created_at ON chat_messages(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_chat_participants_user_id ON chat_participants(user_id);

-- ========================================
-- STEP 3: ENABLE RLS ON ALL TABLES
-- ========================================

ALTER TABLE leagues ENABLE ROW LEVEL SECURITY;
ALTER TABLE league_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE chat_rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE chat_participants ENABLE ROW LEVEL SECURITY;
ALTER TABLE chat_messages ENABLE ROW LEVEL SECURITY;

-- ========================================
-- STEP 4: CREATE RLS POLICIES
-- ========================================

-- Leagues policies
CREATE POLICY "Anyone can view public leagues"
  ON leagues FOR SELECT
  TO authenticated
  USING (is_private = false OR created_by = auth.uid() OR EXISTS (
    SELECT 1 FROM league_members 
    WHERE league_members.league_id = leagues.id 
    AND league_members.user_id = auth.uid()
  ));

CREATE POLICY "Authenticated users can create leagues"
  ON leagues FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = created_by);

CREATE POLICY "League creators can update their leagues"
  ON leagues FOR UPDATE
  TO authenticated
  USING (auth.uid() = created_by)
  WITH CHECK (auth.uid() = created_by);

CREATE POLICY "League creators can delete their leagues"
  ON leagues FOR DELETE
  TO authenticated
  USING (auth.uid() = created_by);

-- League members policies
CREATE POLICY "Users can view league members if they're in the league"
  ON league_members FOR SELECT
  TO authenticated
  USING (EXISTS (
    SELECT 1 FROM league_members lm
    WHERE lm.league_id = league_members.league_id
    AND lm.user_id = auth.uid()
  ) OR EXISTS (
    SELECT 1 FROM leagues l
    WHERE l.id = league_members.league_id
    AND l.is_private = false
  ));

CREATE POLICY "Users can join leagues"
  ON league_members FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "League admins can manage members"
  ON league_members FOR DELETE
  TO authenticated
  USING (EXISTS (
    SELECT 1 FROM league_members lm
    WHERE lm.league_id = league_members.league_id
    AND lm.user_id = auth.uid()
    AND lm.role = 'admin'
  ) OR auth.uid() = user_id);

-- Chat rooms policies
CREATE POLICY "Users can view chat rooms they participate in"
  ON chat_rooms FOR SELECT
  TO authenticated
  USING (
    room_type = 'event' OR
    (room_type = 'league' AND EXISTS (
      SELECT 1 FROM league_members
      WHERE league_members.league_id = chat_rooms.league_id
      AND league_members.user_id = auth.uid()
    )) OR
    (room_type = 'direct' AND EXISTS (
      SELECT 1 FROM chat_participants
      WHERE chat_participants.chat_room_id = chat_rooms.id
      AND chat_participants.user_id = auth.uid()
    ))
  );

CREATE POLICY "Authenticated users can create chat rooms"
  ON chat_rooms FOR INSERT
  TO authenticated
  WITH CHECK (true);

-- Chat participants policies
CREATE POLICY "Users can view participants in their chat rooms"
  ON chat_participants FOR SELECT
  TO authenticated
  USING (EXISTS (
    SELECT 1 FROM chat_participants cp
    WHERE cp.chat_room_id = chat_participants.chat_room_id
    AND cp.user_id = auth.uid()
  ) OR EXISTS (
    SELECT 1 FROM chat_rooms cr
    WHERE cr.id = chat_participants.chat_room_id
    AND cr.room_type = 'event'
  ));

CREATE POLICY "Users can join chat rooms"
  ON chat_participants FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own participation"
  ON chat_participants FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can leave chat rooms"
  ON chat_participants FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- Chat messages policies
CREATE POLICY "Users can view messages in their chat rooms"
  ON chat_messages FOR SELECT
  TO authenticated
  USING (EXISTS (
    SELECT 1 FROM chat_rooms cr
    WHERE cr.id = chat_messages.chat_room_id
    AND (
      cr.room_type = 'event' OR
      (cr.room_type = 'league' AND EXISTS (
        SELECT 1 FROM league_members lm
        WHERE lm.league_id = cr.league_id
        AND lm.user_id = auth.uid()
      )) OR
      (cr.room_type = 'direct' AND EXISTS (
        SELECT 1 FROM chat_participants cp
        WHERE cp.chat_room_id = cr.id
        AND cp.user_id = auth.uid()
      ))
    )
  ));

CREATE POLICY "Users can send messages in rooms they're part of"
  ON chat_messages FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() = user_id AND
    (EXISTS (
      SELECT 1 FROM chat_rooms cr
      WHERE cr.id = chat_room_id
      AND cr.room_type = 'event'
    ) OR EXISTS (
      SELECT 1 FROM chat_participants cp
      WHERE cp.chat_room_id = chat_room_id
      AND cp.user_id = auth.uid()
    ))
  );

CREATE POLICY "Users can update their own messages"
  ON chat_messages FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete their own messages"
  ON chat_messages FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- ========================================
-- STEP 5: CREATE FUNCTIONS AND TRIGGERS
-- ========================================

-- Function to automatically create league chat room when league is created
CREATE OR REPLACE FUNCTION create_league_chat_room()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO chat_rooms (room_type, league_id, name)
  VALUES ('league', NEW.id, NEW.name || ' Chat');
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger WHERE tgname = 'on_league_created'
  ) THEN
    CREATE TRIGGER on_league_created
      AFTER INSERT ON leagues
      FOR EACH ROW
      EXECUTE FUNCTION create_league_chat_room();
  END IF;
END $$;

-- Function to automatically add league creator as admin member
CREATE OR REPLACE FUNCTION add_league_creator_as_member()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO league_members (league_id, user_id, role)
  VALUES (NEW.id, NEW.created_by, 'admin');
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger WHERE tgname = 'on_league_created_add_member'
  ) THEN
    CREATE TRIGGER on_league_created_add_member
      AFTER INSERT ON leagues
      FOR EACH ROW
      EXECUTE FUNCTION add_league_creator_as_member();
  END IF;
END $$;

-- Function to automatically add league members to chat room
CREATE OR REPLACE FUNCTION add_member_to_league_chat()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO chat_participants (chat_room_id, user_id)
  SELECT cr.id, NEW.user_id
  FROM chat_rooms cr
  WHERE cr.league_id = NEW.league_id
  AND cr.room_type = 'league';
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger WHERE tgname = 'on_league_member_added'
  ) THEN
    CREATE TRIGGER on_league_member_added
      AFTER INSERT ON league_members
      FOR EACH ROW
      EXECUTE FUNCTION add_member_to_league_chat();
  END IF;
END $$;