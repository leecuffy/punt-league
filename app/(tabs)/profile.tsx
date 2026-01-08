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
import { User, Crown, AlertCircle, Check, Award } from 'lucide-react-native';
import { supabase } from '@/lib/supabase';
import { useSubscription } from '@/contexts/SubscriptionContext';
import { iapService } from '@/lib/iapService';
import UsernameSetup from '@/components/UsernameSetup';
import BadgesDisplay from '@/components/BadgesDisplay';

export default function ProfileScreen() {
  const { subscriptionStatus, isPremium, refreshSubscription, initializeIAP } = useSubscription();
  const [loading, setLoading] = useState(true);
  const [purchasing, setPurchasing] = useState(false);

  useEffect(() => {
    setLoading(false);
  }, []);

  async function handlePurchasePremium() {
    try {
      setPurchasing(true);
      await initializeIAP();
      const products = await iapService.getProducts();

      if (products.length === 0) {
        Alert.alert(
          'Coming Soon',
          'Premium subscriptions are available at £5.99/month when the app is published to the App Store and Google Play Store.'
        );
        return;
      }

      const monthlyProduct = products.find((p) =>
        p.productId.includes('monthly')
      );

      if (monthlyProduct) {
        const result = await iapService.purchaseSubscription(
          monthlyProduct.productId
        );

        if (result.success) {
          Alert.alert(
            'Success!',
            'Your premium subscription has been activated. Thank you for supporting the app!'
          );
          await refreshSubscription();
        } else if (result.error && result.error !== 'Purchase cancelled') {
          Alert.alert('Purchase Failed', result.error);
        }
      }
    } catch (error) {
      console.error('Error purchasing premium:', error);
      Alert.alert(
        'Coming Soon',
        'Premium subscriptions are available at £5.99/month when the app is published to the App Store and Google Play Store.'
      );
    } finally {
      setPurchasing(false);
    }
  }

  async function handleRestorePurchases() {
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
        Alert.alert(
          'No Purchases Found',
          result.error || 'No previous purchases to restore'
        );
      }
    } catch (error) {
      console.error('Error restoring:', error);
      Alert.alert('Error', 'Failed to restore purchases');
    } finally {
      setLoading(false);
    }
  }

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#007AFF" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <User size={28} color="#007AFF" />
        <Text style={styles.headerTitle}>Profile</Text>
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        <UsernameSetup />

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Premium Subscription</Text>
          {isPremium && subscriptionStatus ? (
            <View style={styles.premiumCard}>
              <View style={styles.premiumHeader}>
                <Crown size={32} color="#FFD700" fill="#FFD700" />
                <View style={styles.premiumInfo}>
                  <Text style={styles.premiumTitle}>Premium Active</Text>
                  <Text style={styles.premiumSubtitle}>
                    Thank you for your support!
                  </Text>
                </View>
              </View>
              {subscriptionStatus.expires_at && (
                <Text style={styles.expiryText}>
                  {subscriptionStatus.auto_renew ? 'Renews' : 'Expires'} on:{' '}
                  {new Date(subscriptionStatus.expires_at).toLocaleDateString()}
                </Text>
              )}
              <Text style={styles.manageText}>
                Manage your subscription in the{' '}
                {subscriptionStatus.store === 'apple' ? 'App Store' : 'Play Store'}
              </Text>
            </View>
          ) : (
            <View style={styles.premiumCard}>
              <View style={styles.premiumFeatures}>
                <Text style={styles.featuresTitle}>Premium Benefits:</Text>
                <View style={styles.featureItem}>
                  <Check size={20} color="#34C759" />
                  <Text style={styles.featureText}>
                    20 tokens daily (40 on Saturdays)
                  </Text>
                </View>
                <View style={styles.featureItem}>
                  <Check size={20} color="#34C759" />
                  <Text style={styles.featureText}>Skip all mandatory ads</Text>
                </View>
                <View style={styles.featureItem}>
                  <Check size={20} color="#34C759" />
                  <Text style={styles.featureText}>Premium badge and status</Text>
                </View>
                <View style={styles.featureItem}>
                  <Check size={20} color="#34C759" />
                  <Text style={styles.featureText}>Support app development</Text>
                </View>
              </View>

              <View style={styles.priceCard}>
                <Text style={styles.priceAmount}>£5.99</Text>
                <Text style={styles.priceperiod}>per month</Text>
              </View>

              <TouchableOpacity
                style={[
                  styles.premiumButton,
                  purchasing && styles.premiumButtonDisabled,
                ]}
                onPress={handlePurchasePremium}
                disabled={purchasing}
              >
                {purchasing ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <>
                    <Crown size={20} color="#FFFFFF" />
                    <Text style={styles.premiumButtonText}>Get Premium</Text>
                  </>
                )}
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.restoreButton}
                onPress={handleRestorePurchases}
              >
                <Text style={styles.restoreButtonText}>Restore Purchases</Text>
              </TouchableOpacity>

              <Text style={styles.disclaimerText}>
                Subscription auto-renews unless cancelled 24 hours before the end of
                the period. Manage in your device settings.
              </Text>
            </View>
          )}
        </View>

        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Award size={24} color="#007AFF" />
            <Text style={styles.sectionTitle}>My Achievements</Text>
          </View>
          <BadgesDisplay />
        </View>

        <View style={styles.infoCard}>
          <AlertCircle size={20} color="#007AFF" />
          <Text style={styles.infoText}>
            Your username is visible to other users in chat and leaderboards. Keep
            it appropriate and respectful.
          </Text>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F2F2F7',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#F2F2F7',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 16,
    paddingTop: 60,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E5E5EA',
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: '700',
    color: '#000',
  },
  content: {
    flex: 1,
  },
  section: {
    marginTop: 24,
    paddingHorizontal: 16,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#000',
  },
  premiumCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 20,
    borderWidth: 2,
    borderColor: '#FFD700',
  },
  premiumHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    marginBottom: 16,
  },
  premiumInfo: {
    flex: 1,
  },
  premiumTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: '#000',
    marginBottom: 4,
  },
  premiumSubtitle: {
    fontSize: 14,
    color: '#8E8E93',
  },
  expiryText: {
    fontSize: 14,
    color: '#8E8E93',
    marginBottom: 8,
  },
  manageText: {
    fontSize: 12,
    color: '#8E8E93',
  },
  premiumFeatures: {
    marginBottom: 20,
  },
  featuresTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#000',
    marginBottom: 12,
  },
  featureItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 8,
  },
  featureText: {
    fontSize: 15,
    color: '#000',
  },
  priceCard: {
    alignItems: 'center',
    paddingVertical: 16,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: '#E5E5EA',
    marginBottom: 20,
  },
  priceAmount: {
    fontSize: 36,
    fontWeight: '800',
    color: '#007AFF',
  },
  priceperiod: {
    fontSize: 16,
    color: '#8E8E93',
    marginTop: 4,
  },
  premiumButton: {
    backgroundColor: '#007AFF',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    padding: 16,
    borderRadius: 12,
    marginBottom: 12,
  },
  premiumButtonDisabled: {
    backgroundColor: '#C7C7CC',
  },
  premiumButtonText: {
    fontSize: 18,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  restoreButton: {
    padding: 12,
    alignItems: 'center',
    marginBottom: 12,
  },
  restoreButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#007AFF',
  },
  disclaimerText: {
    fontSize: 11,
    color: '#8E8E93',
    textAlign: 'center',
    lineHeight: 16,
  },
  infoCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    backgroundColor: '#E3F2FD',
    margin: 16,
    padding: 16,
    borderRadius: 12,
  },
  infoText: {
    flex: 1,
    fontSize: 13,
    color: '#007AFF',
    lineHeight: 18,
  },
});
