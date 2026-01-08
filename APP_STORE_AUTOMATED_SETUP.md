# Automated App Store Submission Guide

This guide will walk you through the **fully automated** process of building and submitting your app to the App Store using EAS (Expo Application Services).

## What EAS Will Do Automatically

- ✅ Generate Apple certificates
- ✅ Create provisioning profiles
- ✅ Build your iOS app
- ✅ Submit to App Store Connect
- ✅ Handle version increments

## Prerequisites

1. ✅ **Apple Developer Account** ($99/year) - You have this
2. ✅ **Bundle ID registered** (com.puntleague.app) - You just did this
3. **EAS CLI installed** - We'll do this now

---

## Step 1: Install EAS CLI

Open your terminal and run:

```bash
npm install -g eas-cli
```

Then log in to your Expo account:

```bash
eas login
```

If you don't have an Expo account, create one at https://expo.dev/signup

---

## Step 2: Link Your Project to EAS

```bash
cd /tmp/cc-agent/61102925/project
eas init
```

This creates a unique project ID for your app.

---

## Step 3: Configure Apple Authentication

EAS needs permission to access your Apple Developer account:

```bash
eas credentials
```

Select:
1. **iOS**
2. **Production**
3. **Set up Apple credentials**

You'll be prompted to:
- Enter your Apple ID (the email you use for Apple Developer)
- Enter your Apple ID password
- Complete 2FA (two-factor authentication) if prompted

EAS will then **automatically**:
- Create a distribution certificate
- Create a provisioning profile
- Store everything securely

---

## Step 4: Create Your App in App Store Connect

Before building, you need to create the app listing:

### Method 1: Automatic (Recommended)

```bash
eas submit --platform ios --auto
```

This command will:
1. Create the app in App Store Connect automatically
2. Upload your build
3. Set up everything needed

### Method 2: Manual (If you prefer)

1. Go to https://appstoreconnect.apple.com
2. Click **Apps** → **Add App** (+ icon)
3. Fill in:
   - **Platform**: iOS
   - **Name**: Punt League
   - **Primary Language**: English (UK)
   - **Bundle ID**: com.puntleague.app (select from dropdown)
   - **SKU**: punt-league-2025 (any unique identifier)
4. Click **Create**

---

## Step 5: Build Your App for Production

Now build your app:

```bash
eas build --platform ios --profile production
```

**What happens now:**
1. EAS uploads your code to their build servers
2. Creates certificates automatically (if not done in Step 3)
3. Compiles your iOS app
4. Signs it with the certificate
5. Provides a download link

**This takes 10-20 minutes.** You'll get a link to track progress.

---

## Step 6: Submit to App Store (After Build Completes)

Once the build finishes, submit it:

```bash
eas submit --platform ios --latest
```

**What happens:**
1. EAS uploads your .ipa file to App Store Connect
2. App appears in "TestFlight" section
3. You can then submit for review from App Store Connect

---

## Step 7: Complete App Store Listing

Go to https://appstoreconnect.apple.com and:

1. Click on **Punt League**
2. Go to **App Store** tab
3. Fill in required info:

### Screenshots
Upload the screenshots from `app-store-assets/` folder:
- iPhone 6.7" (iPhone 14 Pro Max)
- iPhone 5.5" (iPhone SE)

### App Information
- **Name**: Punt League
- **Subtitle**: Social Betting Simulator
- **Category**: Games → Simulation
- **Age Rating**: 17+ (Simulated Gambling)

### Description
```
Compete with friends in exciting sports betting leagues using virtual tokens. No real money involved.

FEATURES:
• Create or join private betting leagues
• Live sports betting simulation
• Horse racing predictions
• Football match betting
• Climb the leaderboards
• Daily token rewards
• Achievement badges
• Social chat with league members

SOCIAL COMPETITION:
Challenge friends, track rankings, and prove your prediction skills in a safe, token-based environment.

NO REAL MONEY - Pure entertainment using virtual tokens only.
```

### Keywords
```
betting simulator,sports game,horse racing,football betting,social leagues,virtual tokens,prediction game,leaderboard,sports competition
```

### App Privacy
- Link to your privacy policy: https://leecuffy.github.io/puntleague-legal/privacy.html

4. Click **Save**
5. Click **Submit for Review**

---

## Alternative: One Command to Rule Them All

If you want to build AND submit in one go:

```bash
eas build --platform ios --profile production --auto-submit
```

This does everything automatically!

---

## Troubleshooting

### "No credentials configured"
Run: `eas credentials` and follow Step 3 above

### "App not found in App Store Connect"
Complete Step 4 to create the app first

### "Build failed"
Check the build logs link provided by EAS. Common issues:
- Missing environment variables (already configured in your app.json)
- Bundle ID mismatch (already correct: com.puntleague.app)

### "Certificate expired"
Run: `eas credentials` → Regenerate certificate

---

## Future Updates

When you want to release an update:

```bash
# Update version in app.json, then:
eas build --platform ios --profile production --auto-submit
```

EAS automatically increments the build number for you!

---

## Cost

- **EAS Free Tier**: Includes monthly build credits
- **EAS Production**: $29/month for unlimited builds (cancel anytime)
- **Apple Developer**: $99/year (required)

---

## Next Steps

1. Run the commands in order (Steps 1-6)
2. Wait for build to complete (you'll get an email)
3. Complete App Store listing (Step 7)
4. Submit for review

**Estimated Time:**
- Setup: 10 minutes
- Build: 15-20 minutes
- Review: 1-3 days (Apple's review process)

---

## Get Started Now

Open your terminal and start with:

```bash
npm install -g eas-cli
eas login
cd /tmp/cc-agent/61102925/project
eas init
```

Then follow the steps above! I've configured everything in your project already.
