import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, Share, TouchableOpacity, Alert, ActivityIndicator, Modal, ScrollView, Platform } from 'react-native';
import { MessageCircle, ExternalLink, X, Check } from 'lucide-react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { supabase } from '@/lib/supabase';

interface BetShareCardProps {
  betId: string;
  betType: 'race' | 'soccer' | 'accumulator' | 'multiple';
  betReference: string;
  stake: number;
  odds: number;
  potentialReturn: number;
  actualReturn?: number;
  status: 'pending' | 'won' | 'lost' | 'void';
  selections: Array<{
    event: string;
    selection: string;
  }>;
  onShareComplete?: () => void;
  onShowToast?: (message: string, type?: 'success' | 'error' | 'info') => void;
}

interface League {
  id: string;
  name: string;
  is_global: boolean;
  chat_room_id: string | null;
}

export default function BetShareCard({
  betId,
  betType,
  betReference,
  stake,
  odds,
  potentialReturn,
  actualReturn,
  status,
  selections,
  onShareComplete,
  onShowToast,
}: BetShareCardProps) {
  const [sharing, setSharing] = useState(false);
  const [showLeagueSelector, setShowLeagueSelector] = useState(false);
  const [userLeagues, setUserLeagues] = useState<League[]>([]);
  const [selectedLeagues, setSelectedLeagues] = useState<Set<string>>(new Set());
  const [loadingLeagues, setLoadingLeagues] = useState(false);

  useEffect(() => {
    if (showLeagueSelector) {
      loadUserLeagues();
    }
  }, [showLeagueSelector]);

  async function loadUserLeagues() {
    try {
      setLoadingLeagues(true);
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) return;

      // Get all leagues the user is a member of
      const { data: memberships } = await supabase
        .from('league_members')
        .select(`
          league_id,
          leagues!inner(
            id,
            name,
            is_global
          )
        `)
        .eq('user_id', user.id)
        .eq('leagues.archived', false);

      if (!memberships) {
        setUserLeagues([]);
        return;
      }

      // Get chat rooms for these leagues
      const leagueIds = memberships.map((m: any) => m.league_id);
      const { data: chatRooms } = await supabase
        .from('chat_rooms')
        .select('id, league_id')
        .eq('room_type', 'league')
        .in('league_id', leagueIds);

      const chatRoomMap = new Map(chatRooms?.map(cr => [cr.league_id, cr.id]) || []);

      const leagues: League[] = memberships.map((m: any) => ({
        id: m.leagues.id,
        name: m.leagues.name,
        is_global: m.leagues.is_global || false,
        chat_room_id: chatRoomMap.get(m.leagues.id) || null,
      }));

      // Sort: global league first, then alphabetically
      leagues.sort((a, b) => {
        if (a.is_global && !b.is_global) return -1;
        if (!a.is_global && b.is_global) return 1;
        return a.name.localeCompare(b.name);
      });

      setUserLeagues(leagues);
    } catch (error) {
      console.error('Error loading leagues:', error);
    } finally {
      setLoadingLeagues(false);
    }
  }

  function toggleLeagueSelection(leagueId: string) {
    setSelectedLeagues(prev => {
      const newSet = new Set(prev);
      if (newSet.has(leagueId)) {
        newSet.delete(leagueId);
      } else {
        newSet.add(leagueId);
      }
      return newSet;
    });
  }

  function selectAllLeagues() {
    setSelectedLeagues(new Set(userLeagues.map(l => l.id)));
  }

  function deselectAllLeagues() {
    setSelectedLeagues(new Set());
  }

  async function handleShareToSelectedLeagues() {
    if (selectedLeagues.size === 0) {
      Alert.alert('No Leagues Selected', 'Please select at least one league to share to');
      return;
    }

    try {
      setSharing(true);

      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        if (onShowToast) {
          onShowToast('You must be logged in to share bets', 'error');
        } else {
          Alert.alert('Error', 'You must be logged in to share bets');
        }
        return;
      }

      const betData = {
        bet_reference: betReference,
        bet_type: betType.charAt(0).toUpperCase() + betType.slice(1),
        stake,
        odds,
        potential_return: potentialReturn,
        actual_return: actualReturn,
        status,
        selections: selections.slice(0, 3),
      };

      let successCount = 0;
      let errorCount = 0;

      // Share to each selected league
      for (const leagueId of selectedLeagues) {
        const league = userLeagues.find(l => l.id === leagueId);
        if (!league || !league.chat_room_id) {
          errorCount++;
          continue;
        }

        try {
          // Create chat message with bet share
          const { error: messageError } = await supabase.from('chat_messages').insert({
            chat_room_id: league.chat_room_id,
            user_id: user.id,
            message: `Shared a ${betData.bet_type} bet`,
            message_type: 'bet_share',
            metadata: betData,
          });

          if (messageError) {
            console.error('Error sharing to league:', league.name, messageError);
            errorCount++;
            continue;
          }

          // Track in social_bet_shares
          await supabase.from('social_bet_shares').insert({
            bet_id: betId,
            bet_type: betType,
            user_id: user.id,
            share_platform: league.is_global ? 'chat_global' : 'chat_league',
            chat_room_id: league.chat_room_id,
            bet_data: betData,
          });

          successCount++;
        } catch (err) {
          console.error('Error sharing to league:', league.name, err);
          errorCount++;
        }
      }

      setShowLeagueSelector(false);
      setSelectedLeagues(new Set());

      if (successCount > 0) {
        const message = errorCount > 0
          ? `Shared to ${successCount} league${successCount > 1 ? 's' : ''} (${errorCount} failed)`
          : `Bet shared to ${successCount} league${successCount > 1 ? 's' : ''} successfully!`;

        if (onShowToast) {
          onShowToast(message, errorCount > 0 ? 'info' : 'success');
        } else {
          Alert.alert(errorCount > 0 ? 'Partially Shared' : 'Success', message);
        }
        onShareComplete?.();
      } else {
        if (onShowToast) {
          onShowToast('Failed to share bet', 'error');
        } else {
          Alert.alert('Error', 'Failed to share bet to any league');
        }
      }
    } catch (error: any) {
      console.error('Error sharing to leagues:', error);
      if (onShowToast) {
        onShowToast(error.message || 'Failed to share bet', 'error');
      } else {
        Alert.alert('Error', error.message || 'Failed to share bet');
      }
    } finally {
      setSharing(false);
    }
  }

  async function handleNativeShare() {
    try {
      const shareText = `🎯 ${betType.charAt(0).toUpperCase() + betType.slice(1)} Bet\n\n` +
        `Bet: ${betReference}\n` +
        `Stake: ${stake} tokens @ ${odds.toFixed(2)}\n` +
        `${status === 'won' ? `Won ${actualReturn} tokens!` : `Potential: ${potentialReturn} tokens`}`;

      await Share.share({
        message: shareText,
        title: 'My Bet',
      });
    } catch (error) {
      console.error('Error sharing:', error);
    }
  }

  const gradientColors = status === 'won'
    ? ['#34C759', '#30B350']
    : status === 'lost'
    ? ['#FF3B30', '#E6352B']
    : ['#007AFF', '#0056D6'];

  return (
    <View style={styles.container}>
      {/* @ts-ignore */}
      <LinearGradient colors={gradientColors} style={styles.card}>
        <View style={styles.header}>
          <View>
            <Text style={styles.betType}>{betType.toUpperCase()}</Text>
            <Text style={styles.betReference}>{betReference}</Text>
          </View>
          {status !== 'pending' && (
            <View style={[styles.statusBadge, status === 'won' ? styles.wonBadge : styles.lostBadge]}>
              <Text style={styles.statusText}>{status.toUpperCase()}</Text>
            </View>
          )}
        </View>

        <View style={styles.divider} />

        <View style={styles.details}>
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Stake</Text>
            <Text style={styles.detailValue}>{stake} tokens</Text>
          </View>
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Odds</Text>
            <Text style={styles.detailValue}>{odds.toFixed(2)}</Text>
          </View>
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>
              {status === 'won' ? 'Won' : 'Potential'}
            </Text>
            <Text style={[styles.detailValue, styles.highlight]}>
              {status === 'won' ? actualReturn : potentialReturn} tokens
            </Text>
          </View>
        </View>

        {selections.length > 0 && (
          <>
            <View style={styles.divider} />
            <View style={styles.selections}>
              <Text style={styles.selectionsTitle}>Selections:</Text>
              {selections.slice(0, 3).map((sel, idx) => (
                <Text key={idx} style={styles.selectionText} numberOfLines={1}>
                  • {sel.event}: {sel.selection}
                </Text>
              ))}
              {selections.length > 3 && (
                <Text style={styles.moreText}>+{selections.length - 3} more...</Text>
              )}
            </View>
          </>
        )}
      </LinearGradient>

      <View style={styles.shareButtons}>
        <TouchableOpacity
          style={[styles.shareButton, sharing && styles.shareButtonDisabled]}
          onPress={() => setShowLeagueSelector(true)}
          disabled={sharing}
        >
          {sharing ? (
            <ActivityIndicator size="small" color="#007AFF" />
          ) : (
            <MessageCircle size={20} color="#007AFF" />
          )}
          <Text style={styles.shareButtonText}>
            Share to League
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.shareButton}
          onPress={handleNativeShare}
          disabled={sharing}
        >
          <ExternalLink size={20} color="#8E8E93" />
          <Text style={styles.shareButtonText}>More Options</Text>
        </TouchableOpacity>
      </View>

      <Modal
        visible={showLeagueSelector}
        transparent
        animationType="slide"
        onRequestClose={() => setShowLeagueSelector(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Share to Leagues</Text>
              <TouchableOpacity onPress={() => setShowLeagueSelector(false)}>
                <X size={24} color="#333" />
              </TouchableOpacity>
            </View>

            {loadingLeagues ? (
              <View style={styles.loadingContainer}>
                <ActivityIndicator size="large" color="#007AFF" />
                <Text style={styles.loadingText}>Loading leagues...</Text>
              </View>
            ) : userLeagues.length === 0 ? (
              <View style={styles.emptyContainer}>
                <Text style={styles.emptyText}>No leagues available</Text>
              </View>
            ) : (
              <>
                <View style={styles.selectAllButtons}>
                  <TouchableOpacity
                    style={styles.selectAllButton}
                    onPress={selectAllLeagues}
                  >
                    <Text style={styles.selectAllButtonText}>Select All</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.selectAllButton}
                    onPress={deselectAllLeagues}
                  >
                    <Text style={styles.selectAllButtonText}>Deselect All</Text>
                  </TouchableOpacity>
                </View>

                <ScrollView style={styles.leaguesList}>
                  {userLeagues.map((league) => (
                    <TouchableOpacity
                      key={league.id}
                      style={[
                        styles.leagueItem,
                        selectedLeagues.has(league.id) && styles.leagueItemSelected,
                      ]}
                      onPress={() => toggleLeagueSelection(league.id)}
                      disabled={!league.chat_room_id}
                    >
                      <View style={styles.leagueItemContent}>
                        <Text style={[
                          styles.leagueName,
                          !league.chat_room_id && styles.leagueNameDisabled,
                        ]}>
                          {league.name}
                          {league.is_global && ' 🌍'}
                        </Text>
                        {!league.chat_room_id && (
                          <Text style={styles.noChatText}>No chat available</Text>
                        )}
                      </View>
                      {selectedLeagues.has(league.id) && league.chat_room_id && (
                        <Check size={20} color="#007AFF" />
                      )}
                    </TouchableOpacity>
                  ))}
                </ScrollView>

                <TouchableOpacity
                  style={[
                    styles.confirmButton,
                    (selectedLeagues.size === 0 || sharing) && styles.confirmButtonDisabled,
                  ]}
                  onPress={handleShareToSelectedLeagues}
                  disabled={selectedLeagues.size === 0 || sharing}
                >
                  {sharing ? (
                    <ActivityIndicator size="small" color="#fff" />
                  ) : (
                    <Text style={styles.confirmButtonText}>
                      Share to {selectedLeagues.size} League{selectedLeagues.size !== 1 ? 's' : ''}
                    </Text>
                  )}
                </TouchableOpacity>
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
    padding: 16,
  },
  card: {
    borderRadius: 16,
    padding: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 8,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  betType: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FFFFFF',
    opacity: 0.8,
    letterSpacing: 1,
  },
  betReference: {
    fontSize: 20,
    fontWeight: '700',
    color: '#FFFFFF',
    marginTop: 4,
  },
  statusBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
  },
  wonBadge: {
    backgroundColor: 'rgba(255, 255, 255, 0.3)',
  },
  lostBadge: {
    backgroundColor: 'rgba(0, 0, 0, 0.2)',
  },
  statusText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  divider: {
    height: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.3)',
    marginVertical: 16,
  },
  details: {
    gap: 12,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  detailLabel: {
    fontSize: 14,
    color: '#FFFFFF',
    opacity: 0.8,
  },
  detailValue: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  highlight: {
    fontSize: 18,
    fontWeight: '700',
  },
  selections: {
    gap: 6,
  },
  selectionsTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#FFFFFF',
    marginBottom: 4,
  },
  selectionText: {
    fontSize: 13,
    color: '#FFFFFF',
    opacity: 0.9,
  },
  moreText: {
    fontSize: 12,
    color: '#FFFFFF',
    opacity: 0.7,
    fontStyle: 'italic',
  },
  shareButtons: {
    flexDirection: 'row',
    marginTop: 16,
    gap: 12,
  },
  shareButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    padding: 12,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E5E5EA',
  },
  shareButtonDisabled: {
    opacity: 0.5,
  },
  shareButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#007AFF',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '80%',
    paddingBottom: Platform.OS === 'ios' ? 34 : 20,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#333',
  },
  selectAllButtons: {
    flexDirection: 'row',
    padding: 16,
    gap: 12,
  },
  selectAllButton: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 16,
    backgroundColor: '#f0f0f0',
    borderRadius: 8,
    alignItems: 'center',
  },
  selectAllButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#007AFF',
  },
  leaguesList: {
    maxHeight: 400,
    paddingHorizontal: 16,
  },
  leagueItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    backgroundColor: '#f8f8f8',
    borderRadius: 12,
    marginBottom: 8,
  },
  leagueItemSelected: {
    backgroundColor: '#E3F2FD',
    borderWidth: 2,
    borderColor: '#007AFF',
  },
  leagueItemContent: {
    flex: 1,
  },
  leagueName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
  },
  leagueNameDisabled: {
    color: '#999',
  },
  noChatText: {
    fontSize: 12,
    color: '#999',
    marginTop: 2,
  },
  confirmButton: {
    margin: 16,
    padding: 16,
    backgroundColor: '#007AFF',
    borderRadius: 12,
    alignItems: 'center',
  },
  confirmButtonDisabled: {
    backgroundColor: '#ccc',
  },
  confirmButtonText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#fff',
  },
  loadingContainer: {
    padding: 40,
    alignItems: 'center',
    gap: 16,
  },
  loadingText: {
    fontSize: 16,
    color: '#666',
  },
  emptyContainer: {
    padding: 40,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 16,
    color: '#666',
  },
});
