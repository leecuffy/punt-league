/*
  # Add Show Balance Reminder Preference

  1. Changes
    - Add `show_balance_reminder` column to user_preferences table
    - Default value: true (show reminders by default)

  2. Notes
    - This preference controls whether users see the enhanced balance error modal
    - Users can disable it via "Don't show again" option
*/

-- Add show_balance_reminder column if it doesn't exist
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'user_preferences' AND column_name = 'show_balance_reminder'
  ) THEN
    ALTER TABLE user_preferences ADD COLUMN show_balance_reminder boolean DEFAULT true NOT NULL;
  END IF;
END $$;