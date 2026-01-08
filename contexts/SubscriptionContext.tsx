import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { supabase } from '@/lib/supabase';
import { iapService } from '@/lib/iapService';

interface SubscriptionStatus {
  is_premium: boolean;
  subscription_id?: string;
  plan_id?: string;
  store?: string;
  expires_at?: string;
  auto_renew?: boolean;
  daily_tokens: number;
  ad_free_betting: boolean;
}

interface SubscriptionContextType {
  subscriptionStatus: SubscriptionStatus | null;
  isLoading: boolean;
  isPremium: boolean;
  refreshSubscription: () => Promise<void>;
  initializeIAP: () => Promise<void>;
}

const SubscriptionContext = createContext<SubscriptionContextType | undefined>(undefined);

export function SubscriptionProvider({ children }: { children: ReactNode }) {
  const [subscriptionStatus, setSubscriptionStatus] = useState<SubscriptionStatus | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [iapInitialized, setIapInitialized] = useState(false);

  useEffect(() => {
    loadSubscriptionStatus();
  }, []);

  async function initializeIAP() {
    if (iapInitialized) return;

    try {
      const success = await iapService.initializePurchases();
      if (success) {
        setIapInitialized(true);
      }
    } catch (error) {
      console.error('Error initializing IAP:', error);
    }
  }

  async function loadSubscriptionStatus() {
    try {
      setIsLoading(true);

      // Add timeout to prevent hanging
      const timeoutPromise = new Promise((_, reject) =>
        setTimeout(() => reject(new Error('Timeout')), 5000)
      );

      const userPromise = supabase.auth.getUser();

      const { data: { user } } = await Promise.race([userPromise, timeoutPromise]) as any;

      if (!user) {
        setSubscriptionStatus({
          is_premium: false,
          daily_tokens: 10,
          ad_free_betting: false,
        });
        setIsLoading(false);
        return;
      }

      // Try to get subscription status with timeout
      const rpcPromise = supabase.rpc('get_user_subscription_status', {
        p_user_id: user.id,
      });

      const { data, error } = await Promise.race([rpcPromise, timeoutPromise]) as any;

      if (error) throw error;

      setSubscriptionStatus(data as SubscriptionStatus);
    } catch (error) {
      console.warn('Subscription status unavailable, using defaults');
      setSubscriptionStatus({
        is_premium: false,
        daily_tokens: 10,
        ad_free_betting: false,
      });
    } finally {
      setIsLoading(false);
    }
  }

  async function refreshSubscription() {
    await loadSubscriptionStatus();
  }

  const isPremium = subscriptionStatus?.is_premium || false;

  return (
    <SubscriptionContext.Provider
      value={{
        subscriptionStatus,
        isLoading,
        isPremium,
        refreshSubscription,
        initializeIAP,
      }}
    >
      {children}
    </SubscriptionContext.Provider>
  );
}

export function useSubscription() {
  const context = useContext(SubscriptionContext);
  if (context === undefined) {
    throw new Error('useSubscription must be used within a SubscriptionProvider');
  }
  return context;
}
