#!/bin/bash

echo "🚀 Starting Expo with tunnel mode for Expo Go"
echo "=============================================="
echo ""
echo "This will:"
echo "  ✅ Clear the cache"
echo "  ✅ Use tunnel mode for better connectivity"
echo "  ✅ Work across different networks"
echo ""
echo "After it starts:"
echo "  1. Open Expo Go app on your phone"
echo "  2. Scan the QR code"
echo "  3. Wait 10 seconds for app to load"
echo ""
echo "Starting now..."
echo ""

npx expo start --clear --tunnel
