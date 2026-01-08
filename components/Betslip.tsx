import React, { useEffect, useState, useRef } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  TextInput,
  ActivityIndicator,
  Modal,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Keyboard,
  Animated,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import { X, FileText, TrendingUp, TrendingDown, Minus, RefreshCw, CheckCircle2, Eye, ChevronDown, ChevronUp } from 'lucide-react-native';
import { useBetslip } from '../contexts/BetslipContext';
import { formatSelectionName, formatMarketName } from '../lib/conflictResolution';
import { supabase } from '../lib/supabase';
import { InsufficientBalanceModal } from './InsufficientBalanceModal';
import { BetConfirmationAlert } from './BetConfirmationAlert';
import { MultiplesSection } from './MultiplesSection';
import { useRouter } from 'expo-router';
import { colors } from '../lib/theme';
import { LiveScoreBadge } from './LiveScoreBadge';
import { EventStatusIndicator } from './EventStatusIndicator';
import { formatFractionalOdds, formatOddsChange } from '../lib/oddsConverter';
import { generateCombinations, calculateTotalStake } from '../lib/betTypeCalculator';
import { analyzeRacingPermutations, calculatePermutationStake, getPermutationDescription, validatePermutationCount } from '../lib/racingPermutations';

export function BetslipButton() {
  const { selections, isExpanded, toggleExpanded } = useBetslip();

  if (selections.length === 0) return null;

  return (
    <TouchableOpacity
      style={styles.floatingButton}
      onPress={toggleExpanded}
      activeOpacity={0.8}
    >
      <View style={styles.buttonContent}>
        <FileText size={24} color={colors.black} />
        <View style={styles.badge}>
          <Text style={styles.badgeText}>{selections.length}</Text>
        </View>
      </View>
    </TouchableOpacity>
  );
}

function LiveSelectionScore({ eventId }: { eventId: string | number }) {
  const [fixtureData, setFixtureData] = useState<any>(null);

  useEffect(() => {
    async function fetchFixture() {
      const fixtureIdNum = typeof eventId === 'string' ? parseInt(eventId) : eventId;
      if (isNaN(fixtureIdNum)) return;

      const { data } = await supabase
        .from('soccer_fixtures')
        .select('status, home_score, away_score')
        .eq('id', fixtureIdNum)
        .maybeSingle();

      if (data && data.status === 'live') {
        setFixtureData(data);
      }
    }

    fetchFixture();
    const interval = setInterval(fetchFixture, 30000);
    return () => clearInterval(interval);
  }, [eventId]);

  if (!fixtureData || fixtureData.status !== 'live') return null;

  return (
    <View style={{ marginTop: 4 }}>
      <LiveScoreBadge
        homeScore={fixtureData.home_score || 0}
        awayScore={fixtureData.away_score || 0}
        isLive={true}
        size="small"
      />
    </View>
  );
}

export function BetslipPanel() {
  const router = useRouter();
  const {
    selections,
    combinedOdds,
    potentialReturn,
    stake,
    isExpanded,
    isRefreshingOdds,
    oddsUpdates,
    lastRefreshed,
    betConfirmation,
    isConfirmed,
    removeSelection,
    clearAll,
    setStake,
    toggleExpanded,
    refreshOdds,
    acknowledgeOddsChanges,
    setBetConfirmation,
    clearBetConfirmation,
    reuseSelections,
  } = useBetslip();

  const [stakeInput, setStakeInput] = useState(stake.toString());
  const [isPlacing, setIsPlacing] = useState(false);
  const [userBalance, setUserBalance] = useState<number | null>(null);
  const [showOddsModal, setShowOddsModal] = useState(false);
  const [showInsufficientBalanceModal, setShowInsufficientBalanceModal] = useState(false);
  const [placementError, setPlacementError] = useState<string | null>(null);
  const scrollViewRef = useRef<ScrollView>(null);
  const confirmationPulse = useRef(new Animated.Value(1)).current;
  const autoCloseTimerRef = useRef<NodeJS.Timeout | null>(null);

  // Multiples betting state
  const [showMultiples, setShowMultiples] = useState(false);
  const [selectedBetTypes, setSelectedBetTypes] = useState<Record<string, string>>({});
  const [multiplesEachWay, setMultiplesEachWay] = useState(false);
  const [showConfirmationAlert, setShowConfirmationAlert] = useState(false);
  const [confirmationData, setConfirmationData] = useState<{
    betReference: string;
    betType: string;
    stake: number;
    odds?: number;
    potentialReturn: number;
    legCount?: number;
    combinationCount?: number;
  } | null>(null);

  // Racing permutations state
  const permutationAnalysis = analyzeRacingPermutations(selections);
  const totalPermutations = permutationAnalysis.totalPermutations;
  const hasPermutations = permutationAnalysis.hasMultipleFromSameRace;

  useEffect(() => {
    console.log('[Betslip] isExpanded changed to:', isExpanded);
  }, [isExpanded]);

  useEffect(() => {
    console.log('[Betslip] betConfirmation state changed to:', betConfirmation);
  }, [betConfirmation]);

  useEffect(() => {
    console.log('[Betslip] showConfirmationAlert changed to:', showConfirmationAlert);
  }, [showConfirmationAlert]);

  useEffect(() => {
    console.log('[Betslip] isConfirmed changed to:', isConfirmed, 'betConfirmation:', betConfirmation);

    if (isConfirmed && betConfirmation) {
      scrollViewRef.current?.scrollTo({ y: 0, animated: true });

      Animated.sequence([
        Animated.timing(confirmationPulse, {
          toValue: 1.05,
          duration: 300,
          useNativeDriver: true,
        }),
        Animated.timing(confirmationPulse, {
          toValue: 1,
          duration: 300,
          useNativeDriver: true,
        }),
      ]).start();
    }
  }, [isConfirmed, betConfirmation]);

  useEffect(() => {
    if (oddsUpdates.length > 0) {
      setShowOddsModal(true);
    }
  }, [oddsUpdates]);

  useEffect(() => {
    if (isExpanded) {
      fetchUserBalance();
      refreshOdds();
    }
  }, [isExpanded]);

  useEffect(() => {
    const interval = setInterval(() => {
      if (isExpanded && selections.length > 0) {
        refreshOdds();
      }
    }, 30000);

    return () => {
      clearInterval(interval);
      if (autoCloseTimerRef.current) {
        clearTimeout(autoCloseTimerRef.current);
      }
    };
  }, [isExpanded, selections]);

  const fetchUserBalance = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data } = await supabase
        .from('user_wallets')
        .select('token_balance')
        .eq('user_id', user.id)
        .maybeSingle();

      if (data) {
        setUserBalance(data.token_balance);
      }
    } catch (error) {
      console.error('Error fetching balance:', error);
    }
  };

  const handleStakeChange = (text: string) => {
    setStakeInput(text);
    const value = parseFloat(text) || 0;
    setStake(value);
  };

  const handleBetTypeToggle = (betType: string) => {
    setSelectedBetTypes((prev) => {
      const newTypes = { ...prev };
      if (betType in newTypes) {
        delete newTypes[betType];
      } else {
        newTypes[betType] = stakeInput || '1';
      }
      return newTypes;
    });
  };

  const handleBetTypeStakeChange = (betType: string, stake: string) => {
    setSelectedBetTypes((prev) => ({
      ...prev,
      [betType]: stake,
    }));
  };

  const calculateTotalMultipleStake = () => {
    let total = 0;
    Object.entries(selectedBetTypes).forEach(([betType, stakeStr]) => {
      const unitStake = parseFloat(stakeStr) || 0;
      const betStake = calculateTotalStake(betType, selections.length, unitStake);
      total += betStake;
    });
    return multiplesEachWay ? total * 2 : total;
  };

  const handleClose = () => {
    console.log('[Betslip] handleClose called, isPlacing:', isPlacing, 'isConfirmed:', isConfirmed, 'betConfirmation:', betConfirmation);

    if (isPlacing) {
      console.log('[Betslip] Prevented close during placement');
      return;
    }

    if (isConfirmed && betConfirmation) {
      console.log('[Betslip] Prevented close while showing confirmation - user must click Done');
      return;
    }

    if (isConfirmed) {
      clearBetConfirmation();
    }

    toggleExpanded();
  };

  const isSelectionExpired = (sel: typeof selections[0]) => {
    if (!sel.event_start_time) return false;
    const startTime = new Date(sel.event_start_time);
    return startTime.getTime() <= new Date().getTime();
  };

  const getExpiredSelections = () => {
    return selections.filter(isSelectionExpired);
  };

  const validateBet = (): { valid: boolean; message?: string; expiredSelections?: typeof selections } => {
    if (selections.length < 1) {
      return { valid: false, message: 'Add at least 1 selection' };
    }

    if (selections.length > 20) {
      return { valid: false, message: 'Maximum 20 selections allowed' };
    }

    const expiredSelections = getExpiredSelections();
    if (expiredSelections.length > 0) {
      const expiredNames = expiredSelections.map(s => s.event_name).join(', ');
      return {
        valid: false,
        message: `The following event(s) have already started and cannot be included in your bet:\n\n${expiredNames}`,
        expiredSelections,
      };
    }

    if (stake < 1) {
      return { valid: false, message: 'Minimum stake is 1 token' };
    }

    // Check permutation limits for accumulators (not for multiples bets)
    if (selections.length > 1 && Object.keys(selectedBetTypes).length === 0) {
      const permValidation = validatePermutationCount(totalPermutations);
      if (!permValidation.valid) {
        return { valid: false, message: permValidation.message };
      }
    }

    // Check balance against total stake (including permutations)
    const totalStakeNeeded = selections.length > 1 && Object.keys(selectedBetTypes).length === 0
      ? stake * totalPermutations
      : stake;

    if (userBalance !== null && totalStakeNeeded > userBalance) {
      return { valid: false, message: 'Insufficient balance' };
    }

    return { valid: true };
  };

  const handlePlaceBet = async () => {
    console.log('[Betslip] ========== handlePlaceBet CALLED ==========');
    console.log('[Betslip] handlePlaceBet called, selections:', selections.length);
    console.log('[Betslip] Current isConfirmed state:', isConfirmed);
    console.log('[Betslip] Current betConfirmation:', betConfirmation);
    console.log('[Betslip] Selected bet types:', selectedBetTypes);
    setPlacementError(null);

    Keyboard.dismiss();

    // Check if placing multiple bet types
    const hasMultipleBetTypes = Object.keys(selectedBetTypes).length > 0;
    const totalStakeNeeded = hasMultipleBetTypes ? calculateTotalMultipleStake() : stake;

    const validation = validateBet();
    console.log('[Betslip] Validation result:', validation);

    // Override stake validation for multiple bets
    if (hasMultipleBetTypes && totalStakeNeeded > (userBalance || 0)) {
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
        Alert.alert('Insufficient Balance', `You need ${totalStakeNeeded} tokens but have ${userBalance}`);
      }
      return;
    }

    if (!validation.valid) {
      if (validation.expiredSelections && validation.expiredSelections.length > 0) {
        const remainingCount = selections.length - validation.expiredSelections.length;
        Alert.alert(
          'Event(s) Already Started',
          validation.message + (remainingCount > 0 ? '\n\nWould you like to remove these selections and continue with the remaining ones?' : ''),
          remainingCount > 0
            ? [
                { text: 'Cancel', style: 'cancel' },
                {
                  text: 'Remove & Continue',
                  onPress: () => {
                    validation.expiredSelections?.forEach(sel => {
                      removeSelection(sel.event_id, sel.market_type, sel.selection);
                    });
                  },
                },
              ]
            : [{ text: 'OK' }]
        );
        return;
      }

      if (validation.message === 'Insufficient balance' && !hasMultipleBetTypes) {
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
          Alert.alert('Invalid Bet', validation.message);
        }
      } else if (!hasMultipleBetTypes) {
        Alert.alert('Invalid Bet', validation.message);
      }
      return;
    }

    console.log('[Betslip] Setting isPlacing to true');
    setIsPlacing(true);

    try {
      console.log('[Betslip] Getting user');
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        console.log('[Betslip] No user found');
        console.error('[Betslip Web] ERROR: No user found');
        Alert.alert('Error', 'Please log in to place bets');
        return;
      }

      console.log('[Betslip] User found, selections count:', selections.length);

      // Handle multiple bet types (yankee, trixie, etc.)
      if (hasMultipleBetTypes) {
        console.log('[Betslip] Placing multiple bet types');
        let totalBetsPlaced = 0;
        const groupReferences: string[] = [];

        for (const [betTypeName, unitStakeStr] of Object.entries(selectedBetTypes)) {
          const unitStake = parseFloat(unitStakeStr);
          if (isNaN(unitStake) || unitStake <= 0) continue;

          const combinations = generateCombinations(betTypeName, selections, unitStake);
          const totalStake = calculateTotalStake(betTypeName, selections.length, unitStake);
          const totalPotentialReturn = combinations.reduce((sum, c) => sum + c.potentialReturn, 0);

          const allRacing = selections.every(s => s.sport_type === 'racing');
          const isEachWay = multiplesEachWay && allRacing;
          const actualTotalStake = isEachWay ? totalStake * 2 : totalStake;

          // Create the multiple bet group
          const { data: groupData, error: groupError } = await supabase
            .from('multiple_bet_groups')
            .insert({
              user_id: user.id,
              bet_type_name: betTypeName,
              selection_count: selections.length,
              total_combinations: combinations.length,
              unit_stake: unitStake,
              total_stake: actualTotalStake,
              total_potential_return: totalPotentialReturn,
              is_each_way: isEachWay,
            })
            .select()
            .single();

          if (groupError) throw groupError;

          // Create each combination as an accumulator bet
          const accumulatorBets = combinations.map((combo, index) => ({
            user_id: user.id,
            total_stake: isEachWay ? unitStake * 2 : unitStake,
            original_odds: combo.combinedOdds,
            adjusted_odds: combo.combinedOdds,
            potential_return: combo.potentialReturn,
            leg_count: combo.indices.length,
            bet_type: combo.betType,
            parent_group_id: groupData.id,
            combination_number: index + 1,
            is_each_way: isEachWay,
          }));

          const { data: accData, error: accError } = await supabase
            .from('accumulator_bets')
            .insert(accumulatorBets)
            .select();

          if (accError) throw accError;

          // Create legs for each accumulator bet
          for (let i = 0; i < accData.length; i++) {
            const accBet = accData[i];
            const combo = combinations[i];

            const legs = combo.indices.map(idx => {
              const sel = selections[idx];

              // Validate runner_id for racing selections
              if (sel.sport_type === 'racing' && !sel.runner_id) {
                throw new Error(`Invalid bet: Runner ID is missing for ${sel.event_name}. Please remove this selection and try again.`);
              }

              const placeOdds = sel.sport_type === 'racing' ? sel.odds * 0.25 : null;
              return {
                accumulator_id: accBet.id,
                sport_type: sel.sport_type,
                fixture_id: sel.sport_type === 'soccer' ? (typeof sel.event_id === 'number' ? sel.event_id : parseInt(sel.event_id as string)) : null,
                race_id: sel.sport_type === 'racing' ? (typeof sel.event_id === 'string' ? sel.event_id : sel.event_id.toString()) : null,
                runner_id: sel.sport_type === 'racing' ? sel.runner_id : null,
                market_type: sel.market_type,
                selection: sel.selection,
                odds: sel.odds,
                locked_odds: sel.odds,
                event_name: sel.event_name,
                is_each_way: isEachWay,
                place_odds: isEachWay ? placeOdds : null,
              };
            });

            const { error: legsError } = await supabase
              .from('accumulator_legs')
              .insert(legs);

            if (legsError) throw legsError;
          }

          groupReferences.push(groupData.bet_reference);
          totalBetsPlaced += combinations.length;
        }

        // Deduct total stake
        const { error: balanceError } = await supabase.rpc('deduct_tokens_for_bet', {
          p_user_id: user.id,
          p_amount: totalStakeNeeded
        });

        if (balanceError) throw balanceError;

        if (Platform.OS !== 'web') {
          await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        }

        await fetchUserBalance();

        console.log('[Betslip] Showing confirmation alert for multiple bets');
        setConfirmationData({
          betReference: groupReferences.join(', '),
          betType: Object.keys(selectedBetTypes).join(', '),
          stake: totalStakeNeeded,
          potentialReturn: 0, // We can't easily calculate total potential return for multiple types
          combinationCount: totalBetsPlaced,
        });
        setShowConfirmationAlert(true);
        return;
      }

      if (selections.length === 1) {
        const selection = selections[0];
        console.log('[Betslip] Placing single bet, sport_type:', selection.sport_type);

        if (selection.sport_type === 'racing') {
          console.log('[Betslip] Inserting race bet');

          // Validate runner_id exists for racing bets
          if (!selection.runner_id) {
            throw new Error('Invalid bet: Runner ID is missing. Please remove this selection and try again.');
          }

          const raceId = typeof selection.event_id === 'string' ? selection.event_id : selection.event_id.toString();
          const { data: betData, error: betError } = await supabase
            .from('race_bets')
            .insert({
              user_id: user.id,
              race_id: raceId,
              runner_id: selection.runner_id,
              bet_type: 'win',
              selection: selection.selection,
              stake_tokens: stake,
              odds: selection.odds,
              potential_return: potentialReturn,
            })
            .select()
            .single();

          console.log('[Betslip] Race bet insert result:', betData ? 'success' : 'failed', betError);
          if (betError) {
            console.error('[Betslip Web] RACE BET INSERT ERROR:', betError);
            throw betError;
          }

          console.log('[Betslip] Deducting tokens');
          const { error: balanceError } = await supabase.rpc('deduct_tokens_for_bet', {
            p_user_id: user.id,
            p_amount: stake
          });

          console.log('[Betslip] Token deduction result:', balanceError ? 'failed' : 'success', balanceError);
          if (balanceError) {
            console.error('[Betslip Web] TOKEN DEDUCTION ERROR:', balanceError);
            throw balanceError;
          }

          if (Platform.OS !== 'web') {
            await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
          }

          console.log('[Betslip] Fetching updated balance');
          await fetchUserBalance();

          console.log('[Betslip] Showing confirmation alert for racing');
          setConfirmationData({
            betReference: betData.bet_reference || betData.id.substring(0, 8).toUpperCase(),
            betType: 'single',
            stake: stake,
            odds: selection.odds,
            potentialReturn: potentialReturn,
          });
          setShowConfirmationAlert(true);
        } else if (selection.sport_type === 'soccer') {
          console.log('[Betslip] Inserting soccer bet');
          console.log('[Betslip] Selection data:', JSON.stringify(selection));

          const fixtureId = typeof selection.event_id === 'number' ? selection.event_id : parseInt(selection.event_id as string);
          console.log('[Betslip] Fixture ID:', fixtureId, 'Type:', typeof fixtureId);

          const { data: betData, error: betError } = await supabase
            .from('soccer_bets')
            .insert({
              user_id: user.id,
              fixture_id: fixtureId,
              market_type: selection.market_type,
              selection: selection.selection,
              stake: stake,
              odds: selection.odds,
              potential_return: potentialReturn,
            })
            .select()
            .single();

          console.log('[Betslip] Soccer bet insert result:', betData ? 'success' : 'failed');
          if (betError) {
            console.error('[Betslip Web] SOCCER BET INSERT ERROR:', betError);
            console.error('[Betslip Web] Error details:', JSON.stringify(betError, null, 2));
            throw betError;
          }

          console.log('[Betslip] Deducting tokens');
          const { error: balanceError } = await supabase.rpc('deduct_tokens_for_bet', {
            p_user_id: user.id,
            p_amount: stake
          });

          console.log('[Betslip] Token deduction result:', balanceError ? 'failed' : 'success');
          if (balanceError) {
            console.error('[Betslip Web] TOKEN DEDUCTION ERROR:', balanceError);
            throw balanceError;
          }

          if (Platform.OS !== 'web') {
            await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
          }

          console.log('[Betslip] Fetching updated balance');
          await fetchUserBalance();

          console.log('[Betslip] Showing confirmation alert for soccer');
          setConfirmationData({
            betReference: betData.bet_reference || betData.id.substring(0, 8).toUpperCase(),
            betType: 'single',
            stake: stake,
            odds: selection.odds,
            potentialReturn: potentialReturn,
          });
          setShowConfirmationAlert(true);
        }
      } else {
        // Handle accumulator bets with permutations support
        const allRacing = selections.every(s => s.sport_type === 'racing');
        const permutations = permutationAnalysis.permutations;
        const betReferences: string[] = [];
        let totalStakeUsed = 0;

        // Calculate total stake needed
        if (hasPermutations) {
          totalStakeUsed = stake * totalPermutations;
          console.log('[Betslip] Creating', totalPermutations, 'permutation bets with unit stake:', stake);
        } else {
          totalStakeUsed = stake;
        }

        // Create each permutation as a separate accumulator bet
        for (let i = 0; i < permutations.length; i++) {
          const permSelections = permutations[i];
          const permCombinedOdds = permSelections.reduce((acc, sel) => acc * sel.odds, 1);
          const permPotentialReturn = stake * permCombinedOdds;

          const { data: accumulatorData, error: accumulatorError } = await supabase
            .from('accumulator_bets')
            .insert({
              user_id: user.id,
              total_stake: stake,
              original_odds: permCombinedOdds,
              adjusted_odds: permCombinedOdds,
              potential_return: permPotentialReturn,
              leg_count: permSelections.length,
            })
            .select()
            .single();

          if (accumulatorError) throw accumulatorError;

          const legs = permSelections.map(sel => {
            // Validate runner_id for racing selections
            if (sel.sport_type === 'racing' && !sel.runner_id) {
              throw new Error(`Invalid bet: Runner ID is missing for ${sel.event_name}. Please remove this selection and try again.`);
            }

            return {
              accumulator_id: accumulatorData.id,
              sport_type: sel.sport_type,
              fixture_id: sel.sport_type === 'soccer' ? (typeof sel.event_id === 'number' ? sel.event_id : parseInt(sel.event_id as string)) : null,
              race_id: sel.sport_type === 'racing' ? (typeof sel.event_id === 'string' ? sel.event_id : sel.event_id.toString()) : null,
              runner_id: sel.sport_type === 'racing' ? sel.runner_id : null,
              market_type: sel.market_type,
              selection: sel.selection,
              odds: sel.odds,
              locked_odds: sel.odds,
              event_name: sel.event_name,
            };
          });

          const { error: legsError } = await supabase
            .from('accumulator_legs')
            .insert(legs);

          if (legsError) throw legsError;

          betReferences.push(accumulatorData.bet_reference || accumulatorData.id.substring(0, 8).toUpperCase());
        }

        // Deduct total stake
        const { error: balanceError } = await supabase.rpc('deduct_tokens_for_bet', {
          p_user_id: user.id,
          p_amount: totalStakeUsed
        });

        if (balanceError) throw balanceError;

        if (Platform.OS !== 'web') {
          await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        }

        await fetchUserBalance();

        console.log('[Betslip] Showing confirmation alert for accumulator');
        setConfirmationData({
          betReference: betReferences.join(', '),
          betType: hasPermutations ? `${totalPermutations} Accumulators` : 'accumulator',
          stake: totalStakeUsed,
          potentialReturn: hasPermutations ? permutations.reduce((sum, perm) => {
            const odds = perm.reduce((acc, sel) => acc * sel.odds, 1);
            return sum + (stake * odds);
          }, 0) : potentialReturn,
          legCount: selections.length,
          combinationCount: hasPermutations ? totalPermutations : undefined,
        });
        setShowConfirmationAlert(true);
      }
    } catch (error: any) {
      console.error('[Betslip] Bet placement error:', error);
      console.error('[Betslip Web] FULL ERROR OBJECT:', JSON.stringify(error, null, 2));
      const errorMessage = error.message || 'Failed to place bet';
      setPlacementError(errorMessage);

      if (Platform.OS === 'web') {
        console.error('[Betslip Web] ERROR MESSAGE:', errorMessage);
      }

      Alert.alert('Error', errorMessage);
    } finally {
      console.log('[Betslip] Setting isPlacing to false');
      setIsPlacing(false);
    }
  };

  const getTimeSinceRefresh = () => {
    if (!lastRefreshed) return 'Never';
    const seconds = Math.floor((Date.now() - lastRefreshed) / 1000);
    if (seconds < 60) return `${seconds}s ago`;
    return `${Math.floor(seconds / 60)}m ago`;
  };

  return (
    <>
    <Modal
      visible={isExpanded}
      transparent
      animationType="slide"
      onRequestClose={handleClose}
    >
      <KeyboardAvoidingView
        style={styles.keyboardAvoidingContainer}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={0}
      >
        <View style={styles.modalOverlay}>
          <TouchableOpacity
            style={styles.backdrop}
            activeOpacity={1}
            onPress={(isPlacing || (isConfirmed && betConfirmation) || showConfirmationAlert) ? undefined : handleClose}
            disabled={isPlacing || (isConfirmed && !!betConfirmation) || showConfirmationAlert}
          />
          <View style={styles.panel}>
            <View style={styles.header}>
              <Text style={styles.headerTitle}>
                Betslip ({selections.length})
              </Text>
              <View style={styles.headerActions}>
                <TouchableOpacity
                  onPress={refreshOdds}
                  disabled={isRefreshingOdds}
                  style={styles.refreshButton}
                >
                  <RefreshCw
                    size={20}
                    color="#4CAF50"
                    style={isRefreshingOdds ? styles.spinning : undefined}
                  />
                </TouchableOpacity>
                <TouchableOpacity onPress={clearAll} style={styles.clearButton}>
                  <Text style={styles.clearText}>Clear All</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={handleClose}>
                  <X size={24} color="#333" />
                </TouchableOpacity>
              </View>
            </View>

          {!isConfirmed && (
            <Text style={styles.lastUpdated}>
              Last updated: {getTimeSinceRefresh()}
            </Text>
          )}

          {isConfirmed && betConfirmation && (
            <Animated.View style={[styles.confirmationSection, { transform: [{ scale: confirmationPulse }] }]}>
              <View style={styles.confirmationBanner}>
                <View style={styles.confirmationContent}>
                  <CheckCircle2 size={24} color={colors.black} />
                  <View style={styles.confirmationText}>
                    <Text style={styles.confirmationTitle}>Bet Placed</Text>
                    <Text style={styles.confirmationReference}>
                      Bet Ref {betConfirmation.betReference}
                    </Text>
                  </View>
                </View>
                <TouchableOpacity
                  style={styles.doneButton}
                  onPress={() => {
                    clearBetConfirmation();
                    toggleExpanded();
                  }}
                >
                  <Text style={styles.doneButtonText}>Done</Text>
                </TouchableOpacity>
              </View>

              <TouchableOpacity
                style={styles.viewBetsButton}
                onPress={() => {
                  clearBetConfirmation();
                  toggleExpanded();
                  router.push('/(tabs)/mybets');
                }}
              >
                <Eye size={18} color="#fff" />
                <Text style={styles.viewBetsButtonText}>View My Bets</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.reuseButton}
                onPress={() => {
                  reuseSelections();
                  setStakeInput(stake.toString());
                }}
              >
                <Text style={styles.reuseButtonText}>Reuse these selections</Text>
              </TouchableOpacity>
            </Animated.View>
          )}

          <ScrollView
            ref={scrollViewRef}
            style={styles.contentContainer}
            contentContainerStyle={styles.contentScrollContent}
            showsVerticalScrollIndicator={true}
            keyboardShouldPersistTaps="handled"
          >
            <View style={styles.selectionsContainer}>
              {selections.map((sel, index) => {
                const expired = isSelectionExpired(sel);
                return (
                  <View
                    key={`${sel.event_id}-${sel.market_type}-${sel.selection}`}
                    style={[styles.selectionCard, expired && styles.selectionCardExpired]}
                  >
                    <View style={styles.selectionHeader}>
                      <View style={[styles.selectionNumber, expired && styles.selectionNumberExpired]}>
                        <Text style={styles.selectionNumberText}>{index + 1}</Text>
                      </View>
                      <View style={styles.eventNameContainer}>
                        <Text style={[styles.eventName, expired && styles.eventNameExpired]} numberOfLines={2}>
                          {sel.event_name}
                        </Text>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                          <Text style={[styles.marketType, expired && styles.marketTypeExpired]}>
                            {formatMarketName(sel.market_type)}
                          </Text>
                          {expired ? (
                            <View style={styles.expiredBadge}>
                              <Text style={styles.expiredBadgeText}>Started</Text>
                            </View>
                          ) : (
                            <Text style={styles.inlineOdds}>[{formatFractionalOdds(sel.odds)}]</Text>
                          )}
                        </View>
                      </View>
                      <TouchableOpacity
                        onPress={() => removeSelection(sel.event_id, sel.market_type, sel.selection)}
                      >
                        <X size={18} color={expired ? '#f44336' : '#999'} />
                      </TouchableOpacity>
                    </View>
                    <View style={styles.selectionDetails}>
                      <Text style={[styles.selection, expired && styles.selectionExpired]}>
                        {formatSelectionName(sel.market_type, sel.selection)}
                      </Text>
                      {sel.sport_type === 'soccer' && !expired && <LiveSelectionScore eventId={sel.event_id} />}
                    </View>
                  </View>
                );
              })}
            </View>

            <View style={styles.summaryInScroll}>
              {!isConfirmed && hasPermutations && selections.length > 1 && Object.keys(selectedBetTypes).length === 0 && (
                <View style={styles.permutationWarning}>
                  <Text style={styles.permutationWarningText}>
                    Multiple horses from same race detected
                  </Text>
                  <Text style={styles.permutationInfoText}>
                    {getPermutationDescription(permutationAnalysis)}
                  </Text>
                  <Text style={styles.permutationCountText}>
                    This will create {totalPermutations} separate accumulator bets
                  </Text>
                </View>
              )}

              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Combined Odds:</Text>
                <Text style={styles.summaryValue}>{formatFractionalOdds(combinedOdds)}</Text>
              </View>

              {!isConfirmed && hasPermutations && selections.length > 1 && Object.keys(selectedBetTypes).length === 0 && (
                <>
                  <View style={styles.summaryRow}>
                    <Text style={styles.summaryLabel}>Unit Stake:</Text>
                    <Text style={styles.summaryValue}>{stake} tokens</Text>
                  </View>
                  <View style={styles.summaryRow}>
                    <Text style={styles.summaryLabel}>Number of Bets:</Text>
                    <Text style={styles.summaryValue}>{totalPermutations}</Text>
                  </View>
                  <View style={styles.summaryRow}>
                    <Text style={styles.summaryLabelBold}>Total Stake:</Text>
                    <Text style={styles.summaryValueBold}>{stake * totalPermutations} tokens</Text>
                  </View>
                </>
              )}

              {isConfirmed && betConfirmation && (
                <View style={styles.summaryRow}>
                  <Text style={styles.summaryLabel}>Stake:</Text>
                  <Text style={styles.summaryValue}>{betConfirmation.stake} tokens</Text>
                </View>
              )}

              <View style={styles.summaryRow}>
                <Text style={styles.potentialLabel}>Potential Return:</Text>
                <Text style={styles.potentialValue}>
                  {isConfirmed && betConfirmation
                    ? betConfirmation.potentialReturn.toFixed(2)
                    : hasPermutations && selections.length > 1 && Object.keys(selectedBetTypes).length === 0
                    ? permutationAnalysis.permutations.reduce((sum, perm) => {
                        const odds = perm.reduce((acc, sel) => acc * sel.odds, 1);
                        return sum + (stake * odds);
                      }, 0).toFixed(2)
                    : potentialReturn.toFixed(2)} tokens
                </Text>
              </View>

              {!isConfirmed && selections.length >= 2 && (
                <TouchableOpacity
                  style={styles.showOptionsButton}
                  onPress={() => setShowMultiples(!showMultiples)}
                >
                  <Text style={styles.showOptionsText}>
                    {showMultiples ? 'Hide Permutations' : 'Show Permutations'}
                  </Text>
                  {showMultiples ? (
                    <ChevronUp size={20} color={colors.primary} />
                  ) : (
                    <ChevronDown size={20} color={colors.primary} />
                  )}
                </TouchableOpacity>
              )}
            </View>

            {showMultiples && !isConfirmed && (
              <View style={styles.permutationsDropdown}>
                <MultiplesSection
                  selections={selections.map(s => ({ odds: s.odds, sport_type: s.sport_type }))}
                  selectedBetTypes={selectedBetTypes}
                  onBetTypeToggle={handleBetTypeToggle}
                  onStakeChange={handleBetTypeStakeChange}
                  isEachWay={multiplesEachWay}
                  onEachWayToggle={() => setMultiplesEachWay(!multiplesEachWay)}
                />
              </View>
            )}
          </ScrollView>

          {!isConfirmed && (
            <View style={styles.fixedFooter}>
              <View style={styles.stakeContainer}>
                <Text style={styles.stakeLabel}>Stake:</Text>
                <TextInput
                  style={styles.stakeInput}
                  value={stakeInput}
                  onChangeText={handleStakeChange}
                  keyboardType="numeric"
                  placeholder="0"
                  returnKeyType="done"
                  onSubmitEditing={() => Keyboard.dismiss()}
                />
                <Text style={styles.tokenLabel}>tokens</Text>
              </View>

              {userBalance !== null && (
                <Text style={styles.balanceText}>
                  Balance: {userBalance} tokens
                </Text>
              )}

              {placementError && (
                <View style={styles.errorContainer}>
                  <Text style={styles.errorText}>{placementError}</Text>
                </View>
              )}

              {Object.keys(selectedBetTypes).length > 0 && (
                <View style={styles.totalStakeRow}>
                  <Text style={styles.totalStakeLabel}>Total Stake:</Text>
                  <Text style={styles.totalStakeValue}>
                    {calculateTotalMultipleStake().toFixed(2)} tokens
                  </Text>
                </View>
              )}

              <View style={styles.footerButtons}>
                <TouchableOpacity
                  style={styles.addMoreButton}
                  onPress={toggleExpanded}
                >
                  <Text style={styles.addMoreButtonText}>Add More</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[
                    styles.placeButton,
                    (isPlacing || selections.length < 1) && styles.placeButtonDisabled,
                  ]}
                  onPress={handlePlaceBet}
                  disabled={isPlacing || selections.length < 1}
                >
                  {isPlacing ? (
                    <ActivityIndicator color="#fff" />
                  ) : (
                    <Text style={styles.placeButtonText}>
                      {Object.keys(selectedBetTypes).length > 0
                        ? 'Place Multiple Bets'
                        : selections.length === 1
                        ? 'Place Bet'
                        : 'Place Accumulator'}
                    </Text>
                  )}
                </TouchableOpacity>
              </View>
            </View>
          )}
        </View>

        <Modal visible={showOddsModal} transparent animationType="fade">
          <View style={styles.modalOverlay}>
            <View style={styles.oddsModal}>
              <Text style={styles.oddsModalTitle}>Odds Changed</Text>
              <ScrollView style={styles.oddsChangesList}>
                {oddsUpdates.map((update, index) => {
                  const isIncrease = update.new_odds > update.old_odds;
                  return (
                    <View key={index} style={styles.oddsChangeItem}>
                      <View style={styles.oddsChangeRow}>
                        {isIncrease ? (
                          <TrendingUp size={20} color="#4CAF50" />
                        ) : (
                          <TrendingDown size={20} color="#f44336" />
                        )}
                        <Text style={styles.oddsChangeText}>
                          {formatOddsChange(update.old_odds, update.new_odds)}
                        </Text>
                      </View>
                    </View>
                  );
                })}
              </ScrollView>
              <TouchableOpacity
                style={styles.acceptButton}
                onPress={() => {
                  acknowledgeOddsChanges();
                  setShowOddsModal(false);
                }}
              >
                <Text style={styles.acceptButtonText}>Accept Changes</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>

        <InsufficientBalanceModal
          visible={showInsufficientBalanceModal}
          currentBalance={userBalance || 0}
          requiredStake={stake}
          onClose={() => setShowInsufficientBalanceModal(false)}
          onEarnTokens={() => {
            setShowInsufficientBalanceModal(false);
            toggleExpanded();
            router.push('/(tabs)/earn');
          }}
        />
        </View>
      </KeyboardAvoidingView>
    </Modal>

    {confirmationData && (
      <BetConfirmationAlert
        visible={showConfirmationAlert}
        betReference={confirmationData.betReference}
        betType={confirmationData.betType}
        stake={confirmationData.stake}
        odds={confirmationData.odds}
        potentialReturn={confirmationData.potentialReturn}
        legCount={confirmationData.legCount}
        combinationCount={confirmationData.combinationCount}
        onClose={() => {
          setShowConfirmationAlert(false);
          setConfirmationData(null);
          setTimeout(() => {
            clearAll();
            setSelectedBetTypes({});
            setMultiplesEachWay(false);
          }, 100);
        }}
      />
    )}
    </>
  );
}

const styles = StyleSheet.create({
  keyboardAvoidingContainer: {
    flex: 1,
  },
  floatingButton: {
    position: 'absolute',
    bottom: 80,
    right: 20,
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
    elevation: 8,
    zIndex: 1000,
  },
  buttonContent: {
    position: 'relative',
  },
  badge: {
    position: 'absolute',
    top: -8,
    right: -8,
    backgroundColor: '#f44336',
    borderRadius: 10,
    minWidth: 20,
    height: 20,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 4,
  },
  badgeText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: 'bold',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  backdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 1,
  },
  panel: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    height: '80%',
    flexDirection: 'column',
    zIndex: 2,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#333',
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  refreshButton: {
    padding: 4,
  },
  spinning: {
    transform: [{ rotate: '360deg' }],
  },
  clearButton: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    backgroundColor: '#f44336',
    borderRadius: 6,
  },
  clearText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  lastUpdated: {
    fontSize: 12,
    color: '#666',
    paddingHorizontal: 16,
    paddingTop: 8,
  },
  contentContainer: {
    flex: 1,
  },
  contentScrollContent: {
    paddingBottom: 8,
    flexGrow: 1,
  },
  selectionsContainer: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 8,
  },
  selectionCard: {
    backgroundColor: '#f8f8f8',
    borderRadius: 8,
    padding: 12,
    marginBottom: 12,
  },
  selectionCardExpired: {
    backgroundColor: '#fff5f5',
    borderWidth: 1,
    borderColor: '#f44336',
  },
  selectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 8,
    gap: 8,
  },
  selectionNumber: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  selectionNumberExpired: {
    backgroundColor: '#f44336',
  },
  selectionNumberText: {
    color: colors.black,
    fontSize: 12,
    fontWeight: 'bold',
  },
  eventNameContainer: {
    flex: 1,
    flexDirection: 'column',
    gap: 4,
  },
  eventName: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
  },
  eventNameExpired: {
    color: '#999',
  },
  inlineOdds: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.primary,
  },
  expiredBadge: {
    backgroundColor: '#f44336',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 4,
  },
  expiredBadgeText: {
    color: '#fff',
    fontSize: 11,
    fontWeight: '600',
  },
  selectionDetails: {
    marginTop: 0,
    paddingLeft: 32,
  },
  marketType: {
    fontSize: 11,
    color: '#666',
    fontWeight: '500',
  },
  marketTypeExpired: {
    color: '#999',
  },
  selection: {
    fontSize: 15,
    color: '#333',
    fontWeight: '700',
  },
  selectionExpired: {
    color: '#999',
  },
  summaryInScroll: {
    padding: 16,
    paddingBottom: 4,
    borderTopWidth: 1,
    borderTopColor: '#e0e0e0',
    backgroundColor: '#fff',
  },
  permutationsDropdown: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 12,
    backgroundColor: '#f8f8f8',
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: '#e0e0e0',
  },
  fixedFooter: {
    padding: 16,
    paddingBottom: Platform.OS === 'ios' ? 24 : 16,
    borderTopWidth: 1,
    borderTopColor: '#e0e0e0',
    backgroundColor: '#fff',
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  summaryLabel: {
    fontSize: 16,
    color: '#333',
  },
  summaryValue: {
    fontSize: 18,
    fontWeight: 'bold',
    color: colors.primary,
  },
  summaryLabelBold: {
    fontSize: 16,
    color: '#333',
    fontWeight: 'bold',
  },
  summaryValueBold: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#d32f2f',
  },
  permutationWarning: {
    backgroundColor: '#fff3cd',
    borderWidth: 1,
    borderColor: '#ffc107',
    borderRadius: 8,
    padding: 12,
    marginBottom: 12,
  },
  permutationWarningText: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#856404',
    marginBottom: 4,
  },
  permutationInfoText: {
    fontSize: 13,
    color: '#856404',
    marginBottom: 4,
  },
  permutationCountText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#856404',
  },
  stakeContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  stakeLabel: {
    fontSize: 16,
    color: '#333',
    marginRight: 12,
  },
  stakeInput: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    backgroundColor: '#fff',
  },
  tokenLabel: {
    fontSize: 16,
    color: '#666',
    marginLeft: 8,
  },
  balanceText: {
    fontSize: 14,
    color: '#666',
    marginBottom: 12,
  },
  potentialLabel: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
  },
  potentialValue: {
    fontSize: 20,
    fontWeight: 'bold',
    color: colors.primary,
  },
  errorContainer: {
    backgroundColor: '#ffebee',
    borderRadius: 8,
    padding: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#f44336',
  },
  errorText: {
    color: '#f44336',
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'center',
  },
  footerButtons: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 12,
  },
  addMoreButton: {
    flex: 1,
    backgroundColor: '#f0f0f0',
    borderRadius: 8,
    padding: 16,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#ddd',
  },
  addMoreButtonText: {
    color: '#333',
    fontSize: 16,
    fontWeight: '600',
  },
  placeButton: {
    flex: 2,
    backgroundColor: colors.primary,
    borderRadius: 8,
    padding: 16,
    alignItems: 'center',
  },
  placeButtonDisabled: {
    backgroundColor: '#ccc',
  },
  placeButtonText: {
    color: colors.black,
    fontSize: 18,
    fontWeight: 'bold',
  },
  oddsModal: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 20,
    marginHorizontal: 20,
    marginVertical: 'auto',
  },
  oddsModalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 16,
    textAlign: 'center',
  },
  oddsChangesList: {
    maxHeight: 200,
  },
  oddsChangeItem: {
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  oddsChangeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  oddsChangeText: {
    fontSize: 16,
    color: '#333',
  },
  acceptButton: {
    backgroundColor: colors.primary,
    borderRadius: 8,
    padding: 16,
    alignItems: 'center',
    marginTop: 16,
  },
  acceptButtonText: {
    color: colors.black,
    fontSize: 16,
    fontWeight: 'bold',
  },
  confirmationSection: {
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  confirmationBanner: {
    backgroundColor: colors.primary,
    borderRadius: 8,
    padding: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  confirmationContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  confirmationText: {
    flex: 1,
  },
  confirmationTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: colors.black,
    marginBottom: 4,
  },
  confirmationReference: {
    fontSize: 13,
    color: colors.black,
    opacity: 0.7,
  },
  doneButton: {
    backgroundColor: colors.black,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 6,
  },
  doneButtonText: {
    color: colors.primary,
    fontSize: 16,
    fontWeight: 'bold',
  },
  viewBetsButton: {
    backgroundColor: colors.black,
    padding: 14,
    borderRadius: 8,
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 8,
    marginBottom: 12,
  },
  viewBetsButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  reuseButton: {
    backgroundColor: '#f0f0f0',
    padding: 14,
    borderRadius: 8,
    alignItems: 'center',
  },
  reuseButtonText: {
    color: colors.primary,
    fontSize: 15,
    fontWeight: '600',
  },
  showOptionsButton: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 12,
    marginTop: 12,
    marginBottom: 0,
    backgroundColor: '#f8f8f8',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#ddd',
  },
  showOptionsText: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.primary,
  },
  totalStakeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 16,
    backgroundColor: '#f8f8f8',
    borderRadius: 8,
    marginBottom: 12,
  },
  totalStakeLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
  },
  totalStakeValue: {
    fontSize: 18,
    fontWeight: 'bold',
    color: colors.primary,
  },
});
