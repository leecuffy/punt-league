/*
  # Disable All Auth Triggers

  ## Overview
  Removes all remaining triggers on auth.users to allow signup to work.
  
  ## Changes Made
  1. Drop add_to_global_league_on_signup trigger
  2. Drop associated function if it exists
  
  ## Note
  User initialization will be handled client-side after signup completes
*/

-- Drop the remaining trigger
DROP TRIGGER IF EXISTS add_to_global_league_on_signup ON auth.users;

-- Drop the function as well
DROP FUNCTION IF EXISTS add_user_to_global_league() CASCADE;
