# In-App Purchase Setup Guide

Complete guide to setting up subscriptions for Punt League on Apple App Store and Google Play Store.

## Overview

Your app now has a complete freemium subscription system with:
- Premium users get 20 tokens daily (40 on Saturdays)
- Premium users skip all mandatory betting ads
- Crown badge displayed on profile icon for premium users
- Two subscription plans: Monthly ($4.99) and Yearly ($29.99)

## App Store Setup (iOS)

### 1. Create App in App Store Connect

1. Go to [App Store Connect](https://appstoreconnect.apple.com)
2. Create a new app with Bundle ID: `com.puntleague.app`
3. Fill in required app information

### 2. Enable In-App Purchase Capability

1. In App Store Connect, go to your app
2. Navigate to **Features** → **In-App Purchases**
3. Click the **+** button to create a new subscription

### 3. Create Subscription Group

1. Click **Create Subscription Group**
2. Name: "Premium Subscription"
3. Save the group

### 4. Create Subscription Products

Create two auto-renewable subscriptions:

#### Monthly Subscription
- Product ID: `com.puntleague.premium.monthly`
- Reference Name: "Premium Monthly"
- Subscription Duration: 1 Month
- Price: $4.99 USD (or equivalent)
- Description: "Get 20 tokens daily, skip all betting ads, and support the app!"

#### Yearly Subscription
- Product ID: `com.puntleague.premium.yearly`
- Reference Name: "Premium Yearly"
- Subscription Duration: 1 Year
- Price: $29.99 USD (or equivalent)
- Description: "Best value! Get 20 tokens daily, skip all betting ads, and save 40% with the yearly plan!"

### 5. Configure App Store Server Notifications (Optional but Recommended)

1. In App Store Connect, go to **Users and Access** → **Integrations**
2. Under **App Store Server Notifications**, click **+**
3. Add your notification URL: `https://[your-supabase-project].supabase.co/functions/v1/validate-receipt`
4. This allows Apple to notify your server of subscription changes

### 6. Get Shared Secret

1. In App Store Connect, go to your app
2. Navigate to **Features** → **In-App Purchases**
3. Under **App-Specific Shared Secret**, click **Generate**
4. Save this secret (you'll need it for receipt validation)

## Google Play Console Setup (Android)

### 1. Create App in Google Play Console

1. Go to [Google Play Console](https://play.google.com/console)
2. Create a new app with Package Name: `com.puntleague.app`
3. Complete required app information

### 2. Set Up Subscription Products

1. Navigate to **Monetize** → **Subscriptions**
2. Click **Create subscription**

#### Monthly Subscription
- Product ID: `com.puntleague.premium.monthly`
- Name: "Premium Monthly"
- Billing period: Monthly
- Base plan price: $4.99 USD
- Description: "Get 20 tokens daily, skip all betting ads, and support the app!"

#### Yearly Subscription
- Product ID: `com.puntleague.premium.yearly`
- Name: "Premium Yearly"
- Billing period: 1 Year
- Base plan price: $29.99 USD
- Description: "Best value! Get 20 tokens daily, skip all betting ads, and save 40% with the yearly plan!"

### 3. Enable Google Play Billing API

1. In Google Play Console, go to **Setup** → **API Access**
2. Link a Google Cloud project or create a new one
3. Enable **Google Play Developer API**
4. Create a service account with proper permissions

### 4. Configure Real-Time Developer Notifications (Optional but Recommended)

1. In Google Play Console, go to **Monetize** → **Monetization setup**
2. Under **Real-time developer notifications**, add your topic
3. Notification URL: `https://[your-supabase-project].supabase.co/functions/v1/validate-receipt`

## Building for Production

Since this is an Expo project with native modules (react-native-iap), you need to create development builds:

### Install EAS CLI

```bash
npm install -g eas-cli
```

### Login to Expo

```bash
eas login
```

### Configure EAS Build

```bash
eas build:configure
```

### Create Development Build

For iOS:
```bash
eas build --platform ios --profile development
```

For Android:
```bash
eas build --platform android --profile development
```

### Create Production Build

For iOS:
```bash
eas build --platform ios --profile production
```

For Android:
```bash
eas build --platform android --profile production
```

## Testing Subscriptions

### iOS Testing

1. In App Store Connect, go to **Users and Access**
2. Add **Sandbox Testers**
3. Create test accounts for purchasing
4. Use these accounts to test subscriptions in your development build

### Android Testing

1. In Google Play Console, add **License testers**
2. Use test accounts to verify purchases
3. Test with internal testing track

## Important Notes

### Subscription Management

- Users manage subscriptions through App Store or Play Store, not in the app
- The app automatically detects subscription status
- Receipt validation happens server-side for security

### Testing Mode

The receipt validation edge function currently uses mock validation when Apple/Google credentials are not configured. For production:

1. Add Apple Shared Secret to Supabase secrets
2. Configure Google Service Account credentials
3. Update validation logic if needed

### Product IDs

The product IDs are currently set in:
- `lib/iapService.ts` (line 14-22)
- Supabase database (`subscription_plans` table)

Make sure these match your App Store and Play Store product IDs exactly.

## Troubleshooting

### Purchase Not Working

1. Verify product IDs match exactly between code and stores
2. Check that subscriptions are approved in App Store Connect / Play Console
3. Ensure you're using a development build, not Expo Go
4. Check console logs for detailed error messages

### Receipt Validation Failing

1. Verify edge function is deployed: check Supabase dashboard
2. Check edge function logs for errors
3. Ensure Supabase URL and keys are correct in the app

### Premium Status Not Updating

1. Refresh the subscription status manually
2. Check database `user_subscriptions` table
3. Verify receipt validation completed successfully

## Support

For more help:
- [React Native IAP Documentation](https://react-native-iap.dooboolab.com/)
- [Apple In-App Purchase Guide](https://developer.apple.com/in-app-purchase/)
- [Google Play Billing Guide](https://developer.android.com/google/play/billing)
