/*
  # Add League Duration Field

  1. Changes
    - Add `duration_months` column to `leagues` table
      - Integer field for league duration in months
      - Default value: 1 month
      - Range validation between 1 and 12 months
      - Allows leagues to have defined end dates
    
  2. Notes
    - Duration is set when league is created
    - Default duration is 1 month if not specified
    - Can be used to calculate league end date
    - League end date = created_at + duration_months
*/

-- Add duration_months column to leagues table
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'leagues' AND column_name = 'duration_months'
  ) THEN
    ALTER TABLE leagues 
    ADD COLUMN duration_months integer 
    DEFAULT 1
    CHECK (duration_months >= 1 AND duration_months <= 12);
  END IF;
END $$;