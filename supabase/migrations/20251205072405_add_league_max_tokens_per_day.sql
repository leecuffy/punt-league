/*
  # Add Maximum Tokens Per Day Rule to Leagues

  1. Changes
    - Add `max_tokens_per_day` column to `leagues` table
      - Optional field (can be null for no limit)
      - Range validation between 10 and 100
      - Prevents players with more tokens from dominating leagues
    
  2. Notes
    - This is an optional rule that league creators can set
    - When set, players can only use up to this amount in daily bets within the league
    - Null value means no limit
*/

-- Add max_tokens_per_day column to leagues table
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'leagues' AND column_name = 'max_tokens_per_day'
  ) THEN
    ALTER TABLE leagues 
    ADD COLUMN max_tokens_per_day integer 
    CHECK (max_tokens_per_day IS NULL OR (max_tokens_per_day >= 10 AND max_tokens_per_day <= 100));
  END IF;
END $$;