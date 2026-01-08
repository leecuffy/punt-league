import { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  Alert,
} from 'react-native';
import {
  X,
  Crown,
  User,
  LogOut,
  RefreshCw,
  Check,
  ChevronRight,
} from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { supabase } from '@/lib/supabase';
import { useSubscription } from '@/contexts/SubscriptionContext';
import { iapService } from '@/lib/iapService';
import { colors, spacing, borderRadius } from '@/lib/theme';
import UsernameSetup from './UsernameSetup';

interface ProfileMenuProps {
  visible: boolean;
  onClose: () => void;
}

export default function ProfileMenu({ visible, onClose }: ProfileMenuProps) {
  const router = useRouter();
  const { subscriptionStatus, isPremium, refreshSubscription, initializeIAP } = useSubscription();
  const [loading, setLoading] = useState(false);
  const [userEmail, setUserEmail] = useState<string | null>(null);

  useEffect(() => {
    if (visible) {
      loadProfile();
    }
  }, [visible]);

  async function loadProfile() {
    try {
      setLoading(true);
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      setUserEmail(user.email || null);
    } catch (error) {
      console.error('Error loading profile:', error);
    } finally {
      setLoading(false);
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

  async function handleSignOut() {
    Alert.alert(
      'Sign Out',
      'Are you sure you want to sign out?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Sign Out',
          style: 'destructive',
          onPress: async () => {
            await supabase.auth.signOut();
            onClose();
            router.replace('/auth');
          },
        },
      ]
    );
  }

  function handlePremiumPress() {
    onClose();
    router.push('/subscription' as any);
  }

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <TouchableOpacity style={styles.backdrop} onPress={onClose} activeOpacity={1} />
        <View style={styles.menuContainer}>
          <View style={styles.header}>
            <View style={styles.headerLeft}>
              <View style={[styles.avatarCircle, isPremium && styles.avatarPremium]}>
                <User size={24} color={isPremium ? colors.gold : colors.primary} />
                {isPremium && (
                  <View style={styles.crownBadge}>
                    <Crown size={10} color={colors.gold} fill={colors.gold} />
                  </View>
                )}
              </View>
              <View style={styles.headerInfo}>
                <Text style={styles.headerTitle}>My Account</Text>
                {userEmail && (
                  <Text style={styles.headerEmail} numberOfLines={1}>{userEmail}</Text>
                )}
              </View>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeButton}>
              <X size={24} color={colors.text.secondary} />
            </TouchableOpacity>
          </View>

          {loading ? (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="large" color={colors.primary} />
            </View>
          ) : (
            <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>Username</Text>
                <UsernameSetup compact />
              </View>

              <View style={styles.section}>
                <Text style={styles.sectionTitle}>Premium</Text>
                <TouchableOpacity style={styles.menuItem} onPress={handlePremiumPress}>
                  <View style={styles.menuItemLeft}>
                    <View style={[styles.iconContainer, styles.premiumIcon]}>
                      <Crown size={20} color={colors.gold} />
                    </View>
                    <View style={styles.menuItemContent}>
                      <Text style={styles.menuItemTitle}>
                        {isPremium ? 'Premium Active' : 'Get Premium'}
                      </Text>
                      <Text style={styles.menuItemSubtitle}>
                        {isPremium
                          ? 'Manage your subscription'
                          : '20 tokens daily, no ads'}
                      </Text>
                    </View>
                  </View>
                  {isPremium ? (
                    <Check size={20} color={colors.success} />
                  ) : (
                    <ChevronRight size={20} color={colors.text.secondary} />
                  )}
                </TouchableOpacity>
              </View>

              <View style={styles.section}>
                <Text style={styles.sectionTitle}>Purchases</Text>
                <TouchableOpacity
                  style={styles.menuItem}
                  onPress={handleRestorePurchases}
                  disabled={loading}
                >
                  <View style={styles.menuItemLeft}>
                    <View style={styles.iconContainer}>
                      <RefreshCw size={20} color={colors.primary} />
                    </View>
                    <View style={styles.menuItemContent}>
                      <Text style={styles.menuItemTitle}>Restore Purchases</Text>
                      <Text style={styles.menuItemSubtitle}>
                        Restore previous subscriptions
                      </Text>
                    </View>
                  </View>
                  <ChevronRight size={20} color={colors.text.secondary} />
                </TouchableOpacity>
              </View>

              <View style={styles.section}>
                <TouchableOpacity style={styles.signOutButton} onPress={handleSignOut}>
                  <LogOut size={20} color={colors.error} />
                  <Text style={styles.signOutText}>Sign Out</Text>
                </TouchableOpacity>
              </View>
            </ScrollView>
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    justifyContent: 'flex-start',
    alignItems: 'flex-end',
    paddingTop: 100,
    paddingRight: spacing.md,
  },
  backdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  menuContainer: {
    backgroundColor: colors.darkCard,
    borderRadius: borderRadius.xl,
    width: 320,
    maxHeight: '70%',
    borderWidth: 1,
    borderColor: colors.border.dark,
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border.dark,
    backgroundColor: colors.darkSurface,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    flex: 1,
  },
  avatarCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.darkBg,
    borderWidth: 2,
    borderColor: colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  avatarPremium: {
    borderColor: colors.gold,
    backgroundColor: 'rgba(255, 215, 0, 0.1)',
  },
  crownBadge: {
    position: 'absolute',
    top: -4,
    right: -4,
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: colors.black,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.gold,
  },
  headerInfo: {
    flex: 1,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.text.primary,
  },
  headerEmail: {
    fontSize: 12,
    color: colors.text.secondary,
    marginTop: 2,
  },
  closeButton: {
    padding: spacing.xs,
  },
  loadingContainer: {
    padding: spacing.xl,
    alignItems: 'center',
  },
  content: {
    flex: 1,
  },
  section: {
    padding: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border.dark,
  },
  sectionTitle: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.text.secondary,
    textTransform: 'uppercase',
    marginBottom: spacing.sm,
    letterSpacing: 0.5,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.sm,
  },
  menuItemLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    flex: 1,
  },
  iconContainer: {
    width: 40,
    height: 40,
    borderRadius: borderRadius.md,
    backgroundColor: colors.darkBg,
    justifyContent: 'center',
    alignItems: 'center',
  },
  premiumIcon: {
    backgroundColor: 'rgba(255, 215, 0, 0.15)',
  },
  menuItemContent: {
    flex: 1,
  },
  menuItemTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.text.primary,
  },
  menuItemSubtitle: {
    fontSize: 13,
    color: colors.text.secondary,
    marginTop: 2,
  },
  signOutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.md,
    backgroundColor: 'rgba(255, 59, 48, 0.1)',
    borderRadius: borderRadius.md,
  },
  signOutText: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.error,
  },
});
