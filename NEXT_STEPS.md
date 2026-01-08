# Next Steps - Quick Action Guide

Your app is now **code-ready** for App Store submission! Here's what you need to do next:

## Immediate Actions (Today)

### 1. Host Legal Documents (30 minutes)
Your Privacy Policy and Terms of Service need to be on public URLs.

**Quickest Option - GitHub Pages (Free):**
```bash
# 1. Create new GitHub repo
# 2. Upload PRIVACY_POLICY.md and TERMS_OF_SERVICE.md
# 3. Enable GitHub Pages in repo settings
# 4. Your URLs will be:
#    - https://yourusername.github.io/repo-name/PRIVACY_POLICY
#    - https://yourusername.github.io/repo-name/TERMS_OF_SERVICE
```

**After hosting, update app.json:**
```json
"ios": {
  "privacyManifests": {
    "NSPrivacyTrackingDomains": [],
    "NSPrivacyCollectedDataTypes": [],
    "NSPrivacyTracking": false
  }
}
```

Add to your app.json at root level:
```json
"privacy": "https://yourusername.github.io/repo-name/PRIVACY_POLICY",
"termsOfServiceUrl": "https://yourusername.github.io/repo-name/TERMS_OF_SERVICE"
```

### 2. Create Developer Accounts (1-2 hours)

**Apple Developer ($99/year):**
1. Go to https://developer.apple.com/programs/enroll/
2. Sign up with Apple ID
3. Pay $99 annual fee
4. Wait for approval (usually instant, max 24 hours)

**Google Play Console ($25 one-time):**
1. Go to https://play.google.com/console/signup
2. Pay $25 registration fee
3. Complete developer profile
4. Wait for verification (1-2 days)

## This Week

### 3. Create Screenshots (2-3 hours)

**Tools You Can Use:**
- Device Frames: https://mockuphone.com
- Template: https://www.figma.com/community (search "app store screenshots")
- Or hire on Fiverr ($20-50 for full set)

**Minimum Required:**
- 5 iPhone screenshots (1284 x 2778 px)
- 2 iPad screenshots (2048 x 2732 px)
- 2 Android screenshots (1080 x 1920 px)

**What to Screenshot:**
1. Home screen showing live events
2. Betting slip with odds
3. League leaderboard
4. Chat/social features
5. Profile with achievements

### 4. Create App Store Listings (1 hour)

**Copy Ready to Use:**
All content is in `APP_STORE_DESCRIPTION.md` - just copy and paste!

### 5. Set Up EAS Build (30 minutes)

```bash
# Install EAS CLI
npm install -g eas-cli

# Login to Expo
eas login

# Link your project
eas build:configure

# Update eas.json with your details
```

## Next Week

### 6. Create Test Builds

```bash
# iOS development build
eas build --profile development --platform ios

# Android development build
eas build --profile development --platform android

# Test on real devices
```

### 7. Create In-App Purchase Products

**iOS (in App Store Connect):**
- Product ID: `com.puntleague.app.premium.monthly`
- Price: £5.99/month

**Android (in Play Console):**
- Product ID: `premium_monthly`
- Price: £5.99/month

### 8. Submit Production Builds

```bash
# Build for production
eas build --profile production --platform ios
eas build --profile production --platform android

# Submit
eas submit --platform ios
eas submit --platform android
```

## Week 3

### 9. App Review

Apps typically get reviewed within:
- iOS: 1-3 days
- Android: 1-3 days

**Be Ready to Respond:**
- Check email daily for review updates
- Have test accounts ready
- Be prepared to answer questions

### 10. Launch!

Once approved:
- Apps go live automatically (or you can choose manual release)
- Share with friends and family
- Post on social media
- Monitor reviews and analytics

## Cost Summary

| Item | Cost | When |
|------|------|------|
| Apple Developer | $99/year | Now |
| Google Play | $25 once | Now |
| Screenshots (optional) | $20-50 | This week |
| **Total** | **$144-174** | **One-time + yearly** |

App is free to build and deploy with EAS free tier!

## Test Account for Reviewers

Already created for you:
```
Email: reviewer@test.com
Password: ReviewTest123!
```

Make sure to create this account in your production app when it's live.

## Quick Reference Links

- **Apple Developer:** https://developer.apple.com
- **Google Play Console:** https://play.google.com/console
- **Expo Documentation:** https://docs.expo.dev
- **EAS Build Docs:** https://docs.expo.dev/build/introduction/
- **Screenshots Tool:** https://mockuphone.com

## Need Help?

- **Expo Discord:** https://chat.expo.dev
- **Expo Forums:** https://forums.expo.dev
- **This Project Docs:** See APP_STORE_CHECKLIST.md and DEPLOYMENT_GUIDE.md

## Timeline

| Week | Tasks | Hours |
|------|-------|-------|
| **Week 1** | Accounts + Legal + Screenshots | 8-10 |
| **Week 2** | Builds + Testing + Store Setup | 10-15 |
| **Week 3** | Submit + Review + Launch | 2-5 |
| **Total** | | **20-30 hours** |

## Progress Tracker

Copy this to track your progress:

```
[ ] Host Privacy Policy and Terms
[ ] Update app.json with URLs
[ ] Apple Developer Account active
[ ] Google Play Developer Account active
[ ] Created 5 iPhone screenshots
[ ] Created 2 iPad screenshots
[ ] Created 2 Android screenshots
[ ] EAS CLI installed and configured
[ ] Created iOS development build
[ ] Created Android development build
[ ] Tested on real devices
[ ] Created iOS in-app purchase
[ ] Created Android in-app purchase
[ ] App Store listing completed
[ ] Play Store listing completed
[ ] Submitted iOS build
[ ] Submitted Android build
[ ] iOS approved and live
[ ] Android approved and live
[ ] Launched! 🎉
```

## The Fastest Path to Launch

If you want to launch as quickly as possible:

1. **Day 1 (Today):**
   - Sign up for Apple + Google accounts
   - Host legal docs on GitHub
   - Update app.json

2. **Day 2-3:**
   - Create screenshots
   - Set up EAS
   - Create test builds

3. **Day 4-5:**
   - Test thoroughly
   - Set up IAP products
   - Create production builds

4. **Day 6:**
   - Complete store listings
   - Submit for review

5. **Day 7-10:**
   - Wait for review
   - Launch!

**You can be live in 10 days with focused effort!**

---

## You're Ready!

Everything is configured and ready. The code is production-ready. All documentation is complete. Now it's just about following these steps to get your app live.

**Good luck with your launch!** 🚀
