import { Platform } from 'react-native';
import { supabase } from './supabase';

// Dynamically import react-native-iap only on native platforms
let RNIap: any = null;
if (Platform.OS !== 'web') {
  try {
    RNIap = require('react-native-iap');
  } catch (error) {
    console.log('react-native-iap not available (Expo Go or dev build required)');
  }
}

export interface SubscriptionProduct {
  productId: string;
  title: string;
  description: string;
  price: string;
  currency: string;
  localizedPrice: string;
}

export interface PurchaseResult {
  success: boolean;
  subscription?: any;
  error?: string;
}

const PRODUCT_IDS = Platform.select({
  ios: [
    'com.puntleague.premium.monthly',
    'com.puntleague.premium.yearly',
  ],
  android: [
    'com.puntleague.premium.monthly',
    'com.puntleague.premium.yearly',
  ],
  default: [],
});

let purchaseUpdateSubscription: any = null;
let purchaseErrorSubscription: any = null;

export const iapService = {
  async initializePurchases(): Promise<boolean> {
    if (Platform.OS === 'web' || !RNIap) {
      console.log('IAP not available on web platform');
      return false;
    }

    try {
      const result = await RNIap.initConnection();
      console.log('IAP Connection initialized:', result);

      await this.setupPurchaseListeners();

      return true;
    } catch (error) {
      console.error('Error initializing IAP:', error);
      return false;
    }
  },

  setupPurchaseListeners() {
    if (Platform.OS === 'web' || !RNIap) {
      return;
    }

    if (purchaseUpdateSubscription) {
      purchaseUpdateSubscription.remove();
    }
    if (purchaseErrorSubscription) {
      purchaseErrorSubscription.remove();
    }

    purchaseUpdateSubscription = RNIap.purchaseUpdatedListener(
      async (purchase: any) => {
        console.log('Purchase updated:', purchase);
        try {
          await this.validateReceipt(purchase);

          if (Platform.OS === 'ios') {
            await RNIap.finishTransaction({
              purchase,
              isConsumable: false,
            });
          } else if (Platform.OS === 'android') {
            await RNIap.acknowledgePurchaseAndroid(purchase.purchaseToken!);
          }
        } catch (error) {
          console.error('Error processing purchase:', error);
        }
      }
    );

    purchaseErrorSubscription = RNIap.purchaseErrorListener((error: any) => {
      console.error('Purchase error:', error);
    });
  },

  async getProducts(): Promise<SubscriptionProduct[]> {
    if (Platform.OS === 'web' || !RNIap) {
      return [];
    }

    try {
      if (!PRODUCT_IDS || PRODUCT_IDS.length === 0) {
        return [];
      }

      const products = await RNIap.getSubscriptions(PRODUCT_IDS);

      return products.map((product: any) => ({
        productId: product.productId,
        title: product.title || '',
        description: product.description || '',
        price: product.price || '',
        currency: product.currency || 'USD',
        localizedPrice: product.localizedPrice || product.price || '',
      }));
    } catch (error) {
      console.error('Error fetching products:', error);
      return [];
    }
  },

  async purchaseSubscription(productId: string): Promise<PurchaseResult> {
    if (Platform.OS === 'web' || !RNIap) {
      return {
        success: false,
        error: 'In-app purchases not available on web',
      };
    }

    try {
      const purchase = await RNIap.requestSubscription(productId);

      return {
        success: true,
        subscription: purchase,
      };
    } catch (error: any) {
      console.error('Error purchasing subscription:', error);

      if (error.code === 'E_USER_CANCELLED') {
        return {
          success: false,
          error: 'Purchase cancelled',
        };
      }

      return {
        success: false,
        error: error.message || 'Purchase failed',
      };
    }
  },

  async restorePurchases(): Promise<PurchaseResult> {
    if (Platform.OS === 'web' || !RNIap) {
      return {
        success: false,
        error: 'In-app purchases not available on web',
      };
    }

    try {
      const purchases = await RNIap.getAvailablePurchases();
      console.log('Available purchases:', purchases);

      if (purchases.length === 0) {
        return {
          success: false,
          error: 'No previous purchases found',
        };
      }

      for (const purchase of purchases) {
        await this.validateReceipt(purchase);
      }

      return {
        success: true,
      };
    } catch (error: any) {
      console.error('Error restoring purchases:', error);
      return {
        success: false,
        error: error.message || 'Failed to restore purchases',
      };
    }
  },

  async validateReceipt(purchase: any): Promise<void> {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        throw new Error('User not authenticated');
      }

      const store = Platform.OS === 'ios' ? 'apple' : 'google';
      const receiptData = {
        transactionId: purchase.transactionId,
        productId: purchase.productId,
        purchaseToken: (purchase as any).purchaseToken,
        transactionDate: (purchase as any).transactionDate,
      };

      const response = await fetch(
        `${process.env.EXPO_PUBLIC_SUPABASE_URL}/functions/v1/validate-receipt`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY}`,
          },
          body: JSON.stringify({
            user_id: user.id,
            store,
            receipt_data: receiptData,
          }),
        }
      );

      if (!response.ok) {
        throw new Error('Receipt validation failed');
      }

      const result = await response.json();
      console.log('Receipt validation result:', result);
    } catch (error) {
      console.error('Error validating receipt:', error);
      throw error;
    }
  },

  async endConnection(): Promise<void> {
    if (Platform.OS === 'web' || !RNIap) {
      return;
    }

    try {
      if (purchaseUpdateSubscription) {
        purchaseUpdateSubscription.remove();
        purchaseUpdateSubscription = null;
      }
      if (purchaseErrorSubscription) {
        purchaseErrorSubscription.remove();
        purchaseErrorSubscription = null;
      }

      await RNIap.endConnection();
      console.log('IAP Connection ended');
    } catch (error) {
      console.error('Error ending IAP connection:', error);
    }
  },
};
