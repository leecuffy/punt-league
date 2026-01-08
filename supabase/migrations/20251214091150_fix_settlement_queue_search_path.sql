/*
  # Fix Settlement Queue Function Search Path

  1. Problem
    - trigger_queue_finished_fixture() can't find queue_event_for_settlement() 
    - This is because search_path was set to empty string
    - Causes "function queue_event_for_settlement(unknown, text) does not exist" error

  2. Solution
    - Set search_path to 'public' for trigger_queue_finished_fixture()
    - This allows it to find queue_event_for_settlement() in public schema

  3. Important
    - This fixes the main blocker preventing fixture settlement
    - Once fixed, all 124 stuck fixtures should start settling
*/

-- Fix search path for trigger function
ALTER FUNCTION public.trigger_queue_finished_fixture() SET search_path = public;

-- Also fix the main queue function if needed
ALTER FUNCTION public.queue_event_for_settlement(text, text) SET search_path = public;
