import { useState, useEffect, useMemo, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  Modal,
  TextInput,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { supabase } from '@/lib/supabase';
import { ChevronLeft, X, RefreshCw, Clock, Trophy, List, Timer, Plus, ChevronRight } from 'lucide-react-native';
import { useBetslip } from '@/contexts/BetslipContext';
import { InsufficientBalanceModal } from '@/components/InsufficientBalanceModal';
import { BetConfirmationAlert } from '@/components/BetConfirmationAlert';
import { useRouter } from 'expo-router';
import { formatFractionalOdds } from '@/lib/oddsConverter';

interface SoccerTeam {
  id: number;
  name: string;
  country: string;
  logo_url: string;
}

interface SoccerFixture {
  id: number;
  league_name: string;
  league_country: string;
  home_team_id: number;
  away_team_id: number;
  start_time: string;
  status: string;
  home_score: number | null;
  away_score: number | null;
  home_team: SoccerTeam;
  away_team: SoccerTeam;
  league_priority?: number;
  hasOdds?: boolean;
}

interface SoccerOdds {
  id: string;
  fixture_id: number;
  market_type: string;
  selection: string;
  odds: number;
}

interface CountryTab {
  id: string;
  label: string;
  flag: string;
  countryCodes: string[];
}

type MarketType = 'match_winner' | 'over_under_2.5' | 'both_teams_score';
type DateFilterMode = 'today' | 'tomorrow' | 'next3days' | 'all5days';

const COUNTRY_TABS: CountryTab[] = [
  { id: 'top', label: 'Top Leagues', flag: '', countryCodes: [] },
  { id: 'uk', label: 'United Kingdom', flag: '', countryCodes: ['en', 'gb', 'uk', 'england', 'sc', 'scotland', 'wa', 'wales'] },
  { id: 'uefa', label: 'UEFA Competitions', flag: '', countryCodes: ['eu', 'europe', 'international'] },
  { id: 'es', label: 'Spain', flag: '', countryCodes: ['es', 'spain'] },
  { id: 'de', label: 'Germany', flag: '', countryCodes: ['de', 'germany'] },
  { id: 'it', label: 'Italy', flag: '', countryCodes: ['it', 'italy'] },
  { id: 'fr', label: 'France', flag: '', countryCodes: ['fr', 'france'] },
  { id: 'nl', label: 'Netherlands', flag: '', countryCodes: ['nl', 'netherlands'] },
  { id: 'pt', label: 'Portugal', flag: '', countryCodes: ['pt', 'portugal'] },
];

export default function SoccerScreen() {
  const router = useRouter();
  const { addSelection, setExpanded, isExpanded, selections } = useBetslip();
  const [fixtures, setFixtures] = useState<SoccerFixture[]>([]);
  const [showToast, setShowToast] = useState(false);
  const [toastMessage, setToastMessage] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [selectedFixture, setSelectedFixture] = useState<SoccerFixture | null>(null);
  const [fixtureOdds, setFixtureOdds] = useState<SoccerOdds[]>([]);
  const [selectedMarket, setSelectedMarket] = useState<MarketType>('match_winner');
  const [selectedOdd, setSelectedOdd] = useState<SoccerOdds | null>(null);
  const [betAmount, setBetAmount] = useState('');
  const [loading, setLoading] = useState(false);
  const [userBalance, setUserBalance] = useState(0);
  const [syncing, setSyncing] = useState(false);
  const [syncingOdds, setSyncingOdds] = useState(false);
  const [selectedCountry, setSelectedCountry] = useState<string>('top');
  const [dateFilter, setDateFilter] = useState<DateFilterMode>('today');
  const [lastSyncInfo, setLastSyncInfo] = useState<any>(null);
  const [showInsufficientBalanceModal, setShowInsufficientBalanceModal] = useState(false);
  const [countryCounts, setCountryCounts] = useState<Record<string, number>>({});
  const [hideMatchesWithoutOdds, setHideMatchesWithoutOdds] = useState(false);
  const [fetchingOddsFor, setFetchingOddsFor] = useState<number | null>(null);
  const [showConfirmationAlert, setShowConfirmationAlert] = useState(false);
  const [confirmationData, setConfirmationData] = useState<{
    betReference: string;
    stake: number;
    odds: number;
    potentialReturn: number;
  } | null>(null);

  useEffect(() => {
    loadFixtures();
    loadUserBalance();
    loadSyncInfo();

    const syncTimer = setTimeout(() => {
      syncSoccerData(true);
    }, 2000);

    return () => clearTimeout(syncTimer);
  }, []);

  // Removed live fixture subscription since we only show upcoming matches

  const isBettingAvailable = useCallback((fixture: SoccerFixture): boolean => {
    if (fixture.status !== 'upcoming') return false;
    const now = new Date();
    const startTime = new Date(fixture.start_time);
    return startTime > now;
  }, []);

  const loadSyncInfo = async () => {
    try {
      const { data, error } = await supabase.rpc('get_last_sync_info');
      if (!error && data) {
        setLastSyncInfo(data);
      }
    } catch (err) {
      // Silently skip sync info if unavailable
      console.warn('Sync info unavailable');
    }
  };

  const loadUserBalance = async () => {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;

    const { data } = await supabase
      .from('user_wallets')
      .select('token_balance')
      .eq('user_id', user.id)
      .maybeSingle();

    if (data) {
      setUserBalance(data.token_balance);
    }
  };

  const loadFixtures = async () => {
    try {
      const now = new Date();
      const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0);
      const fiveDaysFromNow = new Date(now.getTime() + 5 * 24 * 60 * 60 * 1000);

      // First, get list of allowed leagues (priority 1-33)
      const { data: allowedLeagues } = await supabase
        .from('league_info')
        .select('name, priority')
        .gte('priority', 1)
        .lte('priority', 33);

      const allowedLeagueNames = allowedLeagues?.map(l => l.name) || [];

      if (allowedLeagueNames.length === 0) {
        console.log('No allowed leagues found');
        setFixtures([]);
        return;
      }

      const { data: fixturesData, error } = await supabase
        .from('soccer_fixtures')
        .select(`
          *,
          home_team:soccer_teams!soccer_fixtures_home_team_id_fkey(*),
          away_team:soccer_teams!soccer_fixtures_away_team_id_fkey(*)
        `)
        .in('status', ['upcoming', 'live'])
        .gte('start_time', startOfToday.toISOString())
        .lte('start_time', fiveDaysFromNow.toISOString())
        .in('league_name', allowedLeagueNames)
        .order('start_time', { ascending: true })
        .limit(500);

      if (error) {
        console.error('Error loading fixtures:', error);
        return;
      }

      const leaguePriorityMap = new Map(
        allowedLeagues?.map(l => [l.name, l.priority]) || []
      );

      const enrichedAllFixtures = (fixturesData || []).map(fixture => ({
        ...fixture,
        league_priority: leaguePriorityMap.get(fixture.league_name) || 999,
      }));

      const fixtureIds = enrichedAllFixtures.map(f => f.id);

      const { data: oddsData } = await supabase
        .from('soccer_odds')
        .select('fixture_id')
        .in('fixture_id', fixtureIds);

      const fixturesWithOddsIds = new Set(oddsData?.map(o => o.fixture_id) || []);

      // Mark fixtures that have odds for UI display
      const allFixturesWithOddsInfo = enrichedAllFixtures.map(fixture => ({
        ...fixture,
        hasOdds: fixturesWithOddsIds.has(fixture.id)
      }));

      console.log(`Loaded ${enrichedAllFixtures.length} fixtures, ${fixturesWithOddsIds.size} with odds`);

      setFixtures(allFixturesWithOddsInfo);
    } catch (error) {
      console.error('Error loading fixtures:', error);
    }
  };

  const loadFixtureOdds = async (fixtureId: number) => {
    try {
      const { data: oddsData, error } = await supabase
        .from('soccer_odds')
        .select('*')
        .eq('fixture_id', fixtureId)
        .order('market_type');

      if (error) {
        console.error('Error loading odds:', error);
        Alert.alert('Error', `Failed to load odds: ${error.message}`);
        return;
      }

      console.log(`Loaded ${oddsData?.length || 0} odds for fixture ${fixtureId}`);

      if (!oddsData || oddsData.length === 0) {
        Alert.alert('No Odds', 'No odds available for this fixture yet. Try syncing or select a top-tier league match.');
      }

      setFixtureOdds(oddsData || []);
    } catch (error) {
      console.error('Error loading odds:', error);
      Alert.alert('Error', 'Failed to load odds');
    }
  };

  const syncSoccerData = async (silent: boolean = false) => {
    if (!silent) setSyncing(true);
    try {
      const syncUrl = `${process.env.EXPO_PUBLIC_SUPABASE_URL}/functions/v1/sync-soccer-data?maxFixtures=200`;

      const { data: { session } } = await supabase.auth.getSession();

      const response = await fetch(syncUrl, {
        headers: {
          'Authorization': `Bearer ${session?.access_token || process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY}`,
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        if (response.status === 429) {
          if (!silent) {
            Alert.alert(
              'Rate Limited',
              'API rate limit reached. Please wait a few minutes before syncing again.'
            );
          }
          return;
        }
        throw new Error(`Sync failed (${response.status})`);
      }

      const result = await response.json();

      if (!silent) {
        Alert.alert(
          'Sync Complete',
          `Processed: ${result.fixturesProcessed} fixtures\nQueued for odds: ${result.queuedForOdds || 0}`
        );
      }

      await loadFixtures();
      await loadSyncInfo();

      if (!silent) {
        syncOddsQueue(true);
      }
    } catch (error: any) {
      console.error('Error syncing soccer data:', error);
      if (!silent) {
        Alert.alert('Sync Error', 'Failed to sync soccer data. Please try again.');
      }
    }
    if (!silent) setSyncing(false);
  };

  const syncOddsQueue = async (silent: boolean = false) => {
    if (!silent) setSyncingOdds(true);
    try {
      const oddsUrl = `${process.env.EXPO_PUBLIC_SUPABASE_URL}/functions/v1/process-odds-queue`;

      const { data: { session } } = await supabase.auth.getSession();

      const response = await fetch(oddsUrl, {
        headers: {
          'Authorization': `Bearer ${session?.access_token || process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY}`,
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        throw new Error(`Odds sync failed (${response.status})`);
      }

      const result = await response.json();

      if (!silent) {
        Alert.alert(
          'Odds Sync Complete',
          `Processed: ${result.successful || 0} fixtures with odds`
        );
      }

      await loadFixtures();
    } catch (error: any) {
      console.error('Error syncing odds:', error);
      if (!silent) {
        Alert.alert('Odds Sync Error', 'Failed to sync odds. Please try again.');
      }
    }
    if (!silent) setSyncingOdds(false);
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadFixtures();
    setRefreshing(false);
  };

  const fetchOddsForFixture = async (fixtureId: number) => {
    setFetchingOddsFor(fixtureId);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const { error } = await supabase.rpc('immediate_fetch_odds_for_fixture', {
        p_fixture_id: fixtureId
      });

      if (error) {
        Alert.alert('Error', 'Failed to fetch odds. Please try again.');
      } else {
        setTimeout(async () => {
          await loadFixtures();
          Alert.alert('Success', 'Odds fetching triggered. They should be available shortly.');
        }, 2000);
      }
    } catch (error) {
      console.error('Error fetching odds:', error);
      Alert.alert('Error', 'Failed to fetch odds. Please try again.');
    } finally {
      setFetchingOddsFor(null);
    }
  };

  const getCountryForFixture = (fixture: SoccerFixture): string => {
    const cc = (fixture.league_country || '').toLowerCase();
    for (const tab of COUNTRY_TABS) {
      if (tab.countryCodes.includes(cc)) {
        return tab.id;
      }
    }
    return 'other';
  };

  const isTopLeague = (fixture: SoccerFixture): boolean => {
    const priority = fixture.league_priority || 999;
    return priority >= 1 && priority <= 33;
  };

  useEffect(() => {
    const counts: Record<string, number> = {};
    for (const tab of COUNTRY_TABS) {
      if (tab.id === 'top') {
        counts[tab.id] = fixtures.filter(f => isTopLeague(f)).length;
      } else {
        counts[tab.id] = fixtures.filter(f => {
          const cc = (f.league_country || '').toLowerCase();
          return tab.countryCodes.includes(cc);
        }).length;
      }
    }
    setCountryCounts(counts);
  }, [fixtures]);

  const filteredFixtures = useMemo(() => {
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);
    const dayAfterTomorrow = new Date(today);
    dayAfterTomorrow.setDate(dayAfterTomorrow.getDate() + 2);
    const threeDaysFromNow = new Date(today);
    threeDaysFromNow.setDate(threeDaysFromNow.getDate() + 3);
    const fiveDaysFromNow = new Date(today);
    fiveDaysFromNow.setDate(fiveDaysFromNow.getDate() + 5);

    // For 'today' filter, include all matches happening today (even if live/started)
    // For other filters, only show fixtures that haven't started yet
    let filtered = fixtures.filter(f => {
      const startTime = new Date(f.start_time);
      if (dateFilter === 'today') {
        return startTime >= today && startTime < tomorrow;
      }
      // For other filters, exclude matches that have already started
      return startTime > now;
    });

    // Filter out matches without odds if toggle is enabled
    if (hideMatchesWithoutOdds) {
      filtered = filtered.filter(f => f.hasOdds);
    }

    const selectedTab = COUNTRY_TABS.find(t => t.id === selectedCountry);
    if (selectedTab) {
      if (selectedCountry === 'top') {
        filtered = filtered.filter(f => isTopLeague(f));
      } else {
        filtered = filtered.filter(f => {
          const cc = (f.league_country || '').toLowerCase();
          return selectedTab.countryCodes.includes(cc);
        });
      }
    }

    // Apply additional date filtering for non-today options
    if (dateFilter === 'tomorrow') {
      filtered = filtered.filter(f => {
        const matchDate = new Date(f.start_time);
        return matchDate >= tomorrow && matchDate < dayAfterTomorrow;
      });
    } else if (dateFilter === 'next3days') {
      filtered = filtered.filter(f => {
        const matchDate = new Date(f.start_time);
        return matchDate >= today && matchDate < threeDaysFromNow;
      });
    } else if (dateFilter === 'all5days') {
      filtered = filtered.filter(f => {
        const matchDate = new Date(f.start_time);
        return matchDate >= today && matchDate < fiveDaysFromNow;
      });
    }

    return filtered.sort((a, b) => {
      const priorityDiff = (a.league_priority || 999) - (b.league_priority || 999);
      if (priorityDiff !== 0) return priorityDiff;
      return new Date(a.start_time).getTime() - new Date(b.start_time).getTime();
    });
  }, [fixtures, selectedCountry, dateFilter, hideMatchesWithoutOdds]);

  const groupedByLeague = useMemo(() => {
    const groups = new Map<string, SoccerFixture[]>();
    filteredFixtures.forEach(fixture => {
      const key = fixture.league_name;
      if (!groups.has(key)) {
        groups.set(key, []);
      }
      groups.get(key)!.push(fixture);
    });

    return Array.from(groups.entries()).map(([leagueName, leagueFixtures]) => ({
      leagueName,
      leagueCountry: leagueFixtures[0].league_country,
      priority: leagueFixtures[0].league_priority || 999,
      fixtures: leagueFixtures,
    })).sort((a, b) => a.priority - b.priority);
  }, [filteredFixtures]);

  const getCountryFlag = (country: string) => {
    const cc = (country || '').toLowerCase();
    const flags: { [key: string]: string } = {
      'england': '🏴󠁧󠁢󠁥󠁮󠁧󠁿',
      'en': '🏴󠁧󠁢󠁥󠁮󠁧󠁿',
      'gb': '🇬🇧',
      'uk': '🇬🇧',
      'scotland': '🏴󠁧󠁢󠁳󠁣󠁴󠁿',
      'sc': '🏴󠁧󠁢󠁳󠁣󠁴󠁿',
      'wales': '🏴󠁧󠁢󠁷󠁬󠁳󠁿',
      'wa': '🏴󠁧󠁢󠁷󠁬󠁳󠁿',
      'spain': '🇪🇸',
      'es': '🇪🇸',
      'germany': '🇩🇪',
      'de': '🇩🇪',
      'italy': '🇮🇹',
      'it': '🇮🇹',
      'france': '🇫🇷',
      'fr': '🇫🇷',
      'europe': '🇪🇺',
      'eu': '🇪🇺',
      'international': '🌍',
      'netherlands': '🇳🇱',
      'nl': '🇳🇱',
      'portugal': '🇵🇹',
      'pt': '🇵🇹',
      'belgium': '🇧🇪',
      'be': '🇧🇪',
      'turkey': '🇹🇷',
      'tr': '🇹🇷',
    };
    return flags[cc] || '';
  };

  const getTabFlag = (tabId: string) => {
    const flags: { [key: string]: string } = {
      'top': '⭐',
      'uk': '🇬🇧',
      'uefa': '🇪🇺',
      'es': '🇪🇸',
      'de': '🇩🇪',
      'it': '🇮🇹',
      'fr': '🇫🇷',
      'nl': '🇳🇱',
      'pt': '🇵🇹',
    };
    return flags[tabId] || '';
  };

  const formatMatchTime = (startTime: string) => {
    try {
      const date = new Date(startTime);
      const now = new Date();
      const diffMs = date.getTime() - now.getTime();
      const diffMins = Math.floor(diffMs / 60000);
      const diffHours = Math.floor(diffMins / 60);
      const diffDays = Math.floor(diffHours / 24);

      if (diffDays > 0) {
        return `${diffDays}d ${diffHours % 24}h`;
      } else if (diffHours > 0) {
        return `${diffHours}h ${diffMins % 60}m`;
      } else if (diffMins > 0) {
        return `${diffMins}m`;
      } else {
        return 'Starting soon';
      }
    } catch (error) {
      return 'TBA';
    }
  };

  const formatDateTime = (startTime: string) => {
    try {
      const date = new Date(startTime);
      return date.toLocaleDateString('en-GB', {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch (error) {
      return 'TBA';
    }
  };

  const handleFixtureSelect = async (fixture: SoccerFixture) => {
    setSelectedFixture(fixture);
    await loadFixtureOdds(fixture.id);
  };

  const closeModal = () => {
    setSelectedOdd(null);
    setBetAmount('');
  };

  const getOddsForMarket = (marketType: MarketType) => {
    return fixtureOdds.filter((odd) => odd.market_type === marketType);
  };

  const getSelectionLabel = (marketType: MarketType, selection: string) => {
    if (marketType === 'match_winner') {
      if (selection === 'home') return selectedFixture?.home_team.name || 'Home';
      if (selection === 'away') return selectedFixture?.away_team.name || 'Away';
      if (selection === 'draw') return 'Draw';
    } else if (marketType === 'over_under_2.5') {
      return selection === 'over' ? 'Over 2.5' : 'Under 2.5';
    } else if (marketType === 'both_teams_score') {
      return selection === 'yes' ? 'Yes' : 'No';
    }
    return selection;
  };

  const handleOddSelection = (odd: SoccerOdds) => {
    if (!selectedFixture) return;

    if (selections.length > 0) {
      const result = addSelection({
        sport_type: 'soccer',
        event_id: selectedFixture.id,
        event_name: `${selectedFixture.home_team.name} vs ${selectedFixture.away_team.name}`,
        market_type: odd.market_type,
        selection: odd.selection,
        odds: odd.odds,
        event_start_time: selectedFixture.start_time,
      });

      if (result.success) {
        setToastMessage('Selection added to betslip');
        setShowToast(true);
        setTimeout(() => setShowToast(false), 2000);
        setExpanded(true);
      } else {
        Alert.alert('Cannot Add', result.message || 'Failed to add selection');
      }
    } else {
      setSelectedOdd(odd);
    }
  };

  const addToBetslip = () => {
    if (!selectedOdd || !selectedFixture) return;

    const result = addSelection({
      sport_type: 'soccer',
      event_id: selectedFixture.id,
      event_name: `${selectedFixture.home_team.name} vs ${selectedFixture.away_team.name}`,
      market_type: selectedOdd.market_type,
      selection: selectedOdd.selection,
      odds: selectedOdd.odds,
      event_start_time: selectedFixture.start_time,
    });

    if (result.success) {
      setToastMessage('Selection added to betslip');
      setShowToast(true);
      setTimeout(() => setShowToast(false), 2000);
      setSelectedOdd(null);
      setBetAmount('');
      setExpanded(false);
    } else {
      Alert.alert('Cannot Add', result.message || 'Failed to add selection');
    }
  };

  const placeBet = async () => {
    console.log('[Soccer] placeBet function called');

    if (!selectedOdd || !betAmount || !selectedFixture) {
      console.log('[Soccer] Missing required data:', {
        hasOdd: !!selectedOdd,
        hasBetAmount: !!betAmount,
        hasFixture: !!selectedFixture,
      });
      return;
    }

    console.log('[Soccer] Starting bet placement:', {
      fixture: `${selectedFixture.home_team.name} vs ${selectedFixture.away_team.name}`,
      market: selectedOdd.market_type,
      selection: selectedOdd.selection,
      odds: selectedOdd.odds,
      betAmount,
    });

    const amount = parseInt(betAmount);
    if (isNaN(amount) || amount <= 0) {
      console.log('[Soccer] Invalid bet amount:', betAmount);
      Alert.alert('Invalid Amount', 'Please enter a valid bet amount');
      return;
    }

    console.log('[Soccer] Checking user balance:', { amount, userBalance });

    if (amount > userBalance) {
      console.log('[Soccer] Insufficient balance');
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data: prefs } = await supabase
        .from('user_preferences')
        .select('show_balance_reminder')
        .eq('user_id', user.id)
        .maybeSingle();

      if (prefs?.show_balance_reminder !== false) {
        setShowInsufficientBalanceModal(true);
      } else {
        Alert.alert('Insufficient Funds', 'You do not have enough tokens');
      }
      return;
    }

    setLoading(true);
    console.log('[Soccer] Loading state set to true');

    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      console.log('[Soccer] User not authenticated');
      Alert.alert('Error', 'You must be logged in to place a bet');
      setLoading(false);
      return;
    }

    console.log('[Soccer] User authenticated:', user.id);

    const potentialReturn = Math.floor(amount * selectedOdd.odds);
    console.log('[Soccer] Calculated potential return:', potentialReturn);

    console.log('[Soccer] Inserting bet into database...');
    const { data: betData, error: betError } = await supabase
      .from('soccer_bets')
      .insert({
        user_id: user.id,
        fixture_id: selectedFixture.id,
        market_type: selectedOdd.market_type,
        selection: selectedOdd.selection,
        stake: amount,
        odds: selectedOdd.odds,
        potential_return: potentialReturn,
        status: 'pending',
      })
      .select()
      .single();

    if (betError) {
      console.error('[Soccer] Database error:', betError);
      Alert.alert('Error', betError.message || 'Failed to place bet');
      setLoading(false);
      return;
    }

    console.log('[Soccer] Bet successfully placed:', betData);

    setLoading(false);
    closeModal();
    await loadUserBalance();

    console.log('[Soccer] Setting confirmation data...');
    setConfirmationData({
      betReference: betData.bet_reference || betData.id.substring(0, 8).toUpperCase(),
      stake: amount,
      odds: selectedOdd.odds,
      potentialReturn: potentialReturn,
    });
    setShowConfirmationAlert(true);
    console.log('[Soccer] Confirmation alert should now be visible');
  };

  const marketOptions = [
    { id: 'match_winner' as MarketType, label: 'Match Winner' },
    { id: 'over_under_2.5' as MarketType, label: 'Over/Under 2.5' },
    { id: 'both_teams_score' as MarketType, label: 'Both Teams Score' },
  ];

  return (
    <SafeAreaView style={styles.container}>
      {!selectedFixture ? (
        <ScrollView
          style={styles.mainScroll}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
          }
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.header}>
            <View>
              <Text style={styles.title}>Football</Text>
              <Text style={styles.subtitle}>{filteredFixtures.length} Matches</Text>
            </View>
            <View style={styles.headerButtons}>
              <TouchableOpacity
                style={styles.syncButton}
                onPress={() => syncOddsQueue(false)}
                disabled={syncingOdds}
              >
                <Clock
                  size={18}
                  color={syncingOdds ? '#8E8E93' : '#34C759'}
                />
                <Text style={[styles.oddsButtonText, syncingOdds && styles.syncButtonTextDisabled]}>
                  {syncingOdds ? 'Loading...' : 'Odds'}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.syncButton}
                onPress={() => syncSoccerData(false)}
                disabled={syncing}
              >
                <RefreshCw
                  size={18}
                  color={syncing ? '#8E8E93' : '#007AFF'}
                />
                <Text style={[styles.syncButtonText, syncing && styles.syncButtonTextDisabled]}>
                  {syncing ? 'Syncing...' : 'Sync'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.countryTabsRow}
            contentContainerStyle={styles.countryTabsContent}
          >
            {COUNTRY_TABS.map((tab) => (
              <TouchableOpacity
                key={tab.id}
                style={[styles.countryTab, selectedCountry === tab.id && styles.countryTabActive]}
                onPress={() => setSelectedCountry(tab.id)}
              >
                <Text style={styles.countryTabFlag}>{getTabFlag(tab.id)}</Text>
                <View style={styles.countryTabTextContainer}>
                  <Text style={[styles.countryTabLabel, selectedCountry === tab.id && styles.countryTabLabelActive]}>
                    {tab.label}
                  </Text>
                  <Text style={[styles.countryTabCount, selectedCountry === tab.id && styles.countryTabCountActive]}>
                    {countryCounts[tab.id] || 0} Matches
                  </Text>
                </View>
              </TouchableOpacity>
            ))}
          </ScrollView>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.dateFilterRow}
            contentContainerStyle={styles.filterRowContent}
          >
            <TouchableOpacity
              style={[styles.dateFilterButton, dateFilter === 'today' && styles.dateFilterButtonActive]}
              onPress={() => setDateFilter('today')}
            >
              <Text style={[styles.dateFilterButtonText, dateFilter === 'today' && styles.dateFilterButtonTextActive]}>
                Today
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.dateFilterButton, dateFilter === 'tomorrow' && styles.dateFilterButtonActive]}
              onPress={() => setDateFilter('tomorrow')}
            >
              <Text style={[styles.dateFilterButtonText, dateFilter === 'tomorrow' && styles.dateFilterButtonTextActive]}>
                Tomorrow
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.dateFilterButton, dateFilter === 'next3days' && styles.dateFilterButtonActive]}
              onPress={() => setDateFilter('next3days')}
            >
              <Text style={[styles.dateFilterButtonText, dateFilter === 'next3days' && styles.dateFilterButtonTextActive]}>
                Next 3 Days
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.dateFilterButton, dateFilter === 'all5days' && styles.dateFilterButtonActive]}
              onPress={() => setDateFilter('all5days')}
            >
              <Text style={[styles.dateFilterButtonText, dateFilter === 'all5days' && styles.dateFilterButtonTextActive]}>
                All (5 Days)
              </Text>
            </TouchableOpacity>
          </ScrollView>

          <View style={styles.toggleContainer}>
            <TouchableOpacity
              style={styles.toggleButton}
              onPress={() => setHideMatchesWithoutOdds(!hideMatchesWithoutOdds)}
            >
              <Text style={styles.toggleButtonText}>
                {hideMatchesWithoutOdds ? 'Show All Matches' : 'Hide Matches Without Odds'}
              </Text>
            </TouchableOpacity>
          </View>

          {lastSyncInfo && (
            <View style={styles.syncInfoContainer}>
              <Text style={styles.syncInfoText}>
                {lastSyncInfo.today_fixtures} today | {lastSyncInfo.next_5_days_fixtures} next 5 days
                {lastSyncInfo.minutes_since_sync &&
                  ` | Updated ${Math.round(lastSyncInfo.minutes_since_sync)}m ago`}
              </Text>
            </View>
          )}

          <View style={styles.content}>
            {filteredFixtures.length === 0 ? (
              <View style={styles.emptyState}>
                <Trophy size={48} color="#8E8E93" />
                <Text style={styles.emptyText}>
                  No upcoming fixtures available
                </Text>
                <Text style={styles.emptySubtext}>
                  Tap Sync to load the latest matches
                </Text>
              </View>
            ) : (
              groupedByLeague.map((group) => (
                <View key={group.leagueName} style={styles.leagueGroup}>
                  <View style={styles.leagueGroupHeader}>
                    <View style={styles.leagueGroupHeaderLeft}>
                      <Text style={styles.leagueGroupFlag}>{getCountryFlag(group.leagueCountry || '')}</Text>
                      <Text style={styles.leagueGroupTitle}>{group.leagueName}</Text>
                    </View>
                    <View style={styles.leagueGroupHeaderRight}>
                      <View style={styles.leagueCountBadge}>
                        <Text style={styles.leagueCountText}>{group.fixtures.length}</Text>
                      </View>
                      <ChevronRight size={16} color="#8E8E93" />
                    </View>
                  </View>
                  {group.fixtures.map((fixture) => {
                    const bettingAvailable = isBettingAvailable(fixture);

                    return (
                      <TouchableOpacity
                        key={fixture.id}
                        style={styles.fixtureCard}
                        onPress={() => handleFixtureSelect(fixture)}
                      >
                        <View style={styles.fixtureTimeRow}>
                          <Text style={styles.fixtureTime}>
                            {formatDateTime(fixture.start_time)}
                          </Text>
                          <View style={styles.fixtureTimeRight}>
                            <View style={styles.timeContainer}>
                              <Clock size={12} color="#34C759" />
                              <Text style={styles.timeText}>
                                {formatMatchTime(fixture.start_time)}
                              </Text>
                            </View>
                            {!fixture.hasOdds && (
                              <TouchableOpacity
                                style={styles.fetchOddsButton}
                                onPress={(e) => {
                                  e.stopPropagation();
                                  fetchOddsForFixture(fixture.id);
                                }}
                                disabled={fetchingOddsFor === fixture.id}
                              >
                                <Clock size={10} color="#FFFFFF" />
                                <Text style={styles.fetchOddsButtonText}>
                                  {fetchingOddsFor === fixture.id ? 'Fetching...' : 'Get Odds'}
                                </Text>
                              </TouchableOpacity>
                            )}
                          </View>
                        </View>
                        <View style={styles.matchContainer}>
                          <View style={styles.teamRow}>
                            <Text style={styles.teamName}>
                              {fixture.home_team.name}
                            </Text>
                          </View>
                          <View style={styles.teamRow}>
                            <Text style={styles.teamName}>
                              {fixture.away_team.name}
                            </Text>
                          </View>
                        </View>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              ))
            )}
          </View>
        </ScrollView>
      ) : (
        <View style={styles.detailContainer}>
          <View style={styles.detailHeader}>
            <TouchableOpacity
              onPress={() => {
                setSelectedFixture(null);
                setFixtureOdds([]);
              }}
              style={styles.backButton}
            >
              <ChevronLeft size={24} color="#007AFF" />
              <Text style={styles.backButtonText}>Back</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.matchHeader}>
            <Text style={styles.matchLeague}>{selectedFixture.league_name}</Text>
            <View style={styles.matchTeams}>
              <Text style={styles.matchTeamName}>{selectedFixture.home_team.name}</Text>
              <Text style={styles.matchVs}>vs</Text>
              <Text style={styles.matchTeamName}>{selectedFixture.away_team.name}</Text>
            </View>
            <Text style={styles.matchDate}>
              {formatDateTime(selectedFixture.start_time)}
            </Text>
          </View>

          <View style={styles.marketSelector}>
            {marketOptions.map((market) => (
              <TouchableOpacity
                key={market.id}
                style={[
                  styles.marketTab,
                  selectedMarket === market.id && styles.marketTabActive,
                ]}
                onPress={() => setSelectedMarket(market.id)}
              >
                <Text
                  style={[
                    styles.marketTabText,
                    selectedMarket === market.id && styles.marketTabTextActive,
                  ]}
                >
                  {market.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <ScrollView style={styles.oddsContainer}>
            {getOddsForMarket(selectedMarket).length === 0 ? (
              <View style={styles.noOddsContainer}>
                <Text style={styles.noOddsText}>No odds available for this market</Text>
              </View>
            ) : (
              getOddsForMarket(selectedMarket).map((odd) => (
                <TouchableOpacity
                  key={odd.id}
                  style={styles.oddCard}
                  onPress={() => handleOddSelection(odd)}
                >
                  <Text style={styles.oddSelection}>
                    {getSelectionLabel(selectedMarket, odd.selection)}
                  </Text>
                  <Text style={styles.oddValue}>{formatFractionalOdds(odd.odds)}</Text>
                </TouchableOpacity>
              ))
            )}
          </ScrollView>
        </View>
      )}

      <Modal
        visible={selectedOdd !== null}
        animationType="slide"
        transparent
        onRequestClose={closeModal}
      >
        <KeyboardAvoidingView
          style={styles.modalOverlay}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          keyboardVerticalOffset={0}
        >
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Place Bet</Text>
              <TouchableOpacity onPress={closeModal}>
                <X size={24} color="#000000" />
              </TouchableOpacity>
            </View>

            {selectedOdd && selectedFixture && (
              <>
                <View style={styles.betSlipInfo}>
                  <Text style={styles.betSlipMatch}>
                    {selectedFixture.home_team.name} vs {selectedFixture.away_team.name}
                  </Text>
                  <Text style={styles.betSlipMarket}>
                    {marketOptions.find((m) => m.id === selectedOdd.market_type)?.label}
                  </Text>
                  <Text style={styles.betSlipSelection}>
                    Selection: {getSelectionLabel(selectedOdd.market_type as MarketType, selectedOdd.selection)}
                  </Text>
                  <Text style={styles.betSlipOdds}>
                    Odds: {formatFractionalOdds(selectedOdd.odds)}
                  </Text>
                </View>

                <View style={styles.balanceInfo}>
                  <Text style={styles.balanceLabel}>Your Balance</Text>
                  <Text style={styles.balanceAmount}>{userBalance} tokens</Text>
                </View>

                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>Bet Amount (tokens)</Text>
                  <TextInput
                    style={styles.input}
                    value={betAmount}
                    onChangeText={setBetAmount}
                    keyboardType="numeric"
                    placeholder="Enter amount"
                  />
                </View>

                {betAmount && (
                  <View style={styles.betSummary}>
                    <View style={styles.summaryRow}>
                      <Text style={styles.summaryLabel}>Stake:</Text>
                      <Text style={styles.summaryValue}>{betAmount} tokens</Text>
                    </View>
                    <View style={styles.potentialReturn}>
                      <Text style={styles.potentialReturnLabel}>
                        Potential Return
                      </Text>
                      <Text style={styles.potentialReturnAmount}>
                        {(parseInt(betAmount || '0') * selectedOdd.odds).toFixed(2)} tokens
                      </Text>
                    </View>
                  </View>
                )}

                <View style={styles.buttonRow}>
                  <TouchableOpacity
                    style={styles.addMoreButton}
                    onPress={addToBetslip}
                  >
                    <Plus size={20} color="#007AFF" />
                    <Text style={styles.addMoreButtonText}>Add More</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.betButton, loading && styles.betButtonDisabled]}
                    onPress={placeBet}
                    disabled={loading}
                  >
                    <Text style={styles.betButtonText}>
                      {loading ? 'Placing Bet...' : 'Place Bet'}
                    </Text>
                  </TouchableOpacity>
                </View>
              </>
            )}
          </View>
        </KeyboardAvoidingView>
      </Modal>

      <InsufficientBalanceModal
        visible={showInsufficientBalanceModal}
        currentBalance={userBalance}
        requiredStake={parseInt(betAmount) || 0}
        onClose={() => setShowInsufficientBalanceModal(false)}
        onEarnTokens={() => {
          setShowInsufficientBalanceModal(false);
          router.push('/(tabs)/earn');
        }}
      />

      {confirmationData && (
        <BetConfirmationAlert
          visible={showConfirmationAlert}
          betReference={confirmationData.betReference}
          betType="single"
          stake={confirmationData.stake}
          odds={confirmationData.odds}
          potentialReturn={confirmationData.potentialReturn}
          onClose={() => {
            console.log('[Soccer] Closing confirmation alert');
            setShowConfirmationAlert(false);
            setConfirmationData(null);
          }}
        />
      )}

      {showToast && (
        <View style={styles.toastContainer}>
          <View style={styles.toast}>
            <View style={styles.toastIcon}>
              <Text style={styles.toastCheckmark}>✓</Text>
            </View>
            <Text style={styles.toastText}>{toastMessage}</Text>
          </View>
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#1C1C1E',
  },
  mainScroll: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 10,
  },
  headerButtons: {
    flexDirection: 'row',
    gap: 8,
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#FFFFFF',
  },
  subtitle: {
    fontSize: 14,
    color: '#8E8E93',
    marginTop: 2,
  },
  syncButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 8,
    paddingHorizontal: 12,
    backgroundColor: '#2C2C2E',
    borderRadius: 8,
  },
  syncButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#007AFF',
  },
  oddsButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#34C759',
  },
  syncButtonTextDisabled: {
    color: '#8E8E93',
  },
  countryTabsRow: {
    marginTop: 16,
    marginBottom: 12,
  },
  countryTabsContent: {
    paddingHorizontal: 16,
    gap: 10,
  },
  countryTab: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#2C2C2E',
    borderRadius: 10,
    paddingVertical: 12,
    paddingHorizontal: 16,
    gap: 10,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  countryTabActive: {
    backgroundColor: '#1A3A2A',
    borderColor: '#34C759',
  },
  countryTabFlag: {
    fontSize: 20,
  },
  countryTabTextContainer: {
    flexDirection: 'column',
  },
  countryTabLabel: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  countryTabLabelActive: {
    color: '#FFFFFF',
  },
  countryTabCount: {
    fontSize: 12,
    color: '#8E8E93',
    marginTop: 2,
  },
  countryTabCountActive: {
    color: '#34C759',
  },
  filterRowContent: {
    paddingHorizontal: 20,
    gap: 8,
  },
  dateFilterRow: {
    marginBottom: 10,
    marginTop: 4,
  },
  dateFilterButton: {
    paddingVertical: 8,
    paddingHorizontal: 14,
    backgroundColor: '#2C2C2E',
    borderRadius: 20,
    minWidth: 80,
    alignItems: 'center',
  },
  dateFilterButtonActive: {
    backgroundColor: '#34C759',
  },
  dateFilterButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#8E8E93',
  },
  dateFilterButtonTextActive: {
    color: '#FFFFFF',
  },
  syncInfoContainer: {
    paddingHorizontal: 20,
    paddingVertical: 8,
    marginBottom: 8,
    backgroundColor: '#252527',
    marginHorizontal: 16,
    borderRadius: 8,
  },
  syncInfoText: {
    fontSize: 12,
    color: '#8E8E93',
    textAlign: 'center',
  },
  leagueGroup: {
    marginBottom: 16,
  },
  leagueGroupHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: '#252527',
    borderLeftWidth: 4,
    borderLeftColor: '#34C759',
    marginHorizontal: 0,
  },
  leagueGroupHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  leagueGroupHeaderRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  leagueGroupFlag: {
    fontSize: 18,
  },
  leagueGroupTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#FFFFFF',
    flex: 1,
  },
  leagueCountBadge: {
    backgroundColor: '#3A3A3C',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  leagueCountText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  content: {
    paddingBottom: 100,
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 80,
    gap: 16,
  },
  emptyText: {
    fontSize: 18,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  emptySubtext: {
    fontSize: 14,
    color: '#8E8E93',
  },
  fixtureCard: {
    backgroundColor: '#2C2C2E',
    marginHorizontal: 0,
    marginBottom: 1,
    paddingVertical: 14,
    paddingHorizontal: 16,
  },
  fixtureCardDisabled: {
    opacity: 0.7,
    backgroundColor: '#232325',
  },
  textDisabled: {
    color: '#5E5E60',
  },
  fixtureTimeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  fixtureTime: {
    fontSize: 13,
    color: '#8E8E93',
  },
  fixtureTimeRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  timeContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#1F4529',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
  },
  timeText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#34C759',
  },
  oddsLoadingBadge: {
    backgroundColor: '#FF9500',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
  },
  oddsLoadingText: {
    fontSize: 10,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  fetchOddsButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#007AFF',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
  },
  fetchOddsButtonText: {
    fontSize: 10,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  toggleContainer: {
    paddingHorizontal: 20,
    paddingVertical: 12,
    alignItems: 'center',
  },
  toggleButton: {
    backgroundColor: '#2C2C2E',
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#3A3A3C',
  },
  toggleButtonText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#34C759',
  },
  matchContainer: {
    flexDirection: 'column',
    gap: 6,
  },
  teamRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  teamContainer: {
    flex: 1,
  },
  teamName: {
    fontSize: 15,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  vsText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#8E8E93',
    marginHorizontal: 12,
  },
  dateText: {
    fontSize: 12,
    color: '#8E8E93',
  },
  detailContainer: {
    flex: 1,
  },
  detailHeader: {
    padding: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#2C2C2E',
  },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  backButtonText: {
    fontSize: 16,
    color: '#007AFF',
    fontWeight: '600',
  },
  matchHeader: {
    padding: 20,
    backgroundColor: '#2C2C2E',
    marginHorizontal: 15,
    marginTop: 15,
    borderRadius: 10,
    alignItems: 'center',
  },
  matchLeague: {
    fontSize: 14,
    fontWeight: '600',
    color: '#8E8E93',
    marginBottom: 10,
  },
  matchTeams: {
    alignItems: 'center',
    marginBottom: 10,
  },
  matchTeamName: {
    fontSize: 18,
    fontWeight: '700',
    color: '#FFFFFF',
    marginVertical: 4,
  },
  matchVs: {
    fontSize: 14,
    fontWeight: '600',
    color: '#8E8E93',
    marginVertical: 8,
  },
  matchDate: {
    fontSize: 13,
    color: '#34C759',
  },
  marketSelector: {
    flexDirection: 'row',
    paddingHorizontal: 15,
    marginTop: 8,
    marginBottom: 8,
    gap: 10,
  },
  marketTab: {
    flex: 1,
    paddingVertical: 6,
    paddingHorizontal: 12,
    backgroundColor: '#2C2C2E',
    borderRadius: 16,
    alignItems: 'center',
  },
  marketTabActive: {
    backgroundColor: '#007AFF',
  },
  marketTabText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#8E8E93',
  },
  marketTabTextActive: {
    color: '#FFFFFF',
  },
  oddsContainer: {
    flex: 1,
    paddingHorizontal: 15,
    paddingBottom: 20,
  },
  noOddsContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 40,
  },
  noOddsText: {
    fontSize: 14,
    color: '#8E8E93',
  },
  oddCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#2C2C2E',
    padding: 15,
    borderRadius: 8,
    marginBottom: 8,
  },
  oddSelection: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  oddValue: {
    fontSize: 20,
    fontWeight: '700',
    color: '#FFD700',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    minHeight: 400,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  modalTitle: {
    fontSize: 22,
    fontWeight: '700',
  },
  betSlipInfo: {
    padding: 15,
    backgroundColor: '#F2F2F7',
    borderRadius: 10,
    marginBottom: 20,
  },
  betSlipMatch: {
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 8,
  },
  betSlipMarket: {
    fontSize: 14,
    color: '#8E8E93',
    marginBottom: 4,
  },
  betSlipSelection: {
    fontSize: 14,
    fontWeight: '600',
    color: '#000000',
    marginBottom: 4,
  },
  betSlipOdds: {
    fontSize: 14,
    fontWeight: '600',
    color: '#007AFF',
  },
  balanceInfo: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 15,
    backgroundColor: '#F2F2F7',
    borderRadius: 10,
    marginBottom: 20,
  },
  balanceLabel: {
    fontSize: 14,
    color: '#8E8E93',
  },
  balanceAmount: {
    fontSize: 18,
    fontWeight: '700',
    color: '#007AFF',
  },
  inputGroup: {
    marginBottom: 15,
  },
  inputLabel: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 8,
    color: '#000000',
  },
  input: {
    borderWidth: 1,
    borderColor: '#E5E5EA',
    borderRadius: 10,
    padding: 15,
    fontSize: 16,
  },
  betSummary: {
    backgroundColor: '#F2F2F7',
    borderRadius: 10,
    padding: 15,
    marginBottom: 15,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  summaryLabel: {
    fontSize: 15,
    fontWeight: '500',
    color: '#000000',
  },
  summaryValue: {
    fontSize: 15,
    fontWeight: '600',
    color: '#000000',
  },
  potentialReturn: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#E5E5EA',
  },
  potentialReturnLabel: {
    fontSize: 14,
    color: '#2E7D32',
  },
  potentialReturnAmount: {
    fontSize: 18,
    fontWeight: '700',
    color: '#2E7D32',
  },
  buttonRow: {
    flexDirection: 'row',
    gap: 10,
  },
  addMoreButton: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderWidth: 2,
    borderColor: '#007AFF',
    padding: 18,
    borderRadius: 12,
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 8,
  },
  addMoreButtonText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#007AFF',
  },
  betButton: {
    flex: 1,
    backgroundColor: '#007AFF',
    padding: 18,
    borderRadius: 12,
    alignItems: 'center',
  },
  betButtonDisabled: {
    opacity: 0.5,
  },
  betButtonText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  toastContainer: {
    position: 'absolute',
    top: 100,
    left: 20,
    right: 20,
    alignItems: 'center',
    zIndex: 9999,
  },
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1F4529',
    paddingVertical: 14,
    paddingHorizontal: 20,
    borderRadius: 12,
    gap: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
    borderWidth: 1,
    borderColor: '#34C759',
  },
  toastIcon: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#34C759',
    alignItems: 'center',
    justifyContent: 'center',
  },
  toastCheckmark: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  toastText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '600',
  },
});
