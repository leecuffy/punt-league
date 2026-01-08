/*
  # Backfill runner_id for Existing Pending Bets

  1. Purpose
    - Match existing pending race_bets to race_runners by horse name
    - Handle name normalization (country codes like (IRE), (FR), etc.)
    - Enable auto-settlement for previously placed bets

  2. Matching Logic
    - Normalize both selection and horse_name by removing country codes
    - Remove extra whitespace and convert to lowercase
    - Match on race_id and normalized name

  3. Impact
    - Updates all pending bets that can be matched to runners
    - Unmatched bets will remain with null runner_id for manual review
*/

-- Create temporary function to normalize horse names
CREATE OR REPLACE FUNCTION normalize_horse_name(name text) RETURNS text AS $$
BEGIN
  -- Remove country codes in parentheses: (IRE), (FR), (GB), etc.
  -- Remove extra whitespace and convert to lowercase for comparison
  RETURN lower(trim(regexp_replace(name, '\s*\([A-Z]{2,3}\)\s*', '', 'g')));
END;
$$ LANGUAGE plpgsql IMMUTABLE;

-- Backfill runner_id for pending bets
UPDATE race_bets rb
SET runner_id = rr.id
FROM race_runners rr
WHERE rb.status = 'pending'
  AND rb.runner_id IS NULL
  AND rb.race_id = rr.race_id
  AND normalize_horse_name(rb.selection) = normalize_horse_name(rr.horse_name);

-- Log the results
DO $$
DECLARE
  updated_count integer;
  unmatched_count integer;
BEGIN
  SELECT COUNT(*) INTO updated_count
  FROM race_bets
  WHERE status = 'pending' AND runner_id IS NOT NULL;
  
  SELECT COUNT(*) INTO unmatched_count
  FROM race_bets
  WHERE status = 'pending' AND runner_id IS NULL;
  
  RAISE NOTICE 'Backfill complete: % bets matched, % bets unmatched', updated_count, unmatched_count;
END $$;