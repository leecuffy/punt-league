# Racing Bet Foreign Key Constraint Fix

## Problem

Users were unable to place bets on horse racing, encountering this error:

```
insert or update on table "race_bets" violates foreign key constraint "race_bets_runner_id_fkey"
Key is not present in table "race_runners".
```

## Root Cause

The issue was a **critical race condition** in the data sync process:

1. User selects a runner from the UI (gets runner ID `abc-123`)
2. Background sync runs → **deletes all runners** → re-inserts with **new IDs** (`def-456`)
3. User tries to place bet using old ID `abc-123` → **foreign key violation**

The sync function was using `DELETE + INSERT` which changed runner IDs every time it ran, invalidating any runner selections users had made.

## Solution

### 1. Database Schema Fix

**Migration:** `fix_race_runners_remove_duplicates_and_add_constraint`

- Removed duplicate runners from the database
- Added unique constraint: `(race_id, runner_number)`
- This ensures runner IDs remain stable across syncs

### 2. Sync Function Fix

**File:** `supabase/functions/sync-racing-data/index.ts`

- Changed from `DELETE + INSERT` to **UPSERT**
- Uses `onConflict: 'race_id,runner_number'` to maintain stable IDs
- Only deletes withdrawn horses (runners that no longer exist)

**Before:**
```typescript
await supabase.from('race_runners').delete().eq('race_id', raceId);
await supabase.from('race_runners').insert({...});
```

**After:**
```typescript
await supabase.from('race_runners').upsert({...}, {
  onConflict: 'race_id,runner_number',
  ignoreDuplicates: false,
});
```

### 3. Bet Placement Validation

**File:** `app/(tabs)/racing.tsx`

- Added fresh runner data fetch before placing bet
- Validates runner exists using horse name (more stable than ID)
- Uses current database ID and odds for bet placement
- Provides clear error messages if data has changed

**Key improvement:**
```typescript
// Fetch fresh runner data to get current ID
const { data: freshRunnerData } = await supabase
  .from('race_runners')
  .select('id, horse_name, odds_decimal, race_id')
  .eq('race_id', selectedRace.id)
  .eq('horse_name', selectedRunner.horse_name)
  .maybeSingle();

// Use validated ID for bet
const validatedRunnerId = freshRunnerData.id;
```

## Testing

1. Select a runner from a race
2. Trigger a sync (sync button in Racing screen)
3. Place a bet on the selected runner
4. Bet should now place successfully

## Impact

- Runner IDs remain stable across syncs
- Users can confidently select runners without worry about data changing
- Bet placement is more robust with fresh validation
- Clear error messages guide users if data becomes stale

## Files Changed

1. **Database:**
   - New migration: `fix_race_runners_remove_duplicates_and_add_constraint.sql`

2. **Edge Function:**
   - `supabase/functions/sync-racing-data/index.ts`

3. **Frontend:**
   - `app/(tabs)/racing.tsx`

## Notes

- The unique constraint ensures data integrity
- UPSERT pattern is standard practice for maintaining stable IDs
- Fresh validation prevents stale data issues
- Build completed successfully (2557 modules bundled)
