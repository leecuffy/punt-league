import { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  Modal,
  TextInput,
  Pressable,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { Filter, Search } from 'lucide-react-native';
import ShieldLogo from '@/components/ShieldLogo';
import ProfileIcon from '@/components/ProfileIcon';
import EventCard from '@/components/EventCard';
import NextRaces from '@/components/NextRaces';
import TodayMatches from '@/components/TodayMatches';
import NextMatches from '@/components/NextMatches';
import SearchDropdown from '@/components/SearchDropdown';
import GlobalLeagueChat from '@/components/GlobalLeagueChat';
import BannerCarousel from '@/components/BannerCarousel';
import { AdBanner } from '@/components/AdBanner';
import { supabase } from '@/lib/supabase';
import { analytics } from '@/lib/analytics';
import { badgeTracking } from '@/lib/badgeTracking';
import { useRouter } from 'expo-router';
import { colors } from '@/lib/theme';

interface Sport {
  id: string;
  name: string;
  icon: string;
}

interface Event {
  id: string;
  event_type: string;
  home_team?: string;
  away_team?: string;
  event_name: string;
  start_time: string;
  status: string;
  league?: string;
  venue?: string;
  sport: Sport;
}

interface Odds {
  id: string;
  bookmaker_id: string;
  market_type: string;
  selection: string;
  odds_value: number;
  bookmaker: {
    name: string;
  };
}

interface EventWithOdds extends Event {
  odds: Odds[];
}

interface Banner {
  id: string;
  title: string;
  description: string;
  type: string;
  background_color: string;
  text_color: string;
  priority: number;
  url: string | null;
  button_text: string | null;
}

export default function HomeScreen() {
  const router = useRouter();
  const [events, setEvents] = useState<EventWithOdds[]>([]);
  const [sports, setSports] = useState<Sport[]>([]);
  const [selectedSport, setSelectedSport] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [showBetModal, setShowBetModal] = useState(false);
  const [selectedBet, setSelectedBet] = useState<{
    eventId: string;
    odds: Odds;
    event?: Event;
  } | null>(null);
  const [stakeAmount, setStakeAmount] = useState('');
  const [competitionBanners, setCompetitionBanners] = useState<Banner[]>([]);
  const [affiliateBanners, setAffiliateBanners] = useState<Banner[]>([]);
  const [showSearch, setShowSearch] = useState(false);

  useEffect(() => {
    loadData();
    analytics.trackScreenView('home');
    trackUserLogin();
  }, [selectedSport]);

  async function trackUserLogin() {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        await badgeTracking.trackLogin(user.id);
      }
    } catch (error) {
      console.error('Error tracking login:', error);
    }
  }

  async function loadData() {
    try {
      setLoading(true);

      const [sportsResult, eventsResult, competitionBannersResult, affiliateBannersResult] = await Promise.all([
        supabase.from('sports').select('*').eq('is_active', true),
        supabase
          .from('events')
          .select(
            `
            *,
            sport:sports(*),
            odds:odds(
              *,
              bookmaker:bookmakers(name)
            )
          `
          )
          .eq('status', 'upcoming')
          .order('start_time', { ascending: true })
          .limit(20),
        supabase
          .from('banners')
          .select('*')
          .eq('is_active', true)
          .eq('type', 'competition')
          .lte('start_date', new Date().toISOString())
          .or('end_date.is.null,end_date.gte.' + new Date().toISOString())
          .order('priority', { ascending: false }),
        supabase
          .from('banners')
          .select('*')
          .eq('is_active', true)
          .eq('type', 'affiliate')
          .lte('start_date', new Date().toISOString())
          .or('end_date.is.null,end_date.gte.' + new Date().toISOString())
          .order('priority', { ascending: false }),
      ]);

      if (sportsResult.data) {
        setSports(sportsResult.data);
      }

      if (eventsResult.data) {
        let filteredEvents = eventsResult.data;

        if (selectedSport) {
          filteredEvents = filteredEvents.filter(
            (event) => event.sport?.id === selectedSport
          );
        }

        setEvents(filteredEvents as EventWithOdds[]);
      }

      if (competitionBannersResult.data) {
        setCompetitionBanners(competitionBannersResult.data);
      }

      if (affiliateBannersResult.data) {
        setAffiliateBanners(affiliateBannersResult.data);
      }
    } catch (error) {
      console.error('Error loading data:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }

  async function handleRefresh() {
    setRefreshing(true);
    await loadData();
  }

  function handleBetPress(eventId: string, odds: Odds) {
    const event = events.find((e) => e.id === eventId);
    setSelectedBet({ eventId, odds, event });
    setShowBetModal(true);
  }

  function handleSportSelection(sportId: string | null) {
    const selectedSportData = sports.find(s => s.id === sportId);
    if (selectedSportData?.name === 'Horse Racing') {
      router.push('/(tabs)/racing');
    } else if (selectedSportData?.name === 'Football' || selectedSportData?.name === 'Soccer') {
      router.push('/(tabs)/soccer');
    } else {
      setSelectedSport(sportId);
    }
  }

  async function handlePlaceBet() {
    if (!selectedBet || !stakeAmount) return;

    const stake = parseFloat(stakeAmount);
    if (isNaN(stake) || stake <= 0) return;

    try {
      const { data: { user } } = await supabase.auth.getUser();

      if (!user) {
        alert('Please sign in to place bets');
        return;
      }

      const { data: preferences } = await supabase
        .from('user_preferences')
        .select('age_verified, self_excluded, self_exclusion_until')
        .eq('user_id', user.id)
        .maybeSingle();

      if (!preferences?.age_verified) {
        alert('Age Verification Required\n\nYou must verify your age (18+) before placing bets. Please go to Settings to complete verification.');
        return;
      }

      if (preferences?.self_excluded) {
        const exclusionUntil = preferences.self_exclusion_until
          ? new Date(preferences.self_exclusion_until)
          : null;
        if (!exclusionUntil || exclusionUntil > new Date()) {
          alert('Self-Exclusion Active\n\nYour account is currently self-excluded from betting. Please contact support if you need assistance.');
          return;
        }
      }

      const potentialPayout = stake * selectedBet.odds.odds_value;

      await supabase.from('bets').insert({
        user_id: user.id,
        event_id: selectedBet.eventId,
        bookmaker_id: selectedBet.odds.bookmaker_id,
        market_type: selectedBet.odds.market_type,
        selection: selectedBet.odds.selection,
        odds_value: selectedBet.odds.odds_value,
        stake_amount: stake,
        potential_payout: potentialPayout,
        status: 'pending',
      });

      await analytics.trackBetPlaced({
        event_id: selectedBet.eventId,
        odds: selectedBet.odds.odds_value,
        stake,
      });

      setShowBetModal(false);
      setSelectedBet(null);
      setStakeAmount('');
      alert('Bet placed successfully!');
    } catch (error) {
      console.error('Error placing bet:', error);
      alert('Failed to place bet');
    }
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <ShieldLogo size={38} />
          <Text style={styles.headerTitle}>Punt League</Text>
        </View>
        <View style={styles.headerRight}>
          <TouchableOpacity
            style={styles.searchButton}
            onPress={() => setShowSearch(true)}
          >
            <Search size={20} color={colors.primary} />
          </TouchableOpacity>
          <ProfileIcon />
        </View>
      </View>

      <SearchDropdown
        visible={showSearch}
        onClose={() => setShowSearch(false)}
      />

      {competitionBanners.length > 0 && (
        <View style={styles.bannerSection}>
          <BannerCarousel banners={competitionBanners} type="competition" />
        </View>
      )}

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.sportsFilter}
        contentContainerStyle={styles.sportsFilterContent}
      >
        <TouchableOpacity
          style={[
            styles.sportChip,
            selectedSport === null && styles.sportChipActive,
          ]}
          onPress={() => handleSportSelection(null)}
        >
          <Text
            style={[
              styles.sportChipText,
              selectedSport === null && styles.sportChipTextActive,
            ]}
          >
            All
          </Text>
        </TouchableOpacity>
        {sports.map((sport) => {
          const isActive = selectedSport === sport.id;
          return (
            <TouchableOpacity
              key={sport.id}
              style={[
                styles.sportChip,
                isActive && styles.sportChipActive,
              ]}
              onPress={() => handleSportSelection(sport.id)}
            >
              <Text style={[styles.sportIcon, { color: isActive ? colors.primary : colors.gray[500] }]}>
                {sport.icon}
              </Text>
              <Text
                style={[
                  styles.sportChipText,
                  isActive && styles.sportChipTextActive,
                ]}
              >
                {sport.name}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      <ScrollView
        style={styles.content}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} />
        }
      >
        <NextRaces />
        <TodayMatches />
        <NextMatches />

        <AdBanner />

        <View style={styles.contentPadding}>
          <View style={styles.ageWarning}>
            <Text style={styles.ageWarningText}>18+</Text>
            <Text style={styles.ageWarningSubtext}>
              You must be 18 or over to bet. Please gamble responsibly.
            </Text>
          </View>

          {affiliateBanners.length > 0 && (
            <View style={styles.affiliateBannerSection}>
              <BannerCarousel banners={affiliateBanners} type="affiliate" />
            </View>
          )}
          {loading ? (
            <View style={styles.loadingContainer}>
              <Text style={styles.loadingText}>Loading events...</Text>
            </View>
          ) : events.length === 0 ? (
            <View style={styles.emptyContainer}>
              <Text style={styles.emptyText}>No upcoming events</Text>
              <Text style={styles.emptySubtext}>
                Check back soon for new betting opportunities
              </Text>
            </View>
          ) : (
            events.map((event) => (
              <EventCard
                key={event.id}
                event={event}
                odds={event.odds || []}
                onBetPress={handleBetPress}
              />
            ))
          )}
        </View>
      </ScrollView>

      <Modal
        visible={showBetModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowBetModal(false)}
      >
        <KeyboardAvoidingView
          style={styles.keyboardAvoidingContainer}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          keyboardVerticalOffset={0}
        >
          <Pressable
            style={styles.modalOverlay}
            onPress={() => setShowBetModal(false)}
          >
            <Pressable style={styles.modalContent} onPress={(e) => e.stopPropagation()}>
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>Place Bet</Text>
                <TouchableOpacity onPress={() => setShowBetModal(false)}>
                  <Text style={styles.modalClose}>✕</Text>
                </TouchableOpacity>
              </View>

              {selectedBet && (
                <View style={styles.betDetails}>
                  <View style={styles.betDetailRow}>
                    <Text style={styles.betDetailLabel}>Event</Text>
                    <Text style={styles.betDetailValue}>
                      {selectedBet.event?.event_name}
                    </Text>
                  </View>

                  <View style={styles.betDetailRow}>
                    <Text style={styles.betDetailLabel}>Selection</Text>
                    <Text style={styles.betDetailValue}>
                      {selectedBet.odds.selection === 'home'
                        ? selectedBet.event?.home_team
                        : selectedBet.event?.away_team}
                    </Text>
                  </View>

                  <View style={styles.betDetailRow}>
                    <Text style={styles.betDetailLabel}>Odds</Text>
                    <Text style={styles.betDetailValue}>
                      {selectedBet.odds.odds_value.toFixed(2)}
                    </Text>
                  </View>

                  <View style={styles.betDetailRow}>
                    <Text style={styles.betDetailLabel}>Bookmaker</Text>
                    <Text style={styles.betDetailValue}>
                      {selectedBet.odds.bookmaker.name}
                    </Text>
                  </View>

                  <View style={styles.stakeInput}>
                    <Text style={styles.stakeLabel}>Stake Amount</Text>
                    <TextInput
                      style={styles.stakeField}
                      placeholder="Enter stake"
                      keyboardType="decimal-pad"
                      value={stakeAmount}
                      onChangeText={setStakeAmount}
                    />
                  </View>

                  {stakeAmount && parseFloat(stakeAmount) > 0 && (
                    <View style={styles.payoutContainer}>
                      <Text style={styles.payoutLabel}>Potential Payout</Text>
                      <Text style={styles.payoutValue}>
                        {(
                          parseFloat(stakeAmount) * selectedBet.odds.odds_value
                        ).toFixed(2)}
                      </Text>
                    </View>
                  )}

                  <TouchableOpacity
                    style={[
                      styles.placeBetButton,
                      (!stakeAmount || parseFloat(stakeAmount) <= 0) &&
                        styles.placeBetButtonDisabled,
                    ]}
                    onPress={handlePlaceBet}
                    disabled={!stakeAmount || parseFloat(stakeAmount) <= 0}
                  >
                    <Text style={styles.placeBetButtonText}>Confirm Bet</Text>
                  </TouchableOpacity>

                  <View style={styles.betDisclaimers}>
                    <Text style={styles.disclaimerSmall}>
                      We do not endorse real money gambling. If you choose to gamble, please do so responsibly.
                    </Text>
                    <Text style={styles.disclaimerSmall}>
                      BeGambleAware.org • GamCare.org.uk • 0808 8020 133
                    </Text>
                  </View>
                </View>
              )}
            </Pressable>
          </Pressable>
        </KeyboardAvoidingView>
      </Modal>

      <GlobalLeagueChat />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.darkBg,
  },
  keyboardAvoidingContainer: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: Platform.OS === 'web' ? 16 : 60,
    paddingBottom: 12,
    backgroundColor: colors.black,
    borderBottomWidth: 1,
    borderBottomColor: colors.border.gold,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: colors.primary,
    letterSpacing: 0.5,
  },
  searchButton: {
    padding: 8,
    backgroundColor: colors.darkCard,
    borderRadius: 8,
  },
  sportsFilter: {
    backgroundColor: colors.black,
    maxHeight: 52,
  },
  sportsFilterContent: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    gap: 8,
    alignItems: 'center',
  },
  sportChip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: colors.darkCard,
    borderWidth: 1.5,
    borderColor: 'transparent',
    gap: 6,
    height: 36,
  },
  sportChipActive: {
    backgroundColor: colors.darkBg,
    borderColor: colors.primary,
  },
  sportIcon: {
    fontSize: 16,
  },
  sportChipText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.gray[500],
  },
  sportChipTextActive: {
    color: colors.primary,
  },
  bannerSection: {
    paddingVertical: 12,
    backgroundColor: colors.black,
  },
  affiliateBannerSection: {
    marginBottom: 16,
  },
  content: {
    flex: 1,
  },
  contentPadding: {
    padding: 16,
  },
  loadingContainer: {
    padding: 40,
    alignItems: 'center',
  },
  loadingText: {
    fontSize: 16,
    color: colors.gray[500],
  },
  emptyContainer: {
    padding: 40,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 18,
    fontWeight: '600',
    color: colors.white,
    marginBottom: 8,
  },
  emptySubtext: {
    fontSize: 14,
    color: colors.gray[500],
    textAlign: 'center',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#FFF',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 24,
    maxHeight: '80%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 24,
  },
  modalTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: '#000',
  },
  modalClose: {
    fontSize: 24,
    color: '#8E8E93',
  },
  betDetails: {
    gap: 16,
  },
  betDetailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#F2F2F7',
  },
  betDetailLabel: {
    fontSize: 14,
    color: '#8E8E93',
  },
  betDetailValue: {
    fontSize: 14,
    fontWeight: '600',
    color: '#000',
  },
  stakeInput: {
    marginTop: 8,
  },
  stakeLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#000',
    marginBottom: 8,
  },
  stakeField: {
    backgroundColor: '#F2F2F7',
    padding: 12,
    borderRadius: 8,
    fontSize: 16,
  },
  payoutContainer: {
    backgroundColor: '#E8F5E9',
    padding: 16,
    borderRadius: 8,
  },
  payoutLabel: {
    fontSize: 14,
    color: '#2E7D32',
    marginBottom: 4,
  },
  payoutValue: {
    fontSize: 24,
    fontWeight: '700',
    color: '#1B5E20',
  },
  placeBetButton: {
    backgroundColor: colors.primary,
    padding: 16,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 8,
  },
  placeBetButtonDisabled: {
    backgroundColor: colors.gray[600],
  },
  placeBetButtonText: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.black,
  },
  betDisclaimers: {
    marginTop: 16,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: colors.gray[200],
    gap: 4,
  },
  disclaimerSmall: {
    fontSize: 10,
    color: colors.gray[500],
    textAlign: 'center',
    lineHeight: 14,
  },
  ageWarning: {
    backgroundColor: colors.darkCard,
    padding: 12,
    marginBottom: 16,
    borderRadius: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderColor: colors.primary,
  },
  ageWarningText: {
    fontSize: 20,
    fontWeight: '900',
    color: colors.primary,
  },
  ageWarningSubtext: {
    flex: 1,
    fontSize: 12,
    color: colors.white,
    fontWeight: '600',
  },
});
