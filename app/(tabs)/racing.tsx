import { useState, useEffect, useCallback, useMemo } from 'react';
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
import { racingApi } from '@/lib/racingApi';
import { ChevronRight, X, ChevronLeft, Star, RefreshCw, Plus } from 'lucide-react-native';
import { useBetslip } from '@/contexts/BetslipContext';
import { InsufficientBalanceModal } from '@/components/InsufficientBalanceModal';
import { BetConfirmationAlert } from '@/components/BetConfirmationAlert';
import { useRouter } from 'expo-router';
import { colors } from '@/lib/theme';
import { EventStatusIndicator } from '@/components/EventStatusIndicator';
import { RaceFinishingPosition } from '@/components/RaceFinishingPosition';
import { useRaceSubscription, useRaceRunnersSubscription } from '@/hooks/useEventUpdates';
import { formatFractionalOdds } from '@/lib/oddsConverter';

interface RacingVenue {
  id: string;
  name: string;
  country: string;
  track_type: string;
}

interface RaceMeeting {
  id: string;
  venue_id: string;
  meeting_date: string;
  ground_condition: string;
  total_races: number;
  features: {
    fixed_prices?: boolean;
    place_boost?: boolean;
  };
  venue: RacingVenue;
}

interface Race {
  id: string;
  meeting_id: string;
  race_number: number;
  post_time: string;
  status: string;
  race_name: string;
  distance: string;
  runners_count: number;
}

interface RaceRunner {
  id: string;
  race_id: string;
  runner_number: number;
  horse_name: string;
  jockey_name: string;
  jockey_claim: string | null;
  trainer_name: string;
  weight: string;
  age: number;
  form: string;
  odds: string;
  odds_decimal: number;
  silk_colors: {
    primary: string;
    secondary: string;
    pattern?: string;
  };
  horse_id: string;
  is_favorite: boolean;
  finish_position: number | null;
}

interface MeetingWithRaces extends RaceMeeting {
  races: Race[];
}

export default function RacingScreen() {
  const router = useRouter();
  const { addSelection, setExpanded, isExpanded, selections } = useBetslip();
  const [showToast, setShowToast] = useState(false);
  const [toastMessage, setToastMessage] = useState('');
  const [selectedDay, setSelectedDay] = useState<number>(0);
  const [meetings, setMeetings] = useState<MeetingWithRaces[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedRace, setSelectedRace] = useState<Race | null>(null);
  const [raceRunners, setRaceRunners] = useState<RaceRunner[]>([]);
  const [selectedRunner, setSelectedRunner] = useState<RaceRunner | null>(null);
  const [betAmount, setBetAmount] = useState('');
  const [loading, setLoading] = useState(false);
  const [userBalance, setUserBalance] = useState(0);
  const [userWallet, setUserWallet] = useState<any>(null);
  const [loadingRunners, setLoadingRunners] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [lastOddsUpdate, setLastOddsUpdate] = useState<Date | null>(null);
  const [autoSyncEnabled, setAutoSyncEnabled] = useState(true);
  const [eachWay, setEachWay] = useState(false);
  const [showInsufficientBalanceModal, setShowInsufficientBalanceModal] = useState(false);
  const [showConfirmationAlert, setShowConfirmationAlert] = useState(false);
  const [confirmationData, setConfirmationData] = useState<{
    betReference: string;
    stake: number;
    odds: number;
    potentialReturn: number;
  } | null>(null);

  const getDayLabels = () => {
    const today = new Date();
    const labels = [];
    const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

    for (let i = 0; i < 4; i++) {
      const date = new Date(today);
      date.setDate(today.getDate() + i);

      if (i === 0) {
        labels.push(`Today (${dayNames[date.getDay()]})`);
      } else if (i === 1) {
        labels.push(`Tomorrow (${dayNames[date.getDay()]})`);
      } else {
        labels.push(dayNames[date.getDay()]);
      }
    }

    return labels;
  };

  const days = getDayLabels();

  useEffect(() => {
    loadRacingData();
    loadUserBalance();
  }, [selectedDay]);

  useEffect(() => {
    const syncTimer = setTimeout(() => {
      syncRacingData(true);
    }, 2000);

    return () => clearTimeout(syncTimer);
  }, []);

  useEffect(() => {
    if (!autoSyncEnabled || selectedDay !== 0) return;

    const oddsInterval = setInterval(() => {
      updateOdds();
    }, 30000);

    const fullSyncInterval = setInterval(() => {
      syncRacingData(true);
    }, 300000);

    return () => {
      clearInterval(oddsInterval);
      clearInterval(fullSyncInterval);
    };
  }, [selectedDay, autoSyncEnabled]);

  const liveRaceIds = useMemo(() => {
    return meetings.flatMap(m => m.races.filter(r => r.status === 'live').map(r => r.id));
  }, [meetings]);

  const handleRaceUpdate = useCallback(() => {
    loadRacingData();
  }, []);

  const handleRunnersUpdate = useCallback(() => {
    if (selectedRace) {
      loadRaceRunners(selectedRace.id);
    }
  }, [selectedRace]);

  useRaceSubscription(liveRaceIds, handleRaceUpdate);
  useRaceRunnersSubscription(liveRaceIds, handleRunnersUpdate);

  const isBettingAvailable = useCallback((race: Race): boolean => {
    if (race.status !== 'upcoming') return false;
    const now = new Date();
    const postTime = new Date(race.post_time);
    return postTime > now;
  }, []);

  const loadUserBalance = async () => {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;

    const { data } = await supabase
      .from('user_wallets')
      .select('*')
      .eq('user_id', user.id)
      .maybeSingle();

    if (data) {
      setUserBalance(data.token_balance);
      setUserWallet(data);
    }
  };

  const loadRacingData = async () => {
    try {
      const targetDate = new Date();
      targetDate.setDate(targetDate.getDate() + selectedDay);
      const dateStr = targetDate.toISOString().split('T')[0];

      const { data: meetingsData, error: meetingsError } = await supabase
        .from('race_meetings')
        .select(`
          *,
          venue:racing_venues(*)
        `)
        .eq('meeting_date', dateStr)
        .order('venue_id');

      if (meetingsError) {
        console.error('Error loading meetings:', meetingsError);
        Alert.alert('Error', 'Failed to load racing data');
        return;
      }

      if (!meetingsData || meetingsData.length === 0) {
        setMeetings([]);
        return;
      }

      const meetingsWithRaces = await Promise.all(
        meetingsData.map(async (meeting: any) => {
          const { data: racesData } = await supabase
            .from('races')
            .select('*')
            .eq('meeting_id', meeting.id)
            .order('post_time');

          return {
            id: meeting.id,
            venue_id: meeting.venue_id,
            meeting_date: meeting.meeting_date,
            ground_condition: meeting.ground_condition || 'Good',
            total_races: meeting.total_races || 0,
            features: {
              fixed_prices: true,
              place_boost: false,
            },
            venue: {
              id: meeting.venue.id,
              name: meeting.venue.name,
              country: meeting.venue.country,
              track_type: meeting.venue.track_type,
            },
            races: (racesData || []).map((race: any) => ({
              id: race.id,
              meeting_id: race.meeting_id,
              race_number: race.race_number,
              post_time: race.post_time,
              status: race.status,
              race_name: race.race_name,
              distance: race.distance,
              runners_count: race.runners_count,
            })),
          };
        })
      );

      setMeetings(meetingsWithRaces);
    } catch (error) {
      console.error('Error loading racing data:', error);
      Alert.alert('Error', 'Failed to load racing data. Please try again.');
    }
  };

  const loadRaceRunners = async (raceId: string) => {
    setLoadingRunners(true);
    try {
      const { data: runnersData, error } = await supabase
        .from('race_runners')
        .select('*')
        .eq('race_id', raceId)
        .order('runner_number');

      if (error) {
        console.error('Error loading runners:', error);
        Alert.alert('Error', 'Failed to load race runners');
        setLoadingRunners(false);
        return;
      }

      if (runnersData) {
        const formatted = runnersData.map((runner: any) => ({
          id: runner.id,
          race_id: runner.race_id,
          runner_number: runner.runner_number,
          horse_name: runner.horse_name,
          jockey_name: runner.jockey_name,
          jockey_claim: runner.jockey_claim || null,
          trainer_name: runner.trainer_name,
          weight: runner.weight,
          age: runner.age,
          form: runner.form,
          odds: runner.odds,
          odds_decimal: runner.odds_decimal,
          silk_colors: runner.silk_colors,
          horse_id: runner.horse_id,
          is_favorite: runner.is_favorite,
          finish_position: runner.finish_position || null,
        }));

        setRaceRunners(formatted);
      }
    } catch (error) {
      console.error('Error loading runners:', error);
      Alert.alert('Error', 'Failed to load race runners. Please try again.');
    }
    setLoadingRunners(false);
  };

  const updateOdds = async () => {
    try {
      const targetDate = new Date();
      targetDate.setDate(targetDate.getDate() + selectedDay);
      const dateStr = targetDate.toISOString().split('T')[0];

      const oddsUrl = `${process.env.EXPO_PUBLIC_SUPABASE_URL}/functions/v1/update-odds?date=${dateStr}`;

      const { data: { session } } = await supabase.auth.getSession();

      await fetch(oddsUrl, {
        headers: {
          'Authorization': `Bearer ${session?.access_token || process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY}`,
          'Content-Type': 'application/json',
        },
      });

      setLastOddsUpdate(new Date());

      if (selectedRace) {
        await loadRaceRunners(selectedRace.id);
      }
    } catch (error) {
      console.error('Error updating odds:', error);
    }
  };

  const syncRacingData = async (silent: boolean = false) => {
    if (!silent) setSyncing(true);
    try {
      const dayParam = selectedDay === 0 ? 'today' : selectedDay === 1 ? 'tomorrow' : 'today';

      const syncUrl = `${process.env.EXPO_PUBLIC_SUPABASE_URL}/functions/v1/sync-racing-data?day=${dayParam}&maxRaces=200`;

      const { data: { session } } = await supabase.auth.getSession();

      const response = await fetch(syncUrl, {
        headers: {
          'Authorization': `Bearer ${session?.access_token || process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY}`,
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error('Sync failed:', response.status, errorText);
        throw new Error(`Sync failed (${response.status}): ${errorText}`);
      }

      let result;
      try {
        const responseText = await response.text();
        result = JSON.parse(responseText);
      } catch (parseError) {
        console.error('JSON parse error:', parseError);
        throw new Error('Failed to parse sync response. The request may have timed out. Try reducing the number of races.');
      }

      if (!silent) {
        const errorInfo = result.errors && result.errors.length > 0
          ? `\n\nErrors: ${result.errors.slice(0, 3).join(', ')}`
          : '';

        Alert.alert(
          'Sync Complete',
          `Processed: ${result.racesProcessed} races, ${result.runnersProcessed} runners${errorInfo}`
        );
      }

      await loadRacingData();
    } catch (error: any) {
      console.error('Error syncing racing data:', error);
      if (!silent) {
        Alert.alert('Sync Error', error.message || 'Failed to sync racing data. Please try again.');
      }
    }
    if (!silent) setSyncing(false);
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadRacingData();
    setRefreshing(false);
  };

  const formatRaceTime = (postTime: string) => {
    if (!postTime) return 'TBA';

    try {
      const date = new Date(postTime);

      if (isNaN(date.getTime())) return 'TBA';

      const formatter = new Intl.DateTimeFormat('en-GB', {
        timeZone: 'Europe/London',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false
      });

      return formatter.format(date);
    } catch (error) {
      return 'TBA';
    }
  };

  const getRaceStatus = (race: Race) => {
    if (race.status === 'result') return 'Result';
    if (race.status === 'off') return 'OFF';

    const now = new Date();
    const raceTime = new Date(race.post_time);
    const diff = raceTime.getTime() - now.getTime();

    if (diff < 0) return 'OFF';
    if (diff < 60 * 1000) return 'OFF';
    if (diff < 60 * 60 * 1000) {
      const minutes = Math.floor(diff / (60 * 1000));
      return `${minutes}m`;
    }

    return formatRaceTime(race.post_time);
  };

  const isNextRace = (race: Race) => {
    if (race.status === 'result' || race.status === 'off') return false;

    const now = new Date();
    const raceTime = new Date(race.post_time);
    const diff = raceTime.getTime() - now.getTime();

    return diff > 0 && diff < 60 * 60 * 1000;
  };

  const getRaceStatusColor = (race: Race) => {
    if (race.status === 'result') return '#8E8E93';
    if (race.status === 'off') return '#8E8E93';

    if (isNextRace(race)) return '#34C759';
    return '#FFFFFF';
  };

  const formatWeight = (weightLbs: string) => {
    const pounds = parseInt(weightLbs);
    if (isNaN(pounds)) return weightLbs;
    const stone = Math.floor(pounds / 14);
    const lbs = pounds % 14;
    return `${stone}st ${lbs}lb`;
  };

  const handleRaceSelect = async (race: Race) => {
    setSelectedRace(race);
    await loadRaceRunners(race.id);
  };

  const closeModal = () => {
    setSelectedRunner(null);
    setBetAmount('');
    setEachWay(false);
  };

  const handleRunnerSelection = (runner: RaceRunner) => {
    if (!selectedRace) return;

    if (selections.length > 0) {
      const meeting = meetings.find(m => m.races.some(r => r.id === selectedRace.id));
      const venueName = meeting?.venue.name || 'Unknown Venue';

      const result = addSelection({
        sport_type: 'racing',
        event_id: selectedRace.id,
        event_name: `${venueName} - R${selectedRace.race_number}`,
        market_type: 'win',
        selection: runner.horse_name,
        odds: runner.odds_decimal,
        event_start_time: selectedRace.post_time,
        runner_id: runner.id,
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
      setSelectedRunner(runner);
    }
  };

  const addToBetslip = () => {
    if (!selectedRunner || !selectedRace) return;

    const meeting = meetings.find(m => m.races.some(r => r.id === selectedRace.id));
    const venueName = meeting?.venue.name || 'Unknown Venue';

    const result = addSelection({
      sport_type: 'racing',
      event_id: selectedRace.id,
      event_name: `${venueName} - R${selectedRace.race_number}`,
      market_type: 'win',
      selection: selectedRunner.horse_name,
      odds: selectedRunner.odds_decimal,
      event_start_time: selectedRace.post_time,
      runner_id: selectedRunner.id,
    });

    if (result.success) {
      setToastMessage('Selection added to betslip');
      setShowToast(true);
      setTimeout(() => setShowToast(false), 2000);
      setSelectedRunner(null);
      setBetAmount('');
      setEachWay(false);
      setExpanded(false);
    } else {
      Alert.alert('Cannot Add', result.message || 'Failed to add selection');
    }
  };

  const placeBet = async () => {
    if (!selectedRunner || !betAmount || !selectedRace) return;

    // Validate runner has a valid ID
    if (!selectedRunner.id) {
      Alert.alert('Error', 'Invalid runner data. Please refresh and try again.');
      return;
    }

    const amount = parseInt(betAmount);
    if (isNaN(amount) || amount <= 0) {
      Alert.alert('Invalid Amount', 'Please enter a valid bet amount');
      return;
    }

    // Each way bets cost double (win + place)
    const totalStake = eachWay ? amount * 2 : amount;

    if (totalStake > userBalance) {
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
        Alert.alert('Insufficient Funds', `You do not have enough tokens${eachWay ? ' (Each way costs double)' : ''}`);
      }
      return;
    }

    setLoading(true);

    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        Alert.alert('Error', 'You must be logged in to place a bet');
        setLoading(false);
        return;
      }

      console.log('[Racing] User authenticated, validating runner data...');

      // CRITICAL: Fetch fresh runner data to get current ID
      // This handles cases where runner IDs might have changed during sync
      const { data: freshRunnerData, error: freshRunnerError } = await supabase
        .from('race_runners')
        .select('id, horse_name, odds_decimal, race_id')
        .eq('race_id', selectedRace.id)
        .eq('horse_name', selectedRunner.horse_name)
        .maybeSingle();

      console.log('[Racing] Fresh runner fetch - found:', !!freshRunnerData, 'error:', freshRunnerError);

      if (freshRunnerError || !freshRunnerData) {
        console.error('[Racing] CRITICAL: Runner not found! horse:', selectedRunner.horse_name);
        throw new Error('Runner data has changed. Please refresh the race and try again.');
      }

      if (freshRunnerData.race_id !== selectedRace.id) {
        console.error('[Racing] CRITICAL: Runner belongs to different race!');
        throw new Error('Data mismatch detected. Please refresh and try again.');
      }

      console.log('[Racing] Runner validation passed - using fresh ID:', freshRunnerData.id);

      // Use the fresh runner ID and odds for the bet
      const validatedRunnerId = freshRunnerData.id;
      const currentOdds = freshRunnerData.odds_decimal;

      // Calculate potential return correctly for each way bets
      let potentialReturn;
      if (eachWay) {
        // Each way: Win portion (full odds) + Place portion (25% of odds)
        const winReturn = amount * currentOdds;
        const placeReturn = amount * (currentOdds * 0.25);
        potentialReturn = winReturn + placeReturn;
      } else {
        potentialReturn = amount * currentOdds;
      }

      // Insert bet with validated data
      const betInsertData = {
        user_id: user.id,
        race_id: selectedRace.id,
        runner_id: validatedRunnerId, // Use fresh validated ID
        bet_type: eachWay ? 'each_way' : 'win',
        selection: selectedRunner.horse_name,
        stake_tokens: totalStake,
        odds: currentOdds, // Use current odds from database
        potential_return: potentialReturn,
        status: 'pending',
      };

      console.log('[Racing] ===== ATTEMPTING BET INSERT =====');
      console.log('[Racing] Insert data:', JSON.stringify(betInsertData, null, 2));

      const insertResult = await supabase.from('race_bets').insert(betInsertData).select().single();

      console.log('[Racing] ===== INSERT COMPLETE =====');
      console.log('[Racing] Full response:', JSON.stringify(insertResult, null, 2));
      console.log('[Racing] Has data:', !!insertResult.data);
      console.log('[Racing] Has error:', !!insertResult.error);

      if (insertResult.error) {
        console.error('[Racing] ===== BET INSERT FAILED =====');
        console.error('[Racing] Error:', JSON.stringify(insertResult.error, null, 2));
        throw new Error(insertResult.error.message || 'Failed to place bet');
      }

      if (!insertResult.data) {
        console.error('[Racing] ===== NO DATA RETURNED =====');
        throw new Error('Bet was not saved. Please try again.');
      }

      const betData = insertResult.data;
      console.log('[Racing] ===== BET SAVED SUCCESSFULLY =====');
      console.log('[Racing] Bet ID:', betData.id);
      console.log('[Racing] Bet Reference:', betData.bet_reference);

      // VERIFY the bet actually exists in the database
      console.log('[Racing] Verifying bet exists in database...');
      const { data: verifyBet, error: verifyError } = await supabase
        .from('race_bets')
        .select('id, bet_reference, status, archived')
        .eq('id', betData.id)
        .maybeSingle();

      console.log('[Racing] Verification result:', verifyBet, 'error:', verifyError);

      if (!verifyBet) {
        console.error('[Racing] ===== CRITICAL: BET NOT FOUND IN DATABASE AFTER INSERT =====');
        throw new Error('Bet was not properly saved. Please contact support.');
      }

      console.log('[Racing] Bet verified in database!');

      // Deduct tokens using secure RPC function
      console.log('[Racing] Deducting tokens:', totalStake);
      const { error: deductError } = await supabase.rpc('deduct_tokens_for_bet', {
        p_user_id: user.id,
        p_amount: totalStake
      });

      console.log('[Racing] Token deduction result - error:', deductError);

      if (deductError) {
        console.error('[Racing] TOKEN DEDUCTION FAILED:', deductError);
        throw new Error(deductError.message || 'Failed to deduct tokens');
      }

      console.log('[Racing] Bet placed successfully!');
      setLoading(false);
      closeModal();

      console.log('[Racing] Reloading balance');
      await loadUserBalance();

      console.log('[Racing] Setting confirmation data');
      setConfirmationData({
        betReference: betData.bet_reference || betData.id.substring(0, 8).toUpperCase(),
        stake: totalStake,
        odds: currentOdds,
        potentialReturn: potentialReturn,
      });
      setShowConfirmationAlert(true);
      console.log('[Racing] Confirmation shown, navigating in 2s');

      setTimeout(() => {
        router.push('/(tabs)/mybets');
      }, 2000);
    } catch (error: any) {
      console.error('[Racing] ===== BET PLACEMENT ERROR =====');
      console.error('[Racing] Error message:', error.message);
      console.error('[Racing] Full error:', JSON.stringify(error, null, 2));
      Alert.alert('Error', error.message || 'Failed to place bet');
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      {!selectedRace ? (
        <>
          <View style={styles.header}>
            <View>
              <Text style={styles.title}>UK & Ireland</Text>
              {lastOddsUpdate && (
                <Text style={styles.lastUpdateText}>
                  Live · Updated {Math.floor((new Date().getTime() - lastOddsUpdate.getTime()) / 1000)}s ago
                </Text>
              )}
            </View>
            <TouchableOpacity
              style={styles.syncButton}
              onPress={() => syncRacingData(false)}
              disabled={syncing}
            >
              <RefreshCw
                size={20}
                color={syncing ? '#8E8E93' : colors.primary}
                style={syncing ? styles.syncIconSpinning : undefined}
              />
              <Text style={[styles.syncButtonText, syncing && styles.syncButtonTextDisabled]}>
                {syncing ? 'Syncing...' : 'Sync'}
              </Text>
            </TouchableOpacity>
          </View>

          <View style={styles.daySelector}>
            {days.map((day, index) => (
              <TouchableOpacity
                key={day}
                style={[
                  styles.dayTab,
                  selectedDay === index && styles.dayTabActive,
                ]}
                onPress={() => setSelectedDay(index)}
              >
                <Text
                  style={[
                    styles.dayTabText,
                    selectedDay === index && styles.dayTabTextActive,
                  ]}
                >
                  {day}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <ScrollView
            style={styles.content}
            refreshControl={
              <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
            }
          >
            {meetings.length === 0 ? (
              <View style={styles.emptyState}>
                <Text style={styles.emptyText}>
                  No races scheduled for this day
                </Text>
              </View>
            ) : (
              meetings.map((meeting) => (
                <View key={meeting.id} style={styles.venueCard}>
                  <View style={styles.venueHeader}>
                    <View style={styles.venueHeaderLeft}>
                      <Text style={styles.venueName}>{meeting.venue.name}</Text>
                      <View style={styles.raceBadge}>
                        <Text style={styles.raceBadgeText}>
                          {meeting.total_races}
                        </Text>
                        <ChevronRight size={12} color="#FFFFFF" />
                      </View>
                    </View>
                  </View>

                  <View style={styles.venueInfo}>
                    <Text style={styles.venueInfoText}>
                      {meeting.venue.track_type} · {meeting.total_races} Races ·{' '}
                      {meeting.ground_condition}
                    </Text>
                  </View>

                  {(meeting.features.fixed_prices ||
                    meeting.features.place_boost) && (
                    <View style={styles.features}>
                      {meeting.features.fixed_prices && (
                        <Text style={styles.featureText}>
                          Fixed Prices Available
                        </Text>
                      )}
                      {meeting.features.place_boost && (
                        <Text style={styles.featureTextGreen}>
                          + Place Boost Races
                        </Text>
                      )}
                    </View>
                  )}

                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    style={styles.racesScroll}
                  >
                    {meeting.races.map((race) => {
                      const bettingAvailable = isBettingAvailable(race);
                      const isLive = race.status === 'live';
                      const isFinished = race.status === 'result' || race.status === 'off';

                      return (
                        <TouchableOpacity
                          key={race.id}
                          style={[
                            styles.raceTimeCard,
                            isNextRace(race) && styles.raceTimeCardNext,
                            !bettingAvailable && styles.raceTimeCardDisabled,
                          ]}
                          onPress={() => handleRaceSelect(race)}
                          disabled={false}
                        >
                          <Text
                            style={[
                              styles.raceTime,
                              { color: getRaceStatusColor(race) },
                              !bettingAvailable && styles.textDisabled,
                            ]}
                          >
                            {isFinished ? getRaceStatus(race) : formatRaceTime(race.post_time)}
                          </Text>
                          <Text style={[styles.raceDistance, !bettingAvailable && styles.textDisabled]}>
                            {isFinished ? 'Result' : race.distance || ''}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </ScrollView>
                </View>
              ))
            )}
          </ScrollView>
        </>
      ) : (
        <View style={styles.raceDetailContainer}>
          <View style={styles.raceDetailHeader}>
            <TouchableOpacity
              onPress={() => {
                setSelectedRace(null);
                setRaceRunners([]);
              }}
              style={styles.backButton}
            >
              <ChevronLeft size={24} color={colors.primary} />
              <Text style={styles.backButtonText}>Back</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.raceInfoHeader}>
            <View style={styles.raceInfoLeft}>
              <Text style={styles.raceInfoNumber}>No. {selectedRace.race_number}</Text>
              <Star size={20} color="#FFD700" />
            </View>
            <View style={styles.raceInfoRight}>
              <Text style={styles.raceInfoTime}>
                {formatRaceTime(selectedRace.post_time)}
              </Text>
            </View>
          </View>

          <View style={styles.raceMetaInfo}>
            <Text style={styles.raceMetaText}>
              {selectedRace.distance} · {selectedRace.runners_count} Runners
            </Text>
          </View>

          {loadingRunners ? (
            <View style={styles.loadingContainer}>
              <Text style={styles.loadingText}>Loading runners...</Text>
            </View>
          ) : (
            <ScrollView style={styles.runnersContainer}>
              {raceRunners.map((runner) => (
                <TouchableOpacity
                  key={runner.id}
                  style={styles.runnerCard}
                  onPress={() => handleRunnerSelection(runner)}
                >
                  <View style={styles.runnerLeft}>
                    <View
                      style={[
                        styles.silkIcon,
                        {
                          backgroundColor: runner.silk_colors.primary,
                          borderColor: runner.silk_colors.secondary,
                        },
                      ]}
                    >
                      {runner.is_favorite && (
                        <Star size={12} color="#FFD700" fill="#FFD700" />
                      )}
                    </View>
                    <View style={styles.runnerInfo}>
                      <View style={styles.runnerNumberName}>
                        <Text style={styles.runnerNumber}>
                          {runner.runner_number}
                        </Text>
                        <Text style={styles.horseName}>{runner.horse_name}</Text>
                        {runner.finish_position && (
                          <View style={{ marginLeft: 8 }}>
                            <RaceFinishingPosition position={runner.finish_position} size="small" />
                          </View>
                        )}
                      </View>
                      <Text style={styles.jockeyTrainer}>
                        {runner.jockey_name}
                        {runner.jockey_claim ? ` ${runner.jockey_claim}` : ''} ·{' '}
                        {runner.trainer_name}
                      </Text>
                      <View style={styles.runnerMeta}>
                        <Text style={styles.runnerMetaText}>
                          {formatWeight(runner.weight)} · Age {runner.age}
                        </Text>
                      </View>
                    </View>
                  </View>

                  <View style={styles.runnerRight}>
                    <View style={styles.formContainer}>
                      <Text style={styles.formText}>{runner.form}</Text>
                    </View>
                    <Text style={styles.oddsText}>{formatFractionalOdds(runner.odds_decimal)}</Text>
                  </View>
                </TouchableOpacity>
              ))}
            </ScrollView>
          )}
        </View>
      )}

      <Modal
        visible={selectedRunner !== null}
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

            {selectedRunner && (
              <>
                <View style={styles.betSlipRunner}>
                  <View
                    style={[
                      styles.silkIconLarge,
                      {
                        backgroundColor: selectedRunner.silk_colors.primary,
                        borderColor: selectedRunner.silk_colors.secondary,
                      },
                    ]}
                  />
                  <View style={styles.betSlipRunnerInfo}>
                    <Text style={styles.betSlipHorseName}>
                      {selectedRunner.horse_name}
                    </Text>
                    <Text style={styles.betSlipRaceInfo}>
                      Race {selectedRace?.race_number} ·{' '}
                      {selectedRace && formatRaceTime(selectedRace.post_time)}
                    </Text>
                    <Text style={styles.betSlipOdds}>
                      Odds: {formatFractionalOdds(selectedRunner.odds_decimal)}
                    </Text>
                  </View>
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

                <TouchableOpacity
                  style={styles.eachWayToggle}
                  onPress={() => setEachWay(!eachWay)}
                >
                  <View style={[styles.checkbox, eachWay && styles.checkboxActive]}>
                    {eachWay && <Text style={styles.checkmark}>✓</Text>}
                  </View>
                  <View style={styles.eachWayInfo}>
                    <Text style={styles.eachWayLabel}>Each Way</Text>
                    <Text style={styles.eachWaySubtext}>
                      Win + Place (costs double)
                    </Text>
                  </View>
                </TouchableOpacity>

                {betAmount && (
                  <View style={styles.betSummary}>
                    <View style={styles.summaryRow}>
                      <Text style={styles.summaryLabel}>Stake:</Text>
                      <Text style={styles.summaryValue}>
                        {eachWay ? parseInt(betAmount || '0') * 2 : betAmount} tokens
                      </Text>
                    </View>
                    {eachWay ? (
                      <>
                        <View style={styles.summaryRow}>
                          <Text style={styles.summaryLabel}>If Win:</Text>
                          <Text style={styles.summaryValue}>
                            {(
                              parseInt(betAmount || '0') * selectedRunner.odds_decimal +
                              parseInt(betAmount || '0') * (selectedRunner.odds_decimal * 0.25)
                            ).toFixed(2)}{' '}
                            tokens
                          </Text>
                        </View>
                        <View style={styles.summaryRow}>
                          <Text style={styles.summaryLabel}>If Place Only:</Text>
                          <Text style={styles.summaryValue}>
                            {(
                              parseInt(betAmount || '0') * (selectedRunner.odds_decimal * 0.25)
                            ).toFixed(2)}{' '}
                            tokens
                          </Text>
                        </View>
                      </>
                    ) : (
                      <View style={styles.potentialReturn}>
                        <Text style={styles.potentialReturnLabel}>
                          Potential Return
                        </Text>
                        <Text style={styles.potentialReturnAmount}>
                          {(
                            parseInt(betAmount || '0') * selectedRunner.odds_decimal
                          ).toFixed(2)}{' '}
                          tokens
                        </Text>
                      </View>
                    )}
                  </View>
                )}

                <View style={styles.buttonRow}>
                  <TouchableOpacity
                    style={styles.addMoreButton}
                    onPress={addToBetslip}
                  >
                    <Plus size={20} color={colors.primary} />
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
        requiredStake={eachWay ? (parseInt(betAmount) || 0) * 2 : (parseInt(betAmount) || 0)}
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
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 15,
    backgroundColor: '#1C1C1E',
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#FFFFFF',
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
    color: colors.primary,
  },
  syncButtonTextDisabled: {
    color: '#8E8E93',
  },
  syncIconSpinning: {
    opacity: 0.5,
  },
  lastUpdateText: {
    fontSize: 11,
    color: '#34C759',
    marginTop: 2,
  },
  daySelector: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    marginBottom: 8,
    gap: 10,
  },
  dayTab: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 16,
  },
  dayTabActive: {
    backgroundColor: colors.primary,
  },
  dayTabText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#8E8E93',
  },
  dayTabTextActive: {
    color: colors.black,
  },
  content: {
    flex: 1,
  },
  emptyState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
  },
  emptyText: {
    fontSize: 16,
    color: '#8E8E93',
  },
  venueCard: {
    backgroundColor: '#2C2C2E',
    marginHorizontal: 15,
    marginBottom: 12,
    borderRadius: 10,
    padding: 12,
  },
  venueHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  venueHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  venueName: {
    fontSize: 17,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  raceBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.primary,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    gap: 2,
  },
  raceBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.black,
  },
  venueInfo: {
    marginBottom: 8,
  },
  venueInfoText: {
    fontSize: 12,
    color: '#8E8E93',
  },
  features: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 8,
  },
  featureText: {
    fontSize: 11,
    color: '#8E8E93',
  },
  featureTextGreen: {
    fontSize: 11,
    color: '#34C759',
  },
  racesScroll: {
    marginTop: 8,
  },
  raceTimeCard: {
    marginRight: 8,
    minWidth: 70,
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 10,
    backgroundColor: '#3A3A3C',
    borderRadius: 6,
  },
  raceTimeCardNext: {
    backgroundColor: '#1F4529',
    borderWidth: 1,
    borderColor: '#34C759',
  },
  raceTimeCardDisabled: {
    opacity: 0.5,
    backgroundColor: '#2A2A2C',
  },
  textDisabled: {
    color: '#5E5E60',
  },
  raceTime: {
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 2,
  },
  raceDistance: {
    fontSize: 11,
    color: '#8E8E93',
  },
  raceDetailContainer: {
    flex: 1,
  },
  raceDetailHeader: {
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
    color: colors.primary,
    fontWeight: '600',
  },
  raceInfoHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 15,
    backgroundColor: '#2C2C2E',
    marginHorizontal: 15,
    marginTop: 15,
    borderRadius: 10,
  },
  raceInfoLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  raceInfoNumber: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  raceInfoRight: {},
  raceInfoTime: {
    fontSize: 16,
    fontWeight: '700',
    color: '#34C759',
  },
  raceMetaInfo: {
    paddingHorizontal: 15,
    paddingVertical: 10,
  },
  raceMetaText: {
    fontSize: 14,
    color: '#8E8E93',
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingText: {
    fontSize: 16,
    color: '#8E8E93',
  },
  runnersContainer: {
    flex: 1,
  },
  runnerCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#2C2C2E',
    marginHorizontal: 15,
    marginBottom: 2,
    padding: 15,
    borderRadius: 0,
  },
  runnerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  silkIcon: {
    width: 40,
    height: 40,
    borderRadius: 6,
    borderWidth: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  runnerInfo: {
    flex: 1,
  },
  runnerNumberName: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  runnerNumber: {
    fontSize: 18,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  horseName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  jockeyTrainer: {
    fontSize: 13,
    color: '#8E8E93',
    marginBottom: 4,
  },
  runnerMeta: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  runnerMetaText: {
    fontSize: 12,
    color: '#8E8E93',
  },
  horseId: {
    fontSize: 12,
    color: '#8E8E93',
    textDecorationLine: 'underline',
  },
  runnerRight: {
    alignItems: 'flex-end',
    gap: 8,
  },
  formContainer: {
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  formText: {
    fontSize: 12,
    color: '#8E8E93',
  },
  oddsText: {
    fontSize: 22,
    fontWeight: '700',
    color: colors.primary,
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
    minHeight: 450,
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
  betSlipRunner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 15,
    marginBottom: 20,
    padding: 15,
    backgroundColor: '#F2F2F7',
    borderRadius: 10,
  },
  silkIconLarge: {
    width: 50,
    height: 50,
    borderRadius: 8,
    borderWidth: 3,
  },
  betSlipRunnerInfo: {
    flex: 1,
  },
  betSlipHorseName: {
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 4,
  },
  betSlipRaceInfo: {
    fontSize: 13,
    color: '#8E8E93',
    marginBottom: 4,
  },
  betSlipOdds: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.primary,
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
    color: colors.primary,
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
  eachWayToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 15,
    backgroundColor: '#F2F2F7',
    borderRadius: 10,
    marginBottom: 15,
  },
  checkbox: {
    width: 24,
    height: 24,
    borderWidth: 2,
    borderColor: colors.primary,
    borderRadius: 5,
    marginRight: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
  },
  checkboxActive: {
    backgroundColor: colors.primary,
  },
  checkmark: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: 'bold',
  },
  eachWayInfo: {
    flex: 1,
  },
  eachWayLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: '#000000',
    marginBottom: 2,
  },
  eachWaySubtext: {
    fontSize: 13,
    color: '#8E8E93',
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
    borderColor: colors.primary,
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
    color: colors.primary,
  },
  betButton: {
    flex: 1,
    backgroundColor: colors.primary,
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
    color: colors.black,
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
    backgroundColor: colors.darkCard,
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
    borderColor: colors.primary,
  },
  toastIcon: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  toastCheckmark: {
    color: colors.black,
    fontSize: 14,
    fontWeight: '700',
  },
  toastText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '600',
  },
});
