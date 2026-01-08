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
  Alert,
  Platform,
  KeyboardAvoidingView,
  LayoutAnimation,
} from 'react-native';
import { Trophy, Users, Plus, X, Copy, Globe, Check, ChevronDown, ChevronUp, Clipboard as ClipboardIcon, MessageCircle } from 'lucide-react-native';
import * as Clipboard from 'expo-clipboard';
import { supabase } from '@/lib/supabase';
import { analytics } from '@/lib/analytics';
import { colors } from '@/lib/theme';
import ShieldLogo from '@/components/ShieldLogo';
import GlobalLeagueChat from '@/components/GlobalLeagueChat';

const MAX_NON_GLOBAL_LEAGUES = 5;

interface League {
  id: string;
  name: string;
  description: string;
  entry_code: string | null;
  member_count: number;
  created_at: string;
  is_private: boolean;
  is_global: boolean;
  duration_months: number;
  archived: boolean;
  archived_at: string | null;
}

interface LeagueMembership {
  league_id: string;
  joined_at: string;
  league: League;
  unread_message_count?: number;
}

interface LeaderboardEntry {
  user_id: string;
  league_id: string;
  total_bets: number;
  winning_bets: number;
  total_staked: number;
  total_winnings: number;
  profit_loss: number;
  win_rate: number;
  rank: number;
  user_email?: string;
}

export default function MyLeaguesScreen() {
  const [leagues, setLeagues] = useState<LeagueMembership[]>([]);
  const [leaderboards, setLeaderboards] = useState<Record<string, LeaderboardEntry[]>>({});
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showJoinModal, setShowJoinModal] = useState(false);
  const [newLeagueName, setNewLeagueName] = useState('');
  const [newLeagueDesc, setNewLeagueDesc] = useState('');
  const [joinCode, setJoinCode] = useState('');
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [creatingLeague, setCreatingLeague] = useState(false);
  const [durationMonths, setDurationMonths] = useState<string>('1');
  const [showArchived, setShowArchived] = useState(false);
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [createdLeagueName, setCreatedLeagueName] = useState('');
  const [createdLeaguePin, setCreatedLeaguePin] = useState('');
  const [copiedPin, setCopiedPin] = useState(false);
  const [expandedLeagueId, setExpandedLeagueId] = useState<string | null>(null);
  const [userPositions, setUserPositions] = useState<Record<string, LeaderboardEntry | null>>({});
  const [activeChatLeague, setActiveChatLeague] = useState<{ id: string; name: string; isGlobal: boolean } | null>(null);

  useEffect(() => {
    loadLeagues();
    analytics.trackScreenView('my-leagues');
  }, []);

  async function loadLeagues() {
    try {
      setLoading(true);

      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        setLoading(false);
        return;
      }

      setCurrentUserId(user.id);

      const { data: memberships, error } = await supabase
        .from('league_members')
        .select(`
          league_id,
          joined_at,
          unread_message_count,
          league:leagues(
            id,
            name,
            description,
            entry_code,
            created_at,
            is_private,
            is_global,
            duration_months,
            archived,
            archived_at
          )
        `)
        .eq('user_id', user.id);

      if (error) {
        throw error;
      }

      const leagueMemberships = (memberships || []) as any[];
      const sortedMemberships = leagueMemberships.sort((a, b) => {
        if (a.league?.is_global && !b.league?.is_global) return -1;
        if (!a.league?.is_global && b.league?.is_global) return 1;
        return 0;
      });
      setLeagues(sortedMemberships);

      for (const membership of leagueMemberships) {
        if (membership.league) {
          await loadLeaderboard(membership.league.id, membership.league.is_global);
        }
      }
    } catch (error) {
      console.error('Error loading leagues:', error);
    } finally {
      setLoading(false);
    }
  }

  async function loadLeaderboard(leagueId: string, isGlobal: boolean = false) {
    try {
      const { data: { user } } = await supabase.auth.getUser();

      if (isGlobal) {
        const { data: top30, error: top30Error } = await supabase
          .from('league_leaderboards')
          .select('*')
          .eq('league_id', leagueId)
          .order('rank', { ascending: true })
          .limit(30);

        if (top30Error) throw top30Error;

        let userEntry: LeaderboardEntry | null = null;
        if (user) {
          const isUserInTop30 = top30?.some(e => e.user_id === user.id);
          if (!isUserInTop30) {
            const { data: userData } = await supabase
              .from('league_leaderboards')
              .select('*')
              .eq('league_id', leagueId)
              .eq('user_id', user.id)
              .maybeSingle();
            userEntry = userData;
          }
        }

        setLeaderboards(prev => ({
          ...prev,
          [leagueId]: top30 || [],
        }));

        if (userEntry) {
          setUserPositions(prev => ({
            ...prev,
            [leagueId]: userEntry,
          }));
        }
      } else {
        const { data, error } = await supabase
          .from('league_leaderboards')
          .select('*')
          .eq('league_id', leagueId)
          .order('rank', { ascending: true });

        if (error) throw error;

        setLeaderboards(prev => ({
          ...prev,
          [leagueId]: data || [],
        }));
      }
    } catch (error) {
      console.error('Error loading leaderboard:', error);
    }
  }

  function getNonGlobalLeagueCount(): number {
    return leagues.filter(m => m.league && !m.league.is_global && !m.league.archived).length;
  }

  async function createLeague() {
    if (!newLeagueName.trim()) {
      Alert.alert('Error', 'Please enter a league name');
      return;
    }

    const duration = parseInt(durationMonths);
    if (isNaN(duration) || duration < 1 || duration > 12) {
      Alert.alert('Error', 'Duration must be between 1 and 12 months');
      return;
    }

    const nonGlobalCount = getNonGlobalLeagueCount();
    if (nonGlobalCount >= MAX_NON_GLOBAL_LEAGUES) {
      Alert.alert(
        'League Limit Reached',
        `You can only join up to ${MAX_NON_GLOBAL_LEAGUES} leagues (not including Global). Leave a league to create a new one.`
      );
      return;
    }

    try {
      setCreatingLeague(true);
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        Alert.alert('Error', 'You must be logged in to create a league');
        return;
      }

      const inviteCode = Math.random().toString(36).substring(2, 8).toUpperCase();

      const { data: league, error: leagueError } = await supabase
        .from('leagues')
        .insert({
          name: newLeagueName.trim(),
          description: newLeagueDesc.trim(),
          created_by: user.id,
          entry_code: inviteCode,
          is_private: true,
          duration_months: duration,
        })
        .select()
        .single();

      if (leagueError) {
        throw leagueError;
      }

      const { error: memberError } = await supabase.from('league_members').insert({
        league_id: league.id,
        user_id: user.id,
      });

      if (memberError) {
        throw memberError;
      }

      setShowCreateModal(false);
      setNewLeagueName('');
      setNewLeagueDesc('');
      setDurationMonths('1');

      setCreatedLeagueName(league.name);
      setCreatedLeaguePin(inviteCode);
      setCopiedPin(false);
      setShowSuccessModal(true);

      loadLeagues();
    } catch (error: any) {
      Alert.alert('Error', error.message || 'Failed to create league. Please try again.');
    } finally {
      setCreatingLeague(false);
    }
  }

  async function joinLeague() {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const nonGlobalCount = getNonGlobalLeagueCount();
      if (nonGlobalCount >= MAX_NON_GLOBAL_LEAGUES) {
        Alert.alert(
          'League Limit Reached',
          `You can only join up to ${MAX_NON_GLOBAL_LEAGUES} leagues (not including Global). Leave a league to join a new one.`
        );
        return;
      }

      const { data: league, error: leagueError } = await supabase
        .from('leagues')
        .select('id, name')
        .eq('entry_code', joinCode.toUpperCase())
        .maybeSingle();

      if (leagueError) throw leagueError;
      if (!league) {
        Alert.alert('Invalid Code', 'No league found with that invite code. Please check and try again.');
        return;
      }

      const { error: memberError } = await supabase
        .from('league_members')
        .insert({
          league_id: league.id,
          user_id: user.id,
        });

      if (memberError) {
        if (memberError.code === '23505') {
          Alert.alert('Already Member', 'You are already a member of this league.');
        } else {
          throw memberError;
        }
        return;
      }

      setShowJoinModal(false);
      setJoinCode('');
      Alert.alert('Success', `You have joined "${league.name}"!`);
      loadLeagues();
    } catch (error) {
      console.error('Error joining league:', error);
      Alert.alert('Error', 'Failed to join league. Please try again.');
    }
  }

  async function handleRefresh() {
    setRefreshing(true);
    await loadLeagues();
    setRefreshing(false);
  }

  async function copyInviteCode(code: string) {
    try {
      await Clipboard.setStringAsync(code);
      Alert.alert('Copied!', `Invite code "${code}" copied to clipboard.`);
    } catch (error) {
      Alert.alert('Copy Failed', `Invite code: ${code}`);
    }
  }

  async function copyCreatedPin() {
    try {
      await Clipboard.setStringAsync(createdLeaguePin);
      setCopiedPin(true);
      setTimeout(() => setCopiedPin(false), 3000);
    } catch (error) {
      Alert.alert('Copy Failed', `PIN: ${createdLeaguePin}`);
    }
  }

  function getLeagueEndDate(createdAt: string, durationMonths: number): string {
    const created = new Date(createdAt);
    const endDate = new Date(created);
    endDate.setMonth(endDate.getMonth() + durationMonths);

    const now = new Date();
    const timeRemaining = endDate.getTime() - now.getTime();
    const daysRemaining = Math.ceil(timeRemaining / (1000 * 60 * 60 * 24));

    if (daysRemaining < 0) {
      return 'Ended';
    } else if (daysRemaining === 0) {
      return 'Ends today';
    } else if (daysRemaining === 1) {
      return '1 day left';
    } else if (daysRemaining < 30) {
      return `${daysRemaining} days left`;
    } else {
      const monthsRemaining = Math.floor(daysRemaining / 30);
      return monthsRemaining === 1 ? '1 month left' : `${monthsRemaining} months left`;
    }
  }

  function toggleLeagueExpanded(leagueId: string) {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setExpandedLeagueId(prev => prev === leagueId ? null : leagueId);
  }

  function getUserStats(leagueId: string): LeaderboardEntry | null {
    const leaderboard = leaderboards[leagueId] || [];
    const entry = leaderboard.find(e => e.user_id === currentUserId);
    if (entry) return entry;
    return userPositions[leagueId] || null;
  }

  async function pasteFromClipboard() {
    try {
      const text = await Clipboard.getStringAsync();
      if (text) {
        setJoinCode(text.toUpperCase().slice(0, 6));
      }
    } catch (error) {
      console.error('Error pasting from clipboard:', error);
    }
  }

  const activeLeagues = leagues.filter(m => m.league && !m.league.archived);
  const archivedLeagues = leagues.filter(m => m.league && m.league.archived);
  const displayLeagues = showArchived ? archivedLeagues : activeLeagues;

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <ShieldLogo size={38} />
          <Text style={styles.headerTitle}>My Leagues</Text>
        </View>
        <View style={styles.headerRight}>
          <View style={styles.leagueCounter}>
            <Text style={styles.leagueCounterText}>
              {getNonGlobalLeagueCount()}/{MAX_NON_GLOBAL_LEAGUES}
            </Text>
          </View>
          <View style={styles.headerButtons}>
            <TouchableOpacity
              style={styles.headerButton}
              onPress={() => setShowJoinModal(true)}
            >
              <Text style={styles.headerButtonText}>Join</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.headerButton}
              onPress={() => setShowCreateModal(true)}
            >
              <Plus size={20} color={colors.primary} />
            </TouchableOpacity>
          </View>
        </View>
      </View>

      <View style={styles.tabContainer}>
        <TouchableOpacity
          style={[styles.tab, !showArchived && styles.activeTab]}
          onPress={() => setShowArchived(false)}
        >
          <Text style={[styles.tabText, !showArchived && styles.activeTabText]}>
            Active ({activeLeagues.length})
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tab, showArchived && styles.activeTab]}
          onPress={() => setShowArchived(true)}
        >
          <Text style={[styles.tabText, showArchived && styles.activeTabText]}>
            Archived ({archivedLeagues.length})
          </Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.content}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} />
        }
      >
        {loading ? (
          <View style={styles.emptyState}>
            <Text style={styles.emptyText}>Loading leagues...</Text>
          </View>
        ) : displayLeagues.length === 0 ? (
          <View style={styles.emptyState}>
            <Trophy size={64} color={colors.primary} />
            <Text style={styles.emptyTitle}>
              {showArchived ? 'No Archived Leagues' : 'No Active Leagues'}
            </Text>
            <Text style={styles.emptyText}>
              {showArchived
                ? 'Leagues that have ended will appear here'
                : 'Create your own league or join one with an invite code'}
            </Text>
          </View>
        ) : (
          displayLeagues.map((membership) => {
            const league = membership.league;
            const leaderboard = leaderboards[league.id] || [];
            const isExpanded = expandedLeagueId === league.id;
            const userStats = getUserStats(league.id);
            const userOutsideTop = userPositions[league.id];

            return (
              <View key={league.id} style={[styles.leagueCard, league.is_global && styles.globalLeagueCard, league.archived && styles.archivedLeagueCard]}>
                <TouchableOpacity
                  style={styles.leagueHeader}
                  onPress={() => toggleLeagueExpanded(league.id)}
                  activeOpacity={0.7}
                >
                  <View style={styles.leagueTitleRow}>
                    <View style={styles.leagueTitleLeft}>
                      {league.is_global && <Globe size={18} color={colors.primary} style={{ marginRight: 6 }} />}
                      <Text style={styles.leagueName}>{league.name}</Text>
                      {league.is_global && (
                        <View style={styles.globalBadge}>
                          <Text style={styles.globalBadgeText}>GLOBAL</Text>
                        </View>
                      )}
                      {league.archived && (
                        <View style={styles.archivedBadge}>
                          <Text style={styles.archivedBadgeText}>ARCHIVED</Text>
                        </View>
                      )}
                    </View>
                    <View style={styles.headerRightSection}>
                      <TouchableOpacity
                        style={styles.chatButton}
                        onPress={(e) => {
                          e.stopPropagation();
                          setActiveChatLeague({
                            id: league.id,
                            name: league.name,
                            isGlobal: league.is_global
                          });
                        }}
                      >
                        <MessageCircle size={18} color={colors.primary} />
                        {(membership.unread_message_count || 0) > 0 && (
                          <View style={styles.unreadBadge}>
                            <Text style={styles.unreadBadgeText}>
                              {membership.unread_message_count! > 99 ? '99+' : membership.unread_message_count}
                            </Text>
                          </View>
                        )}
                      </TouchableOpacity>
                      <View style={styles.memberBadge}>
                        <Users size={14} color={colors.primary} />
                        <Text style={styles.memberCount}>
                          {leaderboard.length}{league.is_global && userOutsideTop ? '+' : ''}
                        </Text>
                      </View>
                      {isExpanded ? (
                        <ChevronUp size={20} color={colors.primary} />
                      ) : (
                        <ChevronDown size={20} color={colors.primary} />
                      )}
                    </View>
                  </View>

                  {!isExpanded && userStats && (
                    <View style={styles.collapsedStats}>
                      <View style={styles.collapsedStatItem}>
                        <Text style={styles.collapsedStatLabel}>Your Position</Text>
                        <Text style={styles.collapsedStatValue}>#{userStats.rank}</Text>
                      </View>
                      <View style={styles.collapsedStatItem}>
                        <Text style={styles.collapsedStatLabel}>Profit/Loss</Text>
                        <Text style={[styles.collapsedStatValue, userStats.profit_loss >= 0 ? styles.profit : styles.loss]}>
                          {userStats.profit_loss >= 0 ? '+' : ''}{userStats.profit_loss.toFixed(0)}
                        </Text>
                      </View>
                      <View style={styles.collapsedStatItem}>
                        <Text style={styles.collapsedStatLabel}>Win Rate</Text>
                        <Text style={styles.collapsedStatValue}>{userStats.win_rate.toFixed(0)}%</Text>
                      </View>
                    </View>
                  )}

                  {!isExpanded && !userStats && (
                    <Text style={styles.tapToExpand}>Tap to view standings</Text>
                  )}
                </TouchableOpacity>

                {isExpanded && (
                  <View style={styles.expandedContent}>
                    {league.description && (
                      <Text style={styles.leagueDescription}>
                        {league.description}
                      </Text>
                    )}

                    {!league.is_global && (
                      <View style={styles.leagueRulesContainer}>
                        <View style={styles.leagueDuration}>
                          <Text style={styles.leagueDurationText}>
                            {getLeagueEndDate(league.created_at, league.duration_months)}
                          </Text>
                        </View>
                      </View>
                    )}

                    {userStats && (
                      <View style={styles.yourStatsSection}>
                        <Text style={styles.yourStatsTitle}>Your Stats</Text>
                        <View style={styles.statsGrid}>
                          <View style={styles.statBox}>
                            <Text style={styles.statBoxValue}>#{userStats.rank}</Text>
                            <Text style={styles.statBoxLabel}>Position</Text>
                          </View>
                          <View style={styles.statBox}>
                            <Text style={styles.statBoxValue}>{userStats.total_bets}</Text>
                            <Text style={styles.statBoxLabel}>Bets</Text>
                          </View>
                          <View style={styles.statBox}>
                            <Text style={styles.statBoxValue}>{userStats.winning_bets}</Text>
                            <Text style={styles.statBoxLabel}>Wins</Text>
                          </View>
                          <View style={styles.statBox}>
                            <Text style={[styles.statBoxValue, userStats.profit_loss >= 0 ? styles.profit : styles.loss]}>
                              {userStats.profit_loss >= 0 ? '+' : ''}{userStats.profit_loss.toFixed(0)}
                            </Text>
                            <Text style={styles.statBoxLabel}>P/L</Text>
                          </View>
                        </View>
                      </View>
                    )}

                    <View style={styles.leaderboardSection}>
                      <Text style={styles.leaderboardTitle}>
                        {league.is_global ? 'Top 30' : 'League Standings'}
                      </Text>

                      <View style={styles.tableHeader}>
                        <Text style={[styles.tableHeaderCell, styles.rankCol]}>#</Text>
                        <Text style={[styles.tableHeaderCell, styles.playerCol]}>Player</Text>
                        <Text style={[styles.tableHeaderCell, styles.betsCol]}>Bets</Text>
                        <Text style={[styles.tableHeaderCell, styles.winCol]}>Win%</Text>
                        <Text style={[styles.tableHeaderCell, styles.plCol]}>P/L</Text>
                      </View>

                      {leaderboard.length === 0 ? (
                        <Text style={styles.noDataText}>No bets placed yet</Text>
                      ) : (
                        <>
                          {leaderboard.map((entry, index) => {
                            const isCurrentUser = entry.user_id === currentUserId;
                            return (
                              <View
                                key={entry.user_id}
                                style={[
                                  styles.tableRow,
                                  isCurrentUser && styles.currentUserRow,
                                  index < 3 && styles.topThreeRow,
                                ]}
                              >
                                <Text style={[styles.tableCell, styles.rankCol, index < 3 && styles.topRankText]}>
                                  {index === 0 ? '1st' : index === 1 ? '2nd' : index === 2 ? '3rd' : entry.rank}
                                </Text>
                                <Text style={[styles.tableCell, styles.playerCol, isCurrentUser && styles.currentUserText]} numberOfLines={1}>
                                  {isCurrentUser ? 'You' : `Player ${entry.user_id.slice(0, 6)}`}
                                </Text>
                                <Text style={[styles.tableCell, styles.betsCol]}>{entry.total_bets}</Text>
                                <Text style={[styles.tableCell, styles.winCol]}>{entry.win_rate.toFixed(0)}%</Text>
                                <Text style={[styles.tableCell, styles.plCol, entry.profit_loss >= 0 ? styles.profit : styles.loss]}>
                                  {entry.profit_loss >= 0 ? '+' : ''}{entry.profit_loss.toFixed(0)}
                                </Text>
                              </View>
                            );
                          })}

                          {league.is_global && userOutsideTop && (
                            <>
                              <View style={styles.separatorRow}>
                                <Text style={styles.separatorText}>...</Text>
                              </View>
                              <View style={[styles.tableRow, styles.currentUserRow]}>
                                <Text style={[styles.tableCell, styles.rankCol]}>{userOutsideTop.rank}</Text>
                                <Text style={[styles.tableCell, styles.playerCol, styles.currentUserText]}>You</Text>
                                <Text style={[styles.tableCell, styles.betsCol]}>{userOutsideTop.total_bets}</Text>
                                <Text style={[styles.tableCell, styles.winCol]}>{userOutsideTop.win_rate.toFixed(0)}%</Text>
                                <Text style={[styles.tableCell, styles.plCol, userOutsideTop.profit_loss >= 0 ? styles.profit : styles.loss]}>
                                  {userOutsideTop.profit_loss >= 0 ? '+' : ''}{userOutsideTop.profit_loss.toFixed(0)}
                                </Text>
                              </View>
                            </>
                          )}
                        </>
                      )}
                    </View>

                    {league.entry_code && !league.is_global && (
                      <View style={styles.inviteSection}>
                        <Text style={styles.inviteSectionLabel}>Share this PIN to invite friends:</Text>
                        <TouchableOpacity
                          style={styles.inviteCodeContainer}
                          onPress={() => copyInviteCode(league.entry_code!)}
                          activeOpacity={0.7}
                        >
                          <Text style={styles.inviteCodeLarge}>{league.entry_code}</Text>
                          <View style={styles.copyButton}>
                            <Copy size={16} color={colors.black} />
                            <Text style={styles.copyButtonText}>Copy</Text>
                          </View>
                        </TouchableOpacity>
                      </View>
                    )}
                  </View>
                )}
              </View>
            );
          })
        )}
      </ScrollView>

      <Modal visible={showCreateModal} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Create League</Text>
              <TouchableOpacity onPress={() => setShowCreateModal(false)}>
                <X size={24} color={colors.primary} />
              </TouchableOpacity>
            </View>
            <ScrollView contentContainerStyle={styles.modalBody}>
              <Text style={styles.inputLabel}>League Name *</Text>
              <TextInput
                style={styles.input}
                value={newLeagueName}
                onChangeText={setNewLeagueName}
                placeholder="Enter league name"
                placeholderTextColor="#C7C7CC"
              />
              <Text style={styles.inputLabel}>Description</Text>
              <TextInput
                style={[styles.input, styles.textArea]}
                value={newLeagueDesc}
                onChangeText={setNewLeagueDesc}
                placeholder="Optional description"
                placeholderTextColor="#C7C7CC"
                multiline
                numberOfLines={3}
              />

              <Text style={styles.inputLabel}>Duration *</Text>
              <TextInput
                style={styles.input}
                value={durationMonths}
                onChangeText={setDurationMonths}
                placeholder="1-12 months"
                placeholderTextColor="#C7C7CC"
                keyboardType="number-pad"
                maxLength={2}
              />
              <Text style={styles.helperText}>
                League duration in months (1-12, default: 1)
              </Text>

              <TouchableOpacity
                style={[styles.modalButton, creatingLeague && styles.modalButtonDisabled]}
                onPress={createLeague}
                disabled={!newLeagueName || creatingLeague}
              >
                <Text style={styles.modalButtonText}>
                  {creatingLeague ? 'Creating...' : 'Create League'}
                </Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>

      <Modal visible={showJoinModal} animationType="slide" transparent>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalOverlay}
        >
          <View style={styles.joinModalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Join League</Text>
              <TouchableOpacity onPress={() => setShowJoinModal(false)}>
                <X size={24} color={colors.primary} />
              </TouchableOpacity>
            </View>
            <View style={styles.modalBody}>
              <Text style={styles.inputLabel}>Invite Code *</Text>
              <View style={styles.inputWithPaste}>
                <TextInput
                  style={styles.inputFlex}
                  value={joinCode}
                  onChangeText={(text) => setJoinCode(text.toUpperCase())}
                  placeholder="Enter 6-character code"
                  placeholderTextColor="#C7C7CC"
                  autoCapitalize="characters"
                  maxLength={6}
                  autoCorrect={false}
                />
                <TouchableOpacity
                  style={styles.pasteButton}
                  onPress={pasteFromClipboard}
                  activeOpacity={0.7}
                >
                  <ClipboardIcon size={18} color={colors.primary} />
                  <Text style={styles.pasteButtonText}>Paste</Text>
                </TouchableOpacity>
              </View>
              <TouchableOpacity
                style={[styles.modalButton, joinCode.length !== 6 && styles.modalButtonDisabled]}
                onPress={joinLeague}
                disabled={joinCode.length !== 6}
              >
                <Text style={styles.modalButtonText}>Join League</Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      <Modal visible={showSuccessModal} animationType="fade" transparent>
        <View style={styles.successModalOverlay}>
          <View style={styles.successModalContent}>
            <View style={styles.successIconContainer}>
              <Check size={48} color={colors.success} />
            </View>
            <Text style={styles.successTitle}>League Created!</Text>
            <Text style={styles.successSubtitle}>"{createdLeagueName}"</Text>

            <View style={styles.pinSection}>
              <Text style={styles.pinLabel}>Your League PIN</Text>
              <View style={styles.pinDisplayBox}>
                <Text style={styles.pinDisplayText}>{createdLeaguePin}</Text>
              </View>
              <Text style={styles.pinHelperText}>
                Share this PIN with friends to invite them to your league
              </Text>
            </View>

            <TouchableOpacity
              style={[styles.copyPinButton, copiedPin && styles.copyPinButtonCopied]}
              onPress={copyCreatedPin}
              activeOpacity={0.8}
            >
              {copiedPin ? (
                <>
                  <Check size={20} color={colors.black} />
                  <Text style={styles.copyPinButtonText}>Copied!</Text>
                </>
              ) : (
                <>
                  <Copy size={20} color={colors.black} />
                  <Text style={styles.copyPinButtonText}>Copy PIN</Text>
                </>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.doneButton}
              onPress={() => setShowSuccessModal(false)}
            >
              <Text style={styles.doneButtonText}>Done</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {activeChatLeague && (
        <Modal
          visible={true}
          animationType="slide"
          presentationStyle="pageSheet"
          onRequestClose={() => setActiveChatLeague(null)}
        >
          <GlobalLeagueChat
            leagueId={activeChatLeague.id}
            leagueName={activeChatLeague.name}
            isPrivate={!activeChatLeague.isGlobal}
            standalone={false}
            onClose={() => setActiveChatLeague(null)}
          />
        </Modal>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.black,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 60,
    paddingBottom: 16,
    backgroundColor: colors.black,
    borderBottomWidth: 1,
    borderBottomColor: colors.border.gold,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: colors.primary,
    letterSpacing: 0.5,
  },
  headerButtons: {
    flexDirection: 'row',
    gap: 8,
  },
  headerButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    backgroundColor: colors.darkCard,
    borderRadius: 8,
  },
  headerButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.primary,
  },
  tabContainer: {
    flexDirection: 'row',
    backgroundColor: colors.black,
    borderBottomWidth: 1,
    borderBottomColor: colors.border.dark,
  },
  tab: {
    flex: 1,
    paddingVertical: 12,
    alignItems: 'center',
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  activeTab: {
    borderBottomColor: colors.primary,
  },
  tabText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.primary,
  },
  activeTabText: {
    color: colors.primary,
  },
  content: {
    flex: 1,
    padding: 16,
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 80,
    gap: 12,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: colors.primary,
  },
  emptyText: {
    fontSize: 14,
    color: colors.primary,
    textAlign: 'center',
    paddingHorizontal: 32,
  },
  leagueCard: {
    backgroundColor: colors.darkCard,
    borderRadius: 12,
    marginBottom: 16,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.border.dark,
  },
  globalLeagueCard: {
    borderColor: colors.primary,
    borderWidth: 2,
  },
  archivedLeagueCard: {
    opacity: 0.7,
    borderColor: colors.gray[500],
  },
  leagueHeader: {
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: colors.border.dark,
  },
  leagueTitleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  leagueTitleLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    flex: 1,
    flexWrap: 'wrap',
  },
  leagueName: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.primary,
  },
  globalBadge: {
    backgroundColor: colors.primary,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 4,
    marginLeft: 4,
  },
  globalBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.black,
    letterSpacing: 0.5,
  },
  archivedBadge: {
    backgroundColor: colors.gray[500],
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 4,
  },
  archivedBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.black,
    letterSpacing: 0.5,
  },
  memberBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    backgroundColor: colors.black,
    borderRadius: 12,
  },
  memberCount: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.primary,
  },
  leagueDescription: {
    fontSize: 14,
    color: colors.primary,
    marginBottom: 12,
  },
  leagueRulesContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 12,
  },
  leagueDuration: {
    backgroundColor: 'rgba(212, 175, 55, 0.2)',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
  },
  leagueDurationText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.primary,
  },
  inviteSection: {
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: colors.border.dark,
  },
  inviteSectionLabel: {
    fontSize: 13,
    color: colors.primary,
    marginBottom: 8,
  },
  inviteCodeContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: 'rgba(212, 175, 55, 0.15)',
    borderWidth: 2,
    borderColor: colors.primary,
    borderRadius: 10,
    padding: 12,
  },
  inviteCodeLarge: {
    fontSize: 22,
    fontWeight: '800',
    color: colors.primary,
    letterSpacing: 3,
  },
  copyButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.primary,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
  },
  copyButtonText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.black,
  },
  leaderboardSection: {
    padding: 16,
  },
  leaderboardTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.primary,
    marginBottom: 12,
  },
  noDataText: {
    fontSize: 14,
    color: colors.primary,
    textAlign: 'center',
    paddingVertical: 20,
  },
  leaderboardRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderRadius: 8,
    marginBottom: 4,
  },
  currentUserRow: {
    backgroundColor: 'rgba(212, 175, 55, 0.15)',
  },
  leaderboardLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  rank: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.primary,
    width: 32,
  },
  topRank: {
    color: colors.primary,
  },
  playerName: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.primary,
  },
  currentUserText: {
    color: colors.primary,
    fontWeight: '700',
  },
  leaderboardRight: {
    alignItems: 'flex-end',
  },
  profitLoss: {
    fontSize: 15,
    fontWeight: '700',
    marginBottom: 2,
  },
  profit: {
    color: colors.success,
  },
  loss: {
    color: colors.error,
  },
  winRate: {
    fontSize: 12,
    color: colors.primary,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: colors.darkCard,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '80%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: colors.border.dark,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.primary,
  },
  modalBody: {
    padding: 16,
  },
  inputLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.primary,
    marginBottom: 8,
    marginTop: 8,
  },
  input: {
    borderWidth: 1,
    borderColor: colors.border.dark,
    borderRadius: 8,
    padding: 12,
    fontSize: 15,
    color: colors.primary,
    backgroundColor: colors.black,
  },
  textArea: {
    height: 80,
    textAlignVertical: 'top',
  },
  helperText: {
    fontSize: 12,
    color: colors.primary,
    marginTop: 4,
  },
  modalButton: {
    backgroundColor: colors.primary,
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 24,
  },
  modalButtonDisabled: {
    backgroundColor: colors.gray[500],
  },
  modalButtonText: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.black,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  leagueCounter: {
    backgroundColor: 'rgba(212, 175, 55, 0.2)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.primary,
  },
  leagueCounterText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.primary,
  },
  successModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.85)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  successModalContent: {
    backgroundColor: colors.darkCard,
    borderRadius: 20,
    padding: 24,
    width: '100%',
    maxWidth: 340,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: colors.primary,
  },
  successIconContainer: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: 'rgba(34, 197, 94, 0.15)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  successTitle: {
    fontSize: 24,
    fontWeight: '800',
    color: colors.primary,
    marginBottom: 4,
  },
  successSubtitle: {
    fontSize: 16,
    color: colors.primary,
    opacity: 0.8,
    marginBottom: 24,
  },
  pinSection: {
    width: '100%',
    alignItems: 'center',
    marginBottom: 20,
  },
  pinLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.primary,
    marginBottom: 12,
  },
  pinDisplayBox: {
    backgroundColor: 'rgba(212, 175, 55, 0.2)',
    borderWidth: 3,
    borderColor: colors.primary,
    borderRadius: 12,
    paddingHorizontal: 32,
    paddingVertical: 16,
    marginBottom: 12,
  },
  pinDisplayText: {
    fontSize: 32,
    fontWeight: '900',
    color: colors.primary,
    letterSpacing: 6,
  },
  pinHelperText: {
    fontSize: 13,
    color: colors.primary,
    opacity: 0.7,
    textAlign: 'center',
    paddingHorizontal: 16,
  },
  copyPinButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: colors.primary,
    width: '100%',
    paddingVertical: 14,
    borderRadius: 12,
    marginBottom: 12,
  },
  copyPinButtonCopied: {
    backgroundColor: colors.success,
  },
  copyPinButtonText: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.black,
  },
  doneButton: {
    width: '100%',
    paddingVertical: 14,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: colors.primary,
    alignItems: 'center',
  },
  doneButtonText: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.primary,
  },
  headerRightSection: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  collapsedStats: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    backgroundColor: 'rgba(212, 175, 55, 0.1)',
    borderRadius: 8,
    padding: 12,
    marginTop: 4,
  },
  collapsedStatItem: {
    alignItems: 'center',
    flex: 1,
  },
  collapsedStatLabel: {
    fontSize: 11,
    color: colors.gray[500],
    marginBottom: 4,
  },
  collapsedStatValue: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.primary,
  },
  tapToExpand: {
    fontSize: 13,
    color: colors.gray[500],
    marginTop: 8,
    textAlign: 'center',
  },
  expandedContent: {
    padding: 16,
    paddingTop: 0,
  },
  yourStatsSection: {
    backgroundColor: 'rgba(212, 175, 55, 0.15)',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
  },
  yourStatsTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.primary,
    marginBottom: 12,
  },
  statsGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  statBox: {
    alignItems: 'center',
    flex: 1,
  },
  statBoxValue: {
    fontSize: 20,
    fontWeight: '800',
    color: colors.primary,
    marginBottom: 4,
  },
  statBoxLabel: {
    fontSize: 11,
    color: colors.gray[400],
    textTransform: 'uppercase',
  },
  tableHeader: {
    flexDirection: 'row',
    paddingVertical: 8,
    paddingHorizontal: 8,
    backgroundColor: 'rgba(212, 175, 55, 0.1)',
    borderRadius: 6,
    marginBottom: 4,
  },
  tableHeaderCell: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.gray[400],
    textTransform: 'uppercase',
  },
  tableRow: {
    flexDirection: 'row',
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderBottomWidth: 1,
    borderBottomColor: colors.border.dark,
    alignItems: 'center',
  },
  tableCell: {
    fontSize: 13,
    color: colors.primary,
  },
  rankCol: {
    width: 40,
  },
  playerCol: {
    flex: 1,
    paddingRight: 8,
  },
  betsCol: {
    width: 40,
    textAlign: 'center',
  },
  winCol: {
    width: 45,
    textAlign: 'center',
  },
  plCol: {
    width: 50,
    textAlign: 'right',
    fontWeight: '700',
  },
  topThreeRow: {
    backgroundColor: 'rgba(212, 175, 55, 0.05)',
  },
  topRankText: {
    color: colors.primary,
    fontWeight: '800',
  },
  separatorRow: {
    paddingVertical: 8,
    alignItems: 'center',
  },
  separatorText: {
    fontSize: 14,
    color: colors.gray[500],
  },
  joinModalContent: {
    backgroundColor: colors.darkCard,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    marginTop: 'auto',
  },
  inputWithPaste: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  inputFlex: {
    flex: 1,
    borderWidth: 1,
    borderColor: colors.border.dark,
    borderRadius: 8,
    padding: 12,
    fontSize: 18,
    fontWeight: '600',
    color: colors.primary,
    backgroundColor: colors.black,
    letterSpacing: 4,
    textAlign: 'center',
  },
  pasteButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(212, 175, 55, 0.2)',
    borderWidth: 1,
    borderColor: colors.primary,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  pasteButtonText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.primary,
  },
  chatButton: {
    position: 'relative',
    padding: 6,
    marginRight: 8,
  },
  unreadBadge: {
    position: 'absolute',
    top: -2,
    right: -2,
    backgroundColor: '#FF3B30',
    borderRadius: 10,
    minWidth: 18,
    height: 18,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
    borderWidth: 2,
    borderColor: colors.black,
  },
  unreadBadgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '700',
  },
});
