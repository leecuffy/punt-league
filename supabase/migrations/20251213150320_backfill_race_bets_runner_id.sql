/*
  # Backfill runner_id for Existing Pending Race Bets

  ## Summary
  This migration backfills the `runner_id` column for existing pending race bets
  that are missing this value. The runner_id is required for bet settlement.

  ## Changes
  1. Updates all pending race bets where runner_id is NULL
  2. Matches bets to runners by race_id and horse name (selection field)
  3. Uses case-insensitive matching and handles potential name variations

  ## Impact
  - Existing pending bets will be linked to their runners
  - Settlement system will be able to process these bets correctly
*/

UPDATE race_bets rb
SET runner_id = rr.id
FROM race_runners rr
WHERE rb.race_id = rr.race_id
  AND rb.status = 'pending'
  AND rb.runner_id IS NULL
  AND (
    LOWER(TRIM(rb.selection)) = LOWER(TRIM(rr.horse_name))
    OR LOWER(TRIM(rb.selection)) = LOWER(TRIM(REGEXP_REPLACE(rr.horse_name, '\s*\([A-Z]{2,3}\)\s*$', '', 'i')))
  );
