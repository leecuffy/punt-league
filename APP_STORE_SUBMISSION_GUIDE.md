# App Store Submission Guide - Punt League

Complete guide for submitting Punt League to Apple App Store and Google Play Store.

## Pre-Submission Checklist

### Required Items

- [ ] EAS configured and builds working
- [ ] App icons (all sizes) - see SCREENSHOT_GUIDE.md
- [ ] Screenshots for all device sizes
- [ ] Privacy policy and terms hosted online
- [ ] AdMob account set up with production ad units
- [ ] Test account credentials for reviewers
- [ ] App Store Connect account (iOS) or Google Play Console account (Android)
- [ ] Apple Developer Program membership ($99/year)
- [ ] Google Play Developer account ($25 one-time)

### Legal Requirements

- [ ] Privacy policy URL configured in app.json
- [ ] Terms of service URL configured in app.json
- [ ] Age rating questionnaire completed (18+ rating required)
- [ ] Advertising disclosures in privacy policy
- [ ] Responsible gambling warnings in app

## Part 1: Apple App Store Submission

### Step 1: Prepare App Store Connect

1. Go to https://appstoreconnect.apple.com
2. Click "My Apps" > "+" > "New App"
3. Fill in app information:
   - Platform: iOS
   - Name: Punt League
   - Primary Language: English (U.S.)
   - Bundle ID: com.puntleague.app
   - SKU: puntleague-001

### Step 2: Complete App Information

#### App Information Tab:

- **Subtitle:** "Social Betting Game"
- **Primary Category:** Games > Simulation
- **Secondary Category:** Games > Sports
- **Content Rights:** Check if app contains third-party content
- **Age Rating:** 18+ (Simulated Gambling)

#### Pricing and Availability:

- **Price:** Free
- **Availability:** All territories (or select specific countries)
- **App Distribution:** App Store (Public)

### Step 3: Prepare App Privacy

Go to App Privacy section and declare:

**Data Types Collected:**
1. **Contact Info:**
   - Email Address (linked to user, used for app functionality)

2. **Identifiers:**
   - User ID (linked to user, used for app functionality)
   - Device ID (linked to user, used for analytics)
   - Advertising Data (linked to user, used for third-party advertising)

3. **Usage Data:**
   - Product Interaction (linked to user, used for analytics and advertising)
   - Advertising Data (linked to user, used for third-party advertising)

**Tracking:**
- Answer "Yes" to "Does this app use data for tracking purposes?"
- Specify it's used for advertising

### Step 4: Create Build with EAS

```bash
# Update app.json with production AdMob IDs

# Create production build
eas build --platform ios --profile production

# After build completes, download and test
eas build:submit --platform ios
```

### Step 5: Upload Screenshots

Required screenshot sizes:
- **6.7" Display (iPhone 15 Pro Max):** 3 required
- **6.5" Display (iPhone 11 Pro Max):** 3 required
- **5.5" Display (iPhone 8 Plus):** Optional but recommended
- **12.9" iPad Pro:** 2 required (if supporting iPad)

See SCREENSHOT_GUIDE.md for content requirements.

### Step 6: Write App Store Description

**App Name:** Punt League

**Subtitle:** Social Betting with Virtual Tokens

**Description:**
```
Welcome to Punt League - the ultimate social betting experience using virtual tokens!

WHAT IS PUNT LEAGUE?
Punt League is a free-to-play social betting game where you compete with friends using virtual tokens. No real money, no risk - just pure betting fun!

KEY FEATURES:
• Bet on live horse racing from UK & Irish tracks
• Football betting with real-time odds
• Create or join private leagues with friends
• Climb the leaderboards
• Daily token rewards and achievements
• Real-time chat with league members
• Track your betting performance with detailed stats

RESPONSIBLE GAMING:
• Strictly 18+ only
• Virtual tokens only - no real money
• Self-exclusion options available
• Educational resources on responsible gambling

FREE TO PLAY:
• Free daily token allowance
• Watch ads to earn extra tokens
• Optional premium subscription for ad-free experience

SOCIAL FEATURES:
• Create private leagues with friends and family
• Global leaderboards
• Share your winning bets
• Real-time league chat
• Earn badges and achievements

Join thousands of players already enjoying Punt League. Download now and start your betting journey!

Note: Punt League is a simulated betting game using virtual tokens. No real money gambling occurs in this app.

Must be 18+ to play. Please gamble responsibly.
```

**Keywords:** (100 character limit)
```
betting,virtual,tokens,horse racing,football,social,league,compete,friends,simulation
```

**Support URL:** https://puntleague.app/support
**Marketing URL:** https://puntleague.app
**Privacy Policy URL:** https://leecuffy.github.io/puntleague-legal/privacy.html

### Step 7: App Review Information

**Contact Information:**
- First Name: [Your First Name]
- Last Name: [Your Last Name]
- Phone: [Your Phone]
- Email: [Your Email]

**Demo Account (REQUIRED):**
```
Username: reviewer@puntleague.app
Password: ReviewTest2024!
```

**Notes for Reviewer:**
```
Thank you for reviewing Punt League!

IMPORTANT NOTES:
1. This is a virtual betting simulation - NO real money is involved
2. All bets use virtual tokens, not real currency
3. Users must be 18+ and verify their age in settings
4. Ads are shown to free users; premium subscribers get ad-free experience

TEST ACCOUNT:
Username: reviewer@puntleague.app
Password: ReviewTest2024!

The test account has:
- 10,000 tokens pre-loaded
- Access to all features
- Already verified as 18+

HOW TO TEST:
1. Log in with the test account
2. Navigate to "Racing" or "Soccer" tab
3. Select an event and odds to place a virtual bet
4. Join the "Global League" to see social features
5. Visit "Earn" tab to see rewarded video ads
6. Check "My Bets" to see betting history

ADVERTISING:
- Banner ads appear on main screens for free users
- Users can watch rewarded videos to earn tokens
- Premium subscription removes all ads

The app requests tracking permission for personalized ads per iOS guidelines.

Please contact us if you need any clarification during review.
```

### Step 8: Submit for Review

1. Review all information is correct
2. Click "Add for Review"
3. Click "Submit for Review"
4. Wait for Apple's review (typically 1-3 days)

### Step 9: Handle Review Feedback

If rejected, common reasons and solutions:

**Gambling Content:**
- Emphasize "virtual tokens only, no real money"
- Highlight 18+ restriction and age verification
- Show responsible gambling features

**Privacy Issues:**
- Ensure privacy policy is complete and accessible
- Verify App Tracking Transparency implementation
- Check all data collection is properly declared

**Advertising Issues:**
- Confirm ads are properly implemented
- Test that premium subscription removes ads
- Verify no deceptive ad practices

## Part 2: Google Play Store Submission

### Step 1: Create App in Play Console

1. Go to https://play.google.com/console
2. Click "Create app"
3. Fill in details:
   - App name: Punt League
   - Default language: English (United States)
   - App or game: Game
   - Free or paid: Free
4. Accept Developer Program Policies
5. Accept US export laws
6. Click "Create app"

### Step 2: Set Up App Content

#### App Access:

- Select "All functionality is available without special access"
- Provide test credentials:
  ```
  Username: reviewer@puntleague.app
  Password: ReviewTest2024!
  ```

#### Ads:

- Select "Yes, my app contains ads"

#### Content Rating:

Complete the questionnaire:
- Select "Simulated Gambling"
- Age restriction: 18+
- Select "Users can purchase digital goods"

#### Target Audience:

- Target age: 18 and over
- Appeal to children: No

#### News App:

- Select "No"

#### COVID-19 Contact Tracing:

- Select "No"

#### Data Safety:

Declare data collection:

**Location:**
- None collected

**Personal Info:**
- Email address (required, stored encrypted)
- User IDs (required, stored encrypted)

**Financial Info:**
- None (only virtual tokens)

**Health and Fitness:**
- None

**Messages:**
- In-app messages (optional feature)

**Photos and Videos:**
- None

**Audio Files:**
- None

**Files and Docs:**
- None

**Calendar:**
- None

**Contacts:**
- None

**App Activity:**
- In-app interactions (required for analytics)

**App Info and Performance:**
- Crash logs (required for debugging)
- Diagnostics (required for debugging)

**Device or Other IDs:**
- Advertising ID (required for ads)
- Device ID (required for analytics)

**Data Usage:**
- App functionality
- Analytics
- Advertising
- Account management

**Data Sharing:**
- Shared with advertising partners: Yes
- Shared with analytics partners: Yes

### Step 3: Store Listing

**App Name:** Punt League

**Short Description:** (80 characters)
```
Social betting game with virtual tokens. Compete with friends!
```

**Full Description:** (4000 characters)
```
Welcome to Punt League - the ultimate social betting experience using virtual tokens!

🎮 WHAT IS PUNT LEAGUE?
Punt League is a free-to-play social betting game where you compete with friends using virtual tokens. No real money, no risk - just pure betting fun!

⭐ KEY FEATURES:
• Bet on live horse racing from UK & Irish tracks
• Football betting with real-time odds
• Create or join private leagues with friends
• Climb the leaderboards
• Daily token rewards and achievements
• Real-time chat with league members
• Track your betting performance with detailed stats

🎯 HOW IT WORKS:
1. Get free daily tokens
2. Place bets on horse racing or football
3. Compete in leagues with friends
4. Win tokens and climb the leaderboard
5. Earn badges for achievements

🏆 SOCIAL FEATURES:
• Create private leagues with friends and family
• Global leaderboards to compete worldwide
• Share your winning bets on social media
• Real-time league chat
• See what others are betting on
• Earn exclusive badges

💰 FREE TO PLAY:
• Free daily token allowance for all users
• Watch short ads to earn extra tokens
• Optional premium subscription for ad-free experience
• Never any pressure to spend real money

🎓 LEARN AS YOU PLAY:
• Understand betting odds and markets
• Practice betting strategies risk-free
• Educational content on responsible gambling
• No financial risk while you learn

🛡️ RESPONSIBLE GAMING:
• Strictly 18+ only - age verification required
• Virtual tokens only - NO real money gambling
• Self-exclusion options available
• Daily loss limits can be set
• Educational resources and support links
• Compliance with responsible gambling guidelines

📱 PREMIUM FEATURES:
Upgrade to Punt League Premium for:
• Ad-free experience
• Exclusive badges
• Priority support
• Special in-app perks

🌍 COMMUNITY:
Join thousands of players already enjoying Punt League:
• Daily active leagues
• Regular competitions
• Growing community of betting enthusiasts
• Social betting experience like no other

⚠️ IMPORTANT NOTES:
• This is a virtual simulation using tokens only
• No real money gambling occurs in this app
• Must be 18 years or older to use
• Free to download and play
• In-app purchases available

Download Punt League now and start your social betting journey today!

📧 SUPPORT:
Need help? Contact us:
support@puntleague.app

🔒 PRIVACY:
Your privacy matters. Read our privacy policy at:
https://leecuffy.github.io/puntleague-legal/privacy.html

Must be 18+ to play. Please gamble responsibly.
```

**Screenshots:**
- Phone: At least 2 (up to 8)
- 7-inch tablet: At least 1 (if supporting tablets)
- 10-inch tablet: At least 1 (if supporting tablets)

**Feature Graphic:** Required (1024 x 500)

**App Icon:** 512 x 512 PNG

**Contact Details:**
- Email: support@puntleague.app
- Phone: Optional
- Website: https://puntleague.app

**Privacy Policy:** https://leecuffy.github.io/puntleague-legal/privacy.html

### Step 4: Create Android Build

```bash
# Update app.json with production AdMob IDs

# Create production build
eas build --platform android --profile production

# Download the AAB file
# Upload to Play Console
```

### Step 5: Release Management

#### Production Track:

1. Click "Production" in left menu
2. Click "Create new release"
3. Upload your AAB file
4. Add release notes:
   ```
   Initial release of Punt League!

   Features:
   - Virtual token betting on horse racing and football
   - Create and join leagues with friends
   - Daily token rewards
   - Real-time leaderboards and chat
   - Achievements and badges

   This is a simulated betting game - no real money involved!

   Must be 18+ to play.
   ```
5. Set rollout percentage (start with 10%, gradually increase)
6. Click "Review release"
7. Click "Start rollout to production"

### Step 6: Wait for Review

- Google typically reviews within 3-7 days
- You can track status in Play Console
- Check email for any review questions

## Post-Submission

### After Approval:

1. **Update App URLs:** Add real App Store/Play Store URLs to app.json
2. **Monitor Reviews:** Respond to user reviews promptly
3. **Track Analytics:** Monitor downloads and user engagement
4. **AdMob Performance:** Check ad revenue in AdMob dashboard
5. **Crash Reports:** Fix any crashes reported
6. **User Feedback:** Address common complaints or feature requests

### Marketing:

- Share on social media
- Create landing page at puntleague.app
- Reach out to betting/gaming communities
- Consider influencer partnerships
- Run social media ads if budget allows

### Updates:

Plan regular updates:
- Bug fixes
- New features
- Performance improvements
- Keep both stores in sync with version numbers

## Troubleshooting

### iOS Rejection - Gambling

**Issue:** "App contains real-money gambling"
**Solution:** Emphasize in review notes that it's virtual-only, include screenshots showing "tokens" not "money"

### Android Rejection - Age Rating

**Issue:** "Inappropriate for declared age rating"
**Solution:** Ensure 18+ is selected, add age gate in app

### Both Stores - Privacy

**Issue:** "Privacy policy incomplete"
**Solution:** Ensure all data collection is listed, especially advertising data

### Both Stores - Test Account

**Issue:** "Cannot test app functionality"
**Solution:** Verify test account works, pre-load with tokens, provide clear instructions

## Support

If you encounter issues:
- iOS: https://developer.apple.com/contact/
- Android: https://support.google.com/googleplay/android-developer

## Timeline

Expected timeline from start to launch:
- Preparation: 1-2 weeks
- iOS Review: 1-3 days
- Android Review: 3-7 days
- Total: 2-3 weeks

Good luck with your submission!
