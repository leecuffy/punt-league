# App Store Screenshot Guide

Professional guide for capturing high-quality screenshots of Punt League for Play Store and App Store submissions.

## Prerequisites

- Android Emulator running (Pixel 5 recommended)
- Demo account set up with mock data
- App installed and running in emulator

---

## Screenshot Requirements

### Google Play Store

**Required:**
- Minimum 2 screenshots
- Maximum 8 screenshots
- Format: PNG or JPEG
- Minimum dimension: 320px
- Maximum dimension: 3840px
- **Recommended:** 1080 x 1920 (portrait) or 1920 x 1080 (landscape)

**Pixel 5 Output:** 1080 x 2340 ✅ (perfect!)

### Apple App Store

**Required:**
- Minimum 1 screenshot per device size
- Maximum 10 screenshots per device size
- Format: PNG or JPEG
- **iPhone 6.5" Display:** 1284 x 2778 or 1242 x 2688
- **iPhone 5.5" Display:** 1242 x 2208

---

## Preparation

### 1. Set Up Demo Account

Follow MOCK_DATA_SETUP.md to create account with:
- 5,000 tokens
- Rank #2 on leaderboard
- Multiple winning bets
- Active accumulator
- 5+ badges unlocked

### 2. Emulator Settings

1. **Remove Status Bar Time**
   - Extended controls > Settings
   - Set time to consistent value (e.g., 2:30 PM)

2. **Full Battery**
   - Extended controls > Battery
   - Set level to 100%
   - Set status to "Charging"

3. **Strong Signal**
   - Extended controls > Cellular
   - Set signal strength to full

4. **Clean Notifications**
   - Swipe down notification shade
   - Clear all notifications

### 3. App Preparation

1. **Log in to demo account**
2. **Dismiss any onboarding** modals
3. **Close any error messages**
4. **Wait for all data to load**
5. **Ensure animations complete** before capturing

---

## Screenshot Checklist (8 Screens)

### Screenshot 1: Home Screen (Hero Shot)

**Purpose:** First impression, showcase main features

**What to show:**
- Punt League header with logo
- User token balance (5,000)
- Featured banner carousel
- "Today's Racing" section with upcoming races
- "Today's Matches" section with fixtures
- Clean, organized layout

**How to capture:**
1. Navigate to Home tab
2. Scroll to top
3. Wait for races and matches to load
4. Ensure no loading spinners visible
5. Click camera icon 📸 in emulator

**Filename:** `01-home-dashboard.png`

---

### Screenshot 2: Racing Tab

**Purpose:** Show racing betting interface

**What to show:**
- List of upcoming races
- Race venue names
- Race times
- "View Runners" buttons
- Multiple race cards

**How to capture:**
1. Tap Racing tab
2. Ensure races are loaded
3. Show 3-4 visible race cards
4. Capture screenshot

**Filename:** `02-racing-upcoming.png`

---

### Screenshot 3: Race Details / Betslip

**Purpose:** Show betting interface with runners and odds

**What to show:**
- Race details at top
- List of runners with odds
- Runner names and numbers
- Odds displayed prominently
- "Place Bet" or selection state

**Alternative:** Show betslip with selection added
- Selected runner highlighted
- Stake input
- Potential return calculation
- "Place Bet" button

**How to capture:**
1. Tap "View Runners" on a race
2. Wait for runners to load
3. Optionally tap a runner to add to betslip
4. Capture screenshot

**Filename:** `03-racing-betslip.png`

---

### Screenshot 4: Soccer Matches

**Purpose:** Show soccer betting options

**What to show:**
- List of today's matches
- Team names and logos (if available)
- Match times
- Odds for multiple markets
- Clean match cards

**How to capture:**
1. Tap Soccer tab
2. Scroll to see multiple matches
3. Ensure odds are visible
4. Capture screenshot

**Filename:** `04-soccer-matches.png`

---

### Screenshot 5: Accumulator Bet

**Purpose:** Showcase multi-bet feature

**What to show:**
- Multiple selections in betslip
- Individual odds for each leg
- Combined total odds
- Stake amount
- Potential return (impressive number)
- "Place Accumulator" button

**How to capture:**
1. Go to My Bets tab
2. Find and tap existing accumulator
3. Or build new accumulator:
   - Add 3-4 selections from soccer/racing
   - Enter stake (e.g., 100 tokens)
4. Capture betslip screen

**Filename:** `05-accumulator-bet.png`

---

### Screenshot 6: My Bets History

**Purpose:** Show bet tracking and results

**What to show:**
- Mix of won and pending bets
- Bet details (stake, odds, return)
- Status indicators (Won, Pending, Lost)
- Recent timestamps
- Variety of bet types

**How to capture:**
1. Tap My Bets tab
2. Ensure bet history is populated
3. Show top of list with recent bets
4. Capture screenshot

**Filename:** `06-my-bets-history.png`

---

### Screenshot 7: Leagues & Leaderboard

**Purpose:** Show social competition feature

**What to show:**
- Leaderboard rankings (1-10)
- User stats:
  - Net profit
  - Win rate
  - Total bets
- Demo user in top 3
- Other players visible
- League name at top

**How to capture:**
1. Tap Leagues tab
2. Ensure global league selected
3. View leaderboard
4. Capture with demo user visible in top positions

**Filename:** `07-leagues-leaderboard.png`

---

### Screenshot 8: Profile & Badges

**Purpose:** Show achievements and gamification

**What to show:**
- User profile at top
- Token balance
- Statistics (bets, wins, etc.)
- Badge collection
- Multiple unlocked badges visible
- Premium status (if applicable)

**How to capture:**
1. Tap Profile tab
2. Scroll to show badges section
3. Ensure multiple badges are unlocked
4. Capture screenshot

**Filename:** `08-profile-badges.png`

---

## Bonus Screenshots (Optional)

### Screenshot 9: Wallet

**What to show:**
- Token balance prominently displayed
- Transaction history
- Daily rewards indicator
- Premium subscription status

**Filename:** `09-wallet-tokens.png`

---

### Screenshot 10: League Chat

**What to show:**
- Active chat conversation
- User messages
- Timestamps
- Chat input field
- League member engagement

**Filename:** `10-league-chat.png`

---

## Capture Methods

### Method 1: Emulator Built-in (Recommended)

**Pros:** Native resolution, exact device dimensions

1. Navigate to screen
2. Click 📸 camera icon in emulator sidebar
3. Find screenshots in:
   ```
   C:\Users\[YourName]\.android\avd\Punt_League_Pixel5.avd\screenshots\
   ```

### Method 2: Windows Snipping Tool

**Pros:** Immediate editing, easier to capture specific area

1. Press `Win + Shift + S`
2. Draw rectangle around emulator screen
3. Paste into image editor
4. Crop to exact dimensions

### Method 3: ADB Command

**Pros:** Scriptable, batch processing

```cmd
# Single screenshot
adb exec-out screencap -p > screenshot.png

# Batch script (create batch-screenshots.bat)
@echo off
echo Taking Punt League screenshots...
adb exec-out screencap -p > 01-home-dashboard.png
timeout /t 5
adb exec-out screencap -p > 02-racing-upcoming.png
timeout /t 5
REM Continue for all screenshots
echo Complete!
```

---

## Post-Processing

### Image Editing (Optional)

Use tools like:
- **Paint.NET** (free, Windows)
- **GIMP** (free, cross-platform)
- **Photoshop** (paid)
- **Figma** (free, web-based)

**Possible enhancements:**
1. Add device frame (mockup)
2. Add text overlays highlighting features
3. Create promotional graphics
4. Adjust brightness/contrast
5. Crop to exact store requirements

### Device Frames

Use Mockup generators:
- **MockUPhone:** https://mockuphone.com/
- **Previewed:** https://previewed.app/
- **Smartmockups:** https://smartmockups.com/

Upload screenshot, get realistic phone mockup.

---

## Screenshot Composition Tips

### General Best Practices

1. **Consistency**
   - Use same device orientation (portrait)
   - Similar time of day shown
   - Consistent UI state (light/dark mode)

2. **Clarity**
   - High contrast
   - Readable text
   - No blur or pixelation
   - Wait for loading to complete

3. **Content**
   - Show real, realistic data
   - Avoid placeholder text
   - Use impressive but believable numbers
   - Show variety (different races, teams, etc.)

4. **Story Flow**
   - Order screenshots logically
   - Show user journey from home to placing bet
   - End with rewards (leaderboard, badges)

### What to Avoid

- ❌ Loading spinners or skeleton screens
- ❌ Error messages or alerts
- ❌ Placeholder or Lorem Ipsum text
- ❌ Empty states ("No bets yet")
- ❌ Debug information or test data labels
- ❌ Unrealistic data (999,999 tokens)
- ❌ Blurry or pixelated images
- ❌ Notifications or interruptions

---

## Quality Checklist

Before submitting screenshots, verify:

- [ ] Correct dimensions (1080 x 2340 for Pixel 5)
- [ ] PNG or JPEG format
- [ ] File size under 5MB each
- [ ] No personal information visible
- [ ] No copyrighted content (team logos, etc.)
- [ ] Demo data looks realistic
- [ ] UI is fully loaded
- [ ] No loading indicators
- [ ] Consistent device frame across all
- [ ] Text is readable at thumbnail size
- [ ] Each screenshot shows unique feature
- [ ] Screenshots tell a cohesive story

---

## Store Listing Description Tips

### Google Play Store

**Short Description (80 chars max):**
"Social betting game! Compete in leagues, bet on sports, earn badges & rewards"

**Full Description:**

```
🏆 PUNT LEAGUE - Social Sports Betting Simulator

Join thousands of players in the ultimate social betting competition! Punt League combines the thrill of sports betting with friendly competition. No real money, just pure gaming fun.

🎯 KEY FEATURES

• Virtual Token System - Start with tokens, bet on sports, win big!
• Racing & Soccer Betting - Live odds on horse racing and football
• Accumulators - Build multi-leg bets for massive potential returns
• Private Leagues - Create leagues with friends and compete
• Global Leaderboard - Climb rankings and prove you're the best
• Badges & Achievements - Unlock rewards for your betting prowess
• Real-Time Chat - Discuss bets and strategies with league members
• Daily Rewards - Log in daily for free token bonuses

🏇 HORSE RACING
Bet on UK and Irish racing with live odds. Place win, each-way, forecast, and tricast bets on today's races.

⚽ FOOTBALL BETTING
Bet on football matches worldwide. Match winner, both teams to score, and more markets available.

📊 COMPETE & WIN
Join the global league or create private leagues with friends. Track your performance with detailed statistics and leaderboards.

🎮 100% FREE GAMING
No real money gambling. Play with virtual tokens in a safe, fun environment. Perfect for betting fans who want the excitement without the risk.

Download Punt League now and prove you're the ultimate sports betting champion!
```

### Screenshot Captions (Play Store allows text overlays)

1. "Place bets on live racing and football"
2. "Real odds, virtual tokens - zero risk"
3. "Build accumulators for massive wins"
4. "Track all your bets in one place"
5. "Compete with friends in private leagues"
6. "Unlock badges and achievements"
7. "Free tokens daily - keep playing!"

---

## Apple App Store Specifics

### Different Device Sizes

You may need screenshots for:
- iPhone 6.5" (1284 x 2778)
- iPhone 5.5" (1242 x 2208)

**Option 1:** Create custom emulator AVDs at these resolutions

**Option 2:** Use screenshot resizing tools
- **Screenshot Creator:** https://www.appstorescreenshot.com/
- **Mockup Generator:** Creates all required sizes

**Option 3:** Submit 6.5" only, Apple scales automatically

---

## Automated Screenshot Testing

For CI/CD pipelines or frequent updates:

### Using Fastlane Screenshots

```ruby
# Install Fastlane
gem install fastlane

# Configure screenshots in Screengrabfile
# Run automated screenshot capture
fastlane screengrab
```

### Using Expo Screenshot Tools

```bash
# Take screenshot via Expo CLI
expo screenshot

# Use with Detox for automated UI testing
detox test --take-screenshots all
```

---

## Final Submission

### Organization

Create folder structure:
```
app-store-assets/
├── android/
│   ├── phone/
│   │   ├── 01-home-dashboard.png
│   │   ├── 02-racing-upcoming.png
│   │   └── ...
│   └── tablet/ (if applicable)
└── ios/
    ├── 6.5-inch/
    └── 5.5-inch/
```

### Review Before Upload

1. View all screenshots in sequence
2. Check they tell a cohesive story
3. Verify no sensitive/test data visible
4. Confirm file names are descriptive
5. Test at thumbnail size (looks good small)

---

## Store Optimization

### A/B Testing Screenshots

After initial release:
1. Try different screenshot orders
2. Test with/without text overlays
3. Experiment with feature highlights
4. Monitor conversion rates

### Update Screenshots

Update when:
- Major UI redesign
- New features added
- Seasonal events
- Better demo data available
- Competitor comparison

---

## Ready for Submission!

With 8 high-quality screenshots showcasing:
1. Home dashboard
2. Racing betting
3. Betslip/odds
4. Soccer matches
5. Accumulators
6. Bet history
7. Leaderboards
8. Badges

You're ready to submit to both Google Play Store and Apple App Store!

---

## Additional Resources

- **Play Store Asset Requirements:** https://support.google.com/googleplay/android-developer/answer/9866151
- **App Store Screenshot Specs:** https://developer.apple.com/app-store/product-page/
- **Screenshot Best Practices:** https://developer.android.com/distribute/best-practices/launch/store-listing
