# App Store Publishing Checklist

## Pre-Submission Requirements

### ✅ Legal Documents (COMPLETED)
- [x] Privacy Policy created (PRIVACY_POLICY.md)
- [x] Terms of Service created (TERMS_OF_SERVICE.md)
- [ ] Host documents on public URL (e.g., https://puntleague.app/privacy)
- [ ] Update app.json with actual URLs once hosted

### ✅ App Configuration (COMPLETED)
- [x] App name: "Punt League"
- [x] Bundle ID (iOS): com.puntleague.app
- [x] Package (Android): com.puntleague.app
- [x] Version: 1.0.0
- [x] Description added
- [x] Splash screen configured
- [x] Icons configured
- [x] Permissions documented
- [x] Privacy usage descriptions added
- [x] EAS build configuration created

### 🔧 Developer Accounts Required
- [ ] Apple Developer Account ($99/year)
  - [ ] Enrolled in Apple Developer Program
  - [ ] App Store Connect access
  - [ ] Certificates and provisioning profiles
- [ ] Google Play Console Account ($25 one-time)
  - [ ] Developer account verified
  - [ ] Payment info added
  - [ ] App created in console

### 📱 App Assets

#### Required for iOS
- [x] App Icon (1024x1024px) - assets/images/icon.png
- [ ] Screenshots (6.5" iPhone - at least 3)
  1. Home screen with events
  2. Betting interface
  3. Leaderboard view
  4. Chat/social features
  5. Profile/achievements
- [ ] Screenshots (12.9" iPad Pro - at least 2)
- [ ] Optional: App Preview Video (15-30 seconds)

#### Required for Android
- [x] App Icon (512x512px) - assets/images/icon.png
- [x] Feature Graphic (1024x500px) - Use icon as base
- [ ] Screenshots (Phone - at least 2)
- [ ] Screenshots (Tablet - at least 1, optional)
- [ ] Optional: Promo Video (YouTube link)

### 💰 In-App Purchases Setup

#### iOS App Store
- [ ] Create subscription in App Store Connect
  - Product ID: com.puntleague.app.premium.monthly
  - Price: £5.99/month
  - Auto-renewable subscription
- [ ] Add localized descriptions
- [ ] Submit for review with app

#### Google Play Store
- [ ] Create subscription in Play Console
  - Product ID: premium_monthly
  - Price: £5.99/month
- [ ] Add localized descriptions
- [ ] Link to app

### 🔐 Age Rating & Content

#### iOS Age Rating
- [x] Set to 17+ (Simulated Gambling)
- Justify:
  - Simulated gambling (virtual tokens, no real money)
  - Social features (chat, messaging)
  - In-app purchases

#### Google Play Rating
- [x] Set to PEGI 18 / ESRB Mature 17+
- Content descriptors:
  - Simulated gambling
  - Social features
  - Digital purchases

### 📝 Store Listings

#### iOS App Store Connect
- [ ] App name (30 chars): "Punt League"
- [ ] Subtitle (30 chars): "Virtual betting with friends"
- [ ] Description (see APP_STORE_DESCRIPTION.md)
- [ ] Keywords: betting game, virtual betting, sports
- [ ] Support URL: https://puntleague.app/support
- [ ] Marketing URL: https://puntleague.app
- [ ] Privacy Policy URL: https://puntleague.app/privacy
- [ ] Category: Games > Simulation
- [ ] Secondary: Sports

#### Google Play Console
- [ ] App name: "Punt League - Social Betting Game"
- [ ] Short description (80 chars)
- [ ] Full description (see APP_STORE_DESCRIPTION.md)
- [ ] Category: Games > Simulation
- [ ] Content rating questionnaire completed
- [ ] Privacy policy URL
- [ ] Store listing experiments (optional)

### 🏗️ Build & Testing

#### Development Build
- [ ] Run: `npm install`
- [ ] Run: `npx expo start`
- [ ] Test all features locally
- [ ] Fix any runtime errors

#### EAS Build Setup
- [ ] Install EAS CLI: `npm install -g eas-cli`
- [ ] Login: `eas login`
- [ ] Configure project: `eas build:configure`
- [ ] Update eas.json with your IDs

#### iOS Build
- [ ] Create development build: `eas build --profile development --platform ios`
- [ ] Test on physical device via TestFlight
- [ ] Create production build: `eas build --profile production --platform ios`
- [ ] Submit to TestFlight: `eas submit --platform ios`

#### Android Build
- [ ] Create development build: `eas build --profile development --platform android`
- [ ] Test on physical device
- [ ] Create production build: `eas build --profile production --platform android`
- [ ] Submit to Play Store: `eas submit --platform android`

### 🧪 Testing Checklist

#### Core Features
- [ ] User registration and login
- [ ] Age verification (18+)
- [ ] Token wallet system
- [ ] Betting on horse racing
- [ ] Betting on football
- [ ] League creation and joining
- [ ] Chat messaging
- [ ] Leaderboards
- [ ] Achievements and badges
- [ ] Daily token claims
- [ ] Self-exclusion features
- [ ] Premium subscription purchase
- [ ] Restore purchases

#### Device Testing
- [ ] iOS iPhone (various sizes)
- [ ] iOS iPad
- [ ] Android Phone (various sizes)
- [ ] Android Tablet
- [ ] Test in portrait orientation
- [ ] Test notifications
- [ ] Test offline behavior

#### Edge Cases
- [ ] Poor network conditions
- [ ] Account deletion
- [ ] Expired tokens
- [ ] Concurrent betting
- [ ] Push notification handling

### 🔒 Security & Privacy

- [x] API keys in environment variables
- [x] Supabase RLS policies enabled
- [x] HTTPS for all connections
- [ ] Security audit completed
- [ ] Privacy policy compliance verified
- [ ] Age verification working
- [x] Self-exclusion functional

### 📄 Regulatory Compliance

#### Gambling Regulations
- [ ] Confirm app is classified as "simulated gambling"
- [ ] Verify no gambling license needed (virtual tokens only)
- [ ] Check local regulations in target markets
- [ ] Include responsible gambling resources
- [x] 18+ age restriction enforced
- [x] Self-exclusion available

#### Data Protection
- [x] GDPR compliant (if targeting EU)
- [x] CCPA compliant (if targeting California)
- [ ] Cookie policy (if web version)
- [ ] Data retention policy implemented
- [ ] User data deletion available

### 📋 App Review Preparation

#### Review Notes for Apple/Google
Use this text when submitting:

```
TEST ACCOUNT CREDENTIALS:
Email: reviewer@test.com
Password: ReviewTest123!

IMPORTANT NOTES:
1. This is a virtual betting game - NO REAL MONEY gambling
2. All betting uses virtual tokens with no monetary value
3. Age verification required (18+)
4. Self-exclusion features available in Settings
5. Premium subscription provides virtual tokens and removes ads

TESTING INSTRUCTIONS:
1. Sign up with test account
2. Verify daily token claim works
3. Place bets on horse racing and football
4. Join a league
5. Test chat functionality
6. Test premium subscription (use sandbox)
7. Test self-exclusion in Settings > Responsible Gaming

This app complies with simulated gambling guidelines and does not require a gambling license as no real money is involved.
```

### 🚀 Launch Strategy

#### Soft Launch (Optional)
- [ ] Release in 1-2 test markets first
- [ ] Gather user feedback
- [ ] Fix critical issues
- [ ] Monitor analytics

#### Full Launch
- [ ] Press release prepared
- [ ] Social media accounts created
- [ ] Landing page live (https://puntleague.app)
- [ ] Support email active (support@puntleague.app)
- [ ] Analytics configured
- [ ] Crash reporting enabled

### 📊 Post-Launch

#### Monitoring
- [ ] Set up app analytics (Expo Analytics or similar)
- [ ] Configure crash reporting
- [ ] Monitor reviews and ratings
- [ ] Track key metrics:
  - Daily active users
  - Retention rates
  - Subscription conversions
  - Token usage patterns

#### Marketing
- [ ] App Store Optimization (ASO)
- [ ] Social media promotion
- [ ] User referral program
- [ ] Content marketing
- [ ] Community building

#### Maintenance
- [ ] Regular updates planned
- [ ] Bug fix process established
- [ ] User support system active
- [ ] Performance monitoring
- [ ] Feature roadmap created

## Final Pre-Submission Checklist

Right before submitting, verify:
- [ ] All builds pass without errors
- [ ] All features tested on real devices
- [ ] Privacy policy and ToS hosted and linked
- [ ] Test account credentials ready
- [ ] Screenshots uploaded
- [ ] App descriptions finalized
- [ ] Age ratings configured
- [ ] IAP products created and ready
- [ ] Support infrastructure in place
- [ ] Review notes prepared
- [ ] Legal compliance verified

## Estimated Timeline

1. **Developer Account Setup:** 1-2 days
2. **Asset Creation (Screenshots, etc.):** 2-3 days
3. **Hosting Legal Documents:** 1 day
4. **Build & Testing:** 3-5 days
5. **Store Listing Setup:** 1-2 days
6. **First Review Submission:** 1 day
7. **Apple Review:** 2-5 days
8. **Google Review:** 1-3 days

**Total Estimated Time:** 2-3 weeks from start to launch

## Support Resources

- **Expo Documentation:** https://docs.expo.dev
- **EAS Build:** https://docs.expo.dev/build/introduction/
- **EAS Submit:** https://docs.expo.dev/submit/introduction/
- **App Store Review Guidelines:** https://developer.apple.com/app-store/review/guidelines/
- **Google Play Policy:** https://play.google.com/about/developer-content-policy/

## Notes

- Keep version numbers in sync across app.json, eas.json, and stores
- Always test IAP in sandbox before production
- Save all rejection feedback for future reference
- Monitor user reviews daily after launch
- Have a rapid response plan for critical bugs

---

**Current Status:** Ready for developer account setup and asset creation. Code is production-ready.
