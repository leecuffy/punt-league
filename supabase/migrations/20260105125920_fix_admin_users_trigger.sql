/*
  # Fix admin users trigger
  
  1. Changes
    - Drop the problematic auto_assign_first_admin trigger
    - This trigger references admin_users table that doesn't exist
    - Allow user creation to proceed normally
*/

-- Drop the trigger that's causing issues
DROP TRIGGER IF EXISTS auto_assign_first_admin_trigger ON auth.users;

-- Drop the function as well
DROP FUNCTION IF EXISTS auto_assign_first_admin();
