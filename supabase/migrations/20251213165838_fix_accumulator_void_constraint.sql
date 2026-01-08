/*
  # Fix accumulator void constraint issue
  
  1. Changes
    - Modify check constraint to allow adjusted_odds = 0 for void bets
    - Update recalculate trigger to set adjusted_odds = 1 instead of 0 for void
    
  2. Security
    - No security changes
*/

-- Drop the existing constraint
ALTER TABLE accumulator_bets DROP CONSTRAINT IF EXISTS accumulator_bets_adjusted_odds_check;

-- Add new constraint that allows 0 or positive values
ALTER TABLE accumulator_bets ADD CONSTRAINT accumulator_bets_adjusted_odds_check CHECK (adjusted_odds >= 0);

-- Update the trigger function to handle void properly
CREATE OR REPLACE FUNCTION recalculate_accumulator_odds()
RETURNS TRIGGER AS $$
DECLARE
  total_legs INT;
  void_leg_count INT;
  settled_leg_count INT;
  lost_leg_count INT;
  won_leg_count INT;
  new_odds NUMERIC;
BEGIN
  SELECT 
    COUNT(*),
    COUNT(*) FILTER (WHERE is_void = true),
    COUNT(*) FILTER (WHERE status IN ('won', 'lost', 'void')),
    COUNT(*) FILTER (WHERE status = 'lost' AND is_void = false),
    COUNT(*) FILTER (WHERE status = 'won')
  INTO total_legs, void_leg_count, settled_leg_count, lost_leg_count, won_leg_count
  FROM accumulator_legs
  WHERE accumulator_id = NEW.accumulator_id;

  SELECT COALESCE(
    (SELECT EXP(SUM(LN(locked_odds))) FROM accumulator_legs 
     WHERE accumulator_id = NEW.accumulator_id AND is_void = false AND locked_odds > 0),
    1
  ) INTO new_odds;

  IF lost_leg_count > 0 THEN
    UPDATE accumulator_bets
    SET status = 'lost',
    adjusted_odds = GREATEST(new_odds, 1),
    actual_return = 0,
    settled_legs_count = settled_leg_count,
    void_count = void_leg_count,
    settled_at = now()
    WHERE id = NEW.accumulator_id;
  ELSIF settled_leg_count = total_legs THEN
    IF void_leg_count = total_legs THEN
      UPDATE accumulator_bets
      SET status = 'void',
      adjusted_odds = 1,
      actual_return = total_stake,
      potential_return = total_stake,
      void_count = void_leg_count,
      settled_at = now()
      WHERE id = NEW.accumulator_id;
    ELSE
      UPDATE accumulator_bets
      SET status = 'won',
      adjusted_odds = GREATEST(new_odds, 1),
      actual_return = ROUND(total_stake * GREATEST(new_odds, 1)),
      potential_return = ROUND(total_stake * GREATEST(new_odds, 1)),
      void_count = void_leg_count,
      settled_at = now()
      WHERE id = NEW.accumulator_id;
    END IF;
  ELSE
    UPDATE accumulator_bets
    SET adjusted_odds = GREATEST(new_odds, 1),
    potential_return = ROUND(total_stake * GREATEST(new_odds, 1)),
    settled_legs_count = settled_leg_count,
    void_count = void_leg_count
    WHERE id = NEW.accumulator_id;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
