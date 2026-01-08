# Windows Easy Start Guide

## Option 1: Double-Click Setup (EASIEST)

1. Find the file called **START-APP.bat** in your project folder
2. Double-click it
3. Wait for it to install everything (takes 2-3 minutes first time)
4. When you see the menu, press **W** then **Enter**
5. Your browser will open with the app running!

That's it! The app is now running.

---

## Option 2: Manual Commands (If double-click doesn't work)

### Step 1: Open Command Prompt in Your Project Folder

**Easy way:**
1. Open your project folder in File Explorer
2. Click in the address bar at the top (where it shows the path)
3. Type `cmd` and press Enter
4. A command prompt will open in the right location!

**OR use this command:**
```cmd
cd C:\Users\YourUsername\path\to\project
```

### Step 2: Install and Run

Copy and paste these commands one by one:

```cmd
npm install
```

Then:

```cmd
npm run dev
```

When you see the menu, press **W** then Enter.

---

## What You'll See

After running the commands, you'll see a QR code and menu like this:

```
› Metro waiting on exp://192.168.x.x:8081

› Press a │ open Android
› Press i │ open iOS simulator
› Press w │ open web

› Press r │ reload app
```

**Press W then Enter** - Opens in your browser!

---

## Troubleshooting

### "npm is not recognized"

You need to install Node.js first:

1. Go to: https://nodejs.org
2. Download the LTS version (left button)
3. Install it
4. Restart your computer
5. Try again

### "Access Denied" or Permission Errors

Right-click **START-APP.bat** and choose "Run as Administrator"

### Port Already in Use

Close any other apps using port 8081:

```cmd
npx kill-port 8081
```

Then run `npm run dev` again.

### The Window Closes Immediately

Open Command Prompt first (Step 1 from Option 2), then run the commands manually.

---

## What This App Does

**Punt League** - A sports betting simulator with:
- Horse racing betting
- Soccer betting
- Virtual wallet with tokens
- League competitions
- Chat with other users
- Achievements and badges

Everything works with virtual tokens - no real money!

---

## Next Steps After Starting

1. Create an account (first user becomes admin automatically)
2. Get 1000 free tokens to start
3. Browse upcoming races and matches
4. Place your first bet
5. Watch it settle automatically

---

## Files in Your Project

- **START-APP.bat** - Double-click to start everything
- **START_HERE.md** - Complete guide to the app
- **QUICK_SETUP.md** - Database and backend setup
- **TESTING_GUIDE.md** - Full testing instructions

---

## Need More Help?

The app is already fully configured and ready to run. All you need to do is:

1. Double-click START-APP.bat
2. Wait for installation
3. Press W when prompted
4. Start using the app!

Your Supabase database is already set up with all the features working.
