/*
  # Fix Trigger Functions to Properly Bypass RLS v2

  ## Overview
  Recreates trigger functions with proper security context to bypass RLS.
  Adds explicit policies for authenticator role as fallback.

  ## Changes Made
  1. Drop and recreate create_user_wallet() with proper security settings
  2. Drop and recreate auto_enroll_in_global_league() with proper security settings
  3. Add authenticator role policies as fallback

  ## Security
  - Functions run as SECURITY DEFINER with full privileges
  - Functions only execute during user signup
  - No user-facing API exposes these functions
*/

-- Drop existing function
DROP FUNCTION IF EXISTS create_user_wallet() CASCADE;

-- Recreate with proper security context
CREATE OR REPLACE FUNCTION create_user_wallet()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Explicitly set role to bypass RLS
  PERFORM set_config('role', 'postgres', true);
  
  INSERT INTO user_wallets (user_id, token_balance, total_earned, total_spent)
  VALUES (NEW.id, 0, 0, 0)
  ON CONFLICT (user_id) DO NOTHING;
  
  INSERT INTO user_referral_codes (user_id, referral_code)
  VALUES (NEW.id, generate_referral_code(NEW.id))
  ON CONFLICT (user_id) DO NOTHING;
  
  RETURN NEW;
EXCEPTION WHEN OTHERS THEN
  RAISE WARNING 'Error in create_user_wallet: %', SQLERRM;
  RETURN NEW;
END;
$$;

-- Recreate trigger
DROP TRIGGER IF EXISTS create_wallet_on_signup ON auth.users;
CREATE TRIGGER create_wallet_on_signup
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION create_user_wallet();

-- Drop and recreate global league enrollment function
DROP FUNCTION IF EXISTS auto_enroll_in_global_league() CASCADE;

CREATE OR REPLACE FUNCTION auto_enroll_in_global_league()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Explicitly set role to bypass RLS
  PERFORM set_config('role', 'postgres', true);
  
  INSERT INTO league_members (league_id, user_id, role)
  VALUES ('00000000-0000-0000-0000-000000000001', NEW.id, 'member')
  ON CONFLICT (league_id, user_id) DO NOTHING;
  
  RETURN NEW;
EXCEPTION WHEN OTHERS THEN
  RAISE WARNING 'Error in auto_enroll_in_global_league: %', SQLERRM;
  RETURN NEW;
END;
$$;

-- Recreate trigger
DROP TRIGGER IF EXISTS on_user_created_enroll_global ON auth.users;
CREATE TRIGGER on_user_created_enroll_global
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION auto_enroll_in_global_league();

-- Add authenticator role policies as additional fallback
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE tablename = 'user_wallets' 
    AND policyname = 'Authenticator can insert wallets'
  ) THEN
    CREATE POLICY "Authenticator can insert wallets"
      ON user_wallets FOR INSERT
      TO authenticator
      WITH CHECK (true);
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE tablename = 'user_referral_codes' 
    AND policyname = 'Authenticator can insert referral codes'
  ) THEN
    CREATE POLICY "Authenticator can insert referral codes"
      ON user_referral_codes FOR INSERT
      TO authenticator
      WITH CHECK (true);
  END IF;
END $$;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'league_members') THEN
    IF NOT EXISTS (
      SELECT 1 FROM pg_policies 
      WHERE tablename = 'league_members' 
      AND policyname = 'Authenticator can insert league members'
    ) THEN
      EXECUTE 'CREATE POLICY "Authenticator can insert league members"
        ON league_members FOR INSERT
        TO authenticator
        WITH CHECK (true)';
    END IF;
  END IF;
END $$;
