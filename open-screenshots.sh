#!/bin/bash

# Quick Screenshot Opener for Punt League
# This script opens all screenshot HTML files for easy capture

echo "🎯 Opening Punt League Screenshots..."
echo ""
echo "Screenshots will open in your default browser."
echo "Use your browser's screenshot tool or DevTools to capture them."
echo ""

PROJECT_DIR="/tmp/cc-agent/61102925/project"

# Check if running in a terminal with display
if [ -z "$DISPLAY" ] && [ -z "$BROWSER" ]; then
    echo "⚠️  No display detected. Please open these files manually:"
    echo ""
    echo "📱 Screenshot Files:"
    ls -1 "$PROJECT_DIR/screenshots/"*.html
    echo ""
    echo "🎨 Screenshot Generator:"
    echo "$PROJECT_DIR/app-store-assets/screenshot-generator.html"
    exit 0
fi

# Open screenshot files
echo "Opening screenshot HTML files..."

for file in "$PROJECT_DIR/screenshots/"*.html; do
    if [ -f "$file" ]; then
        filename=$(basename "$file")
        echo "  ✅ Opening: $filename"

        # Try different methods to open browser
        if command -v xdg-open > /dev/null; then
            xdg-open "$file" 2>/dev/null &
        elif command -v open > /dev/null; then
            open "$file" 2>/dev/null &
        elif command -v start > /dev/null; then
            start "$file" 2>/dev/null &
        else
            echo "  ⚠️  Could not auto-open. Please open manually: $file"
        fi

        sleep 0.5
    fi
done

echo ""
echo "✨ Done! Screenshots should be opening in your browser."
echo ""
echo "📸 To capture screenshots:"
echo "   1. Press F12 to open DevTools"
echo "   2. Toggle device toolbar (Ctrl+Shift+M)"
echo "   3. Select 'iPhone 17 Pro Max' or desired device"
echo "   4. Use DevTools screenshot feature or browser extension"
echo ""
echo "🎨 For App Store screenshots, also open:"
echo "   $PROJECT_DIR/app-store-assets/screenshot-generator.html"
