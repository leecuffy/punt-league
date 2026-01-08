# Expo Go Timeout Fix

## Problem Fixed
The app was timing out in Expo Go due to slow database connections during initialization.

## Changes Made

### 1. Added Timeout Handling to Auth Check
**File:** `app/_layout.tsx`

- Added 5-second timeout for auth session check
- App now loads even if database is slow/unavailable
- Falls back to "no session" state after timeout

### 2. Added Timeout to Subscription Context
**File:** `contexts/SubscriptionContext.tsx`

- Added 5-second timeout for subscription RPC calls
- Uses default values (free tier) if database times out
- Prevents app from hanging on initialization

### 3. Error Handling Improvements
- All database calls wrapped in try-catch
- Timeouts use `Promise.race()` pattern
- Console warnings instead of errors
- App continues loading even if services fail

## How to Run in Expo Go

### Method 1: Tunnel Mode (Recommended)
```bash
npx expo start --clear --tunnel
```

**Why tunnel mode?**
- Works across different networks
- More reliable connection
- Bypasses firewall issues
- Best for physical devices

### Method 2: LAN Mode
```bash
npx expo start --clear
```

**Why LAN mode?**
- Faster connection
- Works if on same WiFi network
- Good for local testing

### Method 3: Web Preview (Fastest for Screenshots)
```bash
npm run dev
# Press 'w' for web
# F12 → Device mode → iPhone 17 Pro Max
```

## Troubleshooting

### Still Getting "Request Timed Out"?

**1. Check your WiFi connection**
```bash
# Make sure computer and phone are on same network
# Check router allows device-to-device communication
```

**2. Use tunnel mode explicitly**
```bash
npx expo start --clear --tunnel
```

**3. Check Supabase .env variables**
```bash
# Verify these are set in .env file:
EXPO_PUBLIC_SUPABASE_URL=your_url
EXPO_PUBLIC_SUPABASE_ANON_KEY=your_key
```

**4. Restart everything**
```bash
# Kill all Expo processes
pkill -f expo

# Clear watchman cache (Mac/Linux)
watchman watch-del-all

# Clear Metro cache
npx expo start --clear

# Or use web for screenshots instead
npm run dev
```

### Alternative: Use Web for Screenshots

If Expo Go keeps timing out, use the web version:

1. **Start web server:**
   ```bash
   npm run dev
   ```

2. **Press 'w'** to open in browser

3. **Open DevTools:** F12

4. **Device mode:** Ctrl+Shift+M (or Cmd+Shift+M on Mac)

5. **Select device:** iPhone 17 Pro Max (430x932)

6. **Capture screenshots**

## What Changed in Code

### Before (would hang):
```typescript
const { data: { user } } = await supabase.auth.getUser();
// Could hang forever if database slow
```

### After (times out safely):
```typescript
const timeoutPromise = new Promise((_, reject) =>
  setTimeout(() => reject(new Error('Timeout')), 5000)
);
const userPromise = supabase.auth.getUser();
const { data: { user } } = await Promise.race([userPromise, timeoutPromise]);
// Times out after 5 seconds and continues
```

## Testing

### Test on Expo Go App:

1. **Clear cache first:**
   ```bash
   npx expo start --clear --tunnel
   ```

2. **Open Expo Go app** on your phone

3. **Scan QR code**

4. **Wait max 10 seconds:**
   - App should load to auth screen
   - Or show error with "Go Home" button
   - Should NOT show "Request timed out"

### Expected Behavior:

- ✅ App loads within 10 seconds
- ✅ Auth screen appears
- ✅ Can navigate between tabs
- ✅ Graceful degradation if database slow
- ✅ Console warnings (not errors) if services unavailable

### If Still Timing Out:

Use web preview for screenshots:
```bash
npm run dev
# Press 'w' → Opens browser → F12 → Device mode → Capture
```

Or use pre-made HTML mockups:
```
screenshot-menu.html
```

## Summary

The app now handles slow/unavailable databases gracefully:

- ✅ 5-second timeouts on all database calls
- ✅ Falls back to sensible defaults
- ✅ App loads even if Supabase is slow
- ✅ Console warnings instead of crashes
- ✅ Works in tunnel mode for remote devices

Try running: `npx expo start --clear --tunnel` and scan the QR code again!
