import { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Alert,
} from 'react-native';
import { supabase } from '@/lib/supabase';
import { Trophy, AlertTriangle, CheckCircle2, RefreshCw } from 'lucide-react-native';

interface LeagueInfo {
  name: string;
  priority: number;
  country: string;
  fixture_count: number;
}

interface ExcludedLeague {
  league_id: number;
  league_name: string;
  reason: string;
  created_at: string;
}

export function LeagueManagement() {
  const [allowedLeagues, setAllowedLeagues] = useState<LeagueInfo[]>([]);
  const [excludedLeagues, setExcludedLeagues] = useState<ExcludedLeague[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    loadLeagueData();
  }, []);

  async function loadLeagueData() {
    try {
      setLoading(true);

      // Load allowed leagues (priority 1-33)
      const { data: allowedData } = await supabase
        .from('league_info')
        .select('name, priority, country')
        .gte('priority', 1)
        .lte('priority', 33)
        .order('priority', { ascending: true });

      // Get fixture counts for each allowed league
      const leaguesWithCounts = await Promise.all(
        (allowedData || []).map(async (league) => {
          const { count } = await supabase
            .from('soccer_fixtures')
            .select('*', { count: 'exact', head: true })
            .eq('league_name', league.name)
            .eq('status', 'upcoming');

          return {
            ...league,
            fixture_count: count || 0,
          };
        })
      );

      setAllowedLeagues(leaguesWithCounts);

      // Load excluded leagues
      const { data: excludedData } = await supabase
        .from('soccer_excluded_leagues')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(20);

      setExcludedLeagues(excludedData || []);
    } catch (error) {
      console.error('Error loading league data:', error);
      Alert.alert('Error', 'Failed to load league data');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }

  async function cleanupOldFixtures() {
    if (!confirm('Remove all fixtures from excluded leagues?')) return;

    try {
      const { data: excluded } = await supabase
        .from('soccer_excluded_leagues')
        .select('league_name');

      if (!excluded || excluded.length === 0) {
        Alert.alert('Info', 'No excluded leagues found');
        return;
      }

      const excludedNames = excluded.map(e => e.league_name);

      const { error } = await supabase
        .from('soccer_fixtures')
        .delete()
        .in('league_name', excludedNames);

      if (error) throw error;

      Alert.alert('Success', 'Cleaned up fixtures from excluded leagues');
      loadLeagueData();
    } catch (error: any) {
      Alert.alert('Error', error.message);
    }
  }

  const getPriorityLabel = (priority: number) => {
    if (priority <= 6) return '🏴󠁧󠁢󠁥󠁮󠁧󠁿 England';
    if (priority <= 14) return '🏴󠁧󠁢󠁳󠁣󠁴󠁿 Scotland';
    if (priority >= 21 && priority <= 26) return '⭐ Top 5';
    if (priority >= 2 && priority <= 33) return '🇪🇺 Europe';
    return '🌍 Other';
  };

  const getReasonColor = (reason: string) => {
    switch (reason) {
      case 'women': return '#E91E63';
      case 'youth': return '#FF9800';
      case 'amateur': return '#9C27B0';
      case 'low_tier': return '#607D8B';
      default: return '#757575';
    }
  };

  if (loading && allowedLeagues.length === 0) {
    return (
      <View style={styles.container}>
        <Text style={styles.loadingText}>Loading league data...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Trophy color="#3b82f6" size={24} />
        <Text style={styles.headerTitle}>League Management</Text>
        <TouchableOpacity
          onPress={() => loadLeagueData()}
          disabled={refreshing}
          style={styles.refreshButton}
        >
          <RefreshCw color="#3b82f6" size={20} />
        </TouchableOpacity>
      </View>

      <View style={styles.statsRow}>
        <View style={styles.statBox}>
          <CheckCircle2 color="#10b981" size={20} />
          <Text style={styles.statNumber}>{allowedLeagues.length}</Text>
          <Text style={styles.statLabel}>Allowed Leagues</Text>
        </View>
        <View style={styles.statBox}>
          <AlertTriangle color="#ef4444" size={20} />
          <Text style={styles.statNumber}>{excludedLeagues.length}</Text>
          <Text style={styles.statLabel}>Excluded Leagues</Text>
        </View>
        <View style={styles.statBox}>
          <Trophy color="#3b82f6" size={20} />
          <Text style={styles.statNumber}>
            {allowedLeagues.reduce((sum, l) => sum + l.fixture_count, 0)}
          </Text>
          <Text style={styles.statLabel}>Total Fixtures</Text>
        </View>
      </View>

      <Text style={styles.sectionTitle}>Allowed Leagues (Priority 1-33)</Text>
      <ScrollView style={styles.leagueList} nestedScrollEnabled>
        {allowedLeagues.slice(0, 15).map((league) => (
          <View key={league.name} style={styles.leagueCard}>
            <View style={styles.leagueInfo}>
              <Text style={styles.leaguePriority}>#{league.priority}</Text>
              <View style={styles.leagueDetails}>
                <Text style={styles.leagueName}>{league.name}</Text>
                <Text style={styles.leagueCategory}>
                  {getPriorityLabel(league.priority)} · {league.fixture_count} fixtures
                </Text>
              </View>
            </View>
          </View>
        ))}
      </ScrollView>

      <Text style={styles.sectionTitle}>Recently Excluded</Text>
      <ScrollView style={styles.excludedList} nestedScrollEnabled>
        {excludedLeagues.slice(0, 10).map((league) => (
          <View key={league.league_id} style={styles.excludedCard}>
            <View style={styles.excludedInfo}>
              <Text style={styles.excludedName}>{league.league_name}</Text>
              <View style={[styles.reasonBadge, { backgroundColor: getReasonColor(league.reason) }]}>
                <Text style={styles.reasonText}>{league.reason}</Text>
              </View>
            </View>
          </View>
        ))}
      </ScrollView>

      <TouchableOpacity
        style={styles.cleanupButton}
        onPress={cleanupOldFixtures}
      >
        <Text style={styles.cleanupButtonText}>Clean Up Excluded Fixtures</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#1e293b',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
    gap: 12,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#fff',
    flex: 1,
  },
  refreshButton: {
    padding: 8,
  },
  loadingText: {
    color: '#94a3b8',
    textAlign: 'center',
    padding: 20,
  },
  statsRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 16,
  },
  statBox: {
    flex: 1,
    backgroundColor: '#0f172a',
    borderRadius: 8,
    padding: 12,
    alignItems: 'center',
    gap: 4,
  },
  statNumber: {
    fontSize: 24,
    fontWeight: '700',
    color: '#fff',
  },
  statLabel: {
    fontSize: 11,
    color: '#94a3b8',
    textAlign: 'center',
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#94a3b8',
    marginBottom: 8,
    marginTop: 8,
  },
  leagueList: {
    maxHeight: 300,
    marginBottom: 16,
  },
  leagueCard: {
    backgroundColor: '#0f172a',
    borderRadius: 8,
    padding: 12,
    marginBottom: 8,
  },
  leagueInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  leaguePriority: {
    fontSize: 16,
    fontWeight: '700',
    color: '#3b82f6',
    minWidth: 35,
  },
  leagueDetails: {
    flex: 1,
  },
  leagueName: {
    fontSize: 14,
    fontWeight: '600',
    color: '#fff',
    marginBottom: 4,
  },
  leagueCategory: {
    fontSize: 12,
    color: '#94a3b8',
  },
  excludedList: {
    maxHeight: 200,
    marginBottom: 16,
  },
  excludedCard: {
    backgroundColor: '#0f172a',
    borderRadius: 8,
    padding: 12,
    marginBottom: 8,
    borderLeftWidth: 3,
    borderLeftColor: '#ef4444',
  },
  excludedInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  excludedName: {
    fontSize: 13,
    fontWeight: '600',
    color: '#fff',
    flex: 1,
  },
  reasonBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
  },
  reasonText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#fff',
    textTransform: 'uppercase',
  },
  cleanupButton: {
    backgroundColor: '#ef4444',
    borderRadius: 8,
    padding: 14,
    alignItems: 'center',
  },
  cleanupButtonText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#fff',
  },
});
