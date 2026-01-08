import { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
  Modal,
  ScrollView,
  ActivityIndicator,
  Linking,
} from 'react-native';
import { X, Play, Gift, ExternalLink, Clock, Check } from 'lucide-react-native';
import { supabase } from '@/lib/supabase';
import { colors } from '@/lib/theme';

interface RewardAd {
  id: string;
  title: string;
  description: string;
  image_url: string;
  click_url: string;
  ad_type: string;
  duration_seconds: number;
  token_reward: number;
  priority: number;
}

export default function AdsViewer() {
  const [ads, setAds] = useState<RewardAd[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAdModal, setShowAdModal] = useState(false);
  const [selectedAd, setSelectedAd] = useState<RewardAd | null>(null);
  const [viewId, setViewId] = useState<string | null>(null);
  const [watching, setWatching] = useState(false);
  const [timeLeft, setTimeLeft] = useState(0);
  const [canClaim, setCanClaim] = useState(false);
  const [claiming, setClaiming] = useState(false);
  const [userTokens, setUserTokens] = useState<number | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const viewStartRef = useRef<number>(0);

  useEffect(() => {
    loadAds();
    loadUserTokens();
  }, []);

  useEffect(() => {
    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
      }
    };
  }, []);

  async function loadUserTokens() {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data } = await supabase
        .from('user_wallets')
        .select('token_balance')
        .eq('user_id', user.id)
        .maybeSingle();

      if (data) {
        setUserTokens(data.token_balance);
      }
    } catch (error) {
      console.error('Error loading tokens:', error);
    }
  }

  async function loadAds() {
    try {
      setLoading(true);
      const { data: { user } } = await supabase.auth.getUser();

      if (!user) return;

      const { data, error } = await supabase
        .from('reward_ads')
        .select('*')
        .eq('is_active', true)
        .neq('ad_type', 'mandatory_bet')
        .order('priority', { ascending: false });

      if (error) throw error;

      const adsWithAvailability = await Promise.all(
        (data || []).map(async (ad) => {
          const { data: canView } = await supabase.rpc('can_view_reward_ad', {
            p_user_id: user.id,
            p_ad_id: ad.id,
          });

          return { ...ad, canView: canView !== false };
        })
      );

      setAds(adsWithAvailability.filter((ad: any) => ad.canView));
    } catch (error) {
      console.error('Error loading ads:', error);
    } finally {
      setLoading(false);
    }
  }

  async function startWatchingAd(ad: RewardAd) {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data: viewData, error } = await supabase
        .from('reward_ad_views')
        .insert({
          user_id: user.id,
          ad_id: ad.id,
          completed: false,
          tokens_earned: 0,
        })
        .select()
        .single();

      if (error) throw error;

      setViewId(viewData.id);
      setSelectedAd(ad);
      setTimeLeft(ad.duration_seconds);
      setWatching(true);
      setCanClaim(false);
      setShowAdModal(true);
      viewStartRef.current = Date.now();

      timerRef.current = setInterval(() => {
        setTimeLeft((prev) => {
          if (prev <= 1) {
            if (timerRef.current) {
              clearInterval(timerRef.current);
            }
            setWatching(false);
            setCanClaim(true);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    } catch (error) {
      console.error('Error starting ad view:', error);
    }
  }

  async function claimTokens() {
    if (!viewId || !selectedAd) return;

    try {
      setClaiming(true);
      const viewDuration = Math.floor((Date.now() - viewStartRef.current) / 1000);

      const { data, error } = await supabase.rpc('complete_reward_ad_view', {
        p_view_id: viewId,
        p_view_duration_seconds: viewDuration,
      });

      if (error) throw error;

      if (data?.success) {
        alert(`Success! You earned ${data.tokens_earned} tokens!`);
        closeAdModal();
        loadAds();
        loadUserTokens();
      } else {
        alert(`Failed: ${data?.error || 'Unknown error'}`);
      }
    } catch (error) {
      console.error('Error claiming tokens:', error);
      alert('Failed to claim tokens');
    } finally {
      setClaiming(false);
    }
  }

  async function handleAdClick() {
    if (!selectedAd || !viewId) return;

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      await supabase.from('reward_ad_clicks').insert({
        user_id: user.id,
        ad_id: selectedAd.id,
        view_id: viewId,
      });

      if (selectedAd.click_url) {
        Linking.openURL(selectedAd.click_url);
      }
    } catch (error) {
      console.error('Error tracking ad click:', error);
    }
  }

  function closeAdModal() {
    if (timerRef.current) {
      clearInterval(timerRef.current);
    }
    setShowAdModal(false);
    setSelectedAd(null);
    setViewId(null);
    setWatching(false);
    setTimeLeft(0);
    setCanClaim(false);
    viewStartRef.current = 0;
  }

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={styles.loadingText}>Loading rewards...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View style={styles.headerTop}>
          <View style={styles.headerContent}>
            <Gift size={28} color={colors.primary} />
            <Text style={styles.headerTitle}>Earn Tokens</Text>
          </View>
          {userTokens !== null && (
            <View style={styles.balanceBadge}>
              <Text style={styles.balanceText}>{userTokens}</Text>
              <Text style={styles.balanceLabel}>tokens</Text>
            </View>
          )}
        </View>
        <Text style={styles.headerSubtitle}>
          Watch ads to earn tokens for betting
        </Text>
      </View>

      <ScrollView style={styles.adsList} showsVerticalScrollIndicator={false}>
        {ads.length === 0 ? (
          <View style={styles.emptyState}>
            <Gift size={48} color={colors.gray[500]} />
            <Text style={styles.emptyText}>No ads available right now</Text>
            <Text style={styles.emptySubtext}>Check back later for more opportunities to earn tokens</Text>
          </View>
        ) : (
          ads.map((ad) => (
            <TouchableOpacity
              key={ad.id}
              style={styles.adCard}
              onPress={() => startWatchingAd(ad)}
              activeOpacity={0.7}
            >
              <Image source={{ uri: ad.image_url }} style={styles.adImage} />
              <View style={styles.adContent}>
                <View style={styles.adHeader}>
                  <Text style={styles.adTitle} numberOfLines={1}>{ad.title}</Text>
                  <View style={styles.tokenBadge}>
                    <Text style={styles.tokenBadgeText}>+{ad.token_reward}</Text>
                  </View>
                </View>
                {ad.description && (
                  <Text style={styles.adDescription} numberOfLines={2}>
                    {ad.description}
                  </Text>
                )}
                <View style={styles.adFooter}>
                  <View style={styles.adMeta}>
                    <Clock size={14} color={colors.gray[500]} />
                    <Text style={styles.adMetaText}>{ad.duration_seconds}s</Text>
                  </View>
                  <View style={styles.watchBadge}>
                    <Play size={12} color={colors.black} />
                    <Text style={styles.watchBadgeText}>Watch</Text>
                  </View>
                </View>
              </View>
            </TouchableOpacity>
          ))
        )}
        <View style={{ height: 100 }} />
      </ScrollView>

      <Modal visible={showAdModal} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <TouchableOpacity style={styles.closeButton} onPress={closeAdModal}>
              <X size={24} color={colors.primary} />
            </TouchableOpacity>

            {selectedAd && (
              <>
                <ScrollView style={styles.adViewContainer} showsVerticalScrollIndicator={false}>
                  <Image source={{ uri: selectedAd.image_url }} style={styles.fullAdImage} />

                  <View style={styles.adDetails}>
                    <Text style={styles.fullAdTitle}>{selectedAd.title}</Text>
                    {selectedAd.description && (
                      <Text style={styles.fullAdDescription}>{selectedAd.description}</Text>
                    )}

                    {watching && (
                      <View style={styles.timerContainer}>
                        <ActivityIndicator size="small" color={colors.primary} />
                        <Text style={styles.timerText}>Watch for {timeLeft} more seconds...</Text>
                      </View>
                    )}

                    {selectedAd.click_url && (
                      <TouchableOpacity style={styles.visitButton} onPress={handleAdClick}>
                        <ExternalLink size={18} color={colors.primary} />
                        <Text style={styles.visitButtonText}>Visit Advertiser</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                </ScrollView>

                {canClaim && (
                  <TouchableOpacity
                    style={[styles.claimButton, claiming && styles.claimButtonDisabled]}
                    onPress={claimTokens}
                    disabled={claiming}
                  >
                    {claiming ? (
                      <ActivityIndicator size="small" color={colors.black} />
                    ) : (
                      <>
                        <Check size={20} color={colors.black} />
                        <Text style={styles.claimButtonText}>
                          Claim {selectedAd.token_reward} Tokens
                        </Text>
                      </>
                    )}
                  </TouchableOpacity>
                )}
              </>
            )}
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.black,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: colors.black,
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    color: colors.gray[400],
  },
  header: {
    backgroundColor: colors.darkCard,
    padding: 20,
    paddingTop: 60,
    borderBottomWidth: 1,
    borderBottomColor: colors.border.gold,
  },
  headerTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  headerContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: '800',
    color: colors.primary,
  },
  balanceBadge: {
    backgroundColor: 'rgba(212, 175, 55, 0.2)',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.primary,
    alignItems: 'center',
  },
  balanceText: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.primary,
  },
  balanceLabel: {
    fontSize: 10,
    color: colors.gray[400],
    marginTop: 2,
  },
  headerSubtitle: {
    fontSize: 14,
    color: colors.gray[400],
  },
  adsList: {
    flex: 1,
    padding: 16,
  },
  emptyState: {
    padding: 40,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 18,
    fontWeight: '600',
    color: colors.primary,
    marginTop: 16,
    marginBottom: 8,
  },
  emptySubtext: {
    fontSize: 14,
    color: colors.gray[500],
    textAlign: 'center',
  },
  adCard: {
    backgroundColor: colors.darkCard,
    borderRadius: 12,
    marginBottom: 12,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.border.dark,
  },
  adImage: {
    width: '100%',
    height: 160,
    backgroundColor: colors.black,
  },
  adContent: {
    padding: 14,
  },
  adHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  adTitle: {
    flex: 1,
    fontSize: 17,
    fontWeight: '700',
    color: colors.primary,
    marginRight: 8,
  },
  tokenBadge: {
    backgroundColor: colors.success,
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
  },
  tokenBadgeText: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.black,
  },
  adDescription: {
    fontSize: 14,
    color: colors.gray[400],
    marginBottom: 12,
    lineHeight: 20,
  },
  adFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  adMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  adMetaText: {
    fontSize: 13,
    color: colors.gray[500],
  },
  watchBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.primary,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  watchBadgeText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.black,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.85)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: colors.darkCard,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '90%',
    paddingBottom: 20,
  },
  closeButton: {
    position: 'absolute',
    top: 16,
    right: 16,
    zIndex: 10,
    backgroundColor: colors.black,
    borderRadius: 20,
    padding: 8,
    borderWidth: 1,
    borderColor: colors.border.dark,
  },
  adViewContainer: {
    flex: 1,
  },
  fullAdImage: {
    width: '100%',
    height: 280,
    backgroundColor: colors.black,
  },
  adDetails: {
    padding: 20,
  },
  fullAdTitle: {
    fontSize: 24,
    fontWeight: '800',
    color: colors.primary,
    marginBottom: 12,
  },
  fullAdDescription: {
    fontSize: 16,
    color: colors.gray[300],
    lineHeight: 24,
    marginBottom: 20,
  },
  timerContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    padding: 16,
    backgroundColor: colors.black,
    borderRadius: 12,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: colors.primary,
  },
  timerText: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.primary,
  },
  visitButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    padding: 14,
    borderWidth: 2,
    borderColor: colors.primary,
    borderRadius: 12,
  },
  visitButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.primary,
  },
  claimButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: colors.primary,
    margin: 20,
    marginTop: 0,
    padding: 16,
    borderRadius: 12,
  },
  claimButtonDisabled: {
    backgroundColor: colors.gray[500],
  },
  claimButtonText: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.black,
  },
});
