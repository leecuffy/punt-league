# Racing API Setup Guide

This guide will help you integrate The Racing API into your betting application to fetch live horse racing data, odds, results, and statistics.

## Overview

The Racing API provides:
- **Live racing data** for UK, Ireland, Australia, and USA
- **Real-time odds** updated every 5 minutes for today's races
- **Historical results** and comprehensive racing statistics
- **Detailed runner information** including horse, jockey, trainer, and form data
- Access to 450,000+ horse racing results

## Getting Your API Key

1. Visit [The Racing API website](https://www.theracingapi.com/)
2. Sign up for an account
3. Choose a pricing plan that fits your needs
4. Once registered, navigate to your dashboard to find your API key
5. Copy your API key - you'll need it for configuration

## Configuration

### Step 1: Add API Key to Environment Variables

The Racing API key needs to be configured in your Supabase project as a secret:

1. Go to your [Supabase Dashboard](https://supabase.com/dashboard)
2. Select your project
3. Navigate to **Settings** > **Edge Functions** > **Secrets**
4. Add a new secret:
   - **Name**: `RACING_API_KEY`
   - **Value**: Your Racing API key from step 1

### Step 2: Local Development (Optional)

For local testing, you can also add the key to your `.env` file:

```
RACING_API_KEY=your_racing_api_key_here
```

**Note**: Never commit your `.env` file with real API keys to version control.

## How It Works

The racing integration uses a secure architecture:

1. **Edge Function**: A Supabase Edge Function (`racing-api`) acts as a proxy between your app and The Racing API
2. **Secure API Key**: Your Racing API key is stored securely in Supabase and never exposed to the client
3. **Racing API Client**: The `lib/racingApi.ts` utility provides typed functions to fetch racing data
4. **Racing Screen**: The racing tab displays live meetings, races, and runners with real-time odds

## Available Features

### Racing Meetings
- View today's and upcoming race meetings
- Filter by date (Today, Tomorrow, Saturday, Sunday)
- See venue details, track type, and ground conditions
- Display total races per meeting

### Individual Races
- View all races for a selected meeting
- See race times, distances, and runner counts
- Display race status (upcoming, off, result)
- Real-time countdown to race start

### Race Runners
- Complete runner list with silk colors
- Horse, jockey, and trainer information
- Current odds and form data
- Betting interface with stake calculation

### Betting Integration
- Place bets on race runners using tokens
- Automatic odds calculation
- Wallet integration for balance management
- Bet history tracking in Supabase

## API Endpoints Used

The integration uses these Racing API endpoints:

- `GET /meetings?date={date}` - Get race meetings for a specific date
- `GET /meetings/{meetingId}/races` - Get races for a meeting
- `GET /races/{raceId}/runners` - Get runners for a specific race
- `GET /results?date={date}` - Get race results for a date
- `GET /races/{raceId}/result` - Get result for a specific race

## Data Update Frequency

- **Today's races**: Updated every 5 minutes
- **Tomorrow's races**: Updated every 30 minutes
- **Future races**: Updated hourly

## Troubleshooting

### "Racing API key not configured" Error

This means the `RACING_API_KEY` secret is not set in your Supabase project. Follow Step 1 in the Configuration section above.

### No Racing Data Showing

1. Verify your API key is valid and active
2. Check that your Racing API subscription is active
3. Ensure you have available API credits
4. Check the browser console for error messages
5. Verify the date you're querying has scheduled races

### API Rate Limits

The Racing API has rate limits depending on your subscription plan. If you exceed your limits:
- Upgrade your plan for higher limits
- Implement caching to reduce API calls
- Contact The Racing API support for assistance

## Support

For Racing API specific issues:
- Visit [The Racing API Documentation](https://api.theracingapi.com/documentation)
- Check the [FAQ](https://www.theracingapi.com/faq)
- Contact The Racing API support

For integration issues with this app:
- Check the console logs for detailed error messages
- Verify all environment variables are properly configured
- Ensure your Supabase Edge Function is deployed correctly

## Additional Resources

- [The Racing API Website](https://www.theracingapi.com/)
- [API Documentation](https://api.theracingapi.com/documentation)
- [Supabase Edge Functions Documentation](https://supabase.com/docs/guides/functions)
