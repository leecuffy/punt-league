/*
  # Add League Tracking for Accumulator Bets

  1. Changes
    - Add trigger on accumulator_bets to update league leaderboards
    - Add trigger on soccer_bets to update league leaderboards
    
  2. Purpose
    - Ensure all bet types (race, soccer, accumulator) update league standings
    - Track wins, losses, and profit/loss across all betting activities
*/

-- Add trigger for accumulator bets to update league leaderboards
DROP TRIGGER IF EXISTS accumulator_bets_update_leaderboards ON accumulator_bets;
CREATE TRIGGER accumulator_bets_update_leaderboards
  AFTER INSERT OR UPDATE OR DELETE ON accumulator_bets
  FOR EACH ROW
  EXECUTE FUNCTION trigger_update_league_leaderboards();

-- Add trigger for soccer bets to update league leaderboards
DROP TRIGGER IF EXISTS soccer_bets_update_leaderboards ON soccer_bets;
CREATE TRIGGER soccer_bets_update_leaderboards
  AFTER INSERT OR UPDATE OR DELETE ON soccer_bets
  FOR EACH ROW
  EXECUTE FUNCTION trigger_update_league_leaderboards();
