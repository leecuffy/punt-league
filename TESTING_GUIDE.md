# Punt League Testing Guide

This guide helps you test the app on different platforms with comprehensive feature coverage.

## Quick Start Options

### Option 1: Web Preview (Fastest - 30 seconds)
**Best for:** Quick testing of core features, layout, and navigation

```bash
npm run dev
# Press 'w' to open in web browser
```

**What works:**
- Authentication (email/password only)
- Wallet and token management
- Betting interface (racing and soccer)
- Leagues and leaderboards
- Profile and badges
- Chat functionality
- All UI components

**What doesn't work:**
- Facebook login (native only)
- Camera/QR scanning (not used currently)
- In-app purchases (native only)
- Push notifications (native only)

---

### Option 2: Android Emulator (Recommended for full testing)
**Best for:** Full feature testing, App Store screenshots, realistic performance

#### Windows Setup Instructions:

1. **Install Android Studio**
   - Download from: https://developer.android.com/studio
   - Install with default settings
   - Open Android Studio and complete initial setup

2. **Create Virtual Device**
   - Open Android Studio
   - Click "More Actions" > "Virtual Device Manager"
   - Click "Create Device"
   - Select "Pixel 5" (standard for screenshots)
   - Choose system image: Android 14 (API 34) or latest
   - Click "Finish"

3. **Start Emulator**
   - Launch your virtual device from AVD Manager
   - Wait for Android to fully boot

4. **Run App in Emulator**
   ```bash
   npm run dev
   # Press 'a' to open on Android
   ```

**What works:**
- Everything from web preview
- Native animations and performance
- Realistic touch interactions
- Screenshot capabilities

**Note:** Custom dev build needed for Facebook, Camera, IAP

---

### Option 3: Physical Android Device via USB
**Best for:** Real-world testing, performance validation

1. **Enable Developer Options on Phone**
   - Go to Settings > About Phone
   - Tap "Build Number" 7 times
   - Go back to Settings > Developer Options
   - Enable "USB Debugging"

2. **Connect Phone to PC**
   - Use USB cable
   - Accept debugging permission on phone
   - Verify connection: `adb devices`

3. **Run App**
   ```bash
   npm run dev
   # Press 'a' to open on Android
   ```

---

### Option 4: Custom Development Build (Full Features)
**Best for:** Testing Facebook, Camera, IAP features

#### Setup EAS Build:

1. **Install EAS CLI**
   ```bash
   npm install -g eas-cli
   eas login
   ```

2. **Configure Project**
   ```bash
   eas build:configure
   ```
   This creates/updates your EAS project ID in app.json

3. **Build Development Client**
   ```bash
   # For Android APK (install on phone or emulator)
   eas build --profile development --platform android

   # For iOS (requires Mac for local install, or TestFlight)
   eas build --profile development --platform ios
   ```

4. **Install & Run**
   - Download APK from EAS dashboard
   - Install on device/emulator
   - Run: `npm run dev`
   - Open custom Expo Go (your dev build)

---

## Demo Mode Configuration

Edit `/config/demoMode.ts` to customize testing:

```typescript
export const FEATURE_FLAGS = {
  USE_MOCK_DATA: false,        // Enable to use pre-populated demo data
  AUTO_LOGIN_DEMO_USER: false, // Skip login screen
  SHOW_DEBUG_INFO: true,       // Display debug information
};
```

---

## Creating Demo Account for Testing

### Manual Setup:

1. **Create User Account**
   - Open app and sign up with test email
   - Or use demo credentials: demo@puntleague.com / DemoUser123!

2. **Add Test Balance** (via Supabase SQL Editor)
   ```sql
   -- Give user 5000 tokens for testing
   UPDATE user_profiles
   SET total_tokens = 5000
   WHERE id = 'your-user-id';
   ```

3. **Enable Premium** (optional)
   ```sql
   UPDATE user_subscriptions
   SET
     status = 'active',
     current_period_end = NOW() + INTERVAL '1 year'
   WHERE user_id = 'your-user-id';
   ```

4. **Add Test Badges**
   ```sql
   INSERT INTO user_badge_progress (user_id, badge_id, current_value, is_completed)
   SELECT 'your-user-id', id, requirement_value, true
   FROM badges
   LIMIT 5;
   ```

### Automated Setup:

Run the mock data script (see MOCK_DATA_SETUP.md)

---

## Feature Testing Checklist

### Authentication
- [ ] Sign up with new email
- [ ] Log in with existing account
- [ ] Log out and verify session cleared
- [ ] Password reset flow (if implemented)
- [ ] Facebook login (custom build only)

### Wallet & Tokens
- [ ] View current token balance
- [ ] Daily reward collection
- [ ] Token history display
- [ ] Transaction list accuracy
- [ ] Premium subscription status

### Racing Betting
- [ ] View upcoming races
- [ ] Check race details and runners
- [ ] Place single win bet
- [ ] Place each-way bet
- [ ] Place forecast bet
- [ ] Place tricast bet
- [ ] Verify bet appears in My Bets
- [ ] Check bet settlement after race

### Soccer Betting
- [ ] View today's matches
- [ ] View upcoming matches
- [ ] Place match result bet
- [ ] Place both teams to score bet
- [ ] Create accumulator bet
- [ ] Verify odds display correctly
- [ ] Check bet settlement after match

### Accumulators
- [ ] Add multiple selections
- [ ] See combined odds calculation
- [ ] Place accumulator bet
- [ ] View accumulator in My Bets
- [ ] Check individual leg status
- [ ] Verify settlement logic

### Leagues & Leaderboards
- [ ] View global league
- [ ] See leaderboard rankings
- [ ] Check your position
- [ ] Create private league
- [ ] Invite members (share code)
- [ ] Join existing league
- [ ] View league chat
- [ ] Send messages in league
- [ ] See real-time updates

### My Bets
- [ ] View pending bets
- [ ] View settled bets (won/lost)
- [ ] Check bet details
- [ ] Share bet slip
- [ ] Filter by sport/status
- [ ] Verify payout calculations

### Profile & Badges
- [ ] View profile information
- [ ] Edit username
- [ ] View badge collection
- [ ] Check badge progress
- [ ] See achievement stats
- [ ] View betting history stats

### Social Features
- [ ] Send chat message
- [ ] React to messages
- [ ] Reply to messages
- [ ] View other user profiles
- [ ] Share bet slips
- [ ] League invitations

### Settings
- [ ] Toggle notifications
- [ ] Change theme (if available)
- [ ] Update profile settings
- [ ] View privacy policy
- [ ] View terms of service
- [ ] Responsible gambling info

---

## Taking App Store Screenshots

### Recommended Approach: Android Emulator

1. **Configure Pixel 5 Emulator**
   - Resolution: 1080 x 2340 (meets Play Store requirements)
   - Android 14 or latest

2. **Set Up Demo Account**
   - 5000 token balance
   - Top 3 leaderboard position
   - Several completed bets
   - 5-10 badges unlocked
   - Active league membership

3. **Screenshot Locations Needed**
   - Home screen (with banner)
   - Racing tab (with upcoming races)
   - Soccer tab (with matches)
   - Betslip (with accumulator)
   - My Bets (showing wins)
   - Leagues & leaderboard
   - Profile with badges
   - Wallet overview

4. **Capture Screenshots**
   - Use emulator's camera button (side toolbar)
   - Screenshots saved to: `C:\Users\[YourName]\.android\avd\[DeviceName].avd\screenshots\`
   - Or use Window's Snipping Tool for immediate capture

5. **Screenshot Best Practices**
   - Use light mode for better visibility
   - Show realistic but impressive data
   - Ensure no test/debug text visible
   - Capture during stable state (no loading spinners)
   - Include varied content across screenshots

---

## Troubleshooting

### Web Preview Issues
- **Port already in use:** Kill process or use different port
- **Blank screen:** Check browser console for errors
- **Auth not working:** Verify Supabase credentials in .env

### Emulator Issues
- **Emulator won't start:** Increase RAM allocation in AVD Manager
- **App won't install:** Clear emulator data and restart
- **Slow performance:** Use x86_64 system image, enable hardware acceleration

### Build Issues
- **Metro bundler error:** Clear cache with `npm start -- --reset-cache`
- **Module not found:** Run `npm install` again
- **TypeScript errors:** Run `npm run typecheck` to see all errors

### Database Issues
- **User not enrolled in league:** Run global league enrollment migration
- **Token balance not updating:** Check RLS policies in Supabase
- **Bets not settling:** Verify Edge Functions are deployed and running

---

## Platform Comparison

| Feature | Web | Emulator | Physical | Custom Build |
|---------|-----|----------|----------|--------------|
| Setup Time | 30 sec | 1 hour | 5 min | 2-3 hours |
| Core Betting | ✅ | ✅ | ✅ | ✅ |
| Facebook Auth | ❌ | ❌ | ❌ | ✅ |
| Camera/QR | ❌ | ❌ | ❌ | ✅ |
| IAP Testing | ❌ | ❌ | ❌ | ✅ |
| Screenshots | ⚠️ | ✅ | ✅ | ✅ |
| Performance | ⚠️ | ✅ | ✅ | ✅ |

**Legend:**
- ✅ Fully supported
- ⚠️ Limited/not ideal
- ❌ Not supported

---

## Next Steps

1. Start with **web preview** to verify core functionality works
2. Set up **Android emulator** for realistic testing and screenshots
3. Create **demo account** with test data for comprehensive testing
4. Go through **feature checklist** systematically
5. Take **screenshots** in emulator for app store submission
6. Build **custom dev build** only if you need Facebook/Camera/IAP

---

## Support Resources

- **Racing API Docs:** https://www.theracingapi.com/documentation
- **BetsAPI Docs:** https://betsapi.com/docs
- **Supabase Dashboard:** https://fixupnjlcfkdbjehkbjk.supabase.co
- **EAS Build Docs:** https://docs.expo.dev/build/introduction/
- **Expo Router Docs:** https://docs.expo.dev/router/introduction/

---

## Quick Commands Reference

```bash
# Start development server
npm run dev

# Open in web browser
# (After starting dev server, press 'w')

# Open in Android emulator
# (After starting dev server, press 'a')

# Type check
npm run typecheck

# Clear cache
npm start -- --reset-cache

# Install dependencies
npm install

# Build for production
npm run build:web
```
