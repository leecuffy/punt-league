/*
  # Temporarily Disable Signup Triggers

  ## Overview
  Disables the trigger functions to allow signup to work while we debug the issue.
  
  ## Changes Made
  1. Disable create_wallet_on_signup trigger
  2. Disable on_user_created_enroll_global trigger
  
  ## Note
  This is temporary - wallet and league enrollment will need to be handled separately
*/

-- Disable the wallet creation trigger
DROP TRIGGER IF EXISTS create_wallet_on_signup ON auth.users;

-- Disable the global league enrollment trigger  
DROP TRIGGER IF EXISTS on_user_created_enroll_global ON auth.users;
