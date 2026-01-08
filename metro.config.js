const { getDefaultConfig } = require('expo/metro-config');
const path = require('path');

const config = getDefaultConfig(__dirname);

const nativeModuleMocks = {
  'react-native-google-mobile-ads': path.resolve(__dirname, 'lib/mocks/react-native-google-mobile-ads.ts'),
  'react-native-iap': path.resolve(__dirname, 'lib/mocks/react-native-iap.ts'),
};

config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (platform === 'web') {
    const mockPath = nativeModuleMocks[moduleName];
    if (mockPath) {
      return {
        filePath: mockPath,
        type: 'sourceFile',
      };
    }

    for (const [nativeMod, mockFile] of Object.entries(nativeModuleMocks)) {
      if (moduleName.startsWith(nativeMod + '/')) {
        return {
          filePath: mockFile,
          type: 'sourceFile',
        };
      }
    }
  }

  return context.resolveRequest(context, moduleName, platform);
};

module.exports = config;
