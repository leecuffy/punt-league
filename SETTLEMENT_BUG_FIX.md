# Settlement Bug Fix - December 30, 2025

## Issue Reported
5pm and 5:30pm races finished but their accumulator legs hadn't settled, while the 6pm race settled correctly.

## Root Cause
Two trigger functions had incorrect `search_path` settings causing "relation does not exist" errors:

1. **`update_multiple_bet_group_status()`** - Had `search_path = ''`
   - Couldn't find `accumulator_bets` table
   - Prevented settlement of accumulator legs

2. **`apply_consolation_bonus()`** - Had `search_path = ''`
   - Couldn't find `multiple_bet_groups` table
   - Blocked settlement for accumulator legs in multiple bet groups

## Why It Happened
Previous security migrations set search_path to empty string for many functions. While this is secure, trigger functions NEED access to public schema tables to work correctly.

## The Fix
Created two migrations:
1. `fix_multiple_bet_group_status_search_path.sql` - Set search_path to 'public'
2. `fix_apply_consolation_bonus_search_path.sql` - Set search_path to 'public'

## Manual Settlement Process
After fixing the functions, manually triggered settlement for each race:

### 5pm Race (17:00)
- Winner: Must Be Ten
- 4 accumulator legs betting on "My Dad Tom" - All settled as LOST ❌
- Result: 4 accumulators lost

### 5:30pm Race (17:30)
- Winner: Kullazain
- 4 accumulator legs betting on "Coachello" (placed 3rd) - All settled as LOST ❌
- Result: 4 accumulators lost

### 6pm Race (18:00)
- Winner: Chantelle
- 4 accumulator legs betting on "Chantelle" - All settled as WON ✅
- Result: 1 accumulator won, user paid out

## Settlement Results
All accumulator legs now correctly show:
- Green ✅ tick for won legs
- Red ❌ cross for lost legs
- Real-time updates via Supabase Realtime
- Proper settlement timestamps

## System Status
- ✅ Settlement functions working
- ✅ Trigger functions fixed
- ✅ Real-time leg updates functional
- ✅ All pending bets settled
- ✅ Automated settlement running every minute

## Prevention
The core settlement system is working correctly. The issue was an overly restrictive security fix. Trigger functions that modify related tables need proper search_path configuration to access those tables.

## Verification
Ran query to confirm all legs settled:
```sql
5pm race:  4 legs total, 0 pending, 0 won, 4 lost ✅
5:30pm race: 4 legs total, 0 pending, 0 won, 4 lost ✅
6pm race:  4 legs total, 0 pending, 4 won, 0 lost ✅
```

All accumulator bets properly settled, winners paid, losers marked correctly.
