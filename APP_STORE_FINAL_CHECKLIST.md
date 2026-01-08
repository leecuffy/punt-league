# 🎯 App Store Submission Final Checklist

## ✅ COMPLETED
- [x] iOS Developer Account
- [x] App Configuration (bundle ID, icons, descriptions)
- [x] Legal Documents Hosted (Privacy & Terms)
- [x] Supabase Database Setup
- [x] Racing API Integration
- [x] BetsAPI Soccer Integration
- [x] AdMob Android Setup (all ad units)
- [x] AdMob iOS Rewarded Ad Setup
- [x] Screenshots from DevTools

## 🔧 TODO - Required for Submission

### 1. Complete iOS AdMob Setup (5 mins)
**Current Status:** Only rewarded ad configured

**Action Required:**
Update `lib/adService.ts` lines 40-41 with real ad unit IDs:

```typescript
ios: {
  bannerId: 'ca-app-pub-9673386711290863/YOUR_BANNER_ID',
  interstitialId: 'ca-app-pub-9673386711290863/YOUR_INTERSTITIAL_ID',
  rewardedId: 'ca-app-pub-9673386711290863/4610824037', // ✅ Already set
}
```

**How to Get IDs:**
1. Go to https://apps.admob.com/
2. Select your iOS app
3. Create 2 new ad units:
   - Banner ad
   - Interstitial ad
4. Copy the IDs

---

### 2. Configure EAS Build System (10 mins)
**Current Status:** Placeholder values in `eas.json`

**Action Required:**
Update `eas.json` lines 36-38:

```json
"ios": {
  "appleId": "your-email@example.com",        // Your Apple ID email
  "ascAppId": "XXXXXXXXXX",                   // From App Store Connect
  "appleTeamId": "XXXXXXXXXX"                 // Your Team ID
}
```

**How to Get These:**

**Apple ID:** Your login email for developer.apple.com

**Apple Team ID:**
1. Go to https://developer.apple.com/account
2. Click "Membership" in sidebar
3. Copy "Team ID" (10 characters)

**ASC App ID:**
1. Go to https://appstoreconnect.apple.com
2. Click "My Apps"
3. Click "+ App" to create new app
4. Fill in basic info:
   - Name: Punt League
   - Bundle ID: com.puntleague.app
   - SKU: puntleague-001
   - Primary Language: English (UK)
   - User Access: Full Access
5. After creation, the App ID is in the URL or App Information

---

### 3. Create Test Reviewer Account (2 mins)
**Purpose:** Apple reviewers need a demo account

**Action Required:**
Create in your app:
```
Email: reviewer@puntleague.app
Password: ReviewDemo2024!
```

Then give them tokens via SQL:
```sql
-- Find the user ID first
SELECT id FROM auth.users WHERE email = 'reviewer@puntleague.app';

-- Give 50,000 tokens
UPDATE user_wallets
SET balance = 50000
WHERE user_id = 'USER_ID_FROM_ABOVE';
```

**Document for Apple:**
```
Demo Account Credentials:
Email: reviewer@puntleague.app
Password: ReviewDemo2024!

This account has 50,000 tokens pre-loaded for testing all features.
```

---

### 4. Prepare Screenshots (If not done)
**Current Status:** DevTools screenshots captured ✅

**Verify you have:**
- 5-8 PNG screenshots
- Resolution: 1290 x 2796 pixels (iPhone 6.7")
- Format: PNG preferred
- Showing key features:
  - Home screen with matches
  - Betting interface with odds
  - My Bets screen
  - Leagues/Leaderboard
  - Social/Chat features
  - News hub
  - Wallet/Achievements

**Where to upload:** App Store Connect → App Information → Screenshots

---

### 5. Build iOS App (15 mins)
**Prerequisites:** Items 1, 2, 3 must be complete

**Commands:**
```bash
# Install EAS CLI (if not installed)
npm install -g eas-cli

# Login to Expo
eas login

# Configure project (first time only)
eas build:configure

# Build for iOS
eas build --platform ios --profile production

# This will:
# - Bundle your app
# - Upload to Expo's build servers
# - Create IPA file for App Store
# - Takes ~15-20 minutes
```

**Output:** Download the `.ipa` file when complete

---

### 6. Submit to App Store (20 mins)
**Method 1: EAS Submit (Easiest)**
```bash
eas submit --platform ios --latest
```

**Method 2: Manual via Transporter**
1. Download Apple Transporter from Mac App Store
2. Open Transporter
3. Drag & drop your `.ipa` file
4. Upload to App Store Connect

**Then in App Store Connect:**
1. Go to your app
2. Click "+" to create version 1.0
3. Fill in metadata:
   - Description (from APP_STORE_DESCRIPTION.md)
   - Keywords: betting, sports, social, league, horse racing, football
   - Category: Entertainment
   - Age Rating: 17+ (Simulated Gambling)
4. Upload screenshots
5. Set pricing: Free (with In-App Purchases)
6. Submit for review

---

### 7. Google Play (Optional - Android)
**Cost:** $25 one-time fee
**Sign up:** https://play.google.com/console

**After signup:**
```bash
# Build Android
eas build --platform android --profile production

# Submit
eas submit --platform android --latest
```

---

## 📋 Quick Reference

### Support Email
Set up: support@puntleague.app (or your email)

### Age Rating
- Apple: 17+ (Simulated Gambling, Frequent/Intense)
- Google: PEGI 18 / ESRB 17+

### Categories
- Primary: Entertainment
- Secondary: Social Networking

### Keywords
betting, sports, social, league, horse racing, football, friends, tokens, virtual, game

### Privacy & Terms URLs
- Privacy: https://leecuffy.github.io/puntleague-legal/privacy.html
- Terms: https://leecuffy.github.io/puntleague-legal/terms.html

---

## ⏱️ Estimated Timeline

| Task | Time | Status |
|------|------|--------|
| iOS AdMob IDs | 5 mins | ⏳ TODO |
| EAS Configuration | 10 mins | ⏳ TODO |
| Test Account | 2 mins | ⏳ TODO |
| Screenshots | 0 mins | ✅ DONE |
| Build iOS App | 15 mins | ⏳ TODO |
| Submit to App Store | 20 mins | ⏳ TODO |
| **TOTAL** | **~50 mins** | |

Apple Review: 1-3 days typically

---

## 🚨 Common Issues

**Build fails?**
- Check your Apple Developer account is active ($99/year)
- Verify Team ID is correct
- Ensure bundle ID matches

**Rejected by Apple?**
Most common reasons:
- Missing demo account credentials
- Not explaining virtual tokens clearly
- Age rating wrong (must be 17+)
- Missing responsible gambling info

**How to fix:**
- Provide reviewer account in "Notes" section
- Emphasize "NO REAL MONEY" in description
- Link to self-exclusion features

---

## 📞 Need Help?

**Expo Documentation:**
- https://docs.expo.dev/build/introduction/
- https://docs.expo.dev/submit/introduction/

**Apple Resources:**
- App Store Connect: https://appstoreconnect.apple.com
- Developer Portal: https://developer.apple.com
- Review Guidelines: https://developer.apple.com/app-store/review/guidelines/

**Your Next Step:**
Choose what to tackle first:
1. Get iOS AdMob IDs (fastest)
2. Set up EAS config (most important)
3. Create test account (easiest)
