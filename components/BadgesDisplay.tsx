import { View, Text, StyleSheet, ScrollView, ActivityIndicator } from 'react-native';
import { useEffect, useState } from 'react';
import { Flame, Trophy, Target, Coins } from 'lucide-react-native';
import { supabase } from '@/lib/supabase';

interface Badge {
  id: string;
  name: string;
  description: string;
  badge_type: 'streak' | 'win' | 'odds' | 'tokens';
  criteria_value: number;
  icon: string;
  tier: 'bronze' | 'silver' | 'gold' | 'platinum';
}

interface UserBadge {
  badge_id: string;
  earned_at: string;
  achievement_value: number;
  month_earned: string | null;
  badge: Badge;
}

interface UserStats {
  current_streak: number;
  longest_streak: number;
  current_month_biggest_win: number;
  current_month_biggest_odds: number;
  current_month_tokens_won: number;
}

export default function BadgesDisplay() {
  const [userBadges, setUserBadges] = useState<UserBadge[]>([]);
  const [allBadges, setAllBadges] = useState<Badge[]>([]);
  const [userStats, setUserStats] = useState<UserStats | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchBadgesData();
  }, []);

  const fetchBadgesData = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const [badgesResult, userBadgesResult, statsResult] = await Promise.all([
        supabase.from('badges').select('*').order('badge_type', { ascending: true }).order('criteria_value', { ascending: true }),
        supabase.from('user_badges').select('*, badge:badges(*)').eq('user_id', user.id),
        supabase.from('user_stats').select('*').eq('user_id', user.id).maybeSingle()
      ]);

      if (badgesResult.data) setAllBadges(badgesResult.data);
      if (userBadgesResult.data) setUserBadges(userBadgesResult.data);
      if (statsResult.data) setUserStats(statsResult.data);
    } catch (error) {
      console.error('Error fetching badges:', error);
    } finally {
      setLoading(false);
    }
  };

  const getIconComponent = (iconName: string, earned: boolean, tier: string) => {
    const color = earned ? getTierColor(tier) : '#666';
    const size = 32;

    switch (iconName) {
      case 'flame':
        return <Flame color={color} size={size} fill={earned ? color : 'none'} />;
      case 'trophy':
        return <Trophy color={color} size={size} fill={earned ? color : 'none'} />;
      case 'target':
        return <Target color={color} size={size} fill={earned ? color : 'none'} />;
      case 'coins':
        return <Coins color={color} size={size} fill={earned ? color : 'none'} />;
      default:
        return <Trophy color={color} size={size} />;
    }
  };

  const getTierColor = (tier: string) => {
    switch (tier) {
      case 'bronze':
        return '#CD7F32';
      case 'silver':
        return '#C0C0C0';
      case 'gold':
        return '#FFD700';
      case 'platinum':
        return '#E5E4E2';
      default:
        return '#888';
    }
  };

  const hasBadge = (badgeId: string) => {
    return userBadges.some(ub => ub.badge_id === badgeId);
  };

  const getBadgeProgress = (badge: Badge): string => {
    if (!userStats) return '';

    switch (badge.badge_type) {
      case 'streak':
        return `${userStats.longest_streak}/${badge.criteria_value} days`;
      case 'win':
        return `${userStats.current_month_biggest_win}/${badge.criteria_value} tokens`;
      case 'odds':
        return `${userStats.current_month_biggest_odds.toFixed(1)}/${badge.criteria_value}x`;
      case 'tokens':
        return `${userStats.current_month_tokens_won}/${badge.criteria_value} tokens`;
      default:
        return '';
    }
  };

  const groupBadgesByType = () => {
    const grouped: Record<string, Badge[]> = {
      streak: [],
      win: [],
      odds: [],
      tokens: []
    };

    allBadges.forEach(badge => {
      grouped[badge.badge_type].push(badge);
    });

    return grouped;
  };

  const getTypeTitle = (type: string) => {
    switch (type) {
      case 'streak':
        return 'Login Streak';
      case 'win':
        return 'Biggest Win (Monthly)';
      case 'odds':
        return 'Highest Odds (Monthly)';
      case 'tokens':
        return 'Total Tokens Won (Monthly)';
      default:
        return type;
    }
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#2196F3" />
      </View>
    );
  }

  const groupedBadges = groupBadgesByType();

  return (
    <ScrollView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Badges & Trophies</Text>
        <Text style={styles.subtitle}>
          {userBadges.length} of {allBadges.length} earned
        </Text>
      </View>

      {Object.entries(groupedBadges).map(([type, badges]) => (
        <View key={type} style={styles.section}>
          <Text style={styles.sectionTitle}>{getTypeTitle(type)}</Text>
          <View style={styles.badgesGrid}>
            {badges.map(badge => {
              const earned = hasBadge(badge.id);
              return (
                <View key={badge.id} style={[styles.badgeCard, earned && styles.badgeCardEarned]}>
                  <View style={styles.badgeIcon}>
                    {getIconComponent(badge.icon, earned, badge.tier)}
                  </View>
                  <Text style={[styles.badgeName, !earned && styles.badgeNameLocked]}>
                    {badge.name}
                  </Text>
                  <Text style={styles.badgeDescription}>{badge.description}</Text>
                  {!earned && (
                    <Text style={styles.badgeProgress}>{getBadgeProgress(badge)}</Text>
                  )}
                  {earned && (
                    <View style={[styles.earnedBadge, { backgroundColor: getTierColor(badge.tier) }]}>
                      <Text style={styles.earnedText}>Earned</Text>
                    </View>
                  )}
                </View>
              );
            })}
          </View>
        </View>
      ))}

      {userStats && (
        <View style={styles.statsSection}>
          <Text style={styles.sectionTitle}>Your Current Stats</Text>
          <View style={styles.statsGrid}>
            <View style={styles.statCard}>
              <Text style={styles.statValue}>{userStats.current_streak}</Text>
              <Text style={styles.statLabel}>Current Streak</Text>
            </View>
            <View style={styles.statCard}>
              <Text style={styles.statValue}>{userStats.longest_streak}</Text>
              <Text style={styles.statLabel}>Longest Streak</Text>
            </View>
            <View style={styles.statCard}>
              <Text style={styles.statValue}>{userStats.current_month_biggest_win}</Text>
              <Text style={styles.statLabel}>Biggest Win</Text>
            </View>
            <View style={styles.statCard}>
              <Text style={styles.statValue}>{userStats.current_month_biggest_odds.toFixed(1)}x</Text>
              <Text style={styles.statLabel}>Highest Odds</Text>
            </View>
          </View>
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  header: {
    padding: 20,
    backgroundColor: '#2196F3',
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#fff',
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 16,
    color: '#E3F2FD',
  },
  section: {
    padding: 20,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 16,
  },
  badgesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  badgeCard: {
    width: '48%',
    backgroundColor: '#f5f5f5',
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#e0e0e0',
  },
  badgeCardEarned: {
    backgroundColor: '#fff',
    borderColor: '#2196F3',
  },
  badgeIcon: {
    marginBottom: 8,
  },
  badgeName: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#333',
    textAlign: 'center',
    marginBottom: 4,
  },
  badgeNameLocked: {
    color: '#999',
  },
  badgeDescription: {
    fontSize: 12,
    color: '#666',
    textAlign: 'center',
    marginBottom: 8,
  },
  badgeProgress: {
    fontSize: 11,
    color: '#2196F3',
    fontWeight: '600',
  },
  earnedBadge: {
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
    marginTop: 8,
  },
  earnedText: {
    color: '#fff',
    fontSize: 11,
    fontWeight: 'bold',
  },
  statsSection: {
    padding: 20,
    backgroundColor: '#f9f9f9',
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  statCard: {
    width: '48%',
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
  statValue: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#2196F3',
    marginBottom: 4,
  },
  statLabel: {
    fontSize: 12,
    color: '#666',
    textAlign: 'center',
  },
});
