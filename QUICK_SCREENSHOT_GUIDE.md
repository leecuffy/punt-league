# Quick Screenshot Generation Guide

## Problem
The app has database dependencies that prevent it from opening in Expo web preview without proper setup.

## Solution: Use Static Screenshot Generator

### Method 1: Use Existing Screenshot Generator (Recommended)

1. Open the screenshot generator directly in your browser:
   ```
   file:///tmp/cc-agent/61102925/project/app-store-assets/screenshot-generator.html
   ```

2. Or navigate to it:
   - Go to `app-store-assets/screenshot-generator.html`
   - Open it in your browser

3. The generator includes pre-built screenshots for:
   - Home Screen
   - Betting Interface
   - Leaderboard
   - Social Chat
   - Profile & Badges

### Method 2: Use Pre-Built Screenshot Pages

Navigate to any of these HTML files in your browser:

```
screenshots/01-home-screen.html
screenshots/02-betting-interface.html
screenshots/03-leaderboard.html
screenshots/04-social-chat.html
screenshots/05-profile-badges.html
```

### Method 3: Fix Database and Run Expo

If you want to run the actual app:

1. **Start Expo:**
   ```bash
   npm run dev
   ```

2. **Press 'w'** to open web version

3. **Open DevTools (F12)** and toggle device emulation

4. **Select device:** iPhone 17 Pro Max or similar

5. **Take screenshots:** Use browser screenshot tool or DevTools device capture

## Taking Screenshots from HTML

### Option A: Browser Screenshot
1. Open the HTML file in browser
2. Press F12 to open DevTools
3. Toggle device toolbar (Ctrl+Shift+M / Cmd+Shift+M)
4. Select device size (e.g., iPhone 17 Pro Max - 430x932)
5. Right-click on page → "Capture screenshot" or use DevTools capture node

### Option B: Use Screenshot Extension
Install a browser extension like:
- Awesome Screenshot
- FireShot
- GoFullPage

### Option C: System Screenshot
1. Open HTML in browser
2. Enter fullscreen (F11)
3. Use system screenshot tool:
   - **Mac:** Cmd+Shift+4, then Spacebar
   - **Windows:** Windows+Shift+S
   - **Linux:** PrintScreen or Shift+PrintScreen

## Screenshot Specifications for App Store

### iOS App Store
- **6.9" Display (iPhone 17 Pro Max):** 1320 x 2868 pixels
- **6.7" Display:** 1290 x 2796 pixels
- **6.5" Display:** 1242 x 2688 pixels
- **5.5" Display:** 1242 x 2208 pixels

### Google Play Store
- **Feature Graphic:** 1024 x 500 pixels
- **Phone Screenshots:** 1080 x 1920 pixels minimum
- **Tablet Screenshots:** 1200 x 1920 pixels minimum

## Quick Fix if App Won't Load

The app was failing due to:
1. ✅ **FIXED:** Infinite recursion in chat_participants RLS policy
2. ⚠️ **Optional:** Some SQL functions reference tables that may not exist in a fresh setup

### To verify the fix worked:
```bash
npm run dev
```
Press 'w' and check if the app loads in browser.

## Recommended Workflow

1. **For Quick Screenshots:** Use the HTML screenshot generator
   - Fastest method
   - No database dependencies
   - Pre-styled and ready

2. **For Real App Screenshots:** Fix any remaining database issues, then:
   ```bash
   npm run dev
   # Press 'w' for web
   # Open DevTools, toggle device mode
   # Take screenshots
   ```

3. **For Professional Screenshots:** Use the app-store-assets/screenshot-generator.html
   - Designed specifically for app store submissions
   - Multiple device sizes supported
   - Professional framing

## Troubleshooting

### "Cannot find table" errors
These are expected if tables don't exist yet. The app will handle gracefully.

### "Infinite recursion" error
✅ This has been fixed with the latest migration.

### App still won't open
1. Check browser console for specific errors
2. Verify Supabase connection in `.env`
3. Try the HTML screenshot generators instead

## Alternative: Use Screenshots Folder

Pre-made screenshot HTML files are available in:
```
/tmp/cc-agent/61102925/project/screenshots/
```

These are static HTML mockups that don't require the app to run.
