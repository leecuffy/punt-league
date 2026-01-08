import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Modal,
  ActivityIndicator,
  Image,
} from 'react-native';
import { FileText, X, Play } from 'lucide-react-native';
import { supabase } from '../lib/supabase';
import { useRouter } from 'expo-router';

interface RewardAd {
  id: string;
  title: string;
  token_reward: number;
  duration: number;
  image_url?: string;
}

interface InsufficientBalanceModalProps {
  visible: boolean;
  currentBalance: number;
  requiredStake: number;
  onClose: () => void;
  onEarnTokens?: () => void;
}

export function InsufficientBalanceModal({
  visible,
  currentBalance,
  requiredStake,
  onClose,
  onEarnTokens,
}: InsufficientBalanceModalProps) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [recommendedAd, setRecommendedAd] = useState<RewardAd | null>(null);
  const [adsNeeded, setAdsNeeded] = useState(0);
  const [averageReward, setAverageReward] = useState(0);
  const [dontShowAgain, setDontShowAgain] = useState(false);
  const [savingPreference, setSavingPreference] = useState(false);

  useEffect(() => {
    if (visible && currentBalance >= 0 && requiredStake > 0) {
      fetchRecommendedAd();
    }
  }, [visible, requiredStake]);

  const fetchRecommendedAd = async () => {
    setLoading(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        setLoading(false);
        return;
      }

      const today = new Date();
      today.setHours(0, 0, 0, 0);

      const { data: viewedToday } = await supabase
        .from('reward_ad_views')
        .select('ad_id')
        .eq('user_id', user.id)
        .gte('viewed_at', today.toISOString());

      const viewedAdIds = viewedToday?.map(v => v.ad_id) || [];

      const { data: ads } = await supabase
        .from('reward_ads')
        .select('*')
        .eq('active', true)
        .order('token_reward', { ascending: false });

      if (!ads || ads.length === 0) {
        setLoading(false);
        return;
      }

      const availableAds = ads.filter(ad => {
        const viewCount = viewedAdIds.filter(id => id === ad.id).length;
        return viewCount < ad.max_views_per_day;
      });

      if (availableAds.length > 0) {
        setRecommendedAd(availableAds[0]);
      }

      const totalReward = availableAds.reduce((sum, ad) => sum + ad.token_reward, 0);
      const avg = availableAds.length > 0 ? totalReward / availableAds.length : 50;
      setAverageReward(avg);

      const shortfall = requiredStake - currentBalance;
      const needed = Math.ceil(shortfall / avg);
      setAdsNeeded(needed);
    } catch (error) {
      console.error('Error fetching ads:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleWatchAds = async () => {
    if (dontShowAgain) {
      await savePreference();
    }

    if (onEarnTokens) {
      onEarnTokens();
    } else {
      router.push('/(tabs)/earn');
    }

    onClose();
  };

  const handleCancel = async () => {
    if (dontShowAgain) {
      await savePreference();
    }
    onClose();
  };

  const savePreference = async () => {
    setSavingPreference(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { error } = await supabase
        .from('user_preferences')
        .update({ show_balance_reminder: false })
        .eq('user_id', user.id);

      if (error) {
        const { error: insertError } = await supabase
          .from('user_preferences')
          .insert({
            user_id: user.id,
            show_balance_reminder: false,
          });

        if (insertError) {
          console.error('Error saving preference:', insertError);
        }
      }
    } catch (error) {
      console.error('Error saving preference:', error);
    } finally {
      setSavingPreference(false);
    }
  };

  const getBalanceColor = () => {
    if (currentBalance === 0) return '#f44336';
    if (currentBalance < requiredStake) return '#FF9800';
    return '#4CAF50';
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <View style={styles.modalContainer}>
          <TouchableOpacity
            style={styles.closeButton}
            onPress={handleCancel}
          >
            <X size={24} color="#666" />
          </TouchableOpacity>

          <View style={styles.iconContainer}>
            <FileText size={48} color="#f44336" />
          </View>

          <Text style={styles.title}>Insufficient Balance</Text>

          <View style={styles.balanceContainer}>
            <Text style={styles.balanceLabel}>Your Balance:</Text>
            <Text style={[styles.balanceValue, { color: getBalanceColor() }]}>
              {currentBalance} tokens
            </Text>
          </View>

          <View style={styles.requiredContainer}>
            <Text style={styles.requiredLabel}>Required Stake:</Text>
            <Text style={styles.requiredValue}>{requiredStake} tokens</Text>
          </View>

          <View style={styles.shortfallContainer}>
            <Text style={styles.shortfallText}>
              You need {requiredStake - currentBalance} more tokens
            </Text>
          </View>

          {loading ? (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="large" color="#4CAF50" />
            </View>
          ) : (
            <>
              {adsNeeded > 0 && (
                <View style={styles.adsNeededContainer}>
                  <Text style={styles.adsNeededText}>
                    Watch {adsNeeded} ad{adsNeeded > 1 ? 's' : ''} to earn enough tokens
                  </Text>
                  <Text style={styles.avgRewardText}>
                    (Average: {averageReward.toFixed(0)} tokens per ad)
                  </Text>
                </View>
              )}

              {recommendedAd && (
                <View style={styles.recommendedAdContainer}>
                  <Text style={styles.recommendedLabel}>Start with this ad:</Text>
                  <View style={styles.adCard}>
                    {recommendedAd.image_url && (
                      <Image
                        source={{ uri: recommendedAd.image_url }}
                        style={styles.adImage}
                        resizeMode="cover"
                      />
                    )}
                    <View style={styles.adDetails}>
                      <Text style={styles.adTitle} numberOfLines={2}>
                        {recommendedAd.title}
                      </Text>
                      <View style={styles.adMeta}>
                        <View style={styles.rewardBadge}>
                          <Text style={styles.rewardText}>
                            +{recommendedAd.token_reward} tokens
                          </Text>
                        </View>
                        <Text style={styles.durationText}>
                          {recommendedAd.duration}s
                        </Text>
                      </View>
                    </View>
                    <Play size={24} color="#4CAF50" />
                  </View>
                </View>
              )}
            </>
          )}

          <TouchableOpacity
            style={styles.watchButton}
            onPress={handleWatchAds}
            disabled={savingPreference}
          >
            {savingPreference ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.watchButtonText}>Watch Ads & Earn</Text>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.cancelButton}
            onPress={handleCancel}
            disabled={savingPreference}
          >
            <Text style={styles.cancelButtonText}>Cancel</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.dontShowContainer}
            onPress={() => setDontShowAgain(!dontShowAgain)}
          >
            <View style={[styles.checkbox, dontShowAgain && styles.checkboxChecked]}>
              {dontShowAgain && <Text style={styles.checkmark}>✓</Text>}
            </View>
            <Text style={styles.dontShowText}>Don't show this again</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalContainer: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 24,
    width: '100%',
    maxWidth: 400,
    position: 'relative',
  },
  closeButton: {
    position: 'absolute',
    top: 12,
    right: 12,
    padding: 8,
    zIndex: 10,
  },
  iconContainer: {
    alignItems: 'center',
    marginBottom: 16,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#333',
    textAlign: 'center',
    marginBottom: 20,
  },
  balanceContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    backgroundColor: '#f8f8f8',
    borderRadius: 8,
    marginBottom: 12,
  },
  balanceLabel: {
    fontSize: 16,
    color: '#666',
  },
  balanceValue: {
    fontSize: 20,
    fontWeight: 'bold',
  },
  requiredContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    backgroundColor: '#f8f8f8',
    borderRadius: 8,
    marginBottom: 12,
  },
  requiredLabel: {
    fontSize: 16,
    color: '#666',
  },
  requiredValue: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#333',
  },
  shortfallContainer: {
    padding: 12,
    backgroundColor: '#ffebee',
    borderRadius: 8,
    marginBottom: 16,
  },
  shortfallText: {
    fontSize: 16,
    color: '#f44336',
    textAlign: 'center',
    fontWeight: '600',
  },
  loadingContainer: {
    paddingVertical: 40,
  },
  adsNeededContainer: {
    padding: 16,
    backgroundColor: '#e8f5e9',
    borderRadius: 8,
    marginBottom: 16,
  },
  adsNeededText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#2e7d32',
    textAlign: 'center',
    marginBottom: 4,
  },
  avgRewardText: {
    fontSize: 14,
    color: '#4CAF50',
    textAlign: 'center',
  },
  recommendedAdContainer: {
    marginBottom: 20,
  },
  recommendedLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#666',
    marginBottom: 8,
  },
  adCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    backgroundColor: '#f8f8f8',
    borderRadius: 8,
    borderWidth: 2,
    borderColor: '#4CAF50',
  },
  adImage: {
    width: 60,
    height: 60,
    borderRadius: 8,
    marginRight: 12,
  },
  adDetails: {
    flex: 1,
  },
  adTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
    marginBottom: 6,
  },
  adMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  rewardBadge: {
    backgroundColor: '#4CAF50',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
  },
  rewardText: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#fff',
  },
  durationText: {
    fontSize: 12,
    color: '#666',
  },
  watchButton: {
    backgroundColor: '#4CAF50',
    borderRadius: 8,
    padding: 16,
    alignItems: 'center',
    marginBottom: 12,
  },
  watchButtonText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
  },
  cancelButton: {
    backgroundColor: '#f5f5f5',
    borderRadius: 8,
    padding: 16,
    alignItems: 'center',
    marginBottom: 16,
  },
  cancelButtonText: {
    color: '#666',
    fontSize: 16,
    fontWeight: '600',
  },
  dontShowContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkbox: {
    width: 20,
    height: 20,
    borderWidth: 2,
    borderColor: '#ddd',
    borderRadius: 4,
    marginRight: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  checkboxChecked: {
    backgroundColor: '#4CAF50',
    borderColor: '#4CAF50',
  },
  checkmark: {
    color: '#fff',
    fontSize: 14,
    fontWeight: 'bold',
  },
  dontShowText: {
    fontSize: 14,
    color: '#666',
  },
});
