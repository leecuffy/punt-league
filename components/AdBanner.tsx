import { View, StyleSheet, Platform } from 'react-native';
import { useSubscription } from '@/contexts/SubscriptionContext';

let BannerAd: any = null;
let BannerAdSize: any = null;
let adService: any = null;

if (Platform.OS !== 'web') {
  try {
    const ads = require('react-native-google-mobile-ads');
    BannerAd = ads.BannerAd;
    BannerAdSize = ads.BannerAdSize;
    adService = require('@/lib/adService').adService;
  } catch (e) {
  }
}

interface AdBannerProps {
  size?: any;
}

export function AdBanner({ size }: AdBannerProps) {
  const { isPremium } = useSubscription();

  if (isPremium || Platform.OS === 'web' || !BannerAd || !adService) {
    return null;
  }

  const bannerSize = size || BannerAdSize?.ANCHORED_ADAPTIVE_BANNER;

  return (
    <View style={styles.container}>
      <BannerAd
        unitId={adService.getBannerId()}
        size={bannerSize}
        requestOptions={{
          requestNonPersonalizedAdsOnly: false,
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#000',
  },
});
