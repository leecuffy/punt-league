# Mobile Web Display Fixes

## Overview
This guide documents the fixes applied to make the Punt League app display correctly on mobile web browsers and Expo web preview.

## Changes Made

### 1. HTML Entry Point (`index.html`)
Created a custom HTML file with:
- Proper viewport meta tags for mobile display
- Mobile web app capability settings
- CSS fixes for 100vh mobile browser issues
- Safe area insets for notched devices
- Prevent overscroll and text selection
- Loading spinner styles

**Key viewport settings:**
```html
<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover" />
```

### 2. Web Configuration (`app.json`)
Updated web platform configuration:
- Added `backgroundColor` and `themeColor`
- Set proper viewport configuration
- Maintained metro bundler for consistency

### 3. Root Layout (`app/_layout.tsx`)
Added platform-specific container:
- Web-specific wrapper with max-width (428px)
- Centered display for larger screens
- Proper overflow handling
- Black background matching app theme

### 4. Home Screen (`app/(tabs)/index.tsx`)
Fixed header padding:
- Reduced `paddingTop` from 60px to 16px on web
- Native platforms retain 60px for safe area

### 5. Auth Screen (`app/auth.tsx`)
Fixed scroll padding:
- Reduced `paddingTop` from 60px to 24px on web
- Better vertical spacing on mobile web

### 6. Global CSS (`global.css`)
Created comprehensive mobile CSS:
- iOS-specific height fixes
- Mobile viewport fixes
- Keyboard handling
- Safe area insets
- Smooth scrolling
- Responsive max-width

## Testing

### Web Preview
1. Run: `npm run dev`
2. Press `w` to open web version
3. Open browser DevTools (F12)
4. Toggle device emulation
5. Select iPhone or Android device

### Mobile Browser
1. Build: `npm run build:web`
2. Serve the `dist` folder
3. Access from mobile device
4. Test on both iOS Safari and Android Chrome

## Known Improvements

### What Was Fixed
- ✅ App now displays within mobile viewport
- ✅ No overflow or cut-off content
- ✅ Proper header sizing on web
- ✅ Safe area handling for notched devices
- ✅ Keyboard doesn't break layout
- ✅ Smooth scrolling on mobile
- ✅ Prevents zoom on input focus

### Platform Differences
- Web version has centered max-width design (428px)
- Native apps use full screen
- Header padding adjusted for web (no status bar)
- All functionality remains consistent

## Mobile Web Considerations

### Viewport Units
- Uses `100vh`, `100dvh`, and `-webkit-fill-available`
- Handles mobile browser address bar properly
- Fixed position elements work correctly

### Touch Interactions
- Disabled tap highlight on all elements
- Smooth scrolling enabled
- Overscroll bounce disabled
- Text selection disabled on interactive elements

### Input Handling
- Font-size set to 16px (prevents iOS zoom)
- Proper keyboard avoidi ng view behavior
- Works in both portrait and landscape

## Troubleshooting

### App Not Filling Screen
- Check `index.html` is being used
- Verify viewport meta tag
- Check CSS height rules in `global.css`

### Content Cut Off
- Reduce header padding on web
- Check safe area insets
- Verify container max-height

### Keyboard Issues
- Ensure KeyboardAvoidingView is used
- Check input font-size is 16px minimum
- Verify scroll behavior on focus

## Additional Resources

- [Expo Web Documentation](https://docs.expo.dev/workflow/web/)
- [React Native Web](https://necolas.github.io/react-native-web/)
- [Mobile Viewport Guide](https://developer.mozilla.org/en-US/docs/Web/HTML/Viewport_meta_tag)
