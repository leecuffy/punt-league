/*
  # Create Multiple Bets System

  ## Overview
  This migration adds support for multiple bet types including Trixie, Patent, Yankee, Canadian, Heinz, Lucky bets, and more. It allows users to place complex combination bets from a single betslip.

  ## 1. Schema Changes

  ### accumulator_bets table updates
  - Add `bet_type` column to distinguish between regular accumulators and special bet types
  - Add `parent_group_id` to link individual combinations to their parent group
  - Add `combination_number` to track which combination this is within the group
  - Add `consolation_multiplier` for bonus calculations
  - Add `bet_reference` for user-friendly bet identification

  ### multiple_bet_groups table (new)
  - `id` (uuid, primary key) - Unique identifier
  - `user_id` (uuid, foreign key) - User placing the bet
  - `bet_type_name` (text) - Type of multiple bet (trixie, patent, yankee, etc.)
  - `selection_count` (integer) - Number of selections included
  - `total_combinations` (integer) - Total number of individual accumulators created
  - `unit_stake` (decimal) - Stake per combination
  - `total_stake` (decimal) - Total amount wagered
  - `total_potential_return` (decimal) - Maximum possible return
  - `total_actual_return` (decimal) - Actual payout after settlement
  - `status` (text) - pending, partial_win, won, lost, void
  - `settled_count` (integer) - Number of combinations settled
  - `won_count` (integer) - Number of combinations that won
  - `consolation_applied` (boolean) - Whether consolation bonus was applied
  - `bet_reference` (text) - User-friendly reference code
  - `created_at` (timestamptz)
  - `settled_at` (timestamptz)

  ## 2. Indexes
  - Fast lookups for group combinations and references

  ## 3. Security
  - Enable RLS on multiple_bet_groups table
  - Users can only view/manage their own multiple bet groups

  ## 4. Supported Bet Types
  - accumulator, doubles, trebles, 4fold, 5fold, 6fold
  - trixie, patent, yankee, canadian, heinz, super_heinz
  - lucky15, lucky31, lucky63
*/

-- Add new columns to accumulator_bets table
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'accumulator_bets' AND column_name = 'bet_type'
  ) THEN
    ALTER TABLE accumulator_bets ADD COLUMN bet_type text NOT NULL DEFAULT 'accumulator';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'accumulator_bets' AND column_name = 'parent_group_id'
  ) THEN
    ALTER TABLE accumulator_bets ADD COLUMN parent_group_id uuid;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'accumulator_bets' AND column_name = 'combination_number'
  ) THEN
    ALTER TABLE accumulator_bets ADD COLUMN combination_number integer;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'accumulator_bets' AND column_name = 'consolation_multiplier'
  ) THEN
    ALTER TABLE accumulator_bets ADD COLUMN consolation_multiplier decimal(10,2) DEFAULT 1.0;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'accumulator_bets' AND column_name = 'bet_reference'
  ) THEN
    ALTER TABLE accumulator_bets ADD COLUMN bet_reference text;
  END IF;
END $$;

-- Create multiple_bet_groups table
CREATE TABLE IF NOT EXISTS multiple_bet_groups (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  bet_type_name text NOT NULL CHECK (bet_type_name IN (
    'accumulator', 'doubles', 'trebles', '4fold', '5fold', '6fold',
    'trixie', 'patent', 'yankee', 'canadian', 'heinz', 'super_heinz',
    'lucky15', 'lucky31', 'lucky63'
  )),
  selection_count integer NOT NULL CHECK (selection_count >= 2 AND selection_count <= 20),
  total_combinations integer NOT NULL CHECK (total_combinations >= 1),
  unit_stake decimal(10,2) NOT NULL CHECK (unit_stake > 0),
  total_stake decimal(10,2) NOT NULL CHECK (total_stake > 0),
  total_potential_return decimal(10,2) NOT NULL CHECK (total_potential_return >= 0),
  total_actual_return decimal(10,2) DEFAULT 0 CHECK (total_actual_return >= 0),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'partial_win', 'won', 'lost', 'void')),
  settled_count integer NOT NULL DEFAULT 0 CHECK (settled_count >= 0),
  won_count integer NOT NULL DEFAULT 0 CHECK (won_count >= 0),
  consolation_applied boolean NOT NULL DEFAULT false,
  bet_reference text UNIQUE NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  settled_at timestamptz
);

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_accumulator_bets_parent_group ON accumulator_bets(parent_group_id) WHERE parent_group_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_accumulator_bets_bet_reference ON accumulator_bets(bet_reference) WHERE bet_reference IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_multiple_bet_groups_user_status ON multiple_bet_groups(user_id, status);
CREATE INDEX IF NOT EXISTS idx_multiple_bet_groups_reference ON multiple_bet_groups(bet_reference);
CREATE INDEX IF NOT EXISTS idx_multiple_bet_groups_created ON multiple_bet_groups(created_at DESC);

-- Function to generate unique bet reference
CREATE OR REPLACE FUNCTION generate_bet_reference()
RETURNS text AS $$
DECLARE
  chars text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  result text := '';
  i integer;
BEGIN
  FOR i IN 1..8 LOOP
    result := result || substr(chars, floor(random() * length(chars) + 1)::integer, 1);
  END LOOP;
  RETURN result;
END;
$$ LANGUAGE plpgsql;

-- Trigger to auto-generate bet reference for accumulator_bets
CREATE OR REPLACE FUNCTION set_accumulator_bet_reference()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.bet_reference IS NULL THEN
    NEW.bet_reference := generate_bet_reference();
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_set_accumulator_bet_reference ON accumulator_bets;
CREATE TRIGGER trigger_set_accumulator_bet_reference
  BEFORE INSERT ON accumulator_bets
  FOR EACH ROW
  EXECUTE FUNCTION set_accumulator_bet_reference();

-- Trigger to auto-generate bet reference for multiple_bet_groups
CREATE OR REPLACE FUNCTION set_multiple_bet_group_reference()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.bet_reference IS NULL OR NEW.bet_reference = '' THEN
    NEW.bet_reference := generate_bet_reference();
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_set_multiple_bet_group_reference ON multiple_bet_groups;
CREATE TRIGGER trigger_set_multiple_bet_group_reference
  BEFORE INSERT ON multiple_bet_groups
  FOR EACH ROW
  EXECUTE FUNCTION set_multiple_bet_group_reference();

-- Function to update multiple bet group status when combinations settle
CREATE OR REPLACE FUNCTION update_multiple_bet_group_status()
RETURNS TRIGGER AS $$
DECLARE
  group_total_combinations integer;
  group_settled_count integer;
  group_won_count integer;
  all_settled boolean;
  any_won boolean;
  total_winnings decimal(10,2);
BEGIN
  IF NEW.parent_group_id IS NULL THEN
    RETURN NEW;
  END IF;

  SELECT
    COUNT(*),
    COUNT(*) FILTER (WHERE status IN ('won', 'lost', 'void')),
    COUNT(*) FILTER (WHERE status = 'won')
  INTO
    group_total_combinations,
    group_settled_count,
    group_won_count
  FROM accumulator_bets
  WHERE parent_group_id = NEW.parent_group_id;

  all_settled := (group_settled_count = group_total_combinations);

  SELECT COALESCE(SUM(actual_return), 0)
  INTO total_winnings
  FROM accumulator_bets
  WHERE parent_group_id = NEW.parent_group_id AND status = 'won';

  UPDATE multiple_bet_groups
  SET
    settled_count = group_settled_count,
    won_count = group_won_count,
    total_actual_return = total_winnings,
    status = CASE
      WHEN all_settled AND group_won_count = 0 THEN 'lost'
      WHEN all_settled AND group_won_count = group_total_combinations THEN 'won'
      WHEN all_settled AND group_won_count > 0 THEN 'partial_win'
      ELSE 'pending'
    END,
    settled_at = CASE WHEN all_settled THEN now() ELSE NULL END
  WHERE id = NEW.parent_group_id;

  IF all_settled AND group_won_count = 1 THEN
    PERFORM apply_consolation_bonus(NEW.parent_group_id);
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS trigger_update_multiple_bet_group_status ON accumulator_bets;
CREATE TRIGGER trigger_update_multiple_bet_group_status
  AFTER UPDATE OF status ON accumulator_bets
  FOR EACH ROW
  WHEN (NEW.status IN ('won', 'lost', 'void') AND OLD.status = 'pending')
  EXECUTE FUNCTION update_multiple_bet_group_status();

-- Function to apply consolation bonus
CREATE OR REPLACE FUNCTION apply_consolation_bonus(p_group_id uuid)
RETURNS void AS $$
DECLARE
  v_bet_type text;
  v_multiplier decimal(10,2);
  v_winner_id uuid;
  v_original_return decimal(10,2);
  v_bonus_return decimal(10,2);
BEGIN
  SELECT bet_type_name INTO v_bet_type
  FROM multiple_bet_groups
  WHERE id = p_group_id;

  v_multiplier := CASE
    WHEN v_bet_type IN ('yankee', 'lucky15') THEN 3.0
    WHEN v_bet_type IN ('canadian', 'lucky31', 'heinz', 'lucky63') THEN 4.0
    ELSE 1.0
  END;

  IF v_multiplier > 1.0 THEN
    SELECT id, actual_return INTO v_winner_id, v_original_return
    FROM accumulator_bets
    WHERE parent_group_id = p_group_id AND status = 'won'
    LIMIT 1;

    v_bonus_return := v_original_return * v_multiplier;

    UPDATE accumulator_bets
    SET
      consolation_multiplier = v_multiplier,
      actual_return = v_bonus_return
    WHERE id = v_winner_id;

    UPDATE multiple_bet_groups
    SET
      total_actual_return = v_bonus_return,
      consolation_applied = true
    WHERE id = p_group_id;

    UPDATE user_profiles
    SET token_balance = token_balance + (v_bonus_return - v_original_return)
    WHERE id = (SELECT user_id FROM multiple_bet_groups WHERE id = p_group_id);
  END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Enable RLS on multiple_bet_groups
ALTER TABLE multiple_bet_groups ENABLE ROW LEVEL SECURITY;

-- RLS Policies for multiple_bet_groups
CREATE POLICY "Users can view own multiple bet groups"
  ON multiple_bet_groups FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own multiple bet groups"
  ON multiple_bet_groups FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own pending multiple bet groups"
  ON multiple_bet_groups FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id AND status = 'pending')
  WITH CHECK (auth.uid() = user_id);

-- Add check constraint for valid bet type values on accumulator_bets
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.constraint_column_usage
    WHERE table_name = 'accumulator_bets' AND constraint_name = 'valid_bet_type'
  ) THEN
    ALTER TABLE accumulator_bets ADD CONSTRAINT valid_bet_type CHECK (
      bet_type IN (
        'accumulator', 'single', 'double', 'treble', '4fold', '5fold', '6fold',
        'trixie', 'patent', 'yankee', 'canadian', 'heinz', 'super_heinz',
        'lucky15', 'lucky31', 'lucky63'
      )
    );
  END IF;
END $$;
