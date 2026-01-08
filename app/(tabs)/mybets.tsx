import { useState, useEffect, useMemo, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  Alert,
  Animated,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import {
  FileText,
  Trophy,
  XCircle,
  Clock,
  CheckCircle2,
  Sparkles,
  TrendingUp,
  Zap,
  Archive,
  Timer,
} from 'lucide-react-native';
import { supabase } from '@/lib/supabase';
import { useIsFocused } from '@react-navigation/native';
import { LiveScoreBadge } from '@/components/LiveScoreBadge';
import { RaceFinishingPosition } from '@/components/RaceFinishingPosition';
import AccumulatorLegCard from '@/components/AccumulatorLegCard';
import BetShareCard from '@/components/BetShareCard';
import { AdBanner } from '@/components/AdBanner';
import { useSoccerFixtureSubscription, useRaceRunnersSubscription } from '@/hooks/useEventUpdates';
import { formatFractionalOdds } from '@/lib/oddsConverter';

interface AccumulatorBet {
  id: string;
  total_stake: number;
  original_odds: number;
  adjusted_odds: number;
  potential_return: number;
  actual_return: number;
  status: string;
  leg_count: number;
  settled_legs_count: number;
  created_at: string;
  settled_at: string;
  bet_reference: string;
  legs: AccumulatorLeg[];
}

interface AccumulatorLeg {
  id: string;
  sport_type: string;
  market_type: string;
  selection: string;
  odds: number;
  locked_odds: number;
  status: string;
  is_void: boolean;
  event_name: string;
  settled_at: string;
}

interface SingleBet {
  id: string;
  sport_type: string;
  stake: number;
  odds: number;
  potential_return: number;
  actual_return: number;
  status: string;
  selection: string;
  event_name: string;
  market_type: string;
  created_at: string;
  settled_at: string;
}

export default function MyBetsScreen() {
  const [accumulatorBets, setAccumulatorBets] = useState<AccumulatorBet[]>([]);
  const [singleBets, setSingleBets] = useState<SingleBet[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [activeTab, setActiveTab] = useState<'all' | 'unsettled' | 'settled' | 'history'>('all');
  const [newBetIds, setNewBetIds] = useState<Set<string>>(new Set());
  const [lastChecked, setLastChecked] = useState<Date | null>(null);
  const [liveFixtures, setLiveFixtures] = useState<Map<number, any>>(new Map());
  const [raceRunners, setRaceRunners] = useState<Map<string, any[]>>(new Map());
  const [archivedBets, setArchivedBets] = useState<{ single: SingleBet[], accumulator: AccumulatorBet[] }>({ single: [], accumulator: [] });
  const [recentlySettledCount, setRecentlySettledCount] = useState(0);
  const [justSettledBetId, setJustSettledBetId] = useState<string | null>(null);
  const isFocused = useIsFocused();

  const liveSoccerFixtureIds = useMemo(() => {
    return singleBets
      .filter(b => b.sport_type === 'soccer' && b.status === 'pending')
      .map(b => parseInt(b.event_name.split('vs')[0]))
      .filter(id => !isNaN(id));
  }, [singleBets]);

  const liveRaceIds = useMemo(() => {
    return singleBets
      .filter(b => b.sport_type === 'racing' && b.status === 'pending')
      .map(b => b.event_name)
      .filter(Boolean);
  }, [singleBets]);

  const handleFixtureUpdate = useCallback(() => {
    loadBets();
  }, []);

  const handleRunnersUpdate = useCallback(() => {
    loadBets();
  }, []);

  useSoccerFixtureSubscription(liveSoccerFixtureIds, handleFixtureUpdate);
  useRaceRunnersSubscription(liveRaceIds, handleRunnersUpdate);

  useEffect(() => {
    if (isFocused) {
      console.log(`Tab changed to: ${activeTab}, reloading bets...`);
      loadBets(activeTab === 'history');
    }
  }, [isFocused, activeTab]);

  useEffect(() => {
    loadBets();

    const setupSubscriptions = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const raceBetsChannel = supabase
        .channel('race_bets_changes')
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'race_bets',
            filter: `user_id=eq.${user.id}`,
          },
          (payload) => {
            console.log('Race bets change:', payload);
            if (payload.eventType === 'UPDATE' && payload.new.status !== payload.old?.status) {
              console.log(`Race bet ${payload.new.id} status changed from ${payload.old?.status} to ${payload.new.status}`);
              if (['won', 'lost', 'void'].includes(payload.new.status)) {
                console.log('Bet has been SETTLED! Reloading bets...');
              }
            }
            if (payload.eventType === 'INSERT') {
              setNewBetIds(prev => new Set(prev).add(payload.new.id));
              setTimeout(() => {
                setNewBetIds(prev => {
                  const updated = new Set(prev);
                  updated.delete(payload.new.id);
                  return updated;
                });
              }, 5000);
            }
            loadBets();
          }
        )
        .subscribe();

      const soccerBetsChannel = supabase
        .channel('soccer_bets_changes')
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'soccer_bets',
            filter: `user_id=eq.${user.id}`,
          },
          (payload) => {
            console.log('Soccer bets change:', payload);
            if (payload.eventType === 'UPDATE' && payload.new.status !== payload.old?.status) {
              console.log(`Soccer bet ${payload.new.id} status changed from ${payload.old?.status} to ${payload.new.status}`);
              if (['won', 'lost', 'void'].includes(payload.new.status)) {
                console.log('Bet has been SETTLED! Reloading bets...');
              }
            }
            if (payload.eventType === 'INSERT') {
              setNewBetIds(prev => new Set(prev).add(payload.new.id));
              setTimeout(() => {
                setNewBetIds(prev => {
                  const updated = new Set(prev);
                  updated.delete(payload.new.id);
                  return updated;
                });
              }, 5000);
            }
            loadBets();
          }
        )
        .subscribe();

      const accumulatorBetsChannel = supabase
        .channel('accumulator_bets_changes')
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'accumulator_bets',
            filter: `user_id=eq.${user.id}`,
          },
          (payload) => {
            console.log('Accumulator bets change:', payload);
            if (payload.eventType === 'UPDATE' && payload.new.status !== payload.old?.status) {
              console.log(`Accumulator bet ${payload.new.id} status changed from ${payload.old?.status} to ${payload.new.status}`);
              if (['won', 'lost', 'void'].includes(payload.new.status)) {
                console.log('Bet has been SETTLED! Reloading bets...');
              }
            }
            if (payload.eventType === 'INSERT') {
              setNewBetIds(prev => new Set(prev).add(payload.new.id));
              setTimeout(() => {
                setNewBetIds(prev => {
                  const updated = new Set(prev);
                  updated.delete(payload.new.id);
                  return updated;
                });
              }, 5000);
            }
            loadBets();
          }
        )
        .subscribe();

      return () => {
        raceBetsChannel.unsubscribe();
        soccerBetsChannel.unsubscribe();
        accumulatorBetsChannel.unsubscribe();
      };
    };

    const unsubscribe = setupSubscriptions();

    return () => {
      unsubscribe.then((unsub) => unsub?.());
    };
  }, []);

  async function loadBets(includeArchived = false) {
    try {
      setLoading(true);
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      console.log(`Loading bets for user ${user.id}, includeArchived: ${includeArchived}`);

      const [accResult, raceBetsResult, soccerBetsResult, accArchivedResult, raceArchivedResult, soccerArchivedResult] = await Promise.all([
        supabase
          .from('accumulator_bets')
          .select('*')
          .eq('user_id', user.id)
          .eq('archived', false)
          .order('created_at', { ascending: false }),
        supabase
          .from('race_bets')
          .select('*')
          .eq('user_id', user.id)
          .eq('archived', false)
          .order('created_at', { ascending: false }),
        supabase
          .from('soccer_bets')
          .select('*')
          .eq('user_id', user.id)
          .eq('archived', false)
          .order('created_at', { ascending: false }),
        includeArchived ? supabase
          .from('accumulator_bets')
          .select('*')
          .eq('user_id', user.id)
          .eq('archived', true)
          .order('settled_at', { ascending: false })
          .limit(50) : Promise.resolve({ data: [], error: null }),
        includeArchived ? supabase
          .from('race_bets')
          .select('*')
          .eq('user_id', user.id)
          .eq('archived', true)
          .order('settled_at', { ascending: false })
          .limit(50) : Promise.resolve({ data: [], error: null }),
        includeArchived ? supabase
          .from('soccer_bets')
          .select('*')
          .eq('user_id', user.id)
          .eq('archived', true)
          .order('settled_at', { ascending: false })
          .limit(50) : Promise.resolve({ data: [], error: null }),
      ]);

      if (accResult.error) throw accResult.error;
      if (raceBetsResult.error) throw raceBetsResult.error;
      if (soccerBetsResult.error) throw soccerBetsResult.error;

      console.log(`Loaded ${raceBetsResult.data?.length || 0} race bets, ${soccerBetsResult.data?.length || 0} soccer bets, ${accResult.data?.length || 0} accumulator bets`);

      const settledRaceBets = raceBetsResult.data?.filter(b => ['won', 'lost', 'void'].includes(b.status)) || [];
      const settledSoccerBets = soccerBetsResult.data?.filter(b => ['won', 'lost', 'void'].includes(b.status)) || [];
      const settledAccBets = accResult.data?.filter(b => ['won', 'lost', 'void'].includes(b.status)) || [];
      console.log(`Settled bets breakdown: ${settledRaceBets.length} race, ${settledSoccerBets.length} soccer, ${settledAccBets.length} accumulator`);

      if (settledRaceBets.length > 0) {
        console.log('Sample settled race bet:', settledRaceBets[0].id, settledRaceBets[0].status, settledRaceBets[0].settled_at, 'archived:', settledRaceBets[0].archived);
      }
      if (settledSoccerBets.length > 0) {
        console.log('Sample settled soccer bet:', settledSoccerBets[0].id, settledSoccerBets[0].status, settledSoccerBets[0].settled_at, 'archived:', settledSoccerBets[0].archived);
      }
      if (settledAccBets.length > 0) {
        console.log('Sample settled accumulator bet:', settledAccBets[0].id, settledAccBets[0].status, settledAccBets[0].settled_at, 'archived:', settledAccBets[0].archived);
      }

      const accBetsWithLegs = await Promise.all(
        (accResult.data || []).map(async (bet) => {
          const { data: legs } = await supabase
            .from('accumulator_legs')
            .select('*')
            .eq('accumulator_id', bet.id)
            .order('created_at', { ascending: true });

          const legsWithNames = await Promise.all(
            (legs || []).map(async (leg) => {
              if (leg.sport_type === 'racing' && leg.race_id) {
                const { data: raceData } = await supabase
                  .from('races')
                  .select(`
                    race_name,
                    post_time,
                    race_meetings!inner(
                      racing_venues(name)
                    )
                  `)
                  .eq('id', leg.race_id)
                  .maybeSingle();

                let eventName = leg.event_name;
                if (raceData && raceData.race_meetings) {
                  const meeting: any = Array.isArray(raceData.race_meetings)
                    ? raceData.race_meetings[0]
                    : raceData.race_meetings;
                  const venueName = meeting?.racing_venues?.name || 'Unknown';
                  const raceTime = raceData.post_time
                    ? new Date(raceData.post_time).toLocaleTimeString('en-GB', {
                        hour: '2-digit',
                        minute: '2-digit',
                      })
                    : '';
                  eventName = raceTime
                    ? `${venueName} ${raceTime}`
                    : venueName;
                }

                return {
                  ...leg,
                  event_name: eventName,
                };
              } else if (leg.sport_type === 'soccer' && leg.fixture_id) {
                const { data: fixtureData } = await supabase
                  .from('soccer_fixtures')
                  .select(`
                    home_team:soccer_teams!soccer_fixtures_home_team_id_fkey(name),
                    away_team:soccer_teams!soccer_fixtures_away_team_id_fkey(name)
                  `)
                  .eq('id', leg.fixture_id)
                  .maybeSingle();

                return {
                  ...leg,
                  event_name: fixtureData && fixtureData.home_team && fixtureData.away_team
                    ? `${fixtureData.home_team.name} v ${fixtureData.away_team.name}`
                    : leg.event_name,
                };
              }
              return leg;
            })
          );

          return { ...bet, legs: legsWithNames };
        })
      );

      setAccumulatorBets(accBetsWithLegs);

      const raceBetsWithNames = await Promise.all(
        (raceBetsResult.data || []).map(async (bet) => {
          const { data: raceData } = await supabase
            .from('races')
            .select(`
              race_name,
              post_time,
              race_meetings!inner(
                racing_venues(name)
              )
            `)
            .eq('id', bet.race_id)
            .maybeSingle();

          let eventName = `Race ${bet.race_id.substring(0, 8)}`;
          if (raceData && raceData.race_meetings) {
            const meeting: any = Array.isArray(raceData.race_meetings)
              ? raceData.race_meetings[0]
              : raceData.race_meetings;
            const venueName = meeting?.racing_venues?.name || 'Unknown Venue';
            const raceTime = raceData.post_time
              ? new Date(raceData.post_time).toLocaleTimeString('en-GB', {
                  hour: '2-digit',
                  minute: '2-digit',
                })
              : '';
            eventName = raceTime
              ? `${venueName} ${raceTime}`
              : venueName;
          }

          return {
            ...bet,
            sport_type: 'racing',
            market_type: bet.bet_type,
            stake: bet.stake_tokens,
            actual_return: bet.return_tokens || 0,
            event_name: eventName,
          };
        })
      );

      const soccerBetsWithNames = await Promise.all(
        (soccerBetsResult.data || []).map(async (bet) => {
          const { data: fixtureData } = await supabase
            .from('soccer_fixtures')
            .select(`
              league_name,
              home_team:soccer_teams!soccer_fixtures_home_team_id_fkey(name),
              away_team:soccer_teams!soccer_fixtures_away_team_id_fkey(name)
            `)
            .eq('id', bet.fixture_id)
            .maybeSingle();

          const eventName = fixtureData && fixtureData.home_team && fixtureData.away_team
            ? `${fixtureData.home_team.name} v ${fixtureData.away_team.name}`
            : `Fixture ${bet.fixture_id}`;

          return {
            ...bet,
            sport_type: 'soccer',
            stake: bet.stake,
            actual_return: bet.return_amount || 0,
            event_name: eventName,
          };
        })
      );

      const allSingleBets = [...raceBetsWithNames, ...soccerBetsWithNames].sort(
        (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      );
      setSingleBets(allSingleBets);

      const now = Date.now();
      const oneDayAgo = now - (24 * 60 * 60 * 1000);
      const recentlySettled = [...allSingleBets, ...accBetsWithLegs].filter(bet => {
        if (!['won', 'lost', 'void'].includes(bet.status)) return false;
        const settledAt = bet.settled_at ? new Date(bet.settled_at).getTime() : 0;
        return settledAt > oneDayAgo;
      });
      setRecentlySettledCount(recentlySettled.length);

      const allSettledBets = [...allSingleBets, ...accBetsWithLegs].filter(bet => ['won', 'lost', 'void'].includes(bet.status));
      console.log(`Found ${recentlySettled.length} bets settled in the last 24 hours out of ${allSettledBets.length} total settled bets`);
      if (allSettledBets.length > 0) {
        console.log('All settled bets IDs:', allSettledBets.map(b => b.id).join(', '));
      }

      if (includeArchived) {
        const archivedAccWithLegs = await Promise.all(
          (accArchivedResult.data || []).map(async (bet) => {
            const { data: legs } = await supabase
              .from('accumulator_legs')
              .select('*')
              .eq('accumulator_id', bet.id)
              .order('created_at', { ascending: true });

            const legsWithNames = await Promise.all(
              (legs || []).map(async (leg) => {
                if (leg.sport_type === 'racing' && leg.race_id) {
                  const { data: raceData } = await supabase
                    .from('races')
                    .select(`
                      race_name,
                      post_time,
                      race_meetings!inner(
                        racing_venues(name)
                      )
                    `)
                    .eq('id', leg.race_id)
                    .maybeSingle();

                  let eventName = leg.event_name;
                  if (raceData && raceData.race_meetings) {
                    const meeting: any = Array.isArray(raceData.race_meetings)
                      ? raceData.race_meetings[0]
                      : raceData.race_meetings;
                    const venueName = meeting?.racing_venues?.name || 'Unknown';
                    const raceTime = raceData.post_time
                      ? new Date(raceData.post_time).toLocaleTimeString('en-GB', {
                          hour: '2-digit',
                          minute: '2-digit',
                        })
                      : '';
                    eventName = raceTime
                      ? `${venueName} ${raceTime}`
                      : venueName;
                  }

                  return {
                    ...leg,
                    event_name: eventName,
                  };
                } else if (leg.sport_type === 'soccer' && leg.fixture_id) {
                  const { data: fixtureData } = await supabase
                    .from('soccer_fixtures')
                    .select(`
                      home_team:soccer_teams!soccer_fixtures_home_team_id_fkey(name),
                      away_team:soccer_teams!soccer_fixtures_away_team_id_fkey(name)
                    `)
                    .eq('id', leg.fixture_id)
                    .maybeSingle();

                  return {
                    ...leg,
                    event_name: fixtureData && fixtureData.home_team && fixtureData.away_team
                      ? `${fixtureData.home_team.name} v ${fixtureData.away_team.name}`
                      : leg.event_name,
                  };
                }
                return leg;
              })
            );

            return { ...bet, legs: legsWithNames };
          })
        );

        const archivedRaceBetsWithNames = await Promise.all(
          (raceArchivedResult.data || []).map(async (bet) => {
            const { data: raceData } = await supabase
              .from('races')
              .select(`
                race_name,
                post_time,
                race_meetings!inner(
                  racing_venues(name)
                )
              `)
              .eq('id', bet.race_id)
              .maybeSingle();

            let eventName = `Race ${bet.race_id.substring(0, 8)}`;
            if (raceData && raceData.race_meetings) {
              const meeting: any = Array.isArray(raceData.race_meetings)
                ? raceData.race_meetings[0]
                : raceData.race_meetings;
              const venueName = meeting?.racing_venues?.name || 'Unknown Venue';
              const raceTime = raceData.post_time
                ? new Date(raceData.post_time).toLocaleTimeString('en-GB', {
                    hour: '2-digit',
                    minute: '2-digit',
                  })
                : '';
              eventName = raceTime
                ? `${venueName} ${raceTime}`
                : venueName;
            }

            return {
              ...bet,
              sport_type: 'racing',
              market_type: bet.bet_type,
              stake: bet.stake_tokens,
              actual_return: bet.return_tokens || 0,
              event_name: eventName,
            };
          })
        );

        const archivedSoccerBetsWithNames = await Promise.all(
          (soccerArchivedResult.data || []).map(async (bet) => {
            const { data: fixtureData } = await supabase
              .from('soccer_fixtures')
              .select('home_team, away_team, league_name')
              .eq('id', bet.fixture_id)
              .maybeSingle();

            const eventName = fixtureData
              ? `${fixtureData.home_team} v ${fixtureData.away_team}`
              : `Fixture ${bet.fixture_id}`;

            return {
              ...bet,
              sport_type: 'soccer',
              stake: bet.stake,
              actual_return: bet.return_amount || 0,
              event_name: eventName,
            };
          })
        );

        setArchivedBets({
          single: [...archivedRaceBetsWithNames, ...archivedSoccerBetsWithNames].sort(
            (a, b) => new Date(b.settled_at || b.created_at).getTime() - new Date(a.settled_at || a.created_at).getTime()
          ),
          accumulator: archivedAccWithLegs,
        });

        console.log(`Loaded ${archivedRaceBetsWithNames.length + archivedSoccerBetsWithNames.length} archived single bets, ${archivedAccWithLegs.length} archived accumulator bets`);
      }

      setLastChecked(new Date());
    } catch (error) {
      console.error('Error loading bets:', error);
      Alert.alert('Error', 'Failed to load bets');
    } finally {
      setLoading(false);
    }
  }

  async function handleRefresh() {
    setRefreshing(true);
    await loadBets();
    setRefreshing(false);
  }

  function getStatusIcon(status: string) {
    switch (status) {
      case 'won':
        return <CheckCircle2 size={20} color="#34C759" />;
      case 'lost':
        return <XCircle size={20} color="#FF3B30" />;
      case 'void':
        return <XCircle size={20} color="#8E8E93" />;
      case 'pending':
      default:
        return <Clock size={20} color="#FF9500" />;
    }
  }

  function getStatusColor(status: string) {
    switch (status) {
      case 'won':
        return '#34C759';
      case 'lost':
        return '#FF3B30';
      case 'void':
        return '#8E8E93';
      case 'pending':
      default:
        return '#FF9500';
    }
  }

  function formatDate(dateString: string) {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  }

  function getTimeSinceLastCheck() {
    if (!lastChecked) return 'Never';
    const seconds = Math.floor((Date.now() - lastChecked.getTime()) / 1000);
    if (seconds < 60) return `${seconds}s ago`;
    const minutes = Math.floor(seconds / 60);
    if (minutes < 60) return `${minutes}m ago`;
    const hours = Math.floor(minutes / 60);
    return `${hours}h ago`;
  }

  function filterBets<T extends { status: string; settled_at?: string }>(bets: T[]): T[] {
    const filtered = (() => {
      switch (activeTab) {
        case 'unsettled':
          return bets.filter((bet) => bet.status === 'pending');
        case 'settled':
          return bets.filter((bet) => ['won', 'lost', 'void'].includes(bet.status));
        case 'history':
          return [];
        default:
          return bets;
      }
    })();

    console.log(`filterBets for tab '${activeTab}': ${bets.length} total -> ${filtered.length} filtered`);
    if (activeTab === 'settled' && filtered.length > 0) {
      console.log('Settled bets statuses:', filtered.map(b => b.status).join(', '));
    }

    return filtered;
  }

  function getRecentlySettledBets<T extends { status: string; settled_at?: string }>(bets: T[]): T[] {
    const now = Date.now();
    const oneDayAgo = now - (24 * 60 * 60 * 1000);
    return bets.filter(bet => {
      if (!['won', 'lost', 'void'].includes(bet.status)) return false;
      const settledAt = bet.settled_at ? new Date(bet.settled_at).getTime() : 0;
      return settledAt > oneDayAgo;
    });
  }

  function getTimeUntilArchived(settledAt: string): string {
    const settled = new Date(settledAt).getTime();
    const archiveTime = settled + (24 * 60 * 60 * 1000);
    const now = Date.now();
    const diff = archiveTime - now;

    if (diff <= 0) return 'Archiving soon';

    const hours = Math.floor(diff / (60 * 60 * 1000));
    const minutes = Math.floor((diff % (60 * 60 * 1000)) / (60 * 1000));

    if (hours > 0) {
      return `Archives in ${hours}h ${minutes}m`;
    }
    return `Archives in ${minutes}m`;
  }

  function renderAccumulatorBet(bet: AccumulatorBet, showArchiveCountdown = false) {
    const isPending = bet.status === 'pending';
    const isNew = newBetIds.has(bet.id);
    const isWon = bet.status === 'won';
    const isArchived = activeTab === 'history';
    const isRecentlySettled = showArchiveCountdown && bet.settled_at &&
      (Date.now() - new Date(bet.settled_at).getTime()) < (24 * 60 * 60 * 1000);

    return (
      <View key={bet.id} style={[
        styles.betCard,
        isNew && styles.betCardNew,
        isWon && styles.betCardWon,
        isArchived && styles.betCardArchived
      ]}>
        {isArchived && (
          <View style={styles.archivedBadge}>
            <Archive size={12} color="#FFF" />
            <Text style={styles.archivedBadgeText}>ARCHIVED</Text>
          </View>
        )}
        {isRecentlySettled && !isArchived && !isWon && bet.settled_at && (
          <View style={styles.archiveTimerBadge}>
            <Timer size={11} color="#FF9500" />
            <Text style={styles.archiveTimerText}>{getTimeUntilArchived(bet.settled_at)}</Text>
          </View>
        )}
        {isWon && !isArchived && (
          <>
            <View style={styles.winnerBadge}>
              <Trophy size={14} color="#000" strokeWidth={3} />
              <Text style={styles.winnerBadgeText}>WINNER!</Text>
            </View>
            <View style={[styles.winnerDecoration, styles.winnerDecorationTopLeft]}>
              <Sparkles size={18} color="#FFD700" fill="#FFD700" />
            </View>
            <View style={[styles.winnerDecoration, styles.winnerDecorationTopRight]}>
              <Sparkles size={16} color="#FFD700" fill="#FFD700" />
            </View>
            <View style={[styles.winnerDecoration, styles.winnerDecorationBottomLeft]}>
              <Sparkles size={16} color="#FFD700" fill="#FFD700" />
            </View>
            <View style={[styles.winnerDecoration, styles.winnerDecorationBottomRight]}>
              <Sparkles size={18} color="#FFD700" fill="#FFD700" />
            </View>
          </>
        )}
        {isNew && !isWon && (
          <View style={styles.newBetBadge}>
            <Text style={styles.newBetBadgeText}>NEW BET</Text>
          </View>
        )}
        <View style={[styles.betCardHeader, isWon && styles.betCardHeaderWon]}>
          <View style={styles.headerTopRow}>
            <View style={styles.betTypeInfo}>
              <Text style={styles.stakeAmount}>{bet.total_stake} tokens E/W {bet.leg_count} Fold</Text>
              {bet.bet_reference && (
                <Text style={styles.betReferenceTop}>Ref: {bet.bet_reference}</Text>
              )}
            </View>
            {getStatusIcon(bet.status)}
          </View>
          <Text style={styles.betDate}>{formatDate(bet.created_at)}</Text>
        </View>

        <View style={styles.legsContainer}>
          {bet.legs.map((leg) => (
            <AccumulatorLegCard
              key={leg.id}
              leg={{
                id: leg.id,
                sport_type: leg.sport_type as 'soccer' | 'racing',
                fixture_id: leg.sport_type === 'soccer' ? parseInt(leg.event_name.match(/(\d+)/)?.[0] || '0') : undefined,
                race_id: leg.sport_type === 'racing' ? leg.event_name : undefined,
                market_type: leg.market_type,
                selection: leg.selection,
                odds: leg.odds,
                locked_odds: leg.locked_odds,
                status: leg.status as 'pending' | 'won' | 'lost' | 'void',
                event_name: leg.event_name,
                settled_at: leg.settled_at,
              }}
              showLiveScore={isPending}
            />
          ))}
        </View>

        <View style={styles.betFooter}>
          <View style={styles.footerColumn}>
            <Text style={styles.footerLabel}>Stake</Text>
            <Text style={styles.footerValue}>{bet.total_stake} tokens</Text>
          </View>
          <View style={styles.footerColumn}>
            <Text style={styles.footerLabel}>To Return</Text>
            <Text style={[
              styles.footerValue,
              bet.status === 'won' && styles.footerValueWon,
              bet.status !== 'pending' && bet.status !== 'won' && { color: getStatusColor(bet.status) }
            ]}>
              {bet.status === 'pending'
                ? `${bet.potential_return.toFixed(2)} tokens`
                : `${(bet.actual_return || 0).toFixed(2)} tokens`}
            </Text>
          </View>
        </View>

        {(bet.status === 'won' || bet.status === 'lost') && (
          <View style={styles.shareSection}>
            <Text style={styles.shareSectionTitle}>Share your bet:</Text>
            <BetShareCard
              betId={bet.id}
              betType="accumulator"
              betReference={bet.bet_reference}
              stake={bet.total_stake}
              odds={bet.adjusted_odds || bet.original_odds}
              potentialReturn={bet.potential_return}
              actualReturn={bet.actual_return}
              status={bet.status as any}
              selections={bet.legs.map(leg => ({
                event: leg.event_name,
                selection: leg.selection
              }))}
            />
          </View>
        )}
      </View>
    );
  }

  function LiveBetData({ bet }: { bet: SingleBet }) {
    const [liveData, setLiveData] = useState<any>(null);

    useEffect(() => {
      async function fetchLiveData() {
        if (bet.sport_type === 'soccer') {
          const fixtureMatch = bet.event_name.match(/(\d+)/);
          if (fixtureMatch) {
            const fixtureId = parseInt(fixtureMatch[0]);
            const { data } = await supabase
              .from('soccer_fixtures')
              .select('status, home_score, away_score')
              .eq('id', fixtureId)
              .maybeSingle();
            if (data) {
              setLiveData(data);
            }
          }
        } else if (bet.sport_type === 'racing') {
          const { data: raceData } = await supabase
            .from('races')
            .select('id')
            .eq('race_name', bet.event_name)
            .maybeSingle();

          if (raceData) {
            const { data: runnerData } = await supabase
              .from('race_runners')
              .select('horse_name, finish_position')
              .eq('race_id', raceData.id)
              .eq('horse_name', bet.selection)
              .maybeSingle();
            if (runnerData) {
              setLiveData(runnerData);
            }
          }
        }
      }

      fetchLiveData();
    }, [bet]);

    if (!liveData) return null;

    if (bet.sport_type === 'soccer' && liveData.status === 'live') {
      return (
        <View style={{ marginTop: 4 }}>
          <LiveScoreBadge
            homeScore={liveData.home_score || 0}
            awayScore={liveData.away_score || 0}
            isLive={true}
            size="small"
          />
        </View>
      );
    }

    if (bet.sport_type === 'racing' && liveData.finish_position) {
      return (
        <View style={{ marginTop: 4, flexDirection: 'row', alignItems: 'center', gap: 4 }}>
          <Text style={{ fontSize: 12, color: '#8E8E93' }}>Finished:</Text>
          <RaceFinishingPosition position={liveData.finish_position} size="small" />
        </View>
      );
    }

    return null;
  }

  function renderSingleBet(bet: SingleBet, showArchiveCountdown = false) {
    const isNew = newBetIds.has(bet.id);
    const isWon = bet.status === 'won';
    const isArchived = activeTab === 'history';
    const isRecentlySettled = showArchiveCountdown && bet.settled_at &&
      (Date.now() - new Date(bet.settled_at).getTime()) < (24 * 60 * 60 * 1000);

    return (
      <View key={bet.id} style={[
        styles.betCard,
        isNew && styles.betCardNew,
        isWon && styles.betCardWon,
        isArchived && styles.betCardArchived
      ]}>
        {isArchived && (
          <View style={styles.archivedBadge}>
            <Archive size={12} color="#FFF" />
            <Text style={styles.archivedBadgeText}>ARCHIVED</Text>
          </View>
        )}
        {isRecentlySettled && !isArchived && !isWon && bet.settled_at && (
          <View style={styles.archiveTimerBadge}>
            <Timer size={11} color="#FF9500" />
            <Text style={styles.archiveTimerText}>{getTimeUntilArchived(bet.settled_at)}</Text>
          </View>
        )}
        {isWon && !isArchived && (
          <>
            <View style={styles.winnerBadge}>
              <Trophy size={14} color="#000" strokeWidth={3} />
              <Text style={styles.winnerBadgeText}>WINNER!</Text>
            </View>
            <View style={[styles.winnerDecoration, styles.winnerDecorationTopLeft]}>
              <Sparkles size={18} color="#FFD700" fill="#FFD700" />
            </View>
            <View style={[styles.winnerDecoration, styles.winnerDecorationTopRight]}>
              <Sparkles size={16} color="#FFD700" fill="#FFD700" />
            </View>
            <View style={[styles.winnerDecoration, styles.winnerDecorationBottomLeft]}>
              <Sparkles size={16} color="#FFD700" fill="#FFD700" />
            </View>
            <View style={[styles.winnerDecoration, styles.winnerDecorationBottomRight]}>
              <Sparkles size={18} color="#FFD700" fill="#FFD700" />
            </View>
          </>
        )}
        {isNew && !isWon && (
          <View style={styles.newBetBadge}>
            <Text style={styles.newBetBadgeText}>NEW BET</Text>
          </View>
        )}
        <View style={[styles.betCardHeader, isWon && styles.betCardHeaderWon]}>
          <View style={styles.headerTopRow}>
            <View style={styles.betTypeInfo}>
              <Text style={styles.stakeAmount}>{bet.stake} tokens Single</Text>
              {(bet as any).bet_reference && (
                <View style={styles.betReferenceContainer}>
                  <Text style={styles.betReferenceLabel}>Ref:</Text>
                  <Text style={styles.betReferenceValue}>{(bet as any).bet_reference}</Text>
                </View>
              )}
            </View>
            {getStatusIcon(bet.status)}
          </View>
          <Text style={styles.betDate}>{formatDate(bet.created_at)}</Text>
        </View>

        <View style={styles.legsContainer}>
          <View style={styles.legRow}>
            <View style={styles.legLeft}>
              <View style={styles.legStatusIndicator}>
                <View style={[
                  styles.statusDot,
                  { backgroundColor: getStatusColor(bet.status) }
                ]} />
              </View>
              <View style={styles.legContent}>
                <Text style={styles.legSelectionName}>{bet.selection}</Text>
                <Text style={styles.legMarket}>{bet.market_type}</Text>
                <Text style={styles.legEventInfo}>{bet.event_name}</Text>
                {bet.status === 'pending' && <LiveBetData bet={bet} />}
              </View>
            </View>
            <Text style={styles.legOddsValue}>{formatFractionalOdds(bet.odds)}</Text>
          </View>
        </View>

        <View style={styles.betFooter}>
          <View style={styles.footerColumn}>
            <Text style={styles.footerLabel}>Stake</Text>
            <Text style={styles.footerValue}>{bet.stake} tokens</Text>
          </View>
          <View style={styles.footerColumn}>
            <Text style={styles.footerLabel}>To Return</Text>
            <Text style={[
              styles.footerValue,
              bet.status === 'won' && styles.footerValueWon,
              bet.status !== 'pending' && bet.status !== 'won' && { color: getStatusColor(bet.status) }
            ]}>
              {bet.status === 'pending'
                ? `${bet.potential_return.toFixed(2)} tokens`
                : `${(bet.actual_return || 0).toFixed(2)} tokens`}
            </Text>
          </View>
        </View>
      </View>
    );
  }

  const filteredAccumulatorBets = filterBets(accumulatorBets);
  const filteredSingleBets = filterBets(singleBets);
  const allBetsEmpty = filteredAccumulatorBets.length === 0 && filteredSingleBets.length === 0;

  // Combine and sort all bets by creation date (most recent first)
  const allBetsSorted = [...filteredAccumulatorBets, ...filteredSingleBets].sort(
    (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
  );

  console.log(`Rendering mybets screen - Tab: ${activeTab}, Accumulator bets: ${filteredAccumulatorBets.length}, Single bets: ${filteredSingleBets.length}, Empty: ${allBetsEmpty}`);

  const totalStaked = [...filteredAccumulatorBets, ...filteredSingleBets].reduce(
    (sum, bet) => sum + (('stake' in bet ? bet.stake : bet.total_stake) || 0), 0
  );
  const totalReturns = [...filteredAccumulatorBets, ...filteredSingleBets]
    .filter(b => b.status === 'won')
    .reduce((sum, bet) => sum + (bet.actual_return || 0), 0);
  const wonBetsCount = [...filteredAccumulatorBets, ...filteredSingleBets]
    .filter(b => b.status === 'won').length;

  return (
    <View style={styles.container}>
      <LinearGradient
        colors={['#007AFF', '#0051D5']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.headerGradient}
      >
        <View style={styles.header}>
          <View style={styles.headerTop}>
            <View style={styles.headerTitleRow}>
              <View style={styles.headerIconContainer}>
                <FileText size={28} color="#FFF" strokeWidth={2.5} />
              </View>
              <Text style={styles.headerTitle}>My Bets</Text>
            </View>
            {!allBetsEmpty && (
              <View style={styles.headerStats}>
                <View style={styles.statBadge}>
                  <TrendingUp size={14} color="#34C759" />
                  <Text style={styles.statBadgeText}>{wonBetsCount} Won</Text>
                </View>
              </View>
            )}
          </View>

          {!allBetsEmpty && (
            <View style={styles.statsRow}>
              <View style={styles.statCard}>
                <Text style={styles.statLabel}>Total Staked</Text>
                <Text style={styles.statValue}>{totalStaked.toFixed(0)}</Text>
                <Text style={styles.statUnit}>tokens</Text>
              </View>
              <View style={styles.statCard}>
                <Text style={styles.statLabel}>Total Returns</Text>
                <Text style={styles.statValueWon}>{totalReturns.toFixed(0)}</Text>
                <Text style={styles.statUnit}>tokens</Text>
              </View>
            </View>
          )}
        </View>
      </LinearGradient>

      <View style={styles.tabsContainer}>
        <View style={styles.tabs}>
          <TouchableOpacity
            style={[styles.tab, activeTab === 'all' && styles.tabActive]}
            onPress={() => setActiveTab('all')}
          >
            {activeTab === 'all' && (
              <LinearGradient
                colors={['#007AFF', '#0051D5']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.tabGradient}
              />
            )}
            <Text
              style={[styles.tabText, activeTab === 'all' && styles.tabTextActive]}
            >
              All Bets
            </Text>
            {activeTab === 'all' && (
              <View style={styles.tabIndicator} />
            )}
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.tab, activeTab === 'unsettled' && styles.tabActive]}
            onPress={() => setActiveTab('unsettled')}
          >
            {activeTab === 'unsettled' && (
              <LinearGradient
                colors={['#FF9500', '#FF6B00']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.tabGradient}
              />
            )}
            <Text
              style={[
                styles.tabText,
                activeTab === 'unsettled' && styles.tabTextActive,
              ]}
            >
              Live
            </Text>
            {activeTab === 'unsettled' && (
              <View style={styles.tabIndicator} />
            )}
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.tab, activeTab === 'settled' && styles.tabActive]}
            onPress={() => setActiveTab('settled')}
          >
            {activeTab === 'settled' && (
              <LinearGradient
                colors={['#34C759', '#28A745']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.tabGradient}
              />
            )}
            <View style={styles.tabContent}>
              <Text
                style={[
                  styles.tabText,
                  activeTab === 'settled' && styles.tabTextActive,
                ]}
              >
                Settled
              </Text>
              {activeTab === 'settled' && recentlySettledCount > 0 && (
                <View style={styles.tabBadge}>
                  <Text style={styles.tabBadgeText}>{recentlySettledCount}</Text>
                </View>
              )}
            </View>
            {activeTab === 'settled' && (
              <View style={styles.tabIndicator} />
            )}
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.tab, activeTab === 'history' && styles.tabActive]}
            onPress={() => setActiveTab('history')}
          >
            {activeTab === 'history' && (
              <LinearGradient
                colors={['#8E8E93', '#636366']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.tabGradient}
              />
            )}
            <View style={styles.tabContent}>
              <Text
                style={[
                  styles.tabText,
                  activeTab === 'history' && styles.tabTextActive,
                ]}
              >
                History
              </Text>
              {activeTab === 'history' && (archivedBets.single.length + archivedBets.accumulator.length) > 0 && (
                <View style={styles.tabBadge}>
                  <Text style={styles.tabBadgeText}>{archivedBets.single.length + archivedBets.accumulator.length}</Text>
                </View>
              )}
            </View>
            {activeTab === 'history' && (
              <View style={styles.tabIndicator} />
            )}
          </TouchableOpacity>
        </View>
      </View>

      {lastChecked && (
        <View style={styles.lastCheckedBanner}>
          <View style={styles.lastCheckedContent}>
            <Zap size={14} color="#34C759" />
            <Text style={styles.lastCheckedText}>
              Updated {getTimeSinceLastCheck()}
            </Text>
          </View>
        </View>
      )}

      <ScrollView
        style={styles.content}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} />
        }
      >
        {activeTab === 'settled' && recentlySettledCount > 0 && (
          <View style={styles.recentlySettledBanner}>
            <LinearGradient
              colors={['#34C759', '#28A745']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.recentlySettledGradient}
            >
              <View style={styles.recentlySettledHeader}>
                <View style={styles.recentlySettledIcon}>
                  <Timer size={20} color="#FFF" />
                </View>
                <View style={styles.recentlySettledInfo}>
                  <Text style={styles.recentlySettledTitle}>Recently Settled</Text>
                  <Text style={styles.recentlySettledSubtitle}>{recentlySettledCount} bet{recentlySettledCount !== 1 ? 's' : ''} settled in last 24 hours</Text>
                </View>
              </View>
            </LinearGradient>
          </View>
        )}

        {activeTab === 'history' ? (
          (archivedBets.single.length === 0 && archivedBets.accumulator.length === 0) ? (
            <View style={styles.emptyState}>
              <LinearGradient
                colors={['#F8F9FA', '#E9ECEF']}
                style={styles.emptyIconContainer}
              >
                <Archive size={48} color="#ADB5BD" strokeWidth={2} />
              </LinearGradient>
              <Text style={styles.emptyTitle}>No Archived Bets</Text>
              <Text style={styles.emptyText}>
                Settled bets are automatically archived after 24 hours
              </Text>
            </View>
          ) : (
            <>
              <View style={styles.archiveHeader}>
                <Archive size={18} color="#8E8E93" />
                <Text style={styles.archiveHeaderText}>Archived Bets (Last 50)</Text>
              </View>
              {archivedBets.accumulator.map(bet => renderAccumulatorBet(bet, false))}
              {archivedBets.single.map(bet => renderSingleBet(bet, false))}
            </>
          )
        ) : allBetsEmpty ? (
          <View style={styles.emptyState}>
            <LinearGradient
              colors={['#F8F9FA', '#E9ECEF']}
              style={styles.emptyIconContainer}
            >
              <Trophy size={48} color="#ADB5BD" strokeWidth={2} />
            </LinearGradient>
            <Text style={styles.emptyTitle}>No Bets Found</Text>
            <Text style={styles.emptyText}>
              {activeTab === 'all' && "Place your first bet to get started"}
              {activeTab === 'unsettled' && "You don't have any active bets"}
              {activeTab === 'settled' && "No settled bets to show"}
            </Text>
          </View>
        ) : (
          <>
            {allBetsSorted.map((bet) => {
              // Check if it's an accumulator bet by presence of leg_count
              if ('leg_count' in bet) {
                return renderAccumulatorBet(bet as AccumulatorBet, activeTab === 'settled');
              } else {
                return renderSingleBet(bet as SingleBet, activeTab === 'settled');
              }
            })}
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8F9FA',
  },
  headerGradient: {
    paddingTop: 50,
    paddingBottom: 20,
  },
  header: {
    paddingHorizontal: 20,
  },
  headerTop: {
    marginBottom: 16,
  },
  headerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 12,
  },
  headerIconContainer: {
    width: 48,
    height: 48,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: '800',
    color: '#FFF',
    letterSpacing: -0.5,
  },
  headerStats: {
    flexDirection: 'row',
    gap: 8,
  },
  statBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  statBadgeText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#1C1C1E',
  },
  statsRow: {
    flexDirection: 'row',
    gap: 12,
  },
  statCard: {
    flex: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
  },
  statLabel: {
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.8)',
    marginBottom: 4,
    fontWeight: '500',
  },
  statValue: {
    fontSize: 24,
    fontWeight: '800',
    color: '#FFF',
    letterSpacing: -0.5,
  },
  statValueWon: {
    fontSize: 24,
    fontWeight: '800',
    color: '#FFD700',
    letterSpacing: -0.5,
  },
  statUnit: {
    fontSize: 11,
    color: 'rgba(255, 255, 255, 0.7)',
    marginTop: 2,
    fontWeight: '500',
  },
  tabsContainer: {
    backgroundColor: '#FFF',
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 12,
  },
  tabs: {
    flexDirection: 'row',
    backgroundColor: '#F0F0F0',
    borderRadius: 14,
    padding: 4,
    gap: 4,
  },
  tab: {
    flex: 1,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    overflow: 'hidden',
  },
  tabGradient: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  tabActive: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
    elevation: 3,
  },
  tabIndicator: {
    position: 'absolute',
    bottom: 0,
    left: '25%',
    right: '25%',
    height: 0,
  },
  tabText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#6C757D',
    letterSpacing: 0.2,
  },
  tabTextActive: {
    color: '#FFFFFF',
  },
  tabContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  tabBadge: {
    backgroundColor: '#FFF',
    borderRadius: 10,
    paddingHorizontal: 6,
    paddingVertical: 2,
    minWidth: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#007AFF',
  },
  recentlySettledBanner: {
    marginBottom: 16,
    borderRadius: 16,
    overflow: 'hidden',
    shadowColor: '#34C759',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 4,
  },
  recentlySettledGradient: {
    padding: 16,
  },
  recentlySettledHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  recentlySettledIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  recentlySettledInfo: {
    flex: 1,
  },
  recentlySettledTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFF',
    marginBottom: 2,
  },
  recentlySettledSubtitle: {
    fontSize: 13,
    color: 'rgba(255, 255, 255, 0.9)',
    fontWeight: '500',
  },
  archiveHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 12,
    paddingHorizontal: 16,
    marginBottom: 12,
    backgroundColor: '#F8F9FA',
    borderRadius: 12,
  },
  archiveHeaderText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#6C757D',
  },
  lastCheckedBanner: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: '#FFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E9ECEF',
  },
  lastCheckedContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#F0FDF4',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    alignSelf: 'flex-start',
  },
  lastCheckedText: {
    fontSize: 12,
    color: '#15803D',
    fontWeight: '600',
  },
  content: {
    flex: 1,
    paddingHorizontal: 16,
    paddingTop: 20,
    paddingBottom: 16,
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 100,
    gap: 20,
  },
  emptyIconContainer: {
    width: 96,
    height: 96,
    borderRadius: 48,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  emptyTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: '#1C1C1E',
    letterSpacing: -0.3,
  },
  emptyText: {
    fontSize: 15,
    color: '#6C757D',
    textAlign: 'center',
    lineHeight: 22,
    paddingHorizontal: 32,
  },
  betCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    marginBottom: 16,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 3,
    position: 'relative',
    borderWidth: 1.5,
    borderColor: '#E9ECEF',
  },
  betCardWon: {
    borderWidth: 2.5,
    borderColor: '#FFD700',
    shadowColor: '#FFD700',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.4,
    shadowRadius: 12,
    elevation: 8,
    backgroundColor: '#FFFEF8',
  },
  betCardNew: {
    borderWidth: 2,
    borderColor: '#34C759',
    shadowColor: '#34C759',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
  },
  betCardArchived: {
    opacity: 0.85,
    borderColor: '#ADB5BD',
  },
  archivedBadge: {
    position: 'absolute',
    top: 8,
    right: 8,
    backgroundColor: '#8E8E93',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    zIndex: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  archivedBadgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  archiveTimerBadge: {
    position: 'absolute',
    top: 8,
    right: 8,
    backgroundColor: '#FFF5E6',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    zIndex: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderWidth: 1,
    borderColor: '#FFE0B2',
  },
  archiveTimerText: {
    color: '#FF9500',
    fontSize: 10,
    fontWeight: '700',
  },
  newBetBadge: {
    position: 'absolute',
    top: 8,
    right: 8,
    backgroundColor: '#34C759',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
    zIndex: 10,
  },
  newBetBadgeText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
  winnerBadge: {
    position: 'absolute',
    top: 8,
    right: 8,
    backgroundColor: '#FFD700',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
    zIndex: 10,
    shadowColor: '#FFD700',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.5,
    shadowRadius: 4,
    elevation: 5,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  winnerBadgeText: {
    color: '#000',
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  winnerDecoration: {
    position: 'absolute',
    zIndex: 5,
  },
  winnerDecorationTopLeft: {
    top: 4,
    left: 4,
  },
  winnerDecorationTopRight: {
    top: 4,
    right: 70,
  },
  winnerDecorationBottomLeft: {
    bottom: 4,
    left: 4,
  },
  winnerDecorationBottomRight: {
    bottom: 4,
    right: 4,
  },
  betCardHeader: {
    backgroundColor: '#F8F9FA',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#E9ECEF',
  },
  betCardHeaderWon: {
    backgroundColor: 'rgba(255, 215, 0, 0.08)',
    borderBottomColor: 'rgba(255, 215, 0, 0.3)',
  },
  headerTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  betTypeInfo: {
    flex: 1,
  },
  stakeAmount: {
    fontSize: 17,
    fontWeight: '700',
    color: '#1C1C1E',
    marginBottom: 4,
    letterSpacing: -0.2,
  },
  betReferenceTop: {
    fontSize: 12,
    color: '#8E8E93',
  },
  betReferenceContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 6,
    backgroundColor: '#F0F0F0',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    alignSelf: 'flex-start',
  },
  betReferenceLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: '#666',
  },
  betReferenceValue: {
    fontSize: 12,
    fontWeight: '700',
    color: '#007AFF',
    letterSpacing: 0.5,
  },
  betDate: {
    fontSize: 13,
    color: '#8E8E93',
  },
  legsContainer: {
    paddingVertical: 12,
    paddingHorizontal: 8,
  },
  legRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 18,
    paddingHorizontal: 16,
    marginHorizontal: 8,
    marginVertical: 4,
    backgroundColor: '#F8F9FA',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E9ECEF',
  },
  legLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: 12,
  },
  legStatusIndicator: {
    width: 12,
    height: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  statusDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  legContent: {
    flex: 1,
  },
  legSelectionName: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1C1C1E',
    marginBottom: 6,
    letterSpacing: -0.3,
  },
  legMarket: {
    fontSize: 12,
    color: '#8E8E93',
    marginBottom: 2,
  },
  legEventInfo: {
    fontSize: 11,
    color: '#8E8E93',
  },
  legOddsValue: {
    fontSize: 22,
    fontWeight: '800',
    color: '#007AFF',
    marginLeft: 12,
    letterSpacing: -0.5,
  },
  betFooter: {
    flexDirection: 'row',
    backgroundColor: '#F8F9FA',
    padding: 20,
    borderTopWidth: 1,
    borderTopColor: '#E9ECEF',
    gap: 24,
  },
  footerColumn: {
    flex: 1,
  },
  footerLabel: {
    fontSize: 13,
    color: '#8E8E93',
    marginBottom: 4,
  },
  footerValue: {
    fontSize: 20,
    fontWeight: '800',
    color: '#1C1C1E',
    letterSpacing: -0.5,
  },
  footerValueWon: {
    fontSize: 22,
    fontWeight: '900',
    color: '#F59E0B',
    textShadowColor: 'rgba(245, 158, 11, 0.2)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
  shareSection: {
    marginTop: 16,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: '#E5E5EA',
  },
  shareSectionTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#000',
    marginBottom: 12,
  },
});
