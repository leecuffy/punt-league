#!/bin/bash

# Automated App Store Submission Script
# This script will guide you through the entire process

set -e

echo "╔════════════════════════════════════════════╗"
echo "║   Punt League - App Store Submission       ║"
echo "║   Automated Setup with EAS                 ║"
echo "╚════════════════════════════════════════════╝"
echo ""

# Check if EAS CLI is installed
if ! command -v eas &> /dev/null; then
    echo "📦 Installing EAS CLI..."
    npm install -g eas-cli
    echo "✅ EAS CLI installed"
else
    echo "✅ EAS CLI already installed"
fi

echo ""
echo "────────────────────────────────────────────"
echo "Step 1: Login to Expo"
echo "────────────────────────────────────────────"
echo ""
echo "If you don't have an Expo account, create one at:"
echo "https://expo.dev/signup"
echo ""

eas login

echo ""
echo "────────────────────────────────────────────"
echo "Step 2: Initialize EAS Project"
echo "────────────────────────────────────────────"
echo ""

eas init

echo ""
echo "────────────────────────────────────────────"
echo "Step 3: Configure Apple Credentials"
echo "────────────────────────────────────────────"
echo ""
echo "You'll need to provide:"
echo "• Your Apple ID (email)"
echo "• Your Apple ID password"
echo "• Complete 2FA if prompted"
echo ""
echo "EAS will then automatically:"
echo "• Create certificates"
echo "• Create provisioning profiles"
echo "• Store everything securely"
echo ""
read -p "Press ENTER to continue..."

eas credentials

echo ""
echo "────────────────────────────────────────────"
echo "Step 4: Build for App Store"
echo "────────────────────────────────────────────"
echo ""
echo "This will:"
echo "• Upload your code to EAS servers"
echo "• Compile your iOS app"
echo "• Sign it with certificates"
echo "• Provide a download link"
echo ""
echo "⏱️  This takes 15-20 minutes"
echo ""
read -p "Start build now? (y/n) " -n 1 -r
echo ""

if [[ $REPLY =~ ^[Yy]$ ]]; then
    echo ""
    echo "🚀 Starting production build..."
    echo ""
    eas build --platform ios --profile production

    echo ""
    echo "────────────────────────────────────────────"
    echo "Build Complete!"
    echo "────────────────────────────────────────────"
    echo ""
    echo "Next steps:"
    echo "1. Wait for the build to complete (check your email)"
    echo "2. Submit to App Store by running:"
    echo ""
    echo "   eas submit --platform ios --latest"
    echo ""
    echo "3. Or build AND submit in one command:"
    echo ""
    echo "   eas build --platform ios --profile production --auto-submit"
    echo ""
else
    echo ""
    echo "Build skipped. When ready, run:"
    echo ""
    echo "  eas build --platform ios --profile production"
    echo ""
fi

echo ""
echo "────────────────────────────────────────────"
echo "Setup Complete! 🎉"
echo "────────────────────────────────────────────"
echo ""
echo "📖 For detailed instructions, see:"
echo "   APP_STORE_AUTOMATED_SETUP.md"
echo ""
echo "🔧 Your configuration:"
echo "   Bundle ID: com.puntleague.app"
echo "   Team ID: CV63UXG6RN"
echo ""
