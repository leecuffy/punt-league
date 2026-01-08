/*
  # Enable Realtime for Chat System

  1. Changes
    - Enable realtime subscriptions for chat_messages table
    - Enable realtime subscriptions for chat_rooms table
    - Set replica identity to FULL for both tables to receive all column data in realtime events
  
  2. Why This Fixes the Issue
    - Without replica identity FULL, Supabase realtime won't broadcast INSERT events properly
    - The publication must include these tables for subscriptions to work
*/

-- Enable replica identity FULL to get all columns in realtime events
ALTER TABLE chat_messages REPLICA IDENTITY FULL;
ALTER TABLE chat_rooms REPLICA IDENTITY FULL;

-- Add tables to realtime publication
ALTER PUBLICATION supabase_realtime ADD TABLE chat_messages;
ALTER PUBLICATION supabase_realtime ADD TABLE chat_rooms;
