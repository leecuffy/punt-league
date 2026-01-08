# Quick Start: App Store Submission

The fastest path to getting Punt League on the App Store and Play Store.

## What's Already Done

✅ Native AdMob ads integrated
✅ iOS App Tracking Transparency implemented
✅ Privacy policy updated
✅ App configured for production
✅ All code ready for submission

## 5 Steps to Launch

### Step 1: Set Up AdMob (1 hour)

1. Go to https://admob.google.com
2. Create account
3. Add iOS app (bundle ID: `com.puntleague.app`)
4. Add Android app (package: `com.puntleague.app`)
5. Create 3 ad units per platform:
   - Banner
   - Interstitial
   - Rewarded Video
6. Copy all IDs

**Update app.json:**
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
  }
}
```

**Update lib/adService.ts** (lines 26-36):
Replace test IDs with your production IDs.

### Step 2: Create App Store Assets (1-2 days)

**Required:**
- App icon: 1024x1024px (iOS), 512x512px (Android)
- 5-8 screenshots per platform
- Feature graphic: 1024x500px (Android only)

**Quick Option:**
- Hire designer on Fiverr: $100-200
- Search "app store screenshots"
- Delivery: 1-3 days

**DIY Option:**
- Use device simulator to capture screens
- Design in Canva (free)
- See APP_STORE_ASSETS_GUIDE.md

**Screenshot Ideas:**
1. Home screen with live events
2. Betting interface with odds
3. League standings
4. Bet history with wins
5. Achievements/badges
6. Social features/chat
7. Daily rewards

### Step 3: Create Test Account (10 minutes)

Create account in your app:
```
Email: reviewer@puntleague.app
Password: ReviewTest2024!
```

Then:
- Verify age as 18+
- Add 10,000 tokens
- Join Global League
- Place a test bet

### Step 4: Build & Submit iOS (2-3 hours)

#### Build App:
```bash
eas build --platform ios --profile production
```

#### Submit to App Store Connect:

1. Go to https://appstoreconnect.apple.com
2. Create new app
   - Name: Punt League
   - Bundle ID: com.puntleague.app
   - Age Rating: 18+
3. Upload build
4. Add screenshots
5. Write description (see APP_STORE_SUBMISSION_GUIDE.md)
6. Fill in test account details
7. Set privacy declarations
8. Submit for review

**Review Time:** 1-3 days

### Step 5: Build & Submit Android (2-3 hours)

#### Build App:
```bash
eas build --platform android --profile production
```

#### Submit to Play Console:

1. Go to https://play.google.com/console
2. Create new app
   - Name: Punt League
   - Package: com.puntleague.app
3. Complete questionnaires:
   - App content
   - Data safety
   - Content rating (18+)
4. Upload build (AAB file)
5. Add screenshots
6. Add feature graphic
7. Write description
8. Submit for review

**Review Time:** 3-7 days

## Important Files

- **AdMob Setup:** ADMOB_SETUP_GUIDE.md
- **Submission Details:** APP_STORE_SUBMISSION_GUIDE.md
- **Asset Creation:** APP_STORE_ASSETS_GUIDE.md
- **Complete Overview:** APP_STORE_READY_SUMMARY.md

## Common Mistakes to Avoid

1. **Using Test Ad IDs in Production**
   - Must replace with real AdMob IDs
   - Test IDs only for development

2. **Forgetting Test Account**
   - Both stores require working test credentials
   - Pre-load with tokens

3. **Wrong Screenshot Sizes**
   - Each device needs specific resolutions
   - Check requirements carefully

4. **Missing Age Rating**
   - Must set to 18+ for simulated gambling
   - Include age verification proof

5. **Incomplete Privacy Policy**
   - Must list all data collection
   - Include advertising disclosures

## Checklist Before Submission

iOS:
- [ ] AdMob App ID updated in app.json
- [ ] Ad Unit IDs updated in adService.ts
- [ ] App icon created (1024x1024)
- [ ] Screenshots captured (minimum 3 per size)
- [ ] Test account created and working
- [ ] Privacy policy URL accessible
- [ ] Age rating set to 18+
- [ ] Build created with EAS
- [ ] All app information filled in App Store Connect

Android:
- [ ] AdMob App ID updated in app.json
- [ ] Ad Unit IDs updated in adService.ts
- [ ] App icon created (512x512)
- [ ] Feature graphic created (1024x500)
- [ ] Screenshots captured (minimum 2)
- [ ] Test account created and working
- [ ] Privacy policy URL accessible
- [ ] Content rating set to 18+
- [ ] Data safety form completed
- [ ] Build created with EAS
- [ ] All app information filled in Play Console

## After Approval

1. **Share Your Success:**
   - Post on social media
   - Share with friends and family
   - Submit to app listing sites

2. **Monitor Performance:**
   - Check AdMob dashboard daily
   - Respond to user reviews
   - Fix critical bugs quickly

3. **Iterate:**
   - Update based on feedback
   - Add requested features
   - Optimize ads based on revenue

## Need Help?

**Stuck on AdMob?**
- See ADMOB_SETUP_GUIDE.md
- https://support.google.com/admob

**Stuck on Submission?**
- See APP_STORE_SUBMISSION_GUIDE.md
- iOS: https://developer.apple.com/contact/
- Android: https://support.google.com/googleplay/android-developer

**Stuck on Assets?**
- See APP_STORE_ASSETS_GUIDE.md
- Consider hiring designer on Fiverr

## Timeline

**Fastest Path (with hired designer):**
- Day 1: AdMob setup + order assets
- Day 2-3: Wait for assets
- Day 4: Build and submit
- Day 5-11: Wait for review
- **Total: 1.5-2 weeks**

**DIY Path:**
- Week 1: AdMob setup + create assets
- Week 2: Build and submit
- Week 3: Review and launch
- **Total: 3 weeks**

## You're Almost There!

Everything is ready. Just follow these 5 steps and you'll have Punt League live on both app stores!

Good luck! 🚀
