import { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Alert,
} from 'react-native';
import { Search, CheckCircle2, XCircle, Ban, AlertCircle } from 'lucide-react-native';
import { supabase } from '@/lib/supabase';

interface BetDetails {
  success: boolean;
  error?: string;
  bet_type?: string;
  bet_id?: string;
  bet_reference?: string;
  user_id?: string;
  username?: string;
  stake?: number;
  odds?: number;
  potential_return?: number;
  actual_return?: number;
  status?: string;
  market_type?: string;
  selection?: string;
  event_name?: string;
  event_start_time?: string;
  placed_at?: string;
  settled_at?: string;
  league_id?: string;
  league_name?: string;
  leg_count?: number;
  void_count?: number;
  settled_legs_count?: number;
  legs?: Array<{
    sport_type: string;
    market_type: string;
    selection: string;
    odds: number;
    status: string;
    event_name: string;
    is_void: boolean;
  }>;
}

export function ManualBetSettlement() {
  const [searchQuery, setSearchQuery] = useState('');
  const [betDetails, setBetDetails] = useState<BetDetails | null>(null);
  const [searching, setSearching] = useState(false);
  const [settling, setSettling] = useState(false);

  async function searchBet() {
    if (!searchQuery.trim()) {
      Alert.alert('Error', 'Please enter a bet reference');
      return;
    }

    try {
      setSearching(true);
      setBetDetails(null);

      const { data, error } = await supabase.rpc('search_bet_by_reference', {
        p_bet_reference: searchQuery.trim().toUpperCase(),
      });

      if (error) throw error;

      if (data.success) {
        setBetDetails(data);
      } else {
        Alert.alert('Not Found', data.error || 'Bet not found');
      }
    } catch (error: any) {
      Alert.alert('Error', `Failed to search bet: ${error.message}`);
    } finally {
      setSearching(false);
    }
  }

  async function settleBet(outcome: 'won' | 'lost' | 'void') {
    if (!betDetails?.bet_id || !betDetails?.bet_type) {
      Alert.alert('Error', 'No bet selected');
      return;
    }

    Alert.alert(
      'Confirm Settlement',
      `Are you sure you want to settle this bet as ${outcome.toUpperCase()}?\n\nBet Reference: ${betDetails.bet_reference}\nUser: ${betDetails.username}\nStake: ${betDetails.stake} tokens`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Confirm',
          style: 'destructive',
          onPress: async () => {
            try {
              setSettling(true);

              const { data, error } = await supabase.rpc('manually_settle_bet', {
                p_bet_type: betDetails.bet_type,
                p_bet_id: betDetails.bet_id,
                p_outcome: outcome,
                p_reason: 'Manual admin settlement for dispute resolution',
              });

              if (error) throw error;

              if (data.success) {
                Alert.alert(
                  'Success',
                  `Bet settled as ${outcome.toUpperCase()}\n\n` +
                  `Bet Reference: ${data.bet_reference}\n` +
                  `Original Status: ${data.original_status}\n` +
                  `New Status: ${data.new_status}\n` +
                  `Stake: ${data.stake} tokens\n` +
                  `Payout: ${data.payout} tokens\n` +
                  `Tokens Credited: ${data.tokens_credited}`,
                  [
                    {
                      text: 'OK',
                      onPress: () => {
                        setSearchQuery('');
                        setBetDetails(null);
                      },
                    },
                  ]
                );
              } else {
                Alert.alert('Error', data.error || 'Failed to settle bet');
              }
            } catch (error: any) {
              Alert.alert('Error', `Failed to settle bet: ${error.message}`);
            } finally {
              setSettling(false);
            }
          },
        },
      ]
    );
  }

  function formatDate(dateString?: string): string {
    if (!dateString) return 'N/A';
    const date = new Date(dateString);
    return date.toLocaleString();
  }

  function getStatusColor(status?: string): string {
    switch (status) {
      case 'won':
        return '#10b981';
      case 'lost':
        return '#ef4444';
      case 'void':
        return '#6b7280';
      case 'pending':
        return '#f59e0b';
      default:
        return '#6b7280';
    }
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Search color="#3b82f6" size={24} />
        <Text style={styles.headerTitle}>Manual Bet Settlement</Text>
      </View>

      <Text style={styles.description}>
        Search for a bet by its reference ID to manually settle disputes
      </Text>

      <View style={styles.searchContainer}>
        <TextInput
          style={styles.searchInput}
          placeholder="Enter Bet Reference (e.g., RB-ABC123)"
          value={searchQuery}
          onChangeText={setSearchQuery}
          autoCapitalize="characters"
          onSubmitEditing={searchBet}
        />
        <TouchableOpacity
          style={[styles.searchButton, searching && styles.searchButtonDisabled]}
          onPress={searchBet}
          disabled={searching}
        >
          <Search color="#fff" size={20} />
          <Text style={styles.searchButtonText}>
            {searching ? 'Searching...' : 'Search'}
          </Text>
        </TouchableOpacity>
      </View>

      {betDetails && betDetails.success && (
        <ScrollView style={styles.resultsContainer}>
          <View style={styles.betCard}>
            <View style={styles.betHeader}>
              <View>
                <Text style={styles.betReference}>{betDetails.bet_reference}</Text>
                <Text style={styles.betType}>
                  {betDetails.bet_type?.replace('_', ' ').toUpperCase()}
                </Text>
              </View>
              <View style={[styles.statusBadge, { backgroundColor: getStatusColor(betDetails.status) }]}>
                <Text style={styles.statusText}>{betDetails.status?.toUpperCase()}</Text>
              </View>
            </View>

            <View style={styles.section}>
              <Text style={styles.sectionTitle}>User Details</Text>
              <Text style={styles.detailText}>Username: {betDetails.username || 'Unknown'}</Text>
              <Text style={styles.detailText}>User ID: {betDetails.user_id}</Text>
            </View>

            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Bet Details</Text>
              {betDetails.event_name && (
                <Text style={styles.detailText}>Event: {betDetails.event_name}</Text>
              )}
              {betDetails.market_type && (
                <Text style={styles.detailText}>Market: {betDetails.market_type.replace(/_/g, ' ')}</Text>
              )}
              {betDetails.selection && (
                <Text style={styles.detailText}>Selection: {betDetails.selection}</Text>
              )}
              {betDetails.event_start_time && (
                <Text style={styles.detailText}>Event Time: {formatDate(betDetails.event_start_time)}</Text>
              )}
            </View>

            {betDetails.legs && betDetails.legs.length > 0 && (
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>Accumulator Legs ({betDetails.leg_count})</Text>
                {betDetails.legs.map((leg, index) => (
                  <View key={index} style={styles.legCard}>
                    <Text style={styles.legText}>
                      {leg.event_name} - {leg.market_type.replace(/_/g, ' ')}
                    </Text>
                    <Text style={styles.legText}>Selection: {leg.selection}</Text>
                    <Text style={styles.legText}>Odds: {leg.odds.toFixed(2)}</Text>
                    <View style={[styles.legStatus, { backgroundColor: getStatusColor(leg.status) }]}>
                      <Text style={styles.legStatusText}>{leg.status}</Text>
                    </View>
                    {leg.is_void && (
                      <Text style={[styles.legText, { color: '#6b7280' }]}>VOID</Text>
                    )}
                  </View>
                ))}
                <Text style={styles.detailText}>Void Count: {betDetails.void_count}</Text>
                <Text style={styles.detailText}>Settled Legs: {betDetails.settled_legs_count}</Text>
              </View>
            )}

            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Financial Details</Text>
              <Text style={styles.detailText}>Stake: {betDetails.stake} tokens</Text>
              <Text style={styles.detailText}>Odds: {betDetails.odds?.toFixed(2)}</Text>
              <Text style={styles.detailText}>Potential Return: {betDetails.potential_return?.toFixed(2)} tokens</Text>
              {betDetails.actual_return !== null && (
                <Text style={styles.detailText}>Actual Return: {betDetails.actual_return?.toFixed(2)} tokens</Text>
              )}
            </View>

            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Timestamps</Text>
              <Text style={styles.detailText}>Placed: {formatDate(betDetails.placed_at)}</Text>
              {betDetails.settled_at && (
                <Text style={styles.detailText}>Settled: {formatDate(betDetails.settled_at)}</Text>
              )}
            </View>

            {betDetails.league_name && (
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>League</Text>
                <Text style={styles.detailText}>{betDetails.league_name}</Text>
              </View>
            )}

            {betDetails.status === 'pending' && (
              <View style={styles.actionsContainer}>
                <Text style={styles.actionsTitle}>Manual Settlement</Text>
                <View style={styles.actionsRow}>
                  <TouchableOpacity
                    style={[styles.actionButton, styles.winButton, settling && styles.actionButtonDisabled]}
                    onPress={() => settleBet('won')}
                    disabled={settling}
                  >
                    <CheckCircle2 color="#fff" size={20} />
                    <Text style={styles.actionButtonText}>Win</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.actionButton, styles.loseButton, settling && styles.actionButtonDisabled]}
                    onPress={() => settleBet('lost')}
                    disabled={settling}
                  >
                    <XCircle color="#fff" size={20} />
                    <Text style={styles.actionButtonText}>Lose</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.actionButton, styles.voidButton, settling && styles.actionButtonDisabled]}
                    onPress={() => settleBet('void')}
                    disabled={settling}
                  >
                    <Ban color="#fff" size={20} />
                    <Text style={styles.actionButtonText}>Void</Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}

            {betDetails.status !== 'pending' && (
              <View style={styles.warningContainer}>
                <AlertCircle color="#f59e0b" size={20} />
                <Text style={styles.warningText}>
                  This bet has already been settled and cannot be modified
                </Text>
              </View>
            )}
          </View>
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
    gap: 12,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1f2937',
  },
  description: {
    fontSize: 14,
    color: '#6b7280',
    marginBottom: 16,
  },
  searchContainer: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 16,
  },
  searchInput: {
    flex: 1,
    height: 48,
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderRadius: 8,
    paddingHorizontal: 12,
    fontSize: 16,
    backgroundColor: '#f9fafb',
  },
  searchButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#3b82f6',
    paddingHorizontal: 16,
    borderRadius: 8,
    gap: 8,
  },
  searchButtonDisabled: {
    backgroundColor: '#9ca3af',
  },
  searchButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  resultsContainer: {
    maxHeight: 600,
  },
  betCard: {
    backgroundColor: '#f9fafb',
    borderRadius: 8,
    padding: 16,
  },
  betHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 16,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
  },
  betReference: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1f2937',
  },
  betType: {
    fontSize: 14,
    color: '#6b7280',
    marginTop: 4,
  },
  statusBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
  },
  statusText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: 'bold',
  },
  section: {
    marginBottom: 16,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1f2937',
    marginBottom: 8,
  },
  detailText: {
    fontSize: 14,
    color: '#4b5563',
    marginBottom: 4,
  },
  legCard: {
    backgroundColor: '#fff',
    padding: 12,
    borderRadius: 6,
    marginBottom: 8,
  },
  legText: {
    fontSize: 13,
    color: '#4b5563',
    marginBottom: 2,
  },
  legStatus: {
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
    marginTop: 4,
  },
  legStatusText: {
    color: '#fff',
    fontSize: 11,
    fontWeight: 'bold',
  },
  actionsContainer: {
    marginTop: 8,
  },
  actionsTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1f2937',
    marginBottom: 12,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 12,
  },
  actionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 12,
    borderRadius: 8,
    gap: 8,
  },
  actionButtonDisabled: {
    opacity: 0.5,
  },
  actionButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  winButton: {
    backgroundColor: '#10b981',
  },
  loseButton: {
    backgroundColor: '#ef4444',
  },
  voidButton: {
    backgroundColor: '#6b7280',
  },
  warningContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fef3c7',
    padding: 12,
    borderRadius: 8,
    gap: 8,
    marginTop: 8,
  },
  warningText: {
    flex: 1,
    fontSize: 14,
    color: '#92400e',
  },
});
