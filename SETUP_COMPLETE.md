# Setup Complete: Punt League Testing Environment

## What Was Done

Your Punt League app is now fully configured for comprehensive testing on Windows with physical device or emulator support. All necessary documentation, scripts, and configurations have been created.

---

## Created Files

### 1. **QUICK_START_TESTING.md**
**Your main starting point!** Step-by-step guide to get testing in 2 hours.

Covers:
- Three testing paths (Web, Emulator, Custom Build)
- Complete setup walkthrough
- Time estimates for each step
- Quick troubleshooting
- Command reference

**Start here first! →** [QUICK_START_TESTING.md]

---

### 2. **TESTING_GUIDE.md**
Comprehensive testing documentation for all platforms.

Covers:
- Web preview setup
- Android Emulator installation
- Physical device connection
- Custom development builds
- Feature testing checklist
- Troubleshooting guide

---

### 3. **WINDOWS_ANDROID_SETUP.md**
Detailed Android Studio and Emulator setup for Windows.

Covers:
- Android Studio installation
- SDK configuration
- Hardware acceleration (HAXM)
- Virtual device creation
- Performance optimization
- ADB commands
- Screenshot capture

---

### 4. **MOCK_DATA_SETUP.md**
SQL scripts to populate demo account with realistic data.

Includes:
- User profile setup (5,000 tokens)
- Premium subscription
- Leaderboard position (#2 rank)
- Winning bet history
- Accumulator bets
- Badge achievements
- Transaction history
- All-in-one quick setup script

---

### 5. **SCREENSHOT_GUIDE.md**
Professional guide for App Store screenshot capture.

Covers:
- Store requirements (Play Store & App Store)
- 8 essential screenshots
- Composition best practices
- Capture methods
- Post-processing tips
- Device mockups
- Quality checklist

---

### 6. **config/demoMode.ts**
Demo mode configuration for testing without native modules.

Features:
- Platform detection
- Feature flags
- Demo credentials
- Testing helpers
- Mock data toggle

---

## Why Expo Go Doesn't Work

Your app includes:
- `react-native-iap` - In-app purchases
- `expo-facebook` - Facebook authentication
- `expo-camera` - QR code scanning (not currently used)

These require **custom native modules** not included in standard Expo Go.

**Solutions:**
1. **Web Preview** - Works for 90% of features (except native modules)
2. **Android Emulator** - Best for testing and screenshots
3. **Custom Dev Build** - Required only for Facebook/Camera/IAP

---

## Three Ways to Test (In Order of Speed)

### Option 1: Web Preview (30 seconds) ⚡

```bash
cd /path/to/punt-league
npm run dev
# Press 'w' when prompted
```

**What works:**
- ✅ Authentication (email/password)
- ✅ Racing betting
- ✅ Soccer betting
- ✅ Wallet and tokens
- ✅ Leagues and leaderboards
- ✅ Chat
- ✅ Badges
- ✅ All UI and navigation

**What doesn't work:**
- ❌ Facebook login
- ❌ Camera/QR scanning
- ❌ In-app purchases

**Best for:** Quick functionality testing right now

---

### Option 2: Android Emulator (1-2 hours) ⭐ RECOMMENDED

**Setup:**
1. Install Android Studio (30 min)
2. Create Pixel 5 emulator (15 min)
3. Start emulator and run app (5 min)

```bash
npm run dev
# Press 'a' when emulator is running
```

**What works:**
- ✅ Everything from web preview
- ✅ Native Android performance
- ✅ Professional screenshots
- ✅ Realistic touch interactions

**What doesn't work:**
- ❌ Facebook/Camera/IAP (needs custom build)

**Best for:** Complete testing and App Store screenshots

**Full guide:** [WINDOWS_ANDROID_SETUP.md]

---

### Option 3: Custom Development Build (2-3 hours)

**Setup:**
```bash
npm install -g eas-cli
eas login
eas build:configure
eas build --profile development --platform android
```

**What works:**
- ✅ Absolutely everything
- ✅ All native features
- ✅ Facebook authentication
- ✅ Camera/QR scanning
- ✅ In-app purchases

**Best for:** Testing native-only features

**Full guide:** [TESTING_GUIDE.md > Option 4]

---

## Recommended Path for You

Since you need to:
1. Test all functions work correctly
2. Create App Store screenshots
3. Use Windows with physical device option

**We recommend:**

### Phase 1: Immediate Testing (30 min)
→ Use **Web Preview** to verify core features work
→ Test betting, wallet, leagues, navigation

### Phase 2: Complete Testing (2 hours)
→ Set up **Android Emulator** following WINDOWS_ANDROID_SETUP.md
→ Run comprehensive feature tests
→ Create demo account with MOCK_DATA_SETUP.md

### Phase 3: Screenshots (20 min)
→ Take 8 professional screenshots with SCREENSHOT_GUIDE.md
→ Capture on emulator for perfect quality

### Phase 4: Optional Native Features
→ Only if you need Facebook/Camera/IAP
→ Build custom development client
→ Test on physical device or emulator

---

## Your Next Steps

### 1. Start Right Now (5 minutes)

```bash
cd /path/to/punt-league
npm install
npm run dev
```

Wait for Metro bundler to start, then press `w` for web preview.

**Test:**
- Sign up with test email
- Browse racing and soccer tabs
- Try placing a bet
- Check wallet and profile

**Expected result:** Everything works except Facebook/Camera/IAP

---

### 2. Set Up Android Emulator (1 hour)

Follow: [WINDOWS_ANDROID_SETUP.md]

**Steps:**
1. Download Android Studio
2. Install with default settings
3. Open SDK Manager
4. Download Android 14 system image
5. Create Pixel 5 virtual device
6. Launch emulator
7. Run: `npm run dev` → press `a`

**Expected result:** App running perfectly on Android emulator

---

### 3. Create Demo Account (15 minutes)

Follow: [MOCK_DATA_SETUP.md]

**Steps:**
1. Sign up in app: demo@puntleague.com
2. Get user ID from Supabase
3. Run all-in-one SQL script
4. Log out and back in

**Expected result:** 5,000 tokens, #2 leaderboard, badges unlocked

---

### 4. Test All Features (30 minutes)

Follow: [TESTING_GUIDE.md > Feature Testing Checklist]

**Go through each:**
- Authentication
- Racing betting
- Soccer betting
- Accumulators
- Wallet
- Leagues
- Badges
- Chat

**Expected result:** All features work correctly

---

### 5. Take Screenshots (20 minutes)

Follow: [SCREENSHOT_GUIDE.md]

**Capture 8 screens:**
1. Home dashboard
2. Racing tab
3. Betslip
4. Soccer matches
5. Accumulator
6. My Bets
7. Leaderboard
8. Profile & badges

**Expected result:** 8 high-quality screenshots ready for Play Store

---

## Key Configuration Details

### Environment Variables (.env)
Already configured with:
- ✅ Supabase credentials
- ✅ Racing API credentials
- ✅ BetsAPI token

No changes needed!

### App Configuration (app.json)
- ✅ App name: Punt League
- ✅ Bundle ID: com.puntleague.app
- ✅ Version: 1.0.0
- ⚠️ EAS Project ID: Placeholder (set with `eas build:configure`)

### Build Configuration (eas.json)
- ✅ Development profile configured
- ✅ Preview profile for testing
- ✅ Production profile ready

---

## Demo Mode Features

Located in: `/config/demoMode.ts`

**Feature flags you can toggle:**
```typescript
export const FEATURE_FLAGS = {
  ENABLE_FACEBOOK_AUTH: Platform.OS !== 'web',
  ENABLE_CAMERA: Platform.OS !== 'web',
  ENABLE_IAP: Platform.OS !== 'web',

  USE_MOCK_DATA: false,        // Set true for pre-loaded data
  AUTO_LOGIN_DEMO_USER: false, // Set true to skip login
  SHOW_DEBUG_INFO: __DEV__,    // Shows debug info in dev mode
};
```

**Demo credentials:**
- Email: demo@puntleague.com
- Password: DemoUser123!
- Username: DemoChampion

---

## Troubleshooting Quick Reference

### Web Preview Won't Start
```bash
# Clear Metro cache
npm start -- --reset-cache

# Check port isn't in use
netstat -ano | findstr :8081

# Kill process if needed
taskkill /PID [process_id] /F
```

### Emulator Won't Start
- Enable virtualization in BIOS (VT-x or AMD-V)
- Install HAXM from SDK Manager (Intel only)
- Use AMD Hypervisor if AMD processor

### App Won't Install on Emulator
```bash
# Verify emulator detected
adb devices

# Restart ADB
adb kill-server
adb start-server

# Try again
# Press 'a' in Metro bundler terminal
```

### Data Not Loading
- Check internet connection
- Verify .env credentials
- Check Supabase Edge Functions deployed
- Confirm database has racing/soccer data

---

## Time Investment

| Task | Time | Priority |
|------|------|----------|
| Web preview test | 5 min | ⚡ Do now |
| Android Studio install | 30 min | ⭐ High |
| Emulator setup | 15 min | ⭐ High |
| Demo account | 15 min | ⭐ High |
| Feature testing | 30 min | ⭐ High |
| Screenshots | 20 min | Medium |
| Custom build | 2-3 hours | Low (only if needed) |

**Total for complete testing: ~2 hours**

---

## What You'll Achieve

After following these guides, you'll have:

✅ Working Punt League app on Android
✅ Fully tested feature set
✅ Demo account with impressive stats
✅ 8 professional screenshots
✅ Ready for Play Store submission
✅ Development environment for future updates

---

## Additional Resources

### Documentation
- **Expo Router:** https://docs.expo.dev/router/introduction/
- **Supabase:** https://supabase.com/docs
- **Racing API:** https://www.theracingapi.com/documentation
- **BetsAPI:** https://betsapi.com/docs

### Your Project Links
- **Supabase Dashboard:** https://fixupnjlcfkdbjehkbjk.supabase.co
- **Privacy Policy:** https://leecuffy.github.io/puntleague-legal/privacy.html
- **Terms of Service:** https://leecuffy.github.io/puntleague-legal/terms.html

### Support
- **Expo Forums:** https://forums.expo.dev/
- **Supabase Discord:** https://discord.supabase.com/
- **React Native Community:** https://www.reactnative.dev/community/overview

---

## Quick Command Reference

```bash
# Development
npm run dev                    # Start development server
npm run typecheck              # Check TypeScript errors
npm start -- --reset-cache     # Clear Metro cache

# Testing
adb devices                    # List connected devices
adb kill-server                # Restart ADB
adb exec-out screencap -p > screenshot.png  # Take screenshot

# Building
eas build:configure            # Set up EAS builds
eas build --profile development --platform android  # Dev build
eas build --profile production --platform android   # Production build

# Deployment
eas submit --platform android  # Submit to Play Store
```

---

## File Organization

```
punt-league/
├── QUICK_START_TESTING.md      ← Start here!
├── TESTING_GUIDE.md            ← Comprehensive testing
├── WINDOWS_ANDROID_SETUP.md    ← Emulator setup
├── MOCK_DATA_SETUP.md          ← Demo account scripts
├── SCREENSHOT_GUIDE.md         ← Screenshot capture
├── SETUP_COMPLETE.md           ← This file
│
├── config/
│   └── demoMode.ts             ← Testing configuration
│
├── .env                        ← API credentials
├── app.json                    ← App configuration
└── eas.json                    ← Build configuration
```

---

## Success Criteria

You'll know everything is working when:

✅ App launches without errors
✅ You can sign up/login
✅ Racing and soccer data loads
✅ Bets can be placed
✅ Token balance updates
✅ Leaderboards display
✅ Badges show correctly
✅ Chat messages send
✅ Screenshots look professional

---

## Ready to Begin!

**Start with:** [QUICK_START_TESTING.md]

This guide will walk you through everything in the right order.

**Expected timeline:**
- Right now: Web preview working (5 min)
- In 1 hour: Android emulator running (1 hour)
- In 2 hours: Full testing complete with screenshots (2 hours)

---

## Questions?

Check the troubleshooting sections in:
- QUICK_START_TESTING.md
- TESTING_GUIDE.md
- WINDOWS_ANDROID_SETUP.md

Each guide has detailed solutions for common issues.

---

**Good luck testing Punt League! 🚀**

Everything is ready for you to start. Begin with the web preview to verify functionality, then move to Android Emulator for complete testing and screenshots.
