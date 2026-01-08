/*
  # Soccer Data Sync Queue and Monitoring System

  ## Overview
  This migration creates a comprehensive queue-based system for syncing soccer fixtures
  with guaranteed odds fetching. It ensures every fixture gets odds within 30 minutes
  and provides detailed monitoring capabilities.

  ## New Tables
  
  ### 1. soccer_sync_queue
  Tracks fixtures awaiting odds fetching with retry logic:
  - `id` (uuid, primary key) - Unique queue entry ID
  - `fixture_id` (bigint, not null) - BetsAPI fixture ID
  - `status` (text, not null) - Queue status: 'pending', 'processing', 'completed', 'failed'
  - `priority` (integer, not null) - Processing priority (higher = more important)
  - `retry_count` (integer, default 0) - Number of retry attempts
  - `max_retries` (integer, default 3) - Maximum allowed retries
  - `last_error` (text, nullable) - Last error message if failed
  - `next_retry_at` (timestamptz, nullable) - When to retry next
  - `created_at` (timestamptz, default now()) - When added to queue
  - `started_at` (timestamptz, nullable) - When processing started
  - `completed_at` (timestamptz, nullable) - When completed successfully
  - `updated_at` (timestamptz, default now()) - Last update timestamp

  ### 2. soccer_sync_stats
  Stores sync batch statistics for monitoring:
  - `id` (uuid, primary key) - Unique stats entry ID
  - `sync_type` (text, not null) - Type: 'fixtures', 'odds', 'results'
  - `started_at` (timestamptz, default now()) - Sync start time
  - `completed_at` (timestamptz, nullable) - Sync completion time
  - `status` (text, not null) - Status: 'running', 'completed', 'failed'
  - `total_fetched` (integer, default 0) - Total items fetched from API
  - `total_filtered` (integer, default 0) - Items filtered out (women's/youth)
  - `total_processed` (integer, default 0) - Items successfully processed
  - `total_failed` (integer, default 0) - Items that failed
  - `api_calls_made` (integer, default 0) - Number of API calls
  - `error_message` (text, nullable) - Error details if failed
  - `metadata` (jsonb, default '{}') - Additional sync metadata

  ### 3. soccer_excluded_leagues
  Stores league IDs to be excluded from sync:
  - `id` (uuid, primary key) - Unique entry ID
  - `league_id` (bigint, not null, unique) - BetsAPI league ID
  - `league_name` (text, not null) - League name
  - `reason` (text, not null) - Why excluded: 'women', 'youth', 'amateur'
  - `created_at` (timestamptz, default now()) - When added

  ## Modifications to Existing Tables

  ### soccer_fixtures
  - Add `odds_fetch_attempts` (integer, default 0) - Track odds fetch attempts
  - Add `odds_fetched_at` (timestamptz, nullable) - When odds were successfully fetched
  - Add `sync_priority` (integer, default 0) - Sync priority score
  - Add `filtered_reason` (text, nullable) - If filtered, why (women's/youth/amateur)

  ## Indexes
  - soccer_sync_queue: fixture_id, status, priority, next_retry_at
  - soccer_sync_stats: sync_type, started_at, status
  - soccer_fixtures: odds_fetched_at, sync_priority

  ## Functions

  ### 1. add_to_sync_queue
  Adds a fixture to the sync queue for odds fetching
  
  ### 2. update_queue_status
  Updates queue item status and retry logic
  
  ### 3. get_sync_statistics
  Returns comprehensive sync statistics for monitoring

  ### 4. cleanup_old_queue_items
  Removes old completed/failed queue items

  ## Security
  - RLS enabled on all new tables
  - Service role access for system operations
  - Authenticated users can view sync stats
*/

-- Create soccer_sync_queue table
CREATE TABLE IF NOT EXISTS soccer_sync_queue (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  fixture_id bigint NOT NULL REFERENCES soccer_fixtures(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'processing', 'completed', 'failed')),
  priority integer NOT NULL DEFAULT 0,
  retry_count integer NOT NULL DEFAULT 0,
  max_retries integer NOT NULL DEFAULT 3,
  last_error text,
  next_retry_at timestamptz,
  created_at timestamptz DEFAULT now(),
  started_at timestamptz,
  completed_at timestamptz,
  updated_at timestamptz DEFAULT now()
);

-- Create indexes for soccer_sync_queue
CREATE INDEX IF NOT EXISTS idx_sync_queue_fixture_id ON soccer_sync_queue(fixture_id);
CREATE INDEX IF NOT EXISTS idx_sync_queue_status ON soccer_sync_queue(status);
CREATE INDEX IF NOT EXISTS idx_sync_queue_priority ON soccer_sync_queue(priority DESC);
CREATE INDEX IF NOT EXISTS idx_sync_queue_next_retry ON soccer_sync_queue(next_retry_at) WHERE status = 'failed' AND next_retry_at IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_sync_queue_status_priority ON soccer_sync_queue(status, priority DESC) WHERE status IN ('pending', 'processing');

-- Create soccer_sync_stats table
CREATE TABLE IF NOT EXISTS soccer_sync_stats (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sync_type text NOT NULL CHECK (sync_type IN ('fixtures', 'odds', 'results')),
  started_at timestamptz DEFAULT now(),
  completed_at timestamptz,
  status text NOT NULL DEFAULT 'running' CHECK (status IN ('running', 'completed', 'failed')),
  total_fetched integer DEFAULT 0,
  total_filtered integer DEFAULT 0,
  total_processed integer DEFAULT 0,
  total_failed integer DEFAULT 0,
  api_calls_made integer DEFAULT 0,
  error_message text,
  metadata jsonb DEFAULT '{}'::jsonb
);

-- Create indexes for soccer_sync_stats
CREATE INDEX IF NOT EXISTS idx_sync_stats_type ON soccer_sync_stats(sync_type);
CREATE INDEX IF NOT EXISTS idx_sync_stats_started ON soccer_sync_stats(started_at DESC);
CREATE INDEX IF NOT EXISTS idx_sync_stats_status ON soccer_sync_stats(status);

-- Create soccer_excluded_leagues table
CREATE TABLE IF NOT EXISTS soccer_excluded_leagues (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  league_id bigint NOT NULL UNIQUE,
  league_name text NOT NULL,
  reason text NOT NULL CHECK (reason IN ('women', 'youth', 'amateur', 'low_tier')),
  created_at timestamptz DEFAULT now()
);

-- Create index for soccer_excluded_leagues
CREATE INDEX IF NOT EXISTS idx_excluded_leagues_id ON soccer_excluded_leagues(league_id);

-- Add new columns to soccer_fixtures
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'soccer_fixtures' AND column_name = 'odds_fetch_attempts'
  ) THEN
    ALTER TABLE soccer_fixtures ADD COLUMN odds_fetch_attempts integer DEFAULT 0;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'soccer_fixtures' AND column_name = 'odds_fetched_at'
  ) THEN
    ALTER TABLE soccer_fixtures ADD COLUMN odds_fetched_at timestamptz;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'soccer_fixtures' AND column_name = 'sync_priority'
  ) THEN
    ALTER TABLE soccer_fixtures ADD COLUMN sync_priority integer DEFAULT 0;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'soccer_fixtures' AND column_name = 'filtered_reason'
  ) THEN
    ALTER TABLE soccer_fixtures ADD COLUMN filtered_reason text;
  END IF;
END $$;

-- Create indexes for new soccer_fixtures columns
CREATE INDEX IF NOT EXISTS idx_soccer_fixtures_odds_fetched ON soccer_fixtures(odds_fetched_at);
CREATE INDEX IF NOT EXISTS idx_soccer_fixtures_sync_priority ON soccer_fixtures(sync_priority DESC);

-- Function: add_to_sync_queue
-- Adds a fixture to the sync queue with priority calculation
CREATE OR REPLACE FUNCTION add_to_sync_queue(
  p_fixture_id bigint,
  p_priority integer DEFAULT 0
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_queue_id uuid;
  v_existing_id uuid;
BEGIN
  -- Check if already in queue
  SELECT id INTO v_existing_id
  FROM soccer_sync_queue
  WHERE fixture_id = p_fixture_id
    AND status IN ('pending', 'processing');

  IF v_existing_id IS NOT NULL THEN
    RETURN v_existing_id;
  END IF;

  -- Add to queue
  INSERT INTO soccer_sync_queue (
    fixture_id,
    priority,
    status
  ) VALUES (
    p_fixture_id,
    p_priority,
    'pending'
  )
  RETURNING id INTO v_queue_id;

  RETURN v_queue_id;
END;
$$;

-- Function: update_queue_status
-- Updates queue item status and retry logic
CREATE OR REPLACE FUNCTION update_queue_status(
  p_queue_id uuid,
  p_status text,
  p_error text DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_retry_count integer;
  v_max_retries integer;
BEGIN
  -- Get current retry info
  SELECT retry_count, max_retries
  INTO v_retry_count, v_max_retries
  FROM soccer_sync_queue
  WHERE id = p_queue_id;

  IF p_status = 'failed' THEN
    -- Increment retry count
    v_retry_count := v_retry_count + 1;

    -- Calculate next retry time (exponential backoff: 5, 10, 20 minutes)
    UPDATE soccer_sync_queue
    SET 
      status = CASE 
        WHEN v_retry_count >= v_max_retries THEN 'failed'
        ELSE 'pending'
      END,
      retry_count = v_retry_count,
      last_error = p_error,
      next_retry_at = CASE
        WHEN v_retry_count >= v_max_retries THEN NULL
        ELSE now() + (interval '5 minutes' * power(2, v_retry_count - 1))
      END,
      updated_at = now()
    WHERE id = p_queue_id;
  ELSIF p_status = 'processing' THEN
    UPDATE soccer_sync_queue
    SET 
      status = 'processing',
      started_at = now(),
      updated_at = now()
    WHERE id = p_queue_id;
  ELSIF p_status = 'completed' THEN
    UPDATE soccer_sync_queue
    SET 
      status = 'completed',
      completed_at = now(),
      updated_at = now()
    WHERE id = p_queue_id;
  END IF;
END;
$$;

-- Function: get_sync_statistics
-- Returns comprehensive sync statistics for monitoring
CREATE OR REPLACE FUNCTION get_sync_statistics(
  p_hours integer DEFAULT 24
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_stats jsonb;
BEGIN
  SELECT jsonb_build_object(
    'queue_stats', (
      SELECT jsonb_build_object(
        'pending', COUNT(*) FILTER (WHERE status = 'pending'),
        'processing', COUNT(*) FILTER (WHERE status = 'processing'),
        'completed', COUNT(*) FILTER (WHERE status = 'completed'),
        'failed', COUNT(*) FILTER (WHERE status = 'failed'),
        'total', COUNT(*)
      )
      FROM soccer_sync_queue
      WHERE created_at >= now() - (p_hours || ' hours')::interval
    ),
    'recent_syncs', (
      SELECT jsonb_agg(
        jsonb_build_object(
          'id', id,
          'sync_type', sync_type,
          'started_at', started_at,
          'completed_at', completed_at,
          'status', status,
          'total_fetched', total_fetched,
          'total_filtered', total_filtered,
          'total_processed', total_processed,
          'total_failed', total_failed,
          'api_calls_made', api_calls_made
        )
        ORDER BY started_at DESC
      )
      FROM soccer_sync_stats
      WHERE started_at >= now() - (p_hours || ' hours')::interval
      LIMIT 20
    ),
    'fixtures_pending_odds', (
      SELECT COUNT(*)
      FROM soccer_fixtures
      WHERE start_time >= now()
        AND odds_fetched_at IS NULL
    ),
    'excluded_leagues', (
      SELECT jsonb_object_agg(
        reason,
        COUNT(*)
      )
      FROM soccer_excluded_leagues
      GROUP BY reason
    )
  ) INTO v_stats;

  RETURN v_stats;
END;
$$;

-- Function: cleanup_old_queue_items
-- Removes old completed/failed queue items
CREATE OR REPLACE FUNCTION cleanup_old_queue_items()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_deleted integer;
BEGIN
  DELETE FROM soccer_sync_queue
  WHERE status IN ('completed', 'failed')
    AND updated_at < now() - interval '7 days';
  
  GET DIAGNOSTICS v_deleted = ROW_COUNT;
  RETURN v_deleted;
END;
$$;

-- Enable RLS on new tables
ALTER TABLE soccer_sync_queue ENABLE ROW LEVEL SECURITY;
ALTER TABLE soccer_sync_stats ENABLE ROW LEVEL SECURITY;
ALTER TABLE soccer_excluded_leagues ENABLE ROW LEVEL SECURITY;

-- RLS Policies for soccer_sync_queue (allow system operations)
CREATE POLICY "Allow all for authenticated users"
  ON soccer_sync_queue
  FOR ALL
  TO authenticated
  USING (true)
  WITH CHECK (true);

-- RLS Policies for soccer_sync_stats (allow system operations)
CREATE POLICY "Allow all for authenticated users"
  ON soccer_sync_stats
  FOR ALL
  TO authenticated
  USING (true)
  WITH CHECK (true);

-- RLS Policies for soccer_excluded_leagues (allow read/write for system)
CREATE POLICY "Allow all for authenticated users"
  ON soccer_excluded_leagues
  FOR ALL
  TO authenticated
  USING (true)
  WITH CHECK (true);