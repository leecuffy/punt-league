/*
  # Swap Darts and Racing Evening Schedule

  1. Changes
    - Move afternoon darts from 3pm to 6pm
    - Move evening racing from 6pm to 3pm
    
  2. New Schedule
    - 03:00 PM - Racing (was Darts)
    - 06:00 PM - Darts (was Racing)
*/

-- Remove old schedule
SELECT cron.unschedule('afternoon-darts-03pm');
SELECT cron.unschedule('evening-racing-06pm');

-- Create new swapped schedule
SELECT cron.schedule('afternoon-racing-03pm', '0 15 * * *', $$SELECT generate_racing_insights_and_post()$$);
SELECT cron.schedule('evening-darts-06pm', '0 18 * * *', $$SELECT generate_darts_insights_and_post()$$);
