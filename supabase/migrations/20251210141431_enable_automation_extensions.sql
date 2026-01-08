/*
  # Enable Automated Settlement Extensions

  IMPORTANT: Manual Step Required!

  This migration enables the pg_cron and pg_net extensions which are required for
  automated bet settlement. These extensions MUST be enabled manually in the
  Supabase Dashboard before running the settlement setup.

  ## Manual Steps (Required Before Setup):

  1. Log into your Supabase Dashboard at https://supabase.com
  2. Select your project
  3. Navigate to "Database" section in the left sidebar
  4. Click on "Extensions" tab
  5. Find "pg_cron" in the list and toggle it to ON
  6. Find "pg_net" in the list and toggle it to ON
  7. Wait for the extensions to be enabled (usually takes a few seconds)

  ## What This Migration Does:

  After the extensions are enabled, this migration will:
  - Verify that pg_cron and pg_net are available
  - Run the setup_automated_settlement() function to create cron jobs
  - Schedule automatic bet settlement to run every 5 minutes
  - Set up monitoring and health checks

  ## Verification:

  After running this migration, you can verify the cron jobs are set up by running:

  ```sql
  SELECT check_system_health();
  ```

  ## Troubleshooting:

  If you get an error that pg_cron or pg_net is not available:
  - Make sure you enabled both extensions in the Supabase Dashboard
  - Wait a few minutes for the extensions to initialize
  - Try running the migration again
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_extension WHERE extname = 'pg_cron'
  ) THEN
    RAISE EXCEPTION 'pg_cron extension is not enabled. Please enable it in the Supabase Dashboard first.';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_extension WHERE extname = 'pg_net'
  ) THEN
    RAISE EXCEPTION 'pg_net extension is not enabled. Please enable it in the Supabase Dashboard first.';
  END IF;

  RAISE NOTICE 'Extensions verified successfully!';
END $$;

SELECT setup_automated_settlement();
