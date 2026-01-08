# Automatic Bet Settlement Guide

## Overview

Your betting app now has a comprehensive automatic bet settlement system that handles all types of bets:
- Racing bets (horses)
- Soccer bets
- Accumulator bets (multi-leg bets)

## How It Works

### Settlement Functions

The app has several edge functions that handle bet settlement:

1. **`settle-all-bets`** - Master function that triggers all settlement processes
2. **`auto-settle-races`** - Fetches race results and settles racing bets
3. **`settle-soccer-bets`** - Fetches soccer results and settles soccer bets
4. **`settle-accumulator-bets`** - Settles accumulator bets once all legs are complete

### Settlement Process

When you trigger settlement:

1. **Racing Bets**:
   - Fetches today's race results from The Racing API
   - Matches results with pending bets
   - Determines win/place/each-way outcomes
   - Credits tokens to winning bets
   - Updates bet status to won/lost

2. **Soccer Bets**:
   - Checks finished fixtures (2+ hours after start time)
   - Fetches final scores from BetsAPI
   - Settles match_winner, over_under, and other markets
   - Credits tokens to winning bets

3. **Accumulator Bets**:
   - Checks if all legs are settled
   - Calculates if accumulator won (all legs won)
   - Applies void leg rules (odds adjustment)
   - Credits tokens for winning accumulators

## Using the Settlement System

### Manual Settlement (In-App)

1. Open the app and go to "My Bets" tab
2. Tap the green "Settle All Bets" button at the top
3. Wait for the settlement process to complete
4. You'll see a summary of settled bets
5. Your wallet will be updated with any winnings

### What Gets Settled

The system automatically:
- Finds all races that have finished today
- Finds all soccer matches that finished 2+ hours ago
- Settles all pending bets for those events
- Credits your wallet with winnings
- Records all transactions

### Settlement Timing

**Important**: The settlement system needs to be triggered manually or via scheduled automation.

For automatic settlement, you would need to:
1. Set up a cron job or scheduled task
2. Call the settlement endpoint periodically (e.g., every 15 minutes)
3. Example using cron: `*/15 * * * * curl -X POST https://fixupnjlcfkdbjehkbjk.supabase.co/functions/v1/settle-all-bets`

## API Details

### Endpoint

```
POST https://fixupnjlcfkdbjehkbjk.supabase.co/functions/v1/settle-all-bets
```

### Headers

```
Authorization: Bearer [ANON_KEY]
Content-Type: application/json
```

### Response Format

```json
{
  "success": true,
  "results": {
    "racing": {
      "success": true,
      "message": "Settled X racing bets from Y races",
      "details": { ... }
    },
    "soccer": {
      "success": true,
      "message": "Checked X fixtures, settled Y bets",
      "details": { ... }
    },
    "accumulator": {
      "success": true,
      "message": "Settled X accumulator bets",
      "details": { ... }
    }
  },
  "summary": {
    "racingBets": 5,
    "soccerBets": 3,
    "accumulatorBets": 1,
    "totalBetsSettled": 9
  }
}
```

## Troubleshooting

### Bets Not Settling

If bets aren't settling automatically:

1. **Check Race/Match Status**:
   - Racing: Race must have results from The Racing API
   - Soccer: Match must be 2+ hours past start time

2. **Manual Settlement**:
   - Use the "Settle All Bets" button in the app
   - Check the response for any errors

3. **API Limits**:
   - The Racing API has daily limits (3600 calls/day)
   - BetsAPI also has rate limits
   - Settlement may fail if limits are exceeded

### Common Issues

**"Racing API error: 422"**
- Results not available yet for today
- Try again later when races have finished

**"No bets to settle"**
- All events are still pending
- Or all bets have already been settled

**Settlement takes a long time**
- Normal for many pending bets
- Each bet is processed individually
- Wait for the process to complete

## Best Practices

1. **Regular Settlement**: Trigger settlement every 15-30 minutes during racing/match days
2. **Monitor API Usage**: Check the `api_call_tracking` table to avoid hitting limits
3. **Review Settled Bets**: Check the "My Bets" tab after settlement to confirm results
4. **Handle Errors Gracefully**: Some bets may fail to settle - these can be retried

## Database Tables

### Key Tables for Settlement

- `race_bets` - Racing bets
- `soccer_bets` - Soccer bets
- `accumulator_bets` - Accumulator bets
- `accumulator_legs` - Individual legs of accumulators
- `races` - Race information and results
- `soccer_fixtures` - Soccer match information and results
- `token_transactions` - Record of all token movements
- `user_wallets` - User token balances

## Security

- Settlement functions use SERVICE_ROLE_KEY for database access
- User-facing endpoints require authentication
- All transactions are logged
- Wallet updates are atomic (either all succeed or all fail)

## Future Enhancements

Potential improvements:
1. Automated cron scheduling in Supabase
2. Real-time settlement notifications
3. Partial settlement for accumulators with void legs
4. Settlement history and audit trail
5. Manual admin override for disputed bets
