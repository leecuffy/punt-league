# App Store Screenshots Guide

## Required Screenshot Sizes for iOS

### iPhone 6.7" Display (Required)
- **Resolution:** 1290 x 2796 pixels
- **Devices:** iPhone 15 Pro Max, 15 Plus, 14 Pro Max, 14 Plus
- **Required:** Up to 10 screenshots

### iPhone 6.5" Display (Optional but recommended)
- **Resolution:** 1284 x 2778 pixels
- **Devices:** iPhone 13 Pro Max, 12 Pro Max, 11 Pro Max, XS Max
- **Required:** Up to 10 screenshots

### iPhone 5.5" Display (Optional)
- **Resolution:** 1242 x 2208 pixels
- **Devices:** iPhone 8 Plus, 7 Plus, 6s Plus
- **Required:** Up to 10 screenshots

## How to Generate Screenshots

### Option 1: Using iOS Simulator (Recommended)

1. **Start the app in simulator:**
   ```bash
   npm run ios
   ```

2. **Open the correct simulator:**
   - Xcode → Window → Devices and Simulators
   - Choose iPhone 15 Pro Max or iPhone 15 Plus

3. **Capture screenshots:**
   - Navigate to each screen you want to capture
   - Press `Cmd + S` or use Device → Screenshot
   - Screenshots saved to Desktop

4. **Repeat for other sizes if needed**

### Option 2: Using Real Device

1. **Install on your iPhone:**
   ```bash
   eas build --profile development --platform ios
   ```

2. **Take screenshots:**
   - Navigate to desired screen
   - Press Side Button + Volume Up simultaneously
   - Photos app → Screenshots folder

3. **Transfer to computer:**
   - AirDrop or iCloud Photos

### Option 3: Generate from HTML Mockups

I've created a script to convert the HTML mockups to proper App Store sizes:

```bash
node scripts/generate-screenshots.js
```

## Screenshot Content Recommendations

### Screenshot 1: Home Screen
- Show live matches with odds
- Display user token balance
- Highlight key navigation

### Screenshot 2: Betting Interface
- Show betslip with selections
- Display odds clearly
- Show "Place Bet" action

### Screenshot 3: Leaderboard
- Show league rankings
- Display user position
- Highlight top players

### Screenshot 4: Social Features
- Show chat interface
- Display user interactions
- Highlight community aspect

### Screenshot 5: Profile & Achievements
- Show badges and achievements
- Display user stats
- Highlight progression system

## App Preview Video (Optional but Recommended)

- **Length:** 15-30 seconds
- **Orientation:** Portrait
- **Resolution:** Same as screenshots
- **Content:** Quick tour of main features

## Tools for Screenshot Enhancement

### Add Text Overlays and Titles
- **Figma** (Free): Design screenshots with text
- **Canva** (Free): Add captions and branding
- **Adobe Express** (Free): Quick edits

### Professional Screenshots
- **Screenshot Builder** (shotbot.io)
- **App Screenshot Maker** (smartmockups.com)
- **Previewed** (previewed.app)

## Next Steps

1. Run the screenshot generator script (see below)
2. Review generated images in `app-store-assets/screenshots/`
3. Optionally enhance with text overlays
4. Upload to App Store Connect

---

*Generated screenshots will be saved in the `app-store-assets/screenshots/` directory*
