# Submit to App Store - Quick Start

## I've automated everything for you! Here's what to do:

### Option 1: Run the Automated Script (Easiest)

Open your terminal in this project folder and run:

```bash
./submit-to-app-store.sh
```

This script will:
- ✅ Install EAS CLI
- ✅ Guide you through login
- ✅ Set up Apple credentials
- ✅ Build your app
- ✅ Submit to App Store

**Just follow the prompts!**

---

### Option 2: Manual Commands (If script doesn't work)

Run these commands one by one:

```bash
# 1. Install EAS
npm install -g eas-cli

# 2. Login to Expo (create account at expo.dev if needed)
eas login

# 3. Initialize project
eas init

# 4. Set up Apple credentials (certificates, profiles)
eas credentials

# 5. Build AND submit in one command
eas build --platform ios --profile production --auto-submit
```

**That's it!** EAS handles everything automatically.

---

## What Happens Next?

1. **Build starts** (15-20 minutes)
   - You'll get an email when it's done
   - Track progress at: https://expo.dev

2. **App uploads to App Store Connect**
   - Automatically done by EAS

3. **Complete your listing**
   - Go to: https://appstoreconnect.apple.com
   - Click "Punt League"
   - Add screenshots from `app-store-assets/` folder
   - Fill in description (see APP_STORE_AUTOMATED_SETUP.md)
   - Submit for review

4. **Apple reviews your app** (1-3 days)
   - You'll get an email with the result

---

## Your App Configuration (Already Set Up)

- ✅ Bundle ID: `com.puntleague.app`
- ✅ Team ID: `CV63UXG6RN`
- ✅ App Name: Punt League
- ✅ Icons: Ready
- ✅ Screenshots: Ready in `app-store-assets/`

---

## Need Help?

See detailed guide: `APP_STORE_AUTOMATED_SETUP.md`

---

## Quick Reference - Future Updates

When you want to release an update:

```bash
eas build --platform ios --profile production --auto-submit
```

Done! Version numbers increment automatically.

---

**Ready? Run the script now:**

```bash
./submit-to-app-store.sh
```
