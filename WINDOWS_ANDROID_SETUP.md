# Android Emulator Setup for Windows

Complete guide to setting up Android development environment on Windows for testing Punt League.

## Prerequisites

- Windows 10 or 11 (64-bit)
- At least 8GB RAM (16GB recommended)
- 10GB free disk space
- Admin privileges

---

## Step 1: Install Android Studio

### Download and Install

1. **Download Android Studio**
   - Visit: https://developer.android.com/studio
   - Click "Download Android Studio"
   - Accept terms and conditions
   - Download will start automatically

2. **Run Installer**
   - Locate downloaded file: `android-studio-[version]-windows.exe`
   - Right-click and "Run as administrator"
   - Click "Next" through welcome screens
   - Choose "Standard" installation type
   - Select UI theme (light or dark)
   - Click "Finish" to start installation

3. **Initial Setup**
   - Android Studio will download required SDK components
   - This may take 15-30 minutes depending on internet speed
   - Click "Finish" when complete

### Verify Installation

- Android Studio should launch automatically
- You'll see the welcome screen with project options

---

## Step 2: Configure Android SDK

### SDK Manager Setup

1. **Open SDK Manager**
   - From welcome screen: Click "More Actions" > "SDK Manager"
   - Or if project is open: Tools > SDK Manager

2. **SDK Platforms Tab**
   - ✅ Check "Android 14.0 (UpsideDownCake)" (API Level 34)
   - ✅ Check "Android 13.0 (Tiramisu)" (API Level 33)
   - Click "Show Package Details" to see more options

3. **SDK Tools Tab**
   - Ensure these are checked:
     - ✅ Android SDK Build-Tools
     - ✅ Android SDK Command-line Tools
     - ✅ Android SDK Platform-Tools
     - ✅ Android Emulator
     - ✅ Intel x86 Emulator Accelerator (HAXM installer)
     - ✅ Google Play services

4. **Apply Changes**
   - Click "Apply" button
   - Accept license agreements
   - Wait for downloads to complete

---

## Step 3: Enable Hardware Acceleration

Hardware acceleration makes the emulator run much faster.

### Check Virtualization Support

1. **Open Task Manager**
   - Press `Ctrl + Shift + Esc`
   - Click "Performance" tab
   - Select "CPU"
   - Look for "Virtualization: Enabled"

2. **If Disabled - Enable in BIOS**
   - Restart computer
   - Press BIOS key during boot (usually F2, F10, or Del)
   - Find "Virtualization Technology" or "VT-x" setting
   - Enable it
   - Save and exit BIOS

### Install HAXM (Intel Processors)

1. **Locate HAXM Installer**
   - Path: `C:\Users\[YourName]\AppData\Local\Android\Sdk\extras\intel\Hardware_Accelerated_Execution_Manager\`
   - Run `intelhaxm-android.exe` as administrator

2. **If Using AMD Processor**
   - HAXM won't work
   - Use Windows Hypervisor Platform instead:
     - Open "Turn Windows features on or off"
     - Enable "Windows Hypervisor Platform"
     - Restart computer

---

## Step 4: Create Virtual Device (AVD)

### Recommended Device: Pixel 5

1. **Open AVD Manager**
   - From welcome screen: "More Actions" > "Virtual Device Manager"
   - Or from toolbar: Three dots > "Virtual Device Manager"

2. **Create Virtual Device**
   - Click "Create Virtual Device"
   - **Category:** Phone
   - **Device:** Pixel 5
     - Screen: 6.0 inches
     - Resolution: 1080 x 2340
     - Perfect for screenshots
   - Click "Next"

3. **Select System Image**
   - **Release Name:** UpsideDownCake (API Level 34)
   - **Target:** Android 14.0 (Google APIs)
   - **ABI:** x86_64
   - Click "Download" next to system image (if not already downloaded)
   - After download completes, select the image
   - Click "Next"

4. **Configure AVD**
   - **AVD Name:** Punt_League_Pixel5
   - **Startup orientation:** Portrait
   - Click "Show Advanced Settings"

5. **Advanced Settings (Important!)**
   - **Graphics:** Hardware - GLES 2.0 (faster)
   - **Device Frame:** Enable (shows realistic phone frame)
   - **RAM:** 2048 MB minimum, 4096 MB recommended
   - **VM heap:** 512 MB
   - **Internal Storage:** 2048 MB
   - **SD card:** 512 MB
   - Click "Finish"

---

## Step 5: Launch Emulator

### Start Your Virtual Device

1. **From AVD Manager**
   - Find your "Punt_League_Pixel5" device
   - Click the green play button (▶️)
   - Emulator window will open

2. **First Boot**
   - Takes 2-3 minutes first time
   - Shows Android boot animation
   - Eventually reaches home screen

3. **Emulator Controls**
   - Right sidebar has controls:
     - 🔙 Back button
     - 🏠 Home button
     - ⬜ Recent apps
     - 📸 Screenshot
     - 🔊 Volume
     - 🔄 Rotate
     - ⚙️ Extended controls

### Keep Emulator Running

- Don't close between tests
- Subsequent launches are faster (20-30 seconds)
- Closing and reopening is slow

---

## Step 6: Set Up ADB (Android Debug Bridge)

### Add ADB to System Path

1. **Open Environment Variables**
   - Press `Win + X`, select "System"
   - Click "Advanced system settings"
   - Click "Environment Variables"

2. **Edit PATH**
   - Under "User variables" find "Path"
   - Click "Edit"
   - Click "New"
   - Add: `C:\Users\[YourName]\AppData\Local\Android\Sdk\platform-tools`
   - Click "OK" on all windows

3. **Verify ADB**
   - Open Command Prompt (cmd)
   - Type: `adb --version`
   - Should show version number

---

## Step 7: Install Punt League on Emulator

### Using Expo CLI

1. **Ensure Node.js is Installed**
   ```cmd
   node --version
   npm --version
   ```
   - If not installed, download from: https://nodejs.org/

2. **Navigate to Project**
   ```cmd
   cd path\to\punt-league
   ```

3. **Install Dependencies**
   ```cmd
   npm install
   ```

4. **Start Development Server**
   ```cmd
   npm run dev
   ```

5. **Connect to Emulator**
   - Ensure emulator is running
   - Press `a` in the terminal
   - App will install and launch on emulator

### Troubleshooting Install

If app doesn't install:

```cmd
# Check connected devices
adb devices

# Should show emulator like:
# emulator-5554   device

# If no devices, restart ADB
adb kill-server
adb start-server
```

---

## Step 8: Optimize Performance

### Emulator Settings

1. **Open Extended Controls**
   - Click ⚙️ icon in emulator sidebar
   - Or press `Ctrl + Shift + H`

2. **Settings Tab**
   - **OpenGL ES API level:** Renderer maximum
   - **OpenGL ES renderer:** Desktop native OpenGL
   - Enable "Use detected ADB location"

3. **Snapshots**
   - Enable "Quick Boot" for faster launches
   - Save snapshot after initial setup

### Windows Performance

1. **Close Unnecessary Apps**
   - Emulator uses significant resources
   - Close Chrome, Visual Studio Code when testing

2. **Allocate More RAM**
   - Edit AVD settings
   - Increase RAM to 4096 MB if you have 16GB+ system RAM

---

## Step 9: Take Screenshots

### Method 1: Emulator Built-in

1. **Navigate to desired screen in app**
2. **Click camera icon** 📸 in emulator sidebar
3. **Screenshots saved to:**
   ```
   C:\Users\[YourName]\.android\avd\Punt_League_Pixel5.avd\screenshots\
   ```

### Method 2: Windows Snipping Tool

1. **Open Snipping Tool**
   - Press `Win + Shift + S`
   - Or search for "Snipping Tool"

2. **Select Area**
   - Draw rectangle around emulator screen
   - Captures to clipboard
   - Paste into image editor

### Method 3: ADB Command

```cmd
# Take screenshot
adb exec-out screencap -p > screenshot.png

# Save to specific location
adb exec-out screencap -p > "C:\Screenshots\punt-league-home.png"
```

---

## Step 10: Multiple Emulator Configurations

### Create Additional AVDs for Testing

Different screen sizes help test responsive design:

1. **Small Phone (Pixel 4a)**
   - 5.8 inches
   - 1080 x 2340

2. **Large Phone (Pixel 7 Pro)**
   - 6.7 inches
   - 1440 x 3120

3. **Tablet (Pixel Tablet)**
   - 10.95 inches
   - 2560 x 1600

Create each from AVD Manager following same steps as Pixel 5.

---

## Common Issues & Solutions

### Emulator Won't Start

**Error: "HAXM is not installed"**
- Solution: Install HAXM from SDK Manager extras
- AMD users: Enable Windows Hypervisor Platform

**Error: "VT-x is disabled"**
- Solution: Enable virtualization in BIOS

**Emulator is very slow**
- Use x86_64 system image, not ARM
- Increase RAM allocation
- Enable hardware graphics
- Close other applications

### App Won't Install

**Error: "Could not connect to development server"**
- Ensure emulator shows in `adb devices`
- Restart Metro bundler
- Check firewall isn't blocking port 8081

**Error: "INSTALL_FAILED_INSUFFICIENT_STORAGE"**
- Increase internal storage in AVD settings
- Wipe data and restart emulator

### Emulator Crashes

- Reduce RAM allocation
- Update graphics drivers
- Use different OpenGL renderer
- Recreate AVD

---

## Quick Reference Commands

```cmd
# List connected devices
adb devices

# Install APK manually
adb install path\to\app.apk

# Uninstall app
adb uninstall com.puntleague.app

# Clear app data
adb shell pm clear com.puntleague.app

# View logs
adb logcat

# Restart ADB
adb kill-server
adb start-server

# Push file to emulator
adb push file.txt /sdcard/

# Pull file from emulator
adb pull /sdcard/file.txt

# Take screenshot
adb exec-out screencap -p > screenshot.png
```

---

## Next Steps

1. ✅ Emulator is running
2. ✅ Punt League is installed
3. 📝 Follow TESTING_GUIDE.md for feature testing
4. 📝 Use MOCK_DATA_SETUP.md to create demo account
5. 📸 Take screenshots using guide above

---

## Additional Resources

- **Android Studio Docs:** https://developer.android.com/studio/intro
- **Emulator Docs:** https://developer.android.com/studio/run/emulator
- **ADB Docs:** https://developer.android.com/tools/adb
- **Expo Docs:** https://docs.expo.dev/workflow/android-studio-emulator/

---

## Performance Tips

1. **Keep Emulator Running**
   - Don't close between tests
   - Use Quick Boot snapshots

2. **Use Hardware Acceleration**
   - HAXM for Intel
   - Hypervisor for AMD

3. **Optimize Windows**
   - Close background apps
   - Disable antivirus scanning of SDK folder
   - Use SSD for SDK and AVD storage

4. **RAM Allocation**
   - Don't exceed 50% of system RAM
   - 2GB minimum, 4GB ideal

5. **Graphics**
   - Use Hardware mode
   - Update graphics drivers
   - Disable device frame if slow

---

## Ready to Test!

Your Android emulator is now set up and ready. Head to TESTING_GUIDE.md to start comprehensive feature testing!
