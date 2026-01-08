/*
  # Add Football Sport

  1. Changes
    - Add Football/Soccer sport to the sports table if it doesn't exist
    - This allows users to navigate to the soccer betting screen from the Events tab
  
  2. Security
    - Public read access already configured via existing RLS policies
*/

-- Add Football sport only if it doesn't exist
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM sports WHERE name = 'Football'
  ) THEN
    INSERT INTO sports (name, icon, is_active)
    VALUES ('Football', '⚽', true);
  END IF;
END $$;
