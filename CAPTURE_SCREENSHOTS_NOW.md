# 📸 Capture App Store Screenshots NOW

## Method 1: Live App Screenshots (Recommended)

### Step 1: Start the app
```bash
npm run dev
```

### Step 2: Open in browser
- Press **'w'** when prompted
- Browser opens at http://localhost:8081

### Step 3: Open DevTools Mobile View
- Press **F12** (Windows/Linux) or **Cmd+Option+I** (Mac)
- Press **Ctrl+Shift+M** (Windows/Linux) or **Cmd+Shift+M** (Mac)
- Select **"iPhone 14 Pro Max"** (430 x 932)

### Step 4: Navigate & Capture
Take screenshots of these 5-8 screens:

1. **Home Screen** (`/` route)
   - Shows: Live matches, token balance, next races

2. **Racing** (`/racing` tab)
   - Shows: Horse racing with odds, runners

3. **Soccer Betting** (`/soccer` tab)
   - Shows: Football matches with markets

4. **My Bets** (`/mybets` tab)
   - Shows: Active bets, pending bets

5. **Leagues** (`/leagues` tab)
   - Shows: Leaderboard, league chat

6. **News Hub** (`/news` tab)
   - Shows: Sports news articles

7. **Wallet** (`/wallet` tab)
   - Shows: Token balance, transactions

8. **Badges** (`/badges` tab)
   - Shows: Achievements, rewards

### Step 5: Capture Screenshot in DevTools
**Chrome:**
- Ctrl+Shift+P (Windows) or Cmd+Shift+P (Mac)
- Type "screenshot"
- Select "Capture screenshot" (full size)

**Firefox:**
- Right-click on page
- "Take a Screenshot"
- Click "Save full page"

### Step 6: Save Files
Save as:
- `01-home.png`
- `02-racing.png`
- `03-soccer.png`
- `04-mybets.png`
- `05-leagues.png`
- `06-news.png`
- `07-wallet.png`
- `08-badges.png`

## Method 2: HTML Mockup Screenshots (Backup)

If app won't load, use pre-made HTML screens:

```bash
# Open this file in browser:
app-store-assets/screenshot-generator.html
```

Then:
1. Select "iPhone 6.7" (1290x2796)"
2. Right-click each preview
3. Save image as PNG

## Apple Requirements

### iPhone 6.7" Display (Required)
- **Resolution:** 1290 x 2796 pixels
- **Format:** PNG or JPEG
- **Quantity:** 3-10 screenshots
- **File size:** Max 500MB per file

### iPhone 5.5" Display (Optional but recommended)
- **Resolution:** 1242 x 2208 pixels
- Supports older devices

## What Makes Good Screenshots?

✅ **DO:**
- Show key features in action
- Use real/realistic data
- Capture clean, uncluttered screens
- Show the betting interface with odds
- Include social features (leagues, chat)
- Display achievements/badges

❌ **DON'T:**
- Use placeholder data
- Include error messages
- Show loading states
- Capture mid-animation
- Include personal info

## Quick Test Before Capturing

Make sure these work:
```bash
# Test the app loads
npm run dev
# Press 'w' for web

# If you see errors, run:
npm install
```

## Troubleshooting

**App won't load?**
- Check `.env` file has Supabase credentials
- Run `npm install`
- Try `npm run build:web` first

**DevTools screenshot too small?**
- Use device mode (Ctrl+Shift+M)
- Set DPR to 3x in DevTools
- Or use browser extension like "Full Page Screen Capture"

**Need different sizes?**
Apple requires ONE set of screenshots for the largest device you support:
- iPhone 6.7" (Pro Max) - **REQUIRED**
- You can optionally add 6.5" and 5.5" sizes

## Next Steps

After capturing screenshots:
1. Move PNG files to `app-store-assets/` folder
2. Run build: `npm run build:web`
3. Proceed to App Store submission

## Pro Tips

- Take screenshots after logging in (shows real UI)
- Create a test account with demo data
- Enable all features for best showcase
- Consider adding text overlays in image editor (optional)
- Take extras - you can choose best 5-8 later
