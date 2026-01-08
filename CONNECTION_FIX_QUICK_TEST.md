# Quick Test: Connection Fix

## Immediate Testing Steps

### 1. Test Supabase API in Browser
Open this URL in your phone's browser:
```
https://fixupnjlcfkdbjehkbjk.supabase.co/rest/v1/
```

**Expected Result:**
- Should load within 5 seconds
- Should show a response (even if it's an error message)
- If it times out = IPv6 issue confirmed

### 2. Test the App
```bash
npm run dev
```

Then scan the QR code with Expo Go.

**What to Look For:**
- Loading screen with "Connecting to server..." message
- Should connect within 10 seconds
- Clear error message if connection fails
- App no longer hangs indefinitely

### 3. Check Console Logs
Look for these messages:
```
✅ Connection successful
✅ Initial session: [email or "No session"]
❌ Connection failed: [error details]
```

## Quick Fixes to Try

### If Connection Still Fails:

1. **Restart the dev server**
   ```bash
   npm run dev
   ```

2. **Clear Expo cache**
   ```bash
   npx expo start -c
   ```

3. **Test on different network**
   - Switch between WiFi and cellular
   - Disable VPN if active

4. **Verify environment variables**
   Check `.env` file:
   ```
   EXPO_PUBLIC_SUPABASE_URL=https://fixupnjlcfkdbjehkbjk.supabase.co
   EXPO_PUBLIC_SUPABASE_ANON_KEY=eyJhbGci...
   ```

## What Changed

### Before:
- App hangs for 30+ seconds
- No feedback to user
- Eventually times out with no explanation

### After:
- 10-second timeout maximum
- Loading screen with status
- Clear error messages
- Automatic retry (up to 3 attempts)
- Connection monitoring

## IPv4 Issue - Permanent Solution

If the browser test also times out, you need IPv4 support:

1. **Go to Supabase Dashboard**
   - Project Settings → Add-ons
   - Purchase "IPv4 Add-on"

2. **Or Use IPv4 Network**
   - Most home WiFi supports IPv4
   - Test on different network

## Success Indicators

✅ App loads within 10 seconds
✅ You see the auth screen or home screen
✅ No timeout errors in console
✅ Loading screen shows briefly then disappears

## Troubleshooting

### Still Timing Out?
The IPv6 issue is confirmed. Purchase IPv4 add-on from Supabase.

### Connection Works But Slow?
Normal for first connection. Subsequent connections should be faster.

### Random Disconnections?
Check your network stability. The app will now retry automatically.

---

**Test Result Expected:** App should now connect successfully on most networks. If your network is IPv6-only, you'll get a clear error message instead of hanging.
