# Quick Start: App Store Submission Assets

Follow these steps to generate all required assets for App Store submission.

## Step 1: Generate App Icon

1. Open `create-icon.html` in your browser
2. Click "Download App Icon"
3. Save the 1024x1024 PNG file
4. Upload to App Store Connect under "App Icon"

## Step 2: Generate Screenshots

1. Open `screenshot-generator.html` in your browser
2. Select **iPhone 6.7"** (required by Apple)
3. For each of the 5 screens:
   - Right-click on the preview
   - Select "Save Image As..." or "Copy Image"
   - Save as PNG file

### Alternative Method (Better Quality)

Use browser DevTools for exact pixel-perfect screenshots:

**Chrome/Edge:**
1. Open `screenshot-generator.html`
2. Right-click → Inspect
3. Click the device toolbar icon (Ctrl+Shift+M)
4. Set dimensions to **1290 x 2796** (iPhone 6.7")
5. Click the 3-dot menu → Capture screenshot
6. Repeat for each iframe

**Firefox:**
1. Open each HTML file directly from `../screenshots/`
2. Right-click → Take a Screenshot
3. Select "Save full page"

## Step 3: Upload to App Store Connect

1. Log in to [App Store Connect](https://appstoreconnect.apple.com)
2. Select your app
3. Go to "App Store" tab
4. Under "App Previews and Screenshots":
   - Select **iPhone 6.7" Display**
   - Upload your 5 screenshots in order
5. Scroll down to "App Icon"
   - Upload the 1024x1024 icon

## What You'll Have

After following these steps, you'll have:

- ✅ 1 app icon (1024x1024)
- ✅ 5 screenshots (1290x2796 each) showing:
  1. Home screen with live matches
  2. Betting interface and betslip
  3. League leaderboard
  4. Social chat features
  5. Profile and achievements

## Next Steps

After uploading assets:
1. Complete app description (see `../APP_STORE_DESCRIPTION.md`)
2. Deploy legal documents (see `../LEGAL_DOCS_DEPLOYMENT_GUIDE.md`)
3. Build and upload app binary
4. Submit for review

## Need Help?

See the full guides:
- `README.md` - Complete asset overview
- `../APP_STORE_SUBMISSION_GUIDE.md` - Full submission process
- `../APP_STORE_SCREENSHOTS_GUIDE.md` - Detailed screenshot instructions

---

**Estimated Time:** 15-20 minutes to generate all assets
