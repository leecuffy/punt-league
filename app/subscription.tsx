import { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { useRouter } from 'expo-router';
import { X, Crown, Check, Zap, Shield, Gift } from 'lucide-react-native';
import { useSubscription } from '@/contexts/SubscriptionContext';
import { iapService, SubscriptionProduct } from '@/lib/iapService';
import { colors, spacing } from '@/lib/theme';

export default function SubscriptionScreen() {
  const router = useRouter();
  const { subscriptionStatus, isPremium, refreshSubscription, initializeIAP } = useSubscription();
  const [products, setProducts] = useState<SubscriptionProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [purchasing, setPurchasing] = useState<string | null>(null);

  useEffect(() => {
    loadProducts();
  }, []);

  async function loadProducts() {
    try {
      setLoading(true);
      await initializeIAP();
      const availableProducts = await iapService.getProducts();
      setProducts(availableProducts);
    } catch (error) {
      console.error('Error loading products:', error);
      Alert.alert('Error', 'Failed to load subscription options');
    } finally {
      setLoading(false);
    }
  }

  async function handlePurchase(productId: string) {
    try {
      setPurchasing(productId);
      const result = await iapService.purchaseSubscription(productId);

      if (result.success) {
        Alert.alert(
          'Success!',
          'Your subscription has been activated. Thank you for supporting Punt League!',
          [{ text: 'OK', onPress: () => {
            refreshSubscription();
            router.back();
          }}]
        );
      } else if (result.error && result.error !== 'Purchase cancelled') {
        Alert.alert('Purchase Failed', result.error);
      }
    } catch (error) {
      console.error('Error purchasing:', error);
      Alert.alert('Error', 'Failed to process purchase');
    } finally {
      setPurchasing(null);
    }
  }

  async function handleRestore() {
    try {
      setLoading(true);
      const result = await iapService.restorePurchases();

      if (result.success) {
        Alert.alert(
          'Success',
          'Your purchases have been restored!',
          [{ text: 'OK', onPress: () => refreshSubscription() }]
        );
      } else {
        Alert.alert('No Purchases Found', result.error || 'No previous purchases to restore');
      }
    } catch (error) {
      console.error('Error restoring:', error);
      Alert.alert('Error', 'Failed to restore purchases');
    } finally {
      setLoading(false);
    }
  }

  const premiumBenefits = [
    { icon: <Zap size={24} color={colors.gold} />, text: '20 tokens daily (40 on Saturdays)' },
    { icon: <Shield size={24} color={colors.gold} />, text: 'Skip all mandatory betting ads' },
    { icon: <Gift size={24} color={colors.gold} />, text: 'Support app development' },
    { icon: <Crown size={24} color={colors.gold} />, text: 'Premium badge and status' },
  ];

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Premium Subscription</Text>
        <TouchableOpacity onPress={() => router.back()} style={styles.closeButton}>
          <X size={24} color={colors.primary} />
        </TouchableOpacity>
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {isPremium && subscriptionStatus ? (
          <View style={styles.premiumStatusCard}>
            <View style={styles.premiumHeader}>
              <Crown size={32} color={colors.gold} fill={colors.gold} />
              <Text style={styles.premiumTitle}>Premium Active</Text>
            </View>
            <Text style={styles.premiumText}>
              Thank you for supporting Punt League!
            </Text>
            {subscriptionStatus.expires_at && (
              <Text style={styles.expiryText}>
                {subscriptionStatus.auto_renew ? 'Renews' : 'Expires'} on:{' '}
                {new Date(subscriptionStatus.expires_at).toLocaleDateString()}
              </Text>
            )}
            <Text style={styles.manageText}>
              Manage your subscription in the {subscriptionStatus.store === 'apple' ? 'App Store' : 'Play Store'}
            </Text>
          </View>
        ) : (
          <>
            <View style={styles.heroSection}>
              <Crown size={64} color={colors.gold} fill={colors.gold} />
              <Text style={styles.heroTitle}>Upgrade to Premium</Text>
              <Text style={styles.heroSubtitle}>
                Get more tokens, skip ads, and support the app
              </Text>
            </View>

            <View style={styles.benefitsSection}>
              <Text style={styles.benefitsTitle}>Premium Benefits</Text>
              {premiumBenefits.map((benefit, index) => (
                <View key={index} style={styles.benefitItem}>
                  <View style={styles.benefitIcon}>{benefit.icon}</View>
                  <Text style={styles.benefitText}>{benefit.text}</Text>
                  <Check size={20} color={colors.success} />
                </View>
              ))}
            </View>

            {loading ? (
              <View style={styles.loadingContainer}>
                <ActivityIndicator size="large" color={colors.primary} />
                <Text style={styles.loadingText}>Loading subscription options...</Text>
              </View>
            ) : (
              <View style={styles.plansSection}>
                <Text style={styles.plansTitle}>Choose Your Plan</Text>
                {products.map((product) => {
                  const isYearly = product.productId.includes('yearly');
                  const isPurchasing = purchasing === product.productId;

                  return (
                    <TouchableOpacity
                      key={product.productId}
                      style={[styles.planCard, isYearly && styles.planCardPopular]}
                      onPress={() => handlePurchase(product.productId)}
                      disabled={isPurchasing}
                      activeOpacity={0.7}
                    >
                      {isYearly && (
                        <View style={styles.popularBadge}>
                          <Text style={styles.popularText}>BEST VALUE</Text>
                        </View>
                      )}
                      <View style={styles.planHeader}>
                        <Text style={styles.planName}>
                          {isYearly ? 'Premium Yearly' : 'Premium Monthly'}
                        </Text>
                        <Text style={styles.planPrice}>{product.localizedPrice}</Text>
                      </View>
                      <Text style={styles.planDescription}>
                        {isYearly
                          ? 'Save 40% with the yearly plan'
                          : 'Billed monthly, cancel anytime'}
                      </Text>
                      {isPurchasing ? (
                        <View style={styles.purchasingButton}>
                          <ActivityIndicator size="small" color={colors.black} />
                          <Text style={styles.buttonText}>Processing...</Text>
                        </View>
                      ) : (
                        <View style={styles.subscribeButton}>
                          <Text style={styles.buttonText}>Subscribe</Text>
                        </View>
                      )}
                    </TouchableOpacity>
                  );
                })}
              </View>
            )}
          </>
        )}

        <TouchableOpacity
          style={styles.restoreButton}
          onPress={handleRestore}
          disabled={loading}
        >
          <Text style={styles.restoreButtonText}>Restore Purchases</Text>
        </TouchableOpacity>

        <View style={styles.footerInfo}>
          <Text style={styles.footerText}>
            Subscriptions auto-renew unless cancelled at least 24 hours before the end of the
            current period. Manage your subscription in your device's settings.
          </Text>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.black,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: spacing.md,
    paddingTop: spacing.xl + spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border.dark,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: '800',
    color: colors.primary,
  },
  closeButton: {
    padding: spacing.xs,
  },
  content: {
    flex: 1,
  },
  premiumStatusCard: {
    margin: spacing.md,
    padding: spacing.lg,
    backgroundColor: colors.darkCard,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: colors.gold,
    alignItems: 'center',
  },
  premiumHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginBottom: spacing.md,
  },
  premiumTitle: {
    fontSize: 28,
    fontWeight: '800',
    color: colors.gold,
  },
  premiumText: {
    fontSize: 16,
    color: colors.text.primary,
    textAlign: 'center',
    marginBottom: spacing.sm,
  },
  expiryText: {
    fontSize: 14,
    color: colors.text.secondary,
    marginBottom: spacing.md,
  },
  manageText: {
    fontSize: 12,
    color: colors.text.muted,
    textAlign: 'center',
  },
  heroSection: {
    alignItems: 'center',
    padding: spacing.xl,
    paddingBottom: spacing.lg,
  },
  heroTitle: {
    fontSize: 32,
    fontWeight: '800',
    color: colors.primary,
    marginTop: spacing.md,
    marginBottom: spacing.sm,
  },
  heroSubtitle: {
    fontSize: 16,
    color: colors.text.secondary,
    textAlign: 'center',
  },
  benefitsSection: {
    margin: spacing.md,
    marginTop: 0,
    padding: spacing.lg,
    backgroundColor: colors.darkCard,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border.dark,
  },
  benefitsTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: colors.primary,
    marginBottom: spacing.md,
  },
  benefitItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.md,
    gap: spacing.md,
  },
  benefitIcon: {
    width: 32,
    height: 32,
    justifyContent: 'center',
    alignItems: 'center',
  },
  benefitText: {
    flex: 1,
    fontSize: 16,
    color: colors.text.primary,
  },
  loadingContainer: {
    padding: spacing.xl,
    alignItems: 'center',
  },
  loadingText: {
    marginTop: spacing.md,
    fontSize: 14,
    color: colors.text.secondary,
  },
  plansSection: {
    margin: spacing.md,
  },
  plansTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: colors.primary,
    marginBottom: spacing.md,
  },
  planCard: {
    padding: spacing.lg,
    backgroundColor: colors.darkCard,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: colors.border.dark,
    marginBottom: spacing.md,
    position: 'relative',
  },
  planCardPopular: {
    borderColor: colors.gold,
    backgroundColor: 'rgba(255, 215, 0, 0.05)',
  },
  popularBadge: {
    position: 'absolute',
    top: -12,
    left: '50%',
    transform: [{ translateX: -50 }],
    backgroundColor: colors.gold,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: 12,
  },
  popularText: {
    fontSize: 12,
    fontWeight: '800',
    color: colors.black,
  },
  planHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  planName: {
    fontSize: 20,
    fontWeight: '700',
    color: colors.primary,
  },
  planPrice: {
    fontSize: 24,
    fontWeight: '800',
    color: colors.primary,
  },
  planDescription: {
    fontSize: 14,
    color: colors.text.secondary,
    marginBottom: spacing.md,
  },
  subscribeButton: {
    backgroundColor: colors.primary,
    padding: spacing.md,
    borderRadius: 12,
    alignItems: 'center',
  },
  purchasingButton: {
    backgroundColor: colors.primary,
    padding: spacing.md,
    borderRadius: 12,
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  buttonText: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.black,
  },
  restoreButton: {
    margin: spacing.md,
    padding: spacing.md,
    alignItems: 'center',
  },
  restoreButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.primary,
  },
  footerInfo: {
    margin: spacing.md,
    marginTop: 0,
    padding: spacing.lg,
  },
  footerText: {
    fontSize: 12,
    color: colors.text.muted,
    textAlign: 'center',
    lineHeight: 18,
  },
});
