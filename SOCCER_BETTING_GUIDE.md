# Soccer Betting Guide

Your multi-sport betting platform now includes a complete soccer betting system!

## What's Been Added

### 1. Database Schema
A comprehensive soccer betting database with:
- **Soccer Teams**: Store team information with logos
- **Soccer Fixtures**: Upcoming matches with league info, times, and scores
- **Soccer Odds**: Multiple betting markets with live odds
- **Soccer Bets**: User bets with settlement tracking

### 2. Betting Markets
Users can bet on:
- **Match Winner (1X2)**: Home win, Draw, or Away win
- **Over/Under 2.5 Goals**: Over or Under 2.5 goals in the match
- **Both Teams to Score**: Yes or No

### 3. Edge Functions

#### `sync-soccer-data`
Fetches fixtures and odds from BetsAPI:
- Loads upcoming soccer fixtures
- Syncs team information
- Updates odds for all available markets
- Runs automatically on first load and can be triggered manually

#### `settle-soccer-bets`
Settles completed matches:
- Fetches match results from BetsAPI
- Updates fixture scores
- Settles all pending bets
- Credits winners with their payouts

### 4. Soccer Screen
A dedicated soccer betting interface:
- Browse upcoming fixtures
- View match details and times
- Switch between betting markets
- Place bets with token balance
- Real-time odds display
- Manual sync button for latest data

### 5. Navigation Integration
- Soccer tab hidden from main navigation (accessed through Events)
- Automatic routing when "Football" sport is selected in Events tab
- Seamless integration with existing multi-sport architecture

## How to Use

### For Users

1. **Navigate to Soccer**
   - Open the app
   - Go to the Events tab
   - Tap on the "Football" sport chip
   - You'll be taken to the Soccer screen

2. **View Fixtures**
   - Browse upcoming matches
   - See league names and kickoff times
   - Countdown to match start

3. **Place Bets**
   - Tap on a fixture to see betting options
   - Choose a market (Match Winner, Over/Under, Both Teams Score)
   - Select your prediction
   - Enter bet amount
   - Confirm your bet

4. **Track Results**
   - Bets are automatically settled when matches finish
   - Winnings are credited to your token balance
   - View bet history in "My Bets" tab

### For Administrators

1. **Get BetsAPI Token**
   - Sign up at [BetsAPI.com](https://betsapi.com/)
   - Copy your API token
   - Add it to your `.env` file as `BETSAPI_TOKEN`

2. **Sync Fixtures**
   - Tap the "Sync" button in the Soccer screen
   - Or call the sync edge function directly
   - Recommended: Daily sync for upcoming fixtures

3. **Settle Bets**
   - Call the settle-soccer-bets edge function
   - Recommended: Every 30 minutes during match days
   - Can be automated with cron jobs

## Integration with Existing Features

### Token System
- Soccer bets use the same token economy
- Deducts from user balance when placing bets
- Credits winnings when bets are settled

### League System
- Soccer bets can be linked to leagues
- Compete with friends on soccer predictions
- Same leaderboard and scoring system

### Analytics & Badges
- Soccer bets tracked in user analytics
- Badge progress for betting achievements
- Same reward structure as racing

## Database Functions

### `process_soccer_bet()`
Validates and processes bets:
- Checks fixture is upcoming and not started
- Validates user balance
- Deducts stake from balance
- Calculates potential return
- Tracks analytics

### `settle_soccer_bets(p_fixture_id)`
Settles finished matches:
- Fetches final scores
- Determines bet outcomes
- Credits winners
- Updates bet status
- Returns settlement summary

## Security

All tables have Row Level Security (RLS) enabled:
- Users can view all fixtures and odds
- Users can only view and create their own bets
- Only system can update results and settlements
- Proper authentication checks on all operations

## API Usage

### Sync Fixtures
```bash
GET /functions/v1/sync-soccer-data?maxFixtures=50
```

### Settle Bets
```bash
GET /functions/v1/settle-soccer-bets
GET /functions/v1/settle-soccer-bets?fixture_id=12345  # Specific fixture
```

## Important Notes

1. **BetsAPI Token Required**: You must have a valid BetsAPI token for the system to work
2. **Rate Limits**: Be mindful of BetsAPI rate limits based on your subscription
3. **Odds Availability**: Not all matches have odds for all markets
4. **Settlement Timing**: Matches must be marked as finished before settlement
5. **Testing**: Test with small fixture counts first before scaling up

## Next Steps

1. Set up your BetsAPI token (see BETSAPI_SETUP.md)
2. Run the first sync to load fixtures
3. Test placing a bet on an upcoming match
4. Set up automated settlement for production use
5. Monitor edge function logs for any issues

## Support

For detailed setup instructions, see:
- `BETSAPI_SETUP.md` - BetsAPI configuration
- `USAGE_GUIDE.md` - General platform usage
- `README.md` - Project overview

Enjoy your complete multi-sport betting platform with soccer betting!
