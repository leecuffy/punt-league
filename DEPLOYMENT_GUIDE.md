# Punt League - Deployment Guide

This guide walks you through deploying Punt League to the Apple App Store and Google Play Store.

## Prerequisites

1. **Development Setup**
   - Node.js 18+ installed
   - Expo CLI installed: `npm install -g expo-cli eas-cli`
   - Git repository set up

2. **Developer Accounts**
   - Apple Developer Account ($99/year)
   - Google Play Console Account ($25 one-time)

3. **Required Services**
   - Supabase account (already configured)
   - EAS account (sign up at expo.dev)

## Step 1: Install Dependencies

```bash
cd project
npm install
```

## Step 2: Configure EAS

```bash
# Login to Expo
eas login

# Configure the project
eas build:configure

# This will create eas.json and link your project
```

Update `eas.json` with your Apple/Google account details:
```json
{
  "submit": {
    "production": {
      "ios": {
        "appleId": "your-apple-id@example.com",
        "ascAppId": "YOUR_APP_STORE_CONNECT_ID",
        "appleTeamId": "YOUR_APPLE_TEAM_ID"
      },
      "android": {
        "serviceAccountKeyPath": "./google-play-service-account.json"
      }
    }
  }
}
```

## Step 3: Host Legal Documents

You need to host Privacy Policy and Terms of Service on a public URL:

### Option 1: GitHub Pages (Free)
1. Create a new repository: `puntleague-legal`
2. Add PRIVACY_POLICY.md and TERMS_OF_SERVICE.md
3. Enable GitHub Pages
4. URLs will be: `https://yourusername.github.io/puntleague-legal/privacy`

### Option 2: Your Own Domain
1. Host on your website
2. URLs: `https://puntleague.app/privacy` and `https://puntleague.app/terms`

### Option 3: Use a Free Service
- Termly.io
- PrivacyPolicies.com
- iubenda.com

**After hosting, update app.json** with actual URLs.

## Step 4: Create App Store Accounts

### Apple App Store

1. Go to https://developer.apple.com
2. Enroll in Apple Developer Program ($99/year)
3. Create App ID: `com.puntleague.app`
4. Create App in App Store Connect:
   - Log in to https://appstoreconnect.apple.com
   - Click "My Apps" → "+" → "New App"
   - Platform: iOS
   - Name: Punt League
   - Bundle ID: com.puntleague.app
   - SKU: punt-league-001

### Google Play Store

1. Go to https://play.google.com/console
2. Create developer account ($25 one-time)
3. Create new app:
   - App name: Punt League
   - Default language: English (UK)
   - App or game: Game
   - Free or paid: Free

## Step 5: Configure In-App Purchases

### iOS Subscription

1. In App Store Connect, go to your app
2. Navigate to "Features" → "In-App Purchases"
3. Click "+" to create new subscription
4. Choose "Auto-Renewable Subscription"
5. Configure:
   - Reference Name: Premium Monthly Subscription
   - Product ID: `com.puntleague.app.premium.monthly`
   - Subscription Group: Premium Access
   - Duration: 1 Month
   - Price: £5.99

### Android Subscription

1. In Google Play Console, go to your app
2. Navigate to "Monetize" → "Subscriptions"
3. Click "Create subscription"
4. Configure:
   - Product ID: `premium_monthly`
   - Name: Premium Monthly
   - Price: £5.99
   - Billing period: 1 month

## Step 6: Create Screenshots

You need to create screenshots showing the app. Use an iPhone simulator or real device:

### Taking Screenshots

```bash
# Start the app
npm run dev

# Open in iOS Simulator (6.5" iPhone)
# Press Cmd+S to capture screenshots

# Needed screens:
1. Home screen with events
2. Betting slip
3. Leaderboard
4. Chat interface
5. Profile with achievements
```

### Screenshot Specifications

**iOS (Required):**
- 6.5" iPhone: 1284 x 2778 px (at least 3-5 screenshots)
- 12.9" iPad Pro: 2048 x 2732 px (at least 2 screenshots)

**Android (Required):**
- Phone: 1080 x 1920 px (at least 2 screenshots)
- 7" Tablet: 1200 x 1920 px (optional, but recommended)

### Tools for Screenshots
- Figma (free templates)
- Canva (app mockups)
- App Store Screenshot Generator
- MockUPhone.com

## Step 7: Build for iOS

```bash
# Development build (for testing)
eas build --profile development --platform ios

# Production build (for App Store)
eas build --profile production --platform ios
```

This process takes 15-30 minutes. Once complete:
1. Download the build
2. Upload to TestFlight (automatic with EAS)
3. Test thoroughly on real devices

## Step 8: Build for Android

```bash
# Development build (for testing)
eas build --profile development --platform android

# Production build (for Play Store)
eas build --profile production --platform android
```

Download and test the APK on real devices.

## Step 9: Submit to App Store

### iOS Submission

```bash
# Submit to TestFlight/App Store
eas submit --platform ios
```

Or manually:
1. Log in to App Store Connect
2. Go to your app → "Prepare for Submission"
3. Fill in all metadata:
   - App name
   - Subtitle
   - Description (use APP_STORE_DESCRIPTION.md)
   - Keywords
   - Screenshots
   - Age rating (17+)
   - Privacy policy URL
4. Upload build from TestFlight
5. Submit for review

### Review Information
```
Test Account:
Email: reviewer@test.com
Password: ReviewTest123!

Notes:
This is a simulated betting game using virtual tokens only.
No real money gambling. Age verification (18+) required.
Premium subscription provides additional virtual tokens.
```

## Step 10: Submit to Google Play

```bash
# Submit to Play Store
eas submit --platform android
```

Or manually:
1. Log in to Google Play Console
2. Go to your app
3. Create a new release in "Production" track
4. Upload the AAB file
5. Fill in release notes
6. Complete store listing:
   - Short description
   - Full description
   - Screenshots
   - Graphic assets
7. Fill out Content rating questionnaire
8. Set pricing: Free (with in-app purchases)
9. Select countries
10. Submit for review

## Step 11: Post-Submission

### Monitor Review Status
- **iOS:** Check App Store Connect daily
- **Android:** Check Play Console daily

### Typical Review Times
- iOS: 24-48 hours
- Android: 1-3 days

### If Rejected
- Read rejection reason carefully
- Make necessary changes
- Resubmit with explanation

## Step 12: Launch

Once approved:

1. **iOS:** App is automatically live unless you chose manual release
2. **Android:** Release to production from Play Console

### Post-Launch Tasks

```bash
# Monitor analytics
# Check crash reports
# Respond to user reviews
# Plan first update
```

## Troubleshooting

### Build Fails

```bash
# Clear cache and rebuild
eas build --clear-cache --platform ios
```

### Code Signing Issues (iOS)
- Ensure certificates are valid
- Check provisioning profiles
- Use automatic signing in EAS

### Version Conflicts
- Keep version numbers synchronized:
  - app.json: "version"
  - iOS: buildNumber
  - Android: versionCode

## Environment Variables

Create `.env.production` for production builds:

```
EXPO_PUBLIC_SUPABASE_URL=your-production-url
EXPO_PUBLIC_SUPABASE_ANON_KEY=your-production-key
```

## Continuous Deployment

Set up automatic builds on commits:

```bash
# Configure GitHub Actions or similar
# Trigger builds on main branch push
# Auto-submit to stores (optional)
```

## Cost Breakdown

- Apple Developer: $99/year
- Google Play: $25 one-time
- Supabase: Free tier (upgrade as needed)
- EAS Build: Free tier or $29/month
- Total Year 1: ~$124-$472

## Support

- **EAS Documentation:** https://docs.expo.dev/build/introduction/
- **Expo Forums:** https://forums.expo.dev
- **Discord:** expo.dev/discord

## Next Steps After Launch

1. Monitor app performance and crashes
2. Respond to user reviews
3. Plan feature updates
4. A/B test store listings
5. Implement marketing strategy
6. Build user community

---

**You're ready to deploy!** Follow these steps carefully and your app will be live in 2-3 weeks.

Good luck with your launch!
