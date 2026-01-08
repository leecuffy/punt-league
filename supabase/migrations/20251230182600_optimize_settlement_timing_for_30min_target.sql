/*
  # Optimize Settlement Timing for 30-Minute Target

  1. Changes
    - Increase settlement job frequency from every 2 minutes to every 1 minute
    - This ensures bets settle as soon as results are available
    - Target: 30-minute settlement window after race/match finishes
  
  2. Jobs Updated
    - auto_settle_bets_24_7: Now runs every minute
    - settle-finished-races: Now runs every minute
  
  3. Performance Impact
    - Minimal - settlement functions have quick early returns if no work needed
    - Better user experience with faster settlements
*/

-- Update auto_settle_bets_24_7 to run every minute
SELECT cron.alter_job(
  (SELECT jobid FROM cron.job WHERE jobname = 'auto_settle_bets_24_7'),
  schedule := '* * * * *'
);

-- Update settle-finished-races to run every minute  
SELECT cron.alter_job(
  (SELECT jobid FROM cron.job WHERE jobname = 'settle-finished-races'),
  schedule := '* * * * *'
);
