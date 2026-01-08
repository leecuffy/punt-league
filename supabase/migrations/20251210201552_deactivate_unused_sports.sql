/*
  # Deactivate Unused Sports

  1. Changes
    - Set is_active = false for Baseball, Basketball, Tennis, and Boxing sports
    - These sports don't have functional betting screens yet
    - Keep Horse Racing and Football active as they have dedicated screens
    - These can be easily reactivated when their screens are built
  
  2. Security
    - No security changes needed
    - Uses existing RLS policies
*/

-- Deactivate sports that don't have functional screens yet
UPDATE sports 
SET is_active = false 
WHERE name IN ('Baseball', 'Basketball', 'Tennis', 'Boxing');