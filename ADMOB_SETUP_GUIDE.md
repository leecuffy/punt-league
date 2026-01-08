# AdMob Setup Guide for Punt League

This guide walks you through setting up Google AdMob for native advertising in your Punt League app.

## Prerequisites

- Google account
- App published or in testing on App Store / Play Store
- EAS configured for native builds

## Step 1: Create AdMob Account

1. Go to https://admob.google.com
2. Sign in with your Google account
3. Click "Get Started" and follow the setup wizard
4. Accept the AdMob terms of service

## Step 2: Add Your Apps to AdMob

### For iOS App:

1. In AdMob, click "Apps" in the left sidebar
2. Click "Add App"
3. Select "iOS"
4. Enter your app details:
   - App name: "Punt League"
   - Bundle ID: `com.puntleague.app`
5. Click "Add App"
6. Note down your **iOS App ID** (format: `ca-app-pub-XXXXXXXXXXXXXXXX~YYYYYYYYYY`)

### For Android App:

1. Click "Add App" again
2. Select "Android"
3. Enter your app details:
   - App name: "Punt League"
   - Package name: `com.puntleague.app`
4. Click "Add App"
5. Note down your **Android App ID** (format: `ca-app-pub-XXXXXXXXXXXXXXXX~YYYYYYYYYY`)

## Step 3: Create Ad Units

You need to create three types of ad units for each platform:

### Banner Ad Unit

1. Select your app in AdMob
2. Click "Ad units" > "Add ad unit"
3. Select "Banner"
4. Configure:
   - Ad unit name: "Home Banner"
5. Click "Create ad unit"
6. Copy the **Banner Ad Unit ID**

### Interstitial Ad Unit

1. Click "Add ad unit" again
2. Select "Interstitial"
3. Configure:
   - Ad unit name: "Screen Transition"
4. Click "Create ad unit"
5. Copy the **Interstitial Ad Unit ID**

### Rewarded Video Ad Unit

1. Click "Add ad unit" again
2. Select "Rewarded"
3. Configure:
   - Ad unit name: "Token Reward"
   - Reward amount: 50
   - Reward item: "tokens"
4. Click "Create ad unit"
5. Copy the **Rewarded Ad Unit ID**

**Repeat these steps for both iOS and Android apps.**

## Step 4: Update App Configuration

Now update the AdMob IDs in your app code:

### Update app.json

The test IDs are already configured. Replace them with your production IDs:

```json
{
  "ios": {
    "infoPlist": {
      "GADApplicationIdentifier": "ca-app-pub-YOUR-IOS-APP-ID"
    }
  },
  "android": {
    "config": {
      "googleMobileAdsAppId": "ca-app-pub-YOUR-ANDROID-APP-ID"
    }
  },
  "plugins": [
    [
      "react-native-google-mobile-ads",
      {
        "androidAppId": "ca-app-pub-YOUR-ANDROID-APP-ID",
        "iosAppId": "ca-app-pub-YOUR-IOS-APP-ID"
      }
    ]
  ]
}
```

### Update lib/adService.ts

Replace the test ad unit IDs with your production IDs:

```typescript
private readonly config: AdConfig = Platform.select({
  ios: {
    bannerId: __DEV__ ? TestIds.BANNER : 'ca-app-pub-XXXXX/YYYYY', // Your iOS Banner ID
    interstitialId: __DEV__ ? TestIds.INTERSTITIAL : 'ca-app-pub-XXXXX/YYYYY', // Your iOS Interstitial ID
    rewardedId: __DEV__ ? TestIds.REWARDED : 'ca-app-pub-XXXXX/YYYYY', // Your iOS Rewarded ID
  },
  android: {
    bannerId: __DEV__ ? TestIds.BANNER : 'ca-app-pub-XXXXX/YYYYY', // Your Android Banner ID
    interstitialId: __DEV__ ? TestIds.INTERSTITIAL : 'ca-app-pub-XXXXX/YYYYY', // Your Android Interstitial ID
    rewardedId: __DEV__ ? TestIds.REWARDED : 'ca-app-pub-XXXXX/YYYYY', // Your Android Rewarded ID
  },
}) || { /* ... */ };
```

## Step 5: Configure App Store / Play Store Listings

### iOS App Store

In App Store Connect:
1. Go to your app > App Information
2. Under "Privacy Policy URL", ensure it's set to your hosted privacy policy
3. In "App Privacy" section:
   - Add "Advertising Data" as data collected
   - Indicate data is used for "Third-Party Advertising"
   - Link data to user identity: Yes (for personalized ads)

### Google Play Console

In Play Console:
1. Go to App content > Advertising ID
2. Declare that your app uses advertising ID
3. Go to Data safety:
   - Add "Device or other IDs" as data collected
   - Purpose: "Advertising or marketing"
   - Data shared with third parties: Yes

## Step 6: Test Ads in Development

During development, the app uses test ad unit IDs automatically. To test:

1. Build a development version of the app
2. Navigate to different screens to see banner ads
3. Test interstitial ads (shown at natural transitions)
4. Go to the Earn screen to test rewarded video ads

**Important:** Never click your own ads in production! This can get your AdMob account banned.

## Step 7: Enable Mediation (Optional)

To maximize ad revenue, you can enable mediation in AdMob:

1. In AdMob, go to "Mediation" > "Create mediation group"
2. Select your platform and ad format
3. Add third-party networks (e.g., Facebook Audience Network, Unity Ads)
4. Follow each network's setup instructions

## Step 8: Monitor Performance

After launch, monitor your ad performance:

1. Go to AdMob dashboard
2. View metrics:
   - Estimated earnings
   - Impressions
   - Click-through rate (CTR)
   - eCPM (effective cost per thousand impressions)
3. Adjust ad placements based on performance

## Testing Checklist

Before submitting to app stores:

- [ ] Test ads display correctly on iOS
- [ ] Test ads display correctly on Android
- [ ] Banner ads appear on home screen
- [ ] Interstitial ads work at transitions
- [ ] Rewarded videos grant tokens correctly
- [ ] Premium subscribers see no ads
- [ ] App Tracking Transparency prompt appears on iOS
- [ ] Privacy policy updated with advertising disclosures
- [ ] Ad unit IDs are production IDs (not test IDs)

## Troubleshooting

### Ads Not Showing

1. Check that you're using the correct ad unit IDs
2. Verify app IDs in app.json match your AdMob account
3. Ensure the app has been submitted to stores (AdMob requires this)
4. Wait up to 24 hours after creating ad units for them to be active

### iOS Build Errors

If you get build errors related to AdMob:
```bash
npx expo prebuild --clean
eas build --platform ios
```

### Android Build Errors

If you get build errors:
```bash
npx expo prebuild --clean
eas build --platform android
```

## Important Notes

- **Test Mode:** During development, test ad IDs are used automatically
- **Production Mode:** Replace with real ad unit IDs before app store submission
- **Revenue:** It takes 1-2 months to receive your first payment from AdMob
- **Account Safety:** Never click your own ads or encourage users to click ads
- **Ad Load Time:** First ad may take a few seconds to load

## Support Resources

- AdMob Help Center: https://support.google.com/admob
- React Native Google Mobile Ads Docs: https://docs.page/invertase/react-native-google-mobile-ads
- Expo AdMob Guide: https://docs.expo.dev/versions/latest/sdk/admob/

## Next Steps

After completing AdMob setup:
1. Create production builds with EAS
2. Submit apps to App Store and Play Store
3. Monitor ad performance in AdMob dashboard
4. Optimize ad placements based on user feedback
5. Consider enabling mediation to increase revenue
