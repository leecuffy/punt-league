/*
  # Enable Realtime for Message Reactions

  ## Overview
  Enables realtime subscriptions for the message_reactions table so that emoji reactions
  update instantly across all clients.

  ## Changes
  - Add message_reactions table to the supabase_realtime publication
  - Set replica identity to FULL for better realtime updates

  ## Impact
  - Users will see emoji reactions appear/disappear in real-time
  - No need to refresh to see other users' reactions
*/

-- Set replica identity to FULL for better realtime performance
ALTER TABLE message_reactions REPLICA IDENTITY FULL;

-- Add table to realtime publication
ALTER PUBLICATION supabase_realtime ADD TABLE message_reactions;
