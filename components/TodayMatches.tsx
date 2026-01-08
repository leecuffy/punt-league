import { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
} from 'react-native';
import { ChevronRight, Calendar } from 'lucide-react-native';
import { supabase } from '@/lib/supabase';
import { useRouter } from 'expo-router';
import { LiveScoreBadge } from './LiveScoreBadge';

interface SoccerTeam {
  id: number;
  name: string;
  country: string;
  logo_url: string;
}

interface SoccerOdds {
  id: string;
  fixture_id: number;
  market_type: string;
  selection: string;
  odds: number;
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
  odds?: SoccerOdds[];
}

export default function TodayMatches() {
  const router = useRouter();
  const [matches, setMatches] = useState<SoccerFixture[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    loadTodayMatches();

    const interval = setInterval(() => {
      loadTodayMatches();
    }, 60000);

    return () => clearInterval(interval);
  }, []);

  const loadTodayMatches = async () => {
    try {
      setError(null);
      const now = new Date();
      const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0);
      const endOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59);

      const { data: fixturesData, error: fixturesError } = await supabase
        .from('soccer_fixtures')
        .select(`
          *,
          home_team:soccer_teams!soccer_fixtures_home_team_id_fkey(*),
          away_team:soccer_teams!soccer_fixtures_away_team_id_fkey(*)
        `)
        .in('status', ['upcoming', 'live'])
        .gte('start_time', startOfDay.toISOString())
        .lte('start_time', endOfDay.toISOString())
        .order('start_time', { ascending: true });

      if (fixturesError) {
        console.error('Error loading today matches:', fixturesError);
        setError('Failed to load matches');
        setLoading(false);
        return;
      }

      const { data: leagueData } = await supabase
        .from('league_info')
        .select('name, priority');

      const leaguePriorityMap = new Map(
        leagueData?.map(l => [l.name, l.priority]) || []
      );

      const enrichedFixtures = (fixturesData || []).map(fixture => ({
        ...fixture,
        league_priority: leaguePriorityMap.get(fixture.league_name) || 999,
      }));

      enrichedFixtures.sort((a, b) => {
        const aIsLive = a.status === 'live';
        const bIsLive = b.status === 'live';

        if (aIsLive && !bIsLive) return -1;
        if (!aIsLive && bIsLive) return 1;

        if (a.league_priority !== b.league_priority) {
          return a.league_priority - b.league_priority;
        }

        const timeA = new Date(a.start_time).getTime();
        const timeB = new Date(b.start_time).getTime();
        return timeA - timeB;
      });

      const topMatches = enrichedFixtures.slice(0, 8);
      const fixtureIds = topMatches.map(m => m.id);

      const { data: oddsData } = await supabase
        .from('soccer_odds')
        .select('*')
        .in('fixture_id', fixtureIds)
        .eq('market_type', 'match_winner');

      const matchesWithOdds = topMatches.map(match => ({
        ...match,
        odds: oddsData?.filter(o => o.fixture_id === match.id) || [],
      }));

      setMatches(matchesWithOdds);
      setLoading(false);
    } catch (error) {
      console.error('Error loading today matches:', error);
      setError('Failed to load matches');
      setLoading(false);
    }
  };

  const getCountryFlag = (country: string) => {
    const flags: { [key: string]: string } = {
      'England': '🏴󠁧󠁢󠁥󠁮󠁧󠁿',
      'Scotland': '🏴󠁧󠁢󠁳󠁣󠁴󠁿',
      'Spain': '🇪🇸',
      'Germany': '🇩🇪',
      'Italy': '🇮🇹',
      'France': '🇫🇷',
      'Europe': '🇪🇺',
      'Netherlands': '🇳🇱',
      'Portugal': '🇵🇹',
      'Belgium': '🇧🇪',
      'Turkey': '🇹🇷',
    };
    return flags[country] || '⚽';
  };

  const getMatchStatus = (startTime: string) => {
    const now = new Date();
    const matchTime = new Date(startTime);
    const diff = matchTime.getTime() - now.getTime();
    const minutes = Math.floor(diff / (60 * 1000));

    if (minutes < 0) return { text: 'LIVE', color: '#FF3B30' };
    if (minutes < 30) return { text: 'SOON', color: '#FF9500' };
    return { text: 'UPCOMING', color: '#34C759' };
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <Calendar size={16} color="#FFFFFF" style={styles.headerIcon} />
          <Text style={styles.headerTitle}>TODAY'S MATCHES</Text>
        </View>
        <TouchableOpacity onPress={() => router.push('/(tabs)/soccer')}>
          <Text style={styles.viewAllText}>View All</Text>
        </TouchableOpacity>
      </View>

      {loading ? (
        <View style={styles.loadingContainer}>
          <Text style={styles.loadingText}>Loading matches...</Text>
        </View>
      ) : error ? (
        <View style={styles.errorContainer}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : matches.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Text style={styles.emptyText}>No matches today</Text>
        </View>
      ) : (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.matchesContainer}
        >
          {matches.map((match) => {
            const status = getMatchStatus(match.start_time);
            const isLive = match.status === 'live';
            const showScore = isLive && match.home_score !== null && match.away_score !== null;

            return (
              <TouchableOpacity
                key={match.id}
                style={styles.matchCard}
                onPress={() => router.push('/(tabs)/soccer')}
              >
                <View style={styles.matchHeader}>
                  {showScore ? (
                    <LiveScoreBadge
                      homeScore={match.home_score!}
                      awayScore={match.away_score!}
                      isLive={isLive}
                      size="small"
                    />
                  ) : (
                    <Text style={styles.timeText} numberOfLines={1}>
                      {new Date(match.start_time).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </Text>
                  )}
                  <View
                    style={[
                      styles.statusBadge,
                      { backgroundColor: status.color },
                    ]}
                  >
                    <Text style={styles.statusBadgeText}>{status.text}</Text>
                  </View>
                </View>

                <View style={styles.teamsContainer}>
                  <View style={styles.teamRow}>
                    <Text style={styles.teamName} numberOfLines={1}>
                      {match.home_team.name}
                    </Text>
                    {(() => {
                      const homeOdds = match.odds?.find(o => o.selection === 'home');
                      return homeOdds && (
                        <Text style={styles.compactOdds}>
                          [{homeOdds.odds.toFixed(2)}]
                        </Text>
                      );
                    })()}
                  </View>
                  <Text style={styles.vsText}>vs</Text>
                  <View style={styles.teamRow}>
                    <Text style={styles.teamName} numberOfLines={1}>
                      {match.away_team.name}
                    </Text>
                    {(() => {
                      const awayOdds = match.odds?.find(o => o.selection === 'away');
                      return awayOdds && (
                        <Text style={styles.compactOdds}>
                          [{awayOdds.odds.toFixed(2)}]
                        </Text>
                      );
                    })()}
                  </View>
                </View>

                <View style={styles.matchFooter}>
                  <Text style={styles.leagueText} numberOfLines={1}>
                    {getCountryFlag(match.league_country || '')} {match.league_name}
                  </Text>
                  <ChevronRight size={14} color="#8E8E93" />
                </View>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#1C1C1E',
    paddingVertical: 16,
    marginBottom: 8,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    marginBottom: 12,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  headerIcon: {
    marginRight: 2,
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  viewAllText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#007AFF',
  },
  matchesContainer: {
    paddingHorizontal: 12,
    gap: 8,
  },
  matchCard: {
    backgroundColor: '#2C2C2E',
    borderRadius: 10,
    padding: 12,
    width: 200,
    marginHorizontal: 4,
  },
  matchHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  timeText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  statusBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  teamsContainer: {
    marginBottom: 10,
  },
  teamRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 2,
  },
  teamName: {
    fontSize: 14,
    fontWeight: '600',
    color: '#FFFFFF',
    flex: 1,
  },
  compactOdds: {
    fontSize: 12,
    fontWeight: '700',
    color: '#007AFF',
  },
  vsText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#8E8E93',
    textAlign: 'center',
    marginVertical: 4,
  },
  matchFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#3A3A3C',
  },
  leagueText: {
    fontSize: 11,
    color: '#8E8E93',
    flex: 1,
  },
  loadingContainer: {
    padding: 20,
    alignItems: 'center',
  },
  loadingText: {
    fontSize: 14,
    color: '#8E8E93',
  },
  errorContainer: {
    padding: 20,
    alignItems: 'center',
  },
  errorText: {
    fontSize: 14,
    color: '#FF3B30',
  },
  emptyContainer: {
    padding: 20,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 14,
    color: '#8E8E93',
  },
});
