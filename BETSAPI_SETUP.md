# BetsAPI Setup Guide

This guide will help you set up the BetsAPI integration for soccer betting in your app.

## Getting Your BetsAPI Token

1. **Sign Up for BetsAPI**
   - Visit [BetsAPI.com](https://betsapi.com/)
   - Create an account or sign in

2. **Get Your API Token**
   - Navigate to your dashboard
   - Find your API token in the API section
   - Copy your token

## Configuring Your Environment

Add your BetsAPI token to your `.env` file:

```bash
BETSAPI_TOKEN=your_token_here
```

**Important**: The BetsAPI token environment variable is automatically synced to your Supabase Edge Functions, so you don't need to configure it separately.

## Testing the Integration

### Sync Soccer Data

To load fixtures and odds, call the sync edge function:

```bash
curl -X GET "https://your-project.supabase.co/functions/v1/sync-soccer-data?maxFixtures=50" \
  -H "Authorization: Bearer YOUR_SUPABASE_ANON_KEY"
```

This will:
- Fetch upcoming soccer fixtures from BetsAPI
- Store team information
- Load odds for multiple markets (match winner, over/under, both teams score)

### Settle Completed Matches

To settle bets after matches finish:

```bash
curl -X GET "https://your-project.supabase.co/functions/v1/settle-soccer-bets" \
  -H "Authorization: Bearer YOUR_SUPABASE_ANON_KEY"
```

This will:
- Fetch results for finished matches
- Update fixture scores
- Settle all pending bets
- Credit winners with their payouts

## Available Markets

The system supports these betting markets:

1. **Match Winner (1X2)**
   - Home win
   - Draw
   - Away win

2. **Over/Under 2.5 Goals**
   - Over 2.5
   - Under 2.5

3. **Both Teams to Score**
   - Yes
   - No

## Using the Soccer Screen

Users can:
1. Navigate to the soccer screen from the Events tab by tapping on a Football/Soccer sport
2. View upcoming fixtures
3. Select a match to see available odds
4. Choose a market and selection
5. Place bets using their token balance

## Automated Settlement

For production use, you should set up automated settlement:

1. **Scheduled Job**: Set up a cron job or scheduled task to call the settlement endpoint every 30 minutes
2. **Webhook**: Configure BetsAPI webhooks (if available) to trigger settlements when matches finish

## API Rate Limits

BetsAPI has rate limits depending on your subscription plan. The sync function includes delays between requests to avoid hitting rate limits:

- 500ms delay between fixture requests
- 500ms delay between odds requests

## Troubleshooting

### No Fixtures Loading
- Check your BETSAPI_TOKEN is correct
- Verify your BetsAPI subscription is active
- Check edge function logs for errors

### Odds Not Updating
- BetsAPI provides odds when bookmakers publish them
- Not all matches have odds for all markets
- Try syncing again or wait for bookmakers to publish odds

### Settlement Not Working
- Ensure matches have finished (status should be 'finished')
- Check that scores are available from BetsAPI
- Review edge function logs for errors

## Best Practices

1. **Regular Syncing**: Sync fixtures daily to keep data fresh
2. **Odds Updates**: Update odds every 5-15 minutes for upcoming matches
3. **Settlement**: Run settlement checks every 30 minutes
4. **Error Handling**: Monitor edge function logs for API errors
5. **Testing**: Test with small fixture counts first

## Support

For BetsAPI-specific issues:
- Visit [BetsAPI Documentation](https://betsapi.com/docs)
- Contact BetsAPI support

For integration issues:
- Check Supabase Edge Function logs
- Review database migration logs
- Verify RLS policies are working correctly
