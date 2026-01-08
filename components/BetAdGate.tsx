import { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  Image,
  ActivityIndicator,
} from 'react-native';
import { X, Play, Lock, Check, Eye, Crown } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { supabase } from '@/lib/supabase';
import { useSubscription } from '@/contexts/SubscriptionContext';
import { colors } from '@/lib/theme';

interface MandatoryAd {
  id: string;
  title: string;
  description: string;
  image_url: string;
  duration_seconds: number;
}

interface BetAdGateProps {
  visible: boolean;
  onClose: () => void;
  onAdsCompleted: () => void;
}

export default function BetAdGate({ visible, onClose, onAdsCompleted }: BetAdGateProps) {
  const router = useRouter();
  const { isPremium } = useSubscription();
  const [loading, setLoading] = useState(true);
  const [ads, setAds] = useState<MandatoryAd[]>([]);
  const [adsWatched, setAdsWatched] = useState(0);
  const [adsRequired, setAdsRequired] = useState(2);
  const [betsPlaced, setBetsPlaced] = useState(0);
  const [currentAdIndex, setCurrentAdIndex] = useState<number | null>(null);
  const [watching, setWatching] = useState(false);
  const [timeLeft, setTimeLeft] = useState(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (visible) {
      if (isPremium) {
        onAdsCompleted();
      } else {
        checkAdStatus();
        loadMandatoryAds();
      }
    }
    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
      }
    };
  }, [visible, isPremium]);

  async function checkAdStatus() {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data } = await supabase.rpc('get_bet_ad_requirement', {
        p_user_id: user.id,
      });

      if (data) {
        setAdsWatched(data.ads_watched || 0);
        setAdsRequired(data.ads_required || 2);
        setBetsPlaced(data.bets_placed || 0);
        if (data.can_bet) {
          onAdsCompleted();
        }
      }
    } catch (error) {
      console.error('Error checking ad status:', error);
    }
  }

  async function loadMandatoryAds() {
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('reward_ads')
        .select('id, title, description, image_url, duration_seconds')
        .eq('ad_type', 'mandatory_bet')
        .eq('is_active', true)
        .order('priority', { ascending: false })
        .limit(2);

      if (error) throw error;
      setAds(data || []);
    } catch (error) {
      console.error('Error loading mandatory ads:', error);
    } finally {
      setLoading(false);
    }
  }

  async function startWatchingAd(index: number) {
    const ad = ads[index];
    if (!ad) return;

    setCurrentAdIndex(index);
    setTimeLeft(ad.duration_seconds);
    setWatching(true);

    timerRef.current = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          if (timerRef.current) {
            clearInterval(timerRef.current);
          }
          completeAdView(ad.id);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  }

  async function completeAdView(adId: string) {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data, error } = await supabase.rpc('record_mandatory_ad_view', {
        p_user_id: user.id,
        p_ad_id: adId,
      });

      if (error) throw error;

      setWatching(false);
      setCurrentAdIndex(null);

      if (data) {
        setAdsWatched(data.ads_watched || 0);
        if (data.can_bet) {
          setTimeout(() => {
            onAdsCompleted();
          }, 500);
        }
      }
    } catch (error) {
      console.error('Error completing ad view:', error);
      setWatching(false);
      setCurrentAdIndex(null);
    }
  }

  const remainingAds = adsRequired - adsWatched;

  if (!visible) return null;

  return (
    <Modal visible={visible} animationType="slide" transparent>
      <View style={styles.overlay}>
        <View style={styles.container}>
          <View style={styles.header}>
            <View style={styles.headerContent}>
              <Lock size={24} color={colors.primary} />
              <Text style={styles.headerTitle}>Watch Ads to Bet</Text>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeButton}>
              <X size={24} color={colors.primary} />
            </TouchableOpacity>
          </View>

          <View style={styles.progressSection}>
            <Text style={styles.progressText}>
              {adsWatched} of {adsRequired} ads watched
            </Text>
            <View style={styles.progressBar}>
              <View
                style={[
                  styles.progressFill,
                  { width: `${(adsWatched / adsRequired) * 100}%` },
                ]}
              />
            </View>
            {remainingAds > 0 && (
              <Text style={styles.remainingText}>
                {betsPlaced === 0
                  ? 'Watch 1 ad to place your first bet today'
                  : `Watch ${remainingAds} more ad to continue betting`}
              </Text>
            )}
          </View>

          {loading ? (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="large" color={colors.primary} />
              <Text style={styles.loadingText}>Loading ads...</Text>
            </View>
          ) : currentAdIndex !== null && ads[currentAdIndex] ? (
            <View style={styles.adViewContainer}>
              <Image
                source={{ uri: ads[currentAdIndex].image_url }}
                style={styles.adImage}
                resizeMode="cover"
              />
              <View style={styles.adOverlay}>
                <Text style={styles.adTitle}>{ads[currentAdIndex].title}</Text>
                {watching && (
                  <View style={styles.timerContainer}>
                    <ActivityIndicator size="small" color={colors.primary} />
                    <Text style={styles.timerText}>
                      Please wait {timeLeft}s...
                    </Text>
                  </View>
                )}
              </View>
            </View>
          ) : (
            <View style={styles.adsList}>
              {ads.map((ad, index) => {
                const isCompleted = index < adsWatched;
                const isNext = index === adsWatched;

                return (
                  <TouchableOpacity
                    key={ad.id}
                    style={[
                      styles.adCard,
                      isCompleted && styles.adCardCompleted,
                      isNext && styles.adCardNext,
                    ]}
                    onPress={() => isNext && startWatchingAd(index)}
                    disabled={!isNext || watching}
                    activeOpacity={isNext ? 0.7 : 1}
                  >
                    <View style={styles.adCardImageContainer}>
                      <Image
                        source={{ uri: ad.image_url }}
                        style={styles.adCardImage}
                        resizeMode="cover"
                      />
                      {isCompleted && (
                        <View style={styles.completedOverlay}>
                          <Check size={32} color={colors.success} />
                        </View>
                      )}
                    </View>
                    <View style={styles.adCardContent}>
                      <Text style={styles.adCardTitle}>Ad {index + 1}</Text>
                      <Text style={styles.adCardDuration}>
                        {ad.duration_seconds}s
                      </Text>
                      {isCompleted ? (
                        <View style={styles.statusBadgeCompleted}>
                          <Text style={styles.statusBadgeText}>Watched</Text>
                        </View>
                      ) : isNext ? (
                        <TouchableOpacity
                          style={styles.watchButton}
                          onPress={() => startWatchingAd(index)}
                        >
                          <Eye size={16} color={colors.black} />
                          <Text style={styles.watchButtonText}>Watch</Text>
                        </TouchableOpacity>
                      ) : (
                        <View style={styles.statusBadgeLocked}>
                          <Lock size={12} color={colors.gray[500]} />
                          <Text style={styles.statusBadgeTextLocked}>Locked</Text>
                        </View>
                      )}
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>
          )}

          {adsWatched >= adsRequired && (
            <>
              <View style={styles.unlockedSection}>
                <Check size={32} color={colors.success} />
                <Text style={styles.unlockedTitle}>Ready to Bet!</Text>
                <Text style={styles.unlockedText}>
                  You can now place this bet
                </Text>
                <TouchableOpacity
                  style={styles.continueButton}
                  onPress={onAdsCompleted}
                >
                  <Text style={styles.continueButtonText}>Continue to Bet</Text>
                </TouchableOpacity>
              </View>

              <View style={styles.premiumUpsell}>
                <Crown size={24} color={colors.gold} fill={colors.gold} />
                <Text style={styles.upsellTitle}>Skip Ads with Premium</Text>
                <Text style={styles.upsellText}>
                  Get 20 tokens daily and never watch betting ads again
                </Text>
                <TouchableOpacity
                  style={styles.upgradeButton}
                  onPress={() => {
                    onClose();
                    router.push('/subscription' as any);
                  }}
                >
                  <Text style={styles.upgradeButtonText}>Upgrade to Premium</Text>
                </TouchableOpacity>
              </View>
            </>
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.85)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  container: {
    backgroundColor: colors.darkCard,
    borderRadius: 16,
    width: '100%',
    maxWidth: 400,
    maxHeight: '90%',
    borderWidth: 2,
    borderColor: colors.primary,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: colors.border.dark,
  },
  headerContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: colors.primary,
  },
  closeButton: {
    padding: 4,
  },
  progressSection: {
    padding: 16,
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: colors.border.dark,
  },
  progressText: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.primary,
    marginBottom: 12,
  },
  progressBar: {
    width: '100%',
    height: 8,
    backgroundColor: colors.black,
    borderRadius: 4,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: colors.primary,
    borderRadius: 4,
  },
  remainingText: {
    fontSize: 14,
    color: colors.gray[400],
    marginTop: 8,
  },
  loadingContainer: {
    padding: 40,
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    color: colors.gray[400],
  },
  adViewContainer: {
    margin: 16,
    borderRadius: 12,
    overflow: 'hidden',
  },
  adImage: {
    width: '100%',
    height: 200,
    backgroundColor: colors.black,
  },
  adOverlay: {
    padding: 16,
    backgroundColor: colors.black,
  },
  adTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.primary,
    marginBottom: 8,
  },
  timerContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginTop: 8,
  },
  timerText: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.primary,
  },
  adsList: {
    padding: 16,
    gap: 12,
  },
  adCard: {
    flexDirection: 'row',
    backgroundColor: colors.black,
    borderRadius: 12,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.border.dark,
  },
  adCardCompleted: {
    opacity: 0.7,
    borderColor: colors.success,
  },
  adCardNext: {
    borderColor: colors.primary,
    borderWidth: 2,
  },
  adCardImageContainer: {
    width: 100,
    height: 80,
    position: 'relative',
  },
  adCardImage: {
    width: '100%',
    height: '100%',
  },
  completedOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(34, 197, 94, 0.3)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  adCardContent: {
    flex: 1,
    padding: 12,
    justifyContent: 'center',
  },
  adCardTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.primary,
    marginBottom: 4,
  },
  adCardDuration: {
    fontSize: 12,
    color: colors.gray[500],
    marginBottom: 8,
  },
  statusBadgeCompleted: {
    backgroundColor: colors.success,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    alignSelf: 'flex-start',
  },
  statusBadgeText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.black,
  },
  statusBadgeLocked: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.border.dark,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    alignSelf: 'flex-start',
  },
  statusBadgeTextLocked: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.gray[500],
  },
  watchButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.primary,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    alignSelf: 'flex-start',
  },
  watchButtonText: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.black,
  },
  unlockedSection: {
    padding: 24,
    alignItems: 'center',
  },
  unlockedTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: colors.success,
    marginTop: 12,
    marginBottom: 8,
  },
  unlockedText: {
    fontSize: 14,
    color: colors.gray[400],
    textAlign: 'center',
    marginBottom: 20,
  },
  continueButton: {
    backgroundColor: colors.primary,
    paddingHorizontal: 32,
    paddingVertical: 14,
    borderRadius: 12,
  },
  continueButtonText: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.black,
  },
  premiumUpsell: {
    padding: 20,
    marginHorizontal: 16,
    marginBottom: 16,
    backgroundColor: 'rgba(255, 215, 0, 0.1)',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.gold,
    alignItems: 'center',
  },
  upsellTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.gold,
    marginTop: 8,
    marginBottom: 4,
  },
  upsellText: {
    fontSize: 14,
    color: colors.gray[400],
    textAlign: 'center',
    marginBottom: 16,
  },
  upgradeButton: {
    backgroundColor: colors.gold,
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
  },
  upgradeButtonText: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.black,
  },
});
