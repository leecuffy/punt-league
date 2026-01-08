# Quick Start: Testing Punt League on Windows

**Goal:** Get Punt League running on your Windows PC with Android Emulator in under 2 hours, fully configured with demo data for comprehensive testing and App Store screenshots.

---

## Why This Is Needed

Your app uses native modules (react-native-iap, expo-facebook, expo-camera) that aren't supported in standard Expo Go. While most features work on web, you need an Android Emulator or custom build for complete testing and screenshots.

---

## Three Paths Forward

### Path 1: Web Preview (30 seconds) ⚡
**Best for:** Quick testing right now

```bash
npm run dev
# Press 'w' when prompted
```

**✅ Works:** Auth, betting, wallet, leagues, chat, all UI
**❌ Doesn't work:** Facebook login, Camera, IAP
**Screenshot quality:** ⚠️ Not ideal for store submission

---

### Path 2: Android Emulator (1-2 hours) ⭐ RECOMMENDED
**Best for:** Complete testing + professional screenshots

**Quick Setup:**
1. Install Android Studio (30 min)
2. Create Pixel 5 emulator (15 min)
3. Start emulator (5 min)
4. Run app (2 min)

**✅ Works:** Everything except Facebook/Camera/IAP
**❌ Doesn't work:** Features requiring custom build
**Screenshot quality:** ✅ Perfect for store submission

**[Full Guide: WINDOWS_ANDROID_SETUP.md]**

---

### Path 3: Custom Development Build (2-3 hours)
**Best for:** Testing Facebook, Camera, IAP features

**Setup:**
```bash
npm install -g eas-cli
eas login
eas build:configure
eas build --profile development --platform android
```

**✅ Works:** Everything, all features
**Screenshot quality:** ✅ Perfect

**[Full Guide: TESTING_GUIDE.md > Option 4]**

---

## Recommended Quick Start: Web + Emulator

### Step 1: Test on Web (5 minutes)

1. **Start development server**
   ```bash
   cd /path/to/punt-league
   npm install
   npm run dev
   ```

2. **Open in browser**
   - Press `w` when prompted
   - Or open: http://localhost:8081

3. **Quick test**
   - Sign up with test email
   - Explore home, racing, soccer tabs
   - Verify data loads correctly
   - Check navigation works

**✅ Checkpoint:** Core app functionality works

---

### Step 2: Set Up Android Emulator (1 hour)

1. **Download Android Studio**
   - Visit: https://developer.android.com/studio
   - Download and install (30 min)

2. **Create Pixel 5 Virtual Device**
   - Open Android Studio
   - More Actions > Virtual Device Manager
   - Create Device > Pixel 5
   - Download Android 14 system image
   - Configure with 4GB RAM
   - Click Finish

3. **Launch Emulator**
   - Press play button on Pixel 5
   - Wait for Android to boot (2-3 min)
   - Leave emulator running

**✅ Checkpoint:** Android emulator is running

**[Full Guide: WINDOWS_ANDROID_SETUP.md]**

---

### Step 3: Run App on Emulator (2 minutes)

1. **Ensure emulator is running**
   - You should see Android home screen

2. **In terminal with dev server running**
   - Press `a` to open on Android
   - App will install automatically
   - Wait for app to load

3. **If `a` doesn't work:**
   ```bash
   # Check emulator is detected
   adb devices
   # Should show: emulator-5554   device

   # If not, restart ADB
   adb kill-server
   adb start-server
   # Then press 'a' again
   ```

**✅ Checkpoint:** Punt League is running in emulator

---

### Step 4: Create Demo Account (15 minutes)

1. **Sign up in app**
   - Email: demo@puntleague.com
   - Password: DemoUser123!
   - Username: DemoChampion

2. **Get user ID**
   - Go to Supabase dashboard
   - Navigate to: Authentication > Users
   - Find demo@puntleague.com
   - Copy the UUID (user ID)

3. **Run mock data setup**
   - Open Supabase SQL Editor
   - Copy script from MOCK_DATA_SETUP.md
   - Replace `YOUR_USER_ID` with copied UUID
   - Run the "Quick Setup (All-in-One Script)"

4. **Log out and log back in**
   - Refresh to see updated balance

**✅ Checkpoint:** Demo account has 5,000 tokens, leaderboard position, badges

**[Full Guide: MOCK_DATA_SETUP.md]**

---

### Step 5: Test All Features (30 minutes)

Use the comprehensive checklist in TESTING_GUIDE.md:

**Quick essentials:**
- [ ] Home screen loads with races and matches
- [ ] Navigate to Racing tab
- [ ] View runners for a race
- [ ] Add runner to betslip
- [ ] Place bet (verify token deduction)
- [ ] Check My Bets shows new bet
- [ ] View Leagues and leaderboard
- [ ] Check Profile shows badges
- [ ] View Wallet and transaction history

**✅ Checkpoint:** All core features work correctly

**[Full Checklist: TESTING_GUIDE.md]**

---

### Step 6: Take Screenshots (20 minutes)

1. **Prepare screens**
   - Navigate to each key screen
   - Wait for data to load fully
   - Ensure no loading spinners

2. **Capture 8 required screenshots:**
   1. Home dashboard
   2. Racing tab
   3. Betslip with selection
   4. Soccer matches
   5. Accumulator
   6. My Bets history
   7. Leaderboards
   8. Profile with badges

3. **Use emulator camera button** 📸
   - Screenshots saved to:
   - `C:\Users\[YourName]\.android\avd\Punt_League_Pixel5.avd\screenshots\`

**✅ Checkpoint:** 8 professional screenshots ready for store submission

**[Full Guide: SCREENSHOT_GUIDE.md]**

---

## Troubleshooting Quick Fixes

### Web Preview Issues

**Problem:** Blank screen
**Fix:** Check browser console (F12) for errors, verify .env file exists

**Problem:** Can't sign up
**Fix:** Check Supabase credentials in .env are correct

---

### Emulator Issues

**Problem:** Emulator won't start
**Fix:** Enable virtualization in BIOS, install HAXM from SDK Manager

**Problem:** Emulator is very slow
**Fix:**
- Use x86_64 system image (not ARM)
- Increase RAM to 4GB
- Enable hardware graphics

**Problem:** App won't install
**Fix:**
```bash
adb devices  # Verify emulator is connected
adb kill-server && adb start-server  # Restart ADB
```

---

### App Issues

**Problem:** Data not loading
**Fix:**
- Check internet connection
- Verify API credentials in .env
- Check Supabase Edge Functions are deployed

**Problem:** Bets not settling
**Fix:** Edge Functions need to be triggered (happens automatically in production)

**Problem:** Token balance not updating
**Fix:** Run mock data script again, check user_profiles table

---

## Time Investment Summary

| Task | Time Required | What You Get |
|------|---------------|--------------|
| Web preview | 5 min | Basic functionality test |
| Android Studio install | 30 min | Development environment |
| Emulator setup | 15 min | Testing platform |
| First app launch | 5 min | App running on Android |
| Demo account | 15 min | Realistic test data |
| Feature testing | 30 min | Confidence all works |
| Screenshots | 20 min | Store submission assets |
| **TOTAL** | **2 hours** | **Production-ready testing** |

---

## What You'll Have After This

✅ Fully functioning Punt League app
✅ Running on Android Emulator
✅ Demo account with impressive stats
✅ 8 professional screenshots
✅ Comprehensive feature testing completed
✅ Ready for App Store submission
✅ Setup for ongoing development

---

## Next Steps After Testing

### If Everything Works Great:

1. **Build production APK**
   ```bash
   eas build --profile production --platform android
   ```

2. **Prepare store listing**
   - Use screenshots from SCREENSHOT_GUIDE.md
   - Write description (example in guide)
   - Set up Play Store account

3. **Submit to Google Play**
   - Upload APK/AAB
   - Add screenshots and description
   - Submit for review

### If You Need Custom Build Features:

1. **Set up EAS**
   ```bash
   npm install -g eas-cli
   eas login
   eas build:configure
   ```

2. **Configure app.json**
   - EAS will update projectId automatically
   - Add any additional config needed

3. **Build development client**
   ```bash
   eas build --profile development --platform android
   ```

4. **Install and test**
   - Download APK from EAS dashboard
   - Install on emulator or device
   - Test Facebook/Camera/IAP features

---

## Key Files Reference

| File | Purpose |
|------|---------|
| **TESTING_GUIDE.md** | Complete testing instructions, all platforms |
| **MOCK_DATA_SETUP.md** | SQL scripts for demo account |
| **WINDOWS_ANDROID_SETUP.md** | Detailed Android Studio & emulator setup |
| **SCREENSHOT_GUIDE.md** | Professional screenshot capture guide |
| **config/demoMode.ts** | Feature flags for testing |
| **.env** | API credentials (already configured) |
| **app.json** | App configuration |
| **eas.json** | Build configuration |

---

## Common Questions

**Q: Do I need to pay for EAS to test?**
A: No, EAS has a free tier. You only need EAS if you want to build for distribution or use native features (Facebook, Camera, IAP).

**Q: Can I test on my physical phone instead of emulator?**
A: Yes! Enable USB debugging, connect phone, and press `a` in dev server. See TESTING_GUIDE.md.

**Q: How do I update the app after making changes?**
A: Just save your files. Metro bundler reloads automatically. For native changes, rebuild with EAS.

**Q: Do I need all 8 screenshots?**
A: Play Store requires minimum 2, but 8 is recommended. App Store requires at least 1 per device size.

**Q: Can I skip the demo account setup?**
A: You can test without it, but won't have realistic data for screenshots or comprehensive testing.

**Q: What if I just want to see if it works?**
A: Run web preview (`npm run dev`, press `w`). Takes 30 seconds.

---

## Support & Resources

**Documentation:**
- Racing API: https://www.theracingapi.com/documentation
- BetsAPI: https://betsapi.com/docs
- Supabase: https://supabase.com/docs
- Expo: https://docs.expo.dev

**Your Supabase Dashboard:**
https://fixupnjlcfkdbjehkbjk.supabase.co

**Project Files:**
- All guides are in project root
- Demo mode config: `/config/demoMode.ts`
- Environment vars: `.env`

---

## Ready to Start?

1. **Right now - Web test:** `npm run dev` → press `w`
2. **Next hour - Emulator:** Follow WINDOWS_ANDROID_SETUP.md
3. **After that - Demo data:** Follow MOCK_DATA_SETUP.md
4. **Finally - Screenshots:** Follow SCREENSHOT_GUIDE.md

**You'll have a fully tested app with professional screenshots in about 2 hours!**

---

## Quick Command Reference

```bash
# Start development server
npm run dev

# Open in web (after starting dev server)
# Press 'w'

# Open in Android (after starting dev server, emulator must be running)
# Press 'a'

# Check connected devices
adb devices

# Restart ADB
adb kill-server && adb start-server

# Type check code
npm run typecheck

# Build for production
eas build --profile production --platform android

# Build development client
eas build --profile development --platform android
```

---

Good luck! You'll be testing Punt League on Android in no time. 🚀
