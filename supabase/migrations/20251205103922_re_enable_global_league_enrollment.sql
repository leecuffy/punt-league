/*
  # Re-enable Global League Auto-Enrollment
  
  1. Changes
    - Re-creates the trigger function to auto-enroll new users in the Global League
    - Re-enables the trigger on user signup
  
  2. Security
    - Function runs with SECURITY DEFINER to bypass RLS
    - Only triggers on new user creation
*/

-- Drop existing trigger and function if they exist
DROP TRIGGER IF EXISTS on_auth_user_created_enroll_global_league ON auth.users;
DROP FUNCTION IF EXISTS public.handle_new_user_global_league_enrollment();

-- Create the function to handle global league auto-enrollment
CREATE OR REPLACE FUNCTION public.handle_new_user_global_league_enrollment()
RETURNS TRIGGER
SECURITY DEFINER
SET search_path = public
LANGUAGE plpgsql
AS $$
DECLARE
  global_league_id uuid;
BEGIN
  -- Get the Global League ID
  SELECT id INTO global_league_id
  FROM public.leagues
  WHERE is_global = true
  LIMIT 1;
  
  -- If global league exists, enroll the user
  IF global_league_id IS NOT NULL THEN
    INSERT INTO public.league_members (league_id, user_id, role, joined_at)
    VALUES (global_league_id, NEW.id, 'member', now())
    ON CONFLICT DO NOTHING;
  END IF;
  
  RETURN NEW;
END;
$$;

-- Create the trigger
CREATE TRIGGER on_auth_user_created_enroll_global_league
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user_global_league_enrollment();
