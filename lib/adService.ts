import { Platform } from 'react-native';
import { supabase } from './supabase';

let mobileAds: any = null;
let TestIds: any = { BANNER: '', INTERSTITIAL: '', REWARDED: '' };
let InterstitialAd: any = null;
let RewardedAd: any = null;
let RewardedAdEventType: any = {};
let AdEventType: any = {};
let MaxAdContentRating: any = {};

if (Platform.OS !== 'web') {
  try {
    const ads = require('react-native-google-mobile-ads');
    mobileAds = ads.default;
    TestIds = ads.TestIds;
    InterstitialAd = ads.InterstitialAd;
    RewardedAd = ads.RewardedAd;
    RewardedAdEventType = ads.RewardedAdEventType;
    AdEventType = ads.AdEventType;
    MaxAdContentRating = ads.MaxAdContentRating;
  } catch (e) {
  }
}

export interface AdConfig {
  bannerId: string;
  interstitialId: string;
  rewardedId: string;
}

class AdService {
  private initialized = false;
  private interstitialAd: any = null;
  private rewardedAd: any = null;
  private isPremiumUser = false;

  private readonly config: AdConfig = Platform.select({
    ios: {
      bannerId: __DEV__ ? TestIds.BANNER : 'ca-app-pub-9673386711290863/6214376280',
      interstitialId: __DEV__ ? TestIds.INTERSTITIAL : 'ca-app-pub-9673386711290863/5308488727',
      rewardedId: __DEV__ ? TestIds.REWARDED : 'ca-app-pub-9673386711290863/4610824037',
    },
    android: {
      bannerId: __DEV__ ? TestIds.BANNER : 'ca-app-pub-9673386711290863/3409423005',
      interstitialId: __DEV__ ? TestIds.INTERSTITIAL : 'ca-app-pub-9673386711290863/3305141916',
      rewardedId: __DEV__ ? TestIds.REWARDED : 'ca-app-pub-9673386711290863/2134518710',
    },
  }) || {
    bannerId: TestIds.BANNER,
    interstitialId: TestIds.INTERSTITIAL,
    rewardedId: TestIds.REWARDED,
  };

  async initialize() {
    if (this.initialized || Platform.OS === 'web' || !mobileAds) {
      return;
    }

    try {
      if (Platform.OS === 'ios') {
        const TrackingTransparency = require('expo-tracking-transparency');
        const { status } = await TrackingTransparency.requestTrackingPermissionsAsync();

        if (status === 'granted') {
          console.log('Tracking permission granted');
        }
      }

      await mobileAds().initialize();

      await mobileAds().setRequestConfiguration({
        maxAdContentRating: MaxAdContentRating.PG,
        tagForChildDirectedTreatment: false,
        tagForUnderAgeOfConsent: false,
      });

      this.initialized = true;
      console.log('AdMob initialized successfully');
    } catch (error) {
      console.error('Failed to initialize AdMob:', error);
    }
  }

  async checkPremiumStatus(userId: string) {
    try {
      const { data } = await supabase
        .from('user_subscriptions')
        .select('is_active, expires_at')
        .eq('user_id', userId)
        .maybeSingle();

      if (data && data.is_active && new Date(data.expires_at) > new Date()) {
        this.isPremiumUser = true;
      } else {
        this.isPremiumUser = false;
      }
    } catch (error) {
      console.error('Error checking premium status:', error);
      this.isPremiumUser = false;
    }
  }

  shouldShowAds(): boolean {
    return !this.isPremiumUser && Platform.OS !== 'web';
  }

  getBannerId(): string {
    return this.config.bannerId;
  }

  getInterstitialId(): string {
    return this.config.interstitialId;
  }

  getRewardedId(): string {
    return this.config.rewardedId;
  }

  async loadInterstitial(): Promise<void> {
    if (!this.shouldShowAds() || !this.initialized || !InterstitialAd) {
      return;
    }

    try {
      this.interstitialAd = InterstitialAd.createForAdRequest(this.config.interstitialId);

      return new Promise((resolve, reject) => {
        const unsubscribeLoaded = this.interstitialAd?.addAdEventListener(
          AdEventType.LOADED,
          () => {
            unsubscribeLoaded?.();
            resolve();
          }
        );

        const unsubscribeError = this.interstitialAd?.addAdEventListener(
          AdEventType.ERROR,
          (error: any) => {
            unsubscribeError?.();
            reject(error);
          }
        );

        this.interstitialAd?.load();
      });
    } catch (error) {
      console.error('Failed to load interstitial ad:', error);
      throw error;
    }
  }

  async showInterstitial(): Promise<void> {
    if (!this.shouldShowAds() || !this.interstitialAd) {
      return;
    }

    try {
      await this.interstitialAd.show();
      this.interstitialAd = null;
    } catch (error) {
      console.error('Failed to show interstitial ad:', error);
    }
  }

  async loadRewarded(): Promise<void> {
    if (!this.initialized || Platform.OS === 'web' || !RewardedAd) {
      return;
    }

    try {
      this.rewardedAd = RewardedAd.createForAdRequest(this.config.rewardedId);

      return new Promise((resolve, reject) => {
        const unsubscribeLoaded = this.rewardedAd?.addAdEventListener(
          RewardedAdEventType.LOADED,
          () => {
            unsubscribeLoaded?.();
            resolve();
          }
        );

        const unsubscribeError = this.rewardedAd?.addAdEventListener(
          AdEventType.ERROR,
          (error: any) => {
            unsubscribeError?.();
            reject(error);
          }
        );

        this.rewardedAd?.load();
      });
    } catch (error) {
      console.error('Failed to load rewarded ad:', error);
      throw error;
    }
  }

  async showRewarded(onRewarded: (amount: number) => void): Promise<void> {
    if (!this.rewardedAd) {
      throw new Error('Rewarded ad not loaded');
    }

    try {
      const unsubscribe = this.rewardedAd.addAdEventListener(
        RewardedAdEventType.EARNED_REWARD,
        (reward: any) => {
          unsubscribe();
          onRewarded(reward.amount);
        }
      );

      await this.rewardedAd.show();
      this.rewardedAd = null;
    } catch (error) {
      console.error('Failed to show rewarded ad:', error);
      throw error;
    }
  }
}

export const adService = new AdService();
