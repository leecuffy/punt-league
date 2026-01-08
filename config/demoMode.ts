/**
 * Demo Mode Configuration
 *
 * This enables testing the app without native modules (camera, Facebook, IAP)
 * Set DEMO_MODE to true when testing in web or Expo Go
 */

import { Platform } from 'react-native';

// Automatically enable demo mode on web or when testing
export const DEMO_MODE = Platform.OS === 'web' || __DEV__;

// Feature flags for testing
export const FEATURE_FLAGS = {
  // Enable/disable specific features for testing
  ENABLE_FACEBOOK_AUTH: Platform.OS !== 'web',
  ENABLE_CAMERA: Platform.OS !== 'web',
  ENABLE_IAP: Platform.OS !== 'web',

  // Mock data settings
  USE_MOCK_DATA: false, // Set to true to use pre-populated mock data
  AUTO_LOGIN_DEMO_USER: false, // Set to true to skip login in demo mode

  // Testing helpers
  SHOW_DEBUG_INFO: __DEV__,
  ENABLE_QUICK_NAVIGATION: __DEV__,
};

// Demo user credentials for quick testing
export const DEMO_CREDENTIALS = {
  email: 'demo@puntleague.com',
  password: 'DemoUser123!',
  username: 'DemoPlayer',
};

// Mock balances for demo mode
export const DEMO_BALANCES = {
  initial_tokens: 5000,
  premium_subscriber: true,
};

/**
 * Check if a feature is available in current environment
 */
export function isFeatureAvailable(feature: keyof typeof FEATURE_FLAGS): boolean {
  return FEATURE_FLAGS[feature];
}

/**
 * Get appropriate error message for unavailable features
 */
export function getUnavailableFeatureMessage(feature: string): string {
  if (Platform.OS === 'web') {
    return `${feature} is not available in web preview. Please use the mobile app or Android emulator.`;
  }
  return `${feature} requires a custom development build. Please use a development build or production app.`;
}

// Export platform info for debugging
export const PLATFORM_INFO = {
  os: Platform.OS,
  version: Platform.Version,
  isDev: __DEV__,
  demoMode: DEMO_MODE,
};
