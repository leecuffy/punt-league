/*
  # Add Racing Same Race Validation

  1. Problem
    - Multiple selections from the same race cannot both win
    - Users should be prevented from adding multiple horses from the same race to an accumulator
    - This is physically impossible to win as only one horse can win/place per race

  2. Solution
    - Add a trigger function that validates racing legs before insertion
    - Check if another leg from the same race already exists in the accumulator
    - Reject the insertion if duplicate race detected

  3. Security
    - Function uses SECURITY DEFINER with explicit search_path
    - Only validates same user's bets (no cross-user data exposure)
    - Returns clear error message to user
*/

-- Create validation function
CREATE OR REPLACE FUNCTION validate_racing_accumulator_leg()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_existing_count integer;
BEGIN
  -- Only validate racing legs
  IF NEW.sport_type = 'racing' AND NEW.race_id IS NOT NULL THEN
    
    -- Check if another leg from the same race exists in this accumulator
    SELECT COUNT(*)
    INTO v_existing_count
    FROM accumulator_legs
    WHERE accumulator_id = NEW.accumulator_id
      AND race_id = NEW.race_id
      AND id != COALESCE(NEW.id, '00000000-0000-0000-0000-000000000000'::uuid);
    
    IF v_existing_count > 0 THEN
      RAISE EXCEPTION 'Cannot have multiple selections from the same race in an accumulator';
    END IF;
  END IF;
  
  RETURN NEW;
END;
$$;

-- Grant execute permission
GRANT EXECUTE ON FUNCTION validate_racing_accumulator_leg() TO authenticated;

-- Drop trigger if exists
DROP TRIGGER IF EXISTS check_racing_accumulator_leg ON accumulator_legs;

-- Create trigger that runs before insert or update
CREATE TRIGGER check_racing_accumulator_leg
  BEFORE INSERT OR UPDATE ON accumulator_legs
  FOR EACH ROW
  EXECUTE FUNCTION validate_racing_accumulator_leg();
