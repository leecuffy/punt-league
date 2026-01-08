/*
  # Fix User Signup Trigger RLS Issues

  ## Overview
  Fixes database error during user signup by adding service role bypass policies.
  The create_user_wallet() trigger was failing because RLS policies blocked automatic inserts.

  ## Changes Made
  1. Add service role bypass policies for `user_wallets`
  2. Add service role bypass policies for `user_referral_codes`
  3. Add service role bypass policies for `league_members` (for global league auto-enrollment)

  ## Security
  - Service role policies only allow system-level operations
  - User policies remain unchanged and secure
  - These policies allow triggers to function properly during signup
*/

-- Allow service role to insert wallets during signup trigger
CREATE POLICY "Service role can insert wallets"
  ON user_wallets FOR INSERT
  TO service_role
  WITH CHECK (true);

-- Allow service role to insert referral codes during signup trigger
CREATE POLICY "Service role can insert referral codes"
  ON user_referral_codes FOR INSERT
  TO service_role
  WITH CHECK (true);

-- Allow service role to insert league members during auto-enrollment
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'league_members') THEN
    EXECUTE 'CREATE POLICY "Service role can insert league members"
      ON league_members FOR INSERT
      TO service_role
      WITH CHECK (true)';
  END IF;
END $$;
