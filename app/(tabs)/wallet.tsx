import { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  Share,
  Alert,
} from 'react-native';
import { Wallet, Users, Play, Gift, TrendingUp, Clock } from 'lucide-react-native';
import { supabase } from '@/lib/supabase';
import { analytics } from '@/lib/analytics';
import ReferralCodeInput from '@/components/ReferralCodeInput';

interface WalletData {
  token_balance: number;
  total_earned: number;
  total_spent: number;
}

interface Transaction {
  id: string;
  transaction_type: string;
  amount: number;
  description: string;
  created_at: string;
}

interface ReferralData {
  referral_code: string;
  total_referrals: number;
}

interface DailyClaimStatus {
  can_claim: boolean;
  has_claimed_today: boolean;
  is_saturday: boolean;
  tokens_available: number;
  message: string;
}

export default function WalletScreen() {
  const [wallet, setWallet] = useState<WalletData | null>(null);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [referralData, setReferralData] = useState<ReferralData | null>(null);
  const [dailyClaimStatus, setDailyClaimStatus] = useState<DailyClaimStatus | null>(null);
  const [claimingDaily, setClaimingDaily] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [adCooldown, setAdCooldown] = useState(false);

  useEffect(() => {
    loadWalletData();
    checkDailyClaimStatus();
    analytics.trackScreenView('wallet');
  }, []);

  async function loadWalletData() {
    try {
      setLoading(true);

      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        setLoading(false);
        return;
      }

      const [walletResult, transactionsResult, referralResult] = await Promise.all([
        supabase.from('user_wallets').select('*').eq('user_id', user.id).maybeSingle(),
        supabase
          .from('token_transactions')
          .select('*')
          .eq('user_id', user.id)
          .order('created_at', { ascending: false })
          .limit(20),
        supabase.from('user_referral_codes').select('*').eq('user_id', user.id).maybeSingle(),
      ]);

      if (walletResult.error) throw walletResult.error;
      if (transactionsResult.error) throw transactionsResult.error;
      if (referralResult.error) throw referralResult.error;

      setWallet(walletResult.data);
      setTransactions(transactionsResult.data || []);
      setReferralData(referralResult.data);
    } catch (error) {
      console.error('Error loading wallet data:', error);
    } finally {
      setLoading(false);
    }
  }

  async function handleRefresh() {
    setRefreshing(true);
    await loadWalletData();
    await checkDailyClaimStatus();
    setRefreshing(false);
  }

  async function checkDailyClaimStatus() {
    try {
      const { data, error } = await supabase.rpc('check_daily_claim_status');
      if (error) throw error;
      setDailyClaimStatus(data);
    } catch (error: any) {
      if (error?.code !== '42883' && error?.code !== '42P01') {
        console.error('Error checking daily claim status:', error);
      }
      setDailyClaimStatus({
        can_claim: false,
        has_claimed_today: false,
        tokens_available: 10,
        is_saturday: false,
        message: 'Unable to check claim status',
      });
    }
  }

  async function handleClaimDailyTokens() {
    if (claimingDaily || !dailyClaimStatus?.can_claim) return;

    try {
      setClaimingDaily(true);
      const { data, error } = await supabase.rpc('claim_daily_tokens');

      if (error) throw error;

      if (data.success) {
        Alert.alert('Success!', data.message);
        analytics.trackEvent('daily_tokens_claimed', undefined, {
          tokens_awarded: data.tokens_awarded,
          is_saturday: data.is_saturday_bonus,
        });
        await loadWalletData();
        await checkDailyClaimStatus();
      } else {
        Alert.alert('Info', data.message);
      }
    } catch (error) {
      console.error('Error claiming daily tokens:', error);
      Alert.alert('Error', 'Failed to claim daily tokens. Please try again.');
    } finally {
      setClaimingDaily(false);
    }
  }

  async function handleInviteFriends() {
    if (!referralData) return;

    try {
      const message = `Join me on this awesome sports betting app! Use my referral code: ${referralData.referral_code} and we both get 10 tokens!`;

      await Share.share({
        message,
      });

      analytics.trackEvent('referral_share', undefined, {
        referral_code: referralData.referral_code,
      });
    } catch (error) {
      console.error('Error sharing:', error);
    }
  }

  async function handleWatchAd() {
    if (adCooldown) {
      Alert.alert('Please Wait', 'You can watch another ad in a few moments');
      return;
    }

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      setAdCooldown(true);

      setTimeout(async () => {
        const tokensEarned = 5;

        await supabase.from('ad_watches').insert({
          user_id: user.id,
          ad_type: 'standard',
          tokens_earned: tokensEarned,
        });

        await supabase.rpc('add_tokens', {
          user_id_param: user.id,
          amount_param: tokensEarned,
          transaction_type_param: 'ad_watch',
          description_param: 'Watched ad',
        });

        analytics.trackEvent('ad_watched', undefined, { tokens_earned: tokensEarned });

        Alert.alert('Tokens Earned!', `You earned ${tokensEarned} tokens!`);

        await loadWalletData();

        setTimeout(() => setAdCooldown(false), 30000);
      }, 3000);
    } catch (error) {
      console.error('Error watching ad:', error);
      setAdCooldown(false);
      Alert.alert('Error', 'Failed to process ad reward. Please try again.');
    }
  }

  function getTransactionIcon(type: string) {
    switch (type) {
      case 'referral_bonus':
        return <Users size={20} color="#34C759" />;
      case 'ad_watch':
        return <Play size={20} color="#007AFF" />;
      case 'bet_won':
        return <TrendingUp size={20} color="#34C759" />;
      case 'reward':
        return <Gift size={20} color="#FF9500" />;
      default:
        return <Wallet size={20} color="#8E8E93" />;
    }
  }

  function getTransactionLabel(type: string) {
    switch (type) {
      case 'referral_bonus':
        return 'Referral Bonus';
      case 'ad_watch':
        return 'Watched Ad';
      case 'bet_placed':
        return 'Bet Placed';
      case 'bet_won':
        return 'Bet Won';
      case 'reward':
        return 'Reward';
      case 'admin_credit':
        return 'Admin Credit';
      default:
        return 'Transaction';
    }
  }

  function formatDate(dateString: string) {
    const date = new Date(dateString);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);

    if (diffMins < 60) {
      return `${diffMins}m ago`;
    } else if (diffHours < 24) {
      return `${diffHours}h ago`;
    } else if (diffDays < 7) {
      return `${diffDays}d ago`;
    } else {
      return date.toLocaleDateString();
    }
  }

  return (
    <View style={styles.container}>
      <ReferralCodeInput
        showAsModal
        onSuccess={() => {
          handleRefresh();
        }}
      />

      <View style={styles.header}>
        <Wallet size={28} color="#007AFF" />
        <Text style={styles.headerTitle}>Wallet</Text>
      </View>

      <ScrollView
        style={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} />}
      >
        <View style={styles.balanceCard}>
          <Text style={styles.balanceLabel}>Token Balance</Text>
          <Text style={styles.balanceAmount}>{wallet?.token_balance || 0}</Text>
          <View style={styles.statsRow}>
            <View style={styles.statItem}>
              <Text style={styles.statValue}>{wallet?.total_earned || 0}</Text>
              <Text style={styles.statLabel}>Earned</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statItem}>
              <Text style={styles.statValue}>{wallet?.total_spent || 0}</Text>
              <Text style={styles.statLabel}>Spent</Text>
            </View>
          </View>
        </View>

        <View style={styles.actionsSection}>
          <Text style={styles.sectionTitle}>Earn Tokens</Text>

          <TouchableOpacity
            style={[
              styles.actionCard,
              styles.dailyClaimCard,
              (!dailyClaimStatus?.can_claim || claimingDaily) && styles.actionCardDisabled,
            ]}
            onPress={handleClaimDailyTokens}
            disabled={!dailyClaimStatus?.can_claim || claimingDaily}
          >
            <View style={styles.actionIconContainer}>
              <Gift size={24} color="#FF9500" />
            </View>
            <View style={styles.actionContent}>
              <Text style={styles.actionTitle}>
                {dailyClaimStatus?.has_claimed_today ? 'Daily Tokens Claimed' : 'Claim Daily Tokens'}
              </Text>
              <Text style={styles.actionDescription}>
                {claimingDaily
                  ? 'Claiming...'
                  : dailyClaimStatus?.message || 'Loading...'}
              </Text>
            </View>
            {dailyClaimStatus && (
              <View
                style={[
                  styles.rewardBadge,
                  dailyClaimStatus.is_saturday && styles.saturdayBadge,
                ]}
              >
                <Text style={styles.rewardText}>
                  +{dailyClaimStatus.tokens_available}
                </Text>
              </View>
            )}
          </TouchableOpacity>

          <TouchableOpacity style={styles.actionCard} onPress={handleInviteFriends}>
            <View style={styles.actionIconContainer}>
              <Users size={24} color="#34C759" />
            </View>
            <View style={styles.actionContent}>
              <Text style={styles.actionTitle}>Invite Friends</Text>
              <Text style={styles.actionDescription}>
                Earn 10 tokens for each friend who joins
              </Text>
            </View>
            <View style={styles.rewardBadge}>
              <Text style={styles.rewardText}>+10</Text>
            </View>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.actionCard, adCooldown && styles.actionCardDisabled]}
            onPress={handleWatchAd}
            disabled={adCooldown}
          >
            <View style={styles.actionIconContainer}>
              <Play size={24} color="#007AFF" />
            </View>
            <View style={styles.actionContent}>
              <Text style={styles.actionTitle}>Watch Ad</Text>
              <Text style={styles.actionDescription}>
                {adCooldown ? 'Please wait...' : 'Earn 5 tokens by watching an ad'}
              </Text>
            </View>
            <View style={styles.rewardBadge}>
              <Text style={styles.rewardText}>+5</Text>
            </View>
          </TouchableOpacity>

          {referralData && (
            <View style={styles.referralCard}>
              <Text style={styles.referralTitle}>Your Referral Code</Text>
              <Text style={styles.referralCode}>{referralData.referral_code}</Text>
              <Text style={styles.referralStats}>
                {referralData.total_referrals} {referralData.total_referrals === 1 ? 'friend' : 'friends'} invited
              </Text>
            </View>
          )}
        </View>

        <View style={styles.transactionsSection}>
          <Text style={styles.sectionTitle}>Recent Transactions</Text>
          {transactions.length === 0 ? (
            <View style={styles.emptyState}>
              <Clock size={48} color="#C7C7CC" />
              <Text style={styles.emptyText}>No transactions yet</Text>
            </View>
          ) : (
            transactions.map((transaction) => (
              <View key={transaction.id} style={styles.transactionRow}>
                <View style={styles.transactionLeft}>
                  <View style={styles.transactionIcon}>
                    {getTransactionIcon(transaction.transaction_type)}
                  </View>
                  <View>
                    <Text style={styles.transactionTitle}>
                      {getTransactionLabel(transaction.transaction_type)}
                    </Text>
                    <Text style={styles.transactionDate}>
                      {formatDate(transaction.created_at)}
                    </Text>
                  </View>
                </View>
                <Text
                  style={[
                    styles.transactionAmount,
                    transaction.amount >= 0 ? styles.amountPositive : styles.amountNegative,
                  ]}
                >
                  {transaction.amount >= 0 ? '+' : ''}
                  {transaction.amount}
                </Text>
              </View>
            ))
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F2F2F7',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingTop: 60,
    paddingBottom: 16,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E5E5EA',
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#000',
  },
  content: {
    flex: 1,
  },
  balanceCard: {
    backgroundColor: '#007AFF',
    margin: 16,
    padding: 24,
    borderRadius: 16,
    alignItems: 'center',
  },
  balanceLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#FFFFFF',
    opacity: 0.8,
    marginBottom: 8,
  },
  balanceAmount: {
    fontSize: 48,
    fontWeight: '700',
    color: '#FFFFFF',
    marginBottom: 24,
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 24,
  },
  statItem: {
    alignItems: 'center',
  },
  statValue: {
    fontSize: 20,
    fontWeight: '700',
    color: '#FFFFFF',
    marginBottom: 4,
  },
  statLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#FFFFFF',
    opacity: 0.8,
  },
  statDivider: {
    width: 1,
    height: 32,
    backgroundColor: '#FFFFFF',
    opacity: 0.3,
  },
  actionsSection: {
    paddingHorizontal: 16,
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#000',
    marginBottom: 12,
  },
  actionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    padding: 16,
    borderRadius: 12,
    marginBottom: 12,
  },
  actionCardDisabled: {
    opacity: 0.5,
  },
  actionIconContainer: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#F2F2F7',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  actionContent: {
    flex: 1,
  },
  actionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#000',
    marginBottom: 4,
  },
  actionDescription: {
    fontSize: 13,
    color: '#8E8E93',
  },
  rewardBadge: {
    backgroundColor: '#34C759',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
  },
  saturdayBadge: {
    backgroundColor: '#FF9500',
  },
  rewardText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  dailyClaimCard: {
    borderWidth: 2,
    borderColor: '#FF9500',
  },
  referralCard: {
    backgroundColor: '#FFFFFF',
    padding: 20,
    borderRadius: 12,
    marginTop: 12,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#007AFF',
    borderStyle: 'dashed',
  },
  referralTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#8E8E93',
    marginBottom: 8,
  },
  referralCode: {
    fontSize: 24,
    fontWeight: '700',
    color: '#007AFF',
    letterSpacing: 2,
    marginBottom: 8,
  },
  referralStats: {
    fontSize: 13,
    color: '#8E8E93',
  },
  transactionsSection: {
    paddingHorizontal: 16,
    paddingBottom: 24,
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 40,
    gap: 12,
  },
  emptyText: {
    fontSize: 14,
    color: '#8E8E93',
  },
  transactionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    padding: 16,
    borderRadius: 12,
    marginBottom: 8,
  },
  transactionLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  transactionIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#F2F2F7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  transactionTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: '#000',
    marginBottom: 2,
  },
  transactionDate: {
    fontSize: 12,
    color: '#8E8E93',
  },
  transactionAmount: {
    fontSize: 16,
    fontWeight: '700',
  },
  amountPositive: {
    color: '#34C759',
  },
  amountNegative: {
    color: '#FF3B30',
  },
});
