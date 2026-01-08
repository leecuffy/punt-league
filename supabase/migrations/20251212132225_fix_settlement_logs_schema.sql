/*
  # Fix Settlement Job Logs Schema

  ## Summary
  Updates the settlement_job_logs table schema to properly support the logging functions.
  Adds missing columns and fixes constraints to allow proper status tracking.

  ## Changes
  1. Add `started_at` column for tracking job start time
  2. Add `completed_at` column for tracking job completion time
  3. Update status constraint to allow 'success', 'error', 'partial', 'timeout', 'failed'
  4. Make columns nullable where appropriate for flexible logging
  
  ## Impact
  - Settlement logging will work without constraint violations
  - Better tracking of job execution timeline
  - More detailed error and performance monitoring
*/

-- Add missing columns to settlement_job_logs if they don't exist
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'settlement_job_logs' AND column_name = 'started_at'
  ) THEN
    ALTER TABLE settlement_job_logs ADD COLUMN started_at timestamptz;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'settlement_job_logs' AND column_name = 'completed_at'
  ) THEN
    ALTER TABLE settlement_job_logs ADD COLUMN completed_at timestamptz;
  END IF;
END $$;

-- Drop old status constraint and add new one with more allowed values
DO $$
BEGIN
  -- Drop existing constraint if it exists
  ALTER TABLE settlement_job_logs DROP CONSTRAINT IF EXISTS settlement_job_logs_status_check;
  
  -- Add new constraint with all valid status values
  ALTER TABLE settlement_job_logs ADD CONSTRAINT settlement_job_logs_status_check 
    CHECK (status IN ('success', 'error', 'partial', 'timeout', 'failed', 'running'));
END $$;

-- Make executed_at nullable and default to now() if not provided
ALTER TABLE settlement_job_logs ALTER COLUMN executed_at DROP NOT NULL;
ALTER TABLE settlement_job_logs ALTER COLUMN executed_at SET DEFAULT now();

-- Create index on started_at for better query performance
CREATE INDEX IF NOT EXISTS idx_settlement_logs_started_at ON settlement_job_logs(started_at DESC);
CREATE INDEX IF NOT EXISTS idx_settlement_logs_completed_at ON settlement_job_logs(completed_at DESC);

COMMENT ON TABLE settlement_job_logs IS 'Tracks execution of automated settlement jobs with detailed timing and status information';
COMMENT ON COLUMN settlement_job_logs.started_at IS 'When the settlement job started execution';
COMMENT ON COLUMN settlement_job_logs.completed_at IS 'When the settlement job finished execution';
COMMENT ON COLUMN settlement_job_logs.executed_at IS 'Legacy timestamp field, defaults to start time';
