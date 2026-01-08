import { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  Alert,
} from 'react-native';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Clock,
  TrendingUp,
  Play,
  Bell,
  Settings,
  Database,
} from 'lucide-react-native';
import { supabase } from '@/lib/supabase';
import { analytics } from '@/lib/analytics';
import { LeagueManagement } from '@/components/LeagueManagement';
import { ManualBetSettlement } from '@/components/ManualBetSettlement';
import { NewsManagement } from '@/components/NewsManagement';
import { DisputeManagement } from '@/components/DisputeManagement';
import { SocialMediaManagement } from '@/components/SocialMediaManagement';
import { TeamNewsManagement } from '@/components/TeamNewsManagement';

interface AutomationHealth {
  racing_sync: {
    last_success: string | null;
    is_stale: boolean;
    status: 'healthy' | 'warning' | 'stale' | 'unknown';
  };
  soccer_sync: {
    last_success: string | null;
    is_stale: boolean;
    status: 'healthy' | 'warning' | 'stale' | 'unknown';
  };
  settlement: {
    last_success: string | null;
    is_stale: boolean;
    status: 'healthy' | 'warning' | 'stale' | 'unknown';
  };
  alerts: {
    active_count: number;
    has_critical: boolean;
  };
  pending_bets: number;
  overall_status: 'healthy' | 'warning' | 'critical';
  checked_at: string;
}

interface JobLog {
  id: string;
  job_type: string;
  started_at: string;
  completed_at: string | null;
  status: string;
  execution_time_ms: number | null;
  error_message: string | null;
}

interface AlertLog {
  id: string;
  alert_type: string;
  priority: string;
  title: string;
  message: string;
  status: string;
  created_at: string;
}

interface SoccerSyncStats {
  queue_stats: {
    pending: number;
    processing: number;
    completed: number;
    failed: number;
    total: number;
  };
  recent_syncs: Array<{
    id: string;
    sync_type: string;
    started_at: string;
    completed_at: string | null;
    status: string;
    total_fetched: number;
    total_filtered: number;
    total_processed: number;
    total_failed: number;
    api_calls_made: number;
  }>;
  fixtures_pending_odds: number;
  excluded_leagues: Record<string, number> | null;
}

interface StuckBetsReport {
  report_generated_at: string;
  stuck_bets: {
    soccer: number;
    racing: number;
    accumulator: number;
    total: number;
  };
  affected_events: {
    finished_fixtures: number;
    finished_races: number;
  };
  oldest_stuck_bet: {
    soccer: string | null;
    racing: string | null;
    hours_ago: number;
  };
  tokens_locked_in_stuck_bets: number;
  recommended_actions: string[];
}

export default function AdminScreen() {
  const [health, setHealth] = useState<AutomationHealth | null>(null);
  const [recentJobs, setRecentJobs] = useState<JobLog[]>([]);
  const [activeAlerts, setActiveAlerts] = useState<AlertLog[]>([]);
  const [soccerStats, setSoccerStats] = useState<SoccerSyncStats | null>(null);
  const [stuckBetsReport, setStuckBetsReport] = useState<StuckBetsReport | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [triggering, setTriggering] = useState<string | null>(null);

  useEffect(() => {
    checkAdminStatus();
    analytics.trackScreenView('admin-monitoring');
  }, []);

  useEffect(() => {
    if (isAdmin) {
      loadDashboardData();
      const interval = setInterval(loadDashboardData, 30000);
      return () => clearInterval(interval);
    }
  }, [isAdmin]);

  async function checkAdminStatus() {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        setLoading(false);
        return;
      }

      const { data: adminUser } = await supabase
        .from('admin_users')
        .select('*')
        .eq('user_id', user.id)
        .maybeSingle();

      setIsAdmin(!!adminUser);
      setLoading(false);
    } catch (error) {
      console.error('Error checking admin status:', error);
      setLoading(false);
    }
  }

  async function loadDashboardData() {
    try {
      setLoading(true);

      const { data: healthData, error: healthError } = await supabase
        .rpc('check_automation_health');

      if (healthError && healthError.code !== '42883') throw healthError;
      setHealth(healthData);

      const { data: jobsData, error: jobsError } = await supabase
        .from('sync_job_logs')
        .select('*')
        .order('started_at', { ascending: false })
        .limit(10);

      if (!jobsError || jobsError.code === '42P01') {
        setRecentJobs(jobsData || []);
      }

      const { data: alertsData, error: alertsError } = await supabase
        .from('alert_logs')
        .select('*')
        .eq('status', 'active')
        .order('created_at', { ascending: false });

      if (!alertsError || alertsError.code === '42P01') {
        setActiveAlerts(alertsData || []);
      }

      // Load soccer sync stats
      const { data: soccerStatsData } = await supabase.rpc('get_sync_statistics', {
        p_hours: 24
      });

      setSoccerStats(soccerStatsData);

      // Load stuck bets report
      const { data: stuckBetsData } = await supabase.rpc('get_stuck_bets_report');
      setStuckBetsReport(stuckBetsData);

      analytics.trackEvent('admin_dashboard_loaded', undefined, {
        overall_status: healthData?.overall_status,
        active_alerts: alertsData?.length || 0,
        stuck_bets: stuckBetsData?.stuck_bets?.total || 0,
      });
    } catch (error: any) {
      if (error?.code !== '42P01' && error?.code !== '42883') {
        console.error('Error loading dashboard:', error);
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }

  async function triggerManualSync(syncType: 'racing' | 'soccer' | 'settlement') {
    try {
      setTriggering(syncType);

      const functionName = syncType === 'racing'
        ? 'sync-racing-data'
        : syncType === 'soccer'
        ? 'sync-soccer-data'
        : 'settle-all-bets';

      const { data, error } = await supabase.functions.invoke(functionName);

      if (error) throw error;

      Alert.alert(
        'Success',
        `Manual ${syncType} sync completed successfully!`,
        [{ text: 'OK', onPress: loadDashboardData }]
      );

      analytics.trackEvent('manual_sync_triggered', undefined, { sync_type: syncType });
    } catch (error: any) {
      Alert.alert('Error', `Failed to trigger ${syncType} sync: ${error.message}`);
    } finally {
      setTriggering(null);
    }
  }

  async function triggerOddsQueue() {
    try {
      setTriggering('odds-queue');

      const { data, error } = await supabase.functions.invoke('process-odds-queue');

      if (error) throw error;

      Alert.alert(
        'Success',
        'Odds queue processing completed successfully!',
        [{ text: 'OK', onPress: loadDashboardData }]
      );

      analytics.trackEvent('manual_odds_queue_triggered');
    } catch (error: any) {
      Alert.alert('Error', `Failed to process odds queue: ${error.message}`);
    } finally {
      setTriggering(null);
    }
  }

  async function acknowledgeAlert(alertId: string) {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      await supabase
        .from('alert_logs')
        .update({
          status: 'acknowledged',
          acknowledged_by: user.id,
          acknowledged_at: new Date().toISOString(),
        })
        .eq('id', alertId);

      loadDashboardData();
    } catch (error) {
      console.error('Error acknowledging alert:', error);
    }
  }

  async function fixStuckBets() {
    try {
      setTriggering('fix-stuck');

      const { data: fixtureResult, error: fixtureError } = await supabase.rpc('reprocess_finished_fixtures');
      const { data: raceResult, error: raceError } = await supabase.rpc('reprocess_finished_races');
      const { data: accResult, error: accError } = await supabase.rpc('settle_all_ready_accumulators');

      const fixturesSettled = fixtureResult?.total_bets_settled || 0;
      const racesSettled = raceResult?.total_bets_settled || 0;
      const accsSettled = accResult?.accumulators_processed || 0;
      const totalSettled = fixturesSettled + racesSettled + accsSettled;

      const errors = [];
      if (fixtureError) errors.push(`Fixtures: ${fixtureError.message}`);
      if (raceError) errors.push(`Races: ${raceError.message}`);
      if (accError) errors.push(`Accumulators: ${accError.message}`);

      if (errors.length > 0) {
        Alert.alert(
          'Partial Success',
          `Settled ${totalSettled} bets but encountered errors:\n${errors.join('\n')}`,
          [{ text: 'OK', onPress: loadDashboardData }]
        );
      } else {
        Alert.alert(
          'Success',
          `Fixed stuck bets:\n- Soccer: ${fixturesSettled} bets\n- Racing: ${racesSettled} bets\n- Accumulators: ${accsSettled} processed`,
          [{ text: 'OK', onPress: loadDashboardData }]
        );
      }

      analytics.trackEvent('fix_stuck_bets', undefined, {
        fixtures_settled: fixturesSettled,
        races_settled: racesSettled,
        accumulators_settled: accsSettled,
      });
    } catch (error: any) {
      Alert.alert('Error', `Failed to fix stuck bets: ${error.message}`);
    } finally {
      setTriggering(null);
    }
  }

  function getStatusColor(status: string): string {
    switch (status) {
      case 'healthy':
      case 'success':
        return '#10b981';
      case 'warning':
      case 'stale':
        return '#f59e0b';
      case 'critical':
      case 'failed':
        return '#ef4444';
      default:
        return '#6b7280';
    }
  }

  function getStatusIcon(status: string) {
    const color = getStatusColor(status);
    const size = 20;

    switch (status) {
      case 'healthy':
      case 'success':
        return <CheckCircle2 color={color} size={size} />;
      case 'warning':
      case 'stale':
        return <AlertTriangle color={color} size={size} />;
      case 'critical':
      case 'failed':
        return <XCircle color={color} size={size} />;
      default:
        return <Clock color={color} size={size} />;
    }
  }

  function formatTimestamp(timestamp: string | null): string {
    if (!timestamp) return 'Never';
    const date = new Date(timestamp);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);

    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins} min ago`;
    const diffHours = Math.floor(diffMins / 60);
    if (diffHours < 24) return `${diffHours}h ago`;
    return date.toLocaleDateString();
  }

  if (loading && !health) {
    return (
      <View style={styles.container}>
        <View style={styles.loadingContainer}>
          <Activity color="#3b82f6" size={40} />
          <Text style={styles.loadingText}>Loading admin dashboard...</Text>
        </View>
      </View>
    );
  }

  if (!isAdmin) {
    return (
      <View style={styles.container}>
        <View style={styles.notAdminContainer}>
          <AlertTriangle color="#ef4444" size={48} />
          <Text style={styles.notAdminTitle}>Access Denied</Text>
          <Text style={styles.notAdminText}>
            You don't have admin permissions to view this dashboard.
          </Text>
        </View>
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.container}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={loadDashboardData} />
      }
    >
      <View style={styles.header}>
        <Settings color="#fff" size={24} />
        <Text style={styles.headerTitle}>Admin Dashboard</Text>
      </View>

      {health && (
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Database color="#3b82f6" size={24} />
            <Text style={styles.cardTitle}>System Status</Text>
          </View>
          <View style={[styles.statusBadge, { backgroundColor: getStatusColor(health.overall_status) + '20' }]}>
            {getStatusIcon(health.overall_status)}
            <Text style={[styles.statusText, { color: getStatusColor(health.overall_status) }]}>
              {health.overall_status.toUpperCase()}
            </Text>
          </View>
          <Text style={styles.timestamp}>Last checked: {formatTimestamp(health.checked_at)}</Text>
        </View>
      )}

      {activeAlerts.length > 0 && (
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Bell color="#ef4444" size={24} />
            <Text style={styles.cardTitle}>Active Alerts ({activeAlerts.length})</Text>
          </View>
          {activeAlerts.map((alert) => (
            <View key={alert.id} style={[styles.alertCard, { borderLeftColor: getStatusColor(alert.priority) }]}>
              <View style={styles.alertHeader}>
                {getStatusIcon(alert.priority)}
                <Text style={styles.alertTitle}>{alert.title}</Text>
              </View>
              <Text style={styles.alertMessage}>{alert.message}</Text>
              <Text style={styles.alertTime}>{formatTimestamp(alert.created_at)}</Text>
              <TouchableOpacity
                style={styles.acknowledgeButton}
                onPress={() => acknowledgeAlert(alert.id)}
              >
                <Text style={styles.acknowledgeButtonText}>Acknowledge</Text>
              </TouchableOpacity>
            </View>
          ))}
        </View>
      )}

      {health && (
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Activity color="#3b82f6" size={24} />
            <Text style={styles.cardTitle}>Automation Health</Text>
          </View>

          <View style={styles.healthItem}>
            <View style={styles.healthItemHeader}>
              {getStatusIcon(health.racing_sync.status)}
              <Text style={styles.healthItemTitle}>Racing Data Sync</Text>
            </View>
            <Text style={styles.healthItemTime}>
              Last success: {formatTimestamp(health.racing_sync.last_success)}
            </Text>
            <TouchableOpacity
              style={[styles.triggerButton, triggering === 'racing' && styles.triggerButtonDisabled]}
              onPress={() => triggerManualSync('racing')}
              disabled={triggering === 'racing'}
            >
              <Play color="#fff" size={16} />
              <Text style={styles.triggerButtonText}>
                {triggering === 'racing' ? 'Running...' : 'Run Now'}
              </Text>
            </TouchableOpacity>
          </View>

          <View style={styles.healthItem}>
            <View style={styles.healthItemHeader}>
              {getStatusIcon(health.soccer_sync.status)}
              <Text style={styles.healthItemTitle}>Soccer Data Sync</Text>
            </View>
            <Text style={styles.healthItemTime}>
              Last success: {formatTimestamp(health.soccer_sync.last_success)}
            </Text>
            <TouchableOpacity
              style={[styles.triggerButton, triggering === 'soccer' && styles.triggerButtonDisabled]}
              onPress={() => triggerManualSync('soccer')}
              disabled={triggering === 'soccer'}
            >
              <Play color="#fff" size={16} />
              <Text style={styles.triggerButtonText}>
                {triggering === 'soccer' ? 'Running...' : 'Run Now'}
              </Text>
            </TouchableOpacity>
          </View>

          <View style={styles.healthItem}>
            <View style={styles.healthItemHeader}>
              {getStatusIcon(health.settlement.status)}
              <Text style={styles.healthItemTitle}>Bet Settlement</Text>
            </View>
            <Text style={styles.healthItemTime}>
              Last success: {formatTimestamp(health.settlement.last_success)}
            </Text>
            <TouchableOpacity
              style={[styles.triggerButton, triggering === 'settlement' && styles.triggerButtonDisabled]}
              onPress={() => triggerManualSync('settlement')}
              disabled={triggering === 'settlement'}
            >
              <Play color="#fff" size={16} />
              <Text style={styles.triggerButtonText}>
                {triggering === 'settlement' ? 'Running...' : 'Run Now'}
              </Text>
            </TouchableOpacity>
          </View>

          <View style={styles.statsRow}>
            <View style={styles.statItem}>
              <Text style={styles.statValue}>{health.pending_bets}</Text>
              <Text style={styles.statLabel}>Pending Bets</Text>
            </View>
            <View style={styles.statItem}>
              <Text style={styles.statValue}>{health.alerts.active_count}</Text>
              <Text style={styles.statLabel}>Active Alerts</Text>
            </View>
          </View>
        </View>
      )}

      {soccerStats && (
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Database color="#10b981" size={24} />
            <Text style={styles.cardTitle}>Soccer Sync Queue</Text>
          </View>

          <View style={styles.statsRow}>
            <View style={styles.statItem}>
              <Text style={[styles.statValue, { color: '#f59e0b' }]}>
                {soccerStats.queue_stats?.pending || 0}
              </Text>
              <Text style={styles.statLabel}>Pending</Text>
            </View>
            <View style={styles.statItem}>
              <Text style={[styles.statValue, { color: '#3b82f6' }]}>
                {soccerStats.queue_stats?.processing || 0}
              </Text>
              <Text style={styles.statLabel}>Processing</Text>
            </View>
            <View style={styles.statItem}>
              <Text style={[styles.statValue, { color: '#10b981' }]}>
                {soccerStats.queue_stats?.completed || 0}
              </Text>
              <Text style={styles.statLabel}>Completed</Text>
            </View>
            <View style={styles.statItem}>
              <Text style={[styles.statValue, { color: '#ef4444' }]}>
                {soccerStats.queue_stats?.failed || 0}
              </Text>
              <Text style={styles.statLabel}>Failed</Text>
            </View>
          </View>

          <View style={styles.healthItem}>
            <Text style={styles.healthItemTitle}>
              Fixtures Awaiting Odds: {soccerStats.fixtures_pending_odds || 0}
            </Text>
            <TouchableOpacity
              style={[styles.triggerButton, { backgroundColor: '#10b981', marginTop: 8 }, triggering === 'odds-queue' && styles.triggerButtonDisabled]}
              onPress={triggerOddsQueue}
              disabled={triggering === 'odds-queue'}
            >
              <Play color="#fff" size={16} />
              <Text style={styles.triggerButtonText}>
                {triggering === 'odds-queue' ? 'Processing...' : 'Process Odds Queue'}
              </Text>
            </TouchableOpacity>
          </View>

          {soccerStats.excluded_leagues && Object.keys(soccerStats.excluded_leagues).length > 0 && (
            <View style={styles.healthItem}>
              <Text style={styles.healthItemTitle}>Filtered (Last 24h):</Text>
              {Object.entries(soccerStats.excluded_leagues).map(([reason, count]) => (
                <Text key={reason} style={styles.healthItemTime}>
                  {reason.charAt(0).toUpperCase() + reason.slice(1)}: {count}
                </Text>
              ))}
            </View>
          )}

          {soccerStats.recent_syncs && soccerStats.recent_syncs.length > 0 && (
            <View style={styles.healthItem}>
              <Text style={styles.healthItemTitle}>Latest Sync</Text>
              {soccerStats.recent_syncs.slice(0, 1).map((sync) => (
                <View key={sync.id}>
                  <Text style={styles.healthItemTime}>
                    Type: {sync.sync_type.charAt(0).toUpperCase() + sync.sync_type.slice(1)}
                  </Text>
                  <Text style={styles.healthItemTime}>
                    Fetched: {sync.total_fetched} | Filtered: {sync.total_filtered} | Processed: {sync.total_processed}
                  </Text>
                  <Text style={styles.healthItemTime}>
                    API Calls: {sync.api_calls_made} | Status: {sync.status}
                  </Text>
                  <Text style={styles.healthItemTime}>
                    {formatTimestamp(sync.started_at)}
                  </Text>
                </View>
              ))}
            </View>
          )}
        </View>
      )}

      {stuckBetsReport && stuckBetsReport.stuck_bets.total > 0 && (
        <View style={[styles.card, { borderColor: '#ef4444', borderWidth: 2 }]}>
          <View style={styles.cardHeader}>
            <AlertTriangle color="#ef4444" size={24} />
            <Text style={styles.cardTitle}>Stuck Bets Alert</Text>
          </View>

          <View style={styles.statsRow}>
            <View style={styles.statItem}>
              <Text style={[styles.statValue, { color: '#ef4444' }]}>
                {stuckBetsReport.stuck_bets.soccer}
              </Text>
              <Text style={styles.statLabel}>Soccer</Text>
            </View>
            <View style={styles.statItem}>
              <Text style={[styles.statValue, { color: '#ef4444' }]}>
                {stuckBetsReport.stuck_bets.racing}
              </Text>
              <Text style={styles.statLabel}>Racing</Text>
            </View>
            <View style={styles.statItem}>
              <Text style={[styles.statValue, { color: '#ef4444' }]}>
                {stuckBetsReport.stuck_bets.accumulator}
              </Text>
              <Text style={styles.statLabel}>Accumulators</Text>
            </View>
            <View style={styles.statItem}>
              <Text style={[styles.statValue, { color: '#ef4444' }]}>
                {stuckBetsReport.stuck_bets.total}
              </Text>
              <Text style={styles.statLabel}>Total</Text>
            </View>
          </View>

          <View style={styles.healthItem}>
            <Text style={styles.healthItemTitle}>Affected Events</Text>
            <Text style={styles.healthItemTime}>
              Finished Fixtures: {stuckBetsReport.affected_events.finished_fixtures}
            </Text>
            <Text style={styles.healthItemTime}>
              Finished Races: {stuckBetsReport.affected_events.finished_races}
            </Text>
            {stuckBetsReport.oldest_stuck_bet.hours_ago > 0 && (
              <Text style={[styles.healthItemTime, { color: '#ef4444' }]}>
                Oldest stuck bet: {stuckBetsReport.oldest_stuck_bet.hours_ago.toFixed(1)} hours ago
              </Text>
            )}
            <Text style={[styles.healthItemTime, { fontWeight: '600' }]}>
              Tokens locked: {stuckBetsReport.tokens_locked_in_stuck_bets}
            </Text>
          </View>

          <TouchableOpacity
            style={[styles.fixButton, triggering === 'fix-stuck' && styles.triggerButtonDisabled]}
            onPress={fixStuckBets}
            disabled={triggering === 'fix-stuck'}
          >
            <Play color="#fff" size={16} />
            <Text style={styles.triggerButtonText}>
              {triggering === 'fix-stuck' ? 'Fixing...' : 'Fix Stuck Bets Now'}
            </Text>
          </TouchableOpacity>
        </View>
      )}

      <View style={{ marginHorizontal: 16 }}>
        <NewsManagement />
      </View>

      <View style={{ marginHorizontal: 16 }}>
        <SocialMediaManagement />
      </View>

      <View style={{ marginHorizontal: 16 }}>
        <TeamNewsManagement />
      </View>

      <View style={{ marginHorizontal: 16 }}>
        <ManualBetSettlement />
      </View>

      <View style={{ marginHorizontal: 16 }}>
        <DisputeManagement />
      </View>

      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <TrendingUp color="#3b82f6" size={24} />
          <Text style={styles.cardTitle}>Recent Jobs</Text>
        </View>
        {recentJobs.map((job) => (
          <View key={job.id} style={styles.jobLogItem}>
            <View style={styles.jobLogHeader}>
              {getStatusIcon(job.status)}
              <Text style={styles.jobLogType}>
                {job.job_type.replace('_', ' ').toUpperCase()}
              </Text>
            </View>
            <Text style={styles.jobLogTime}>
              Started: {formatTimestamp(job.started_at)}
            </Text>
            {job.execution_time_ms && (
              <Text style={styles.jobLogTime}>
                Duration: {job.execution_time_ms}ms
              </Text>
            )}
            {job.error_message && (
              <Text style={styles.jobLogError}>{job.error_message}</Text>
            )}
          </View>
        ))}
      </View>

      <View style={{ marginHorizontal: 16 }}>
        <LeagueManagement />
      </View>

      <View style={styles.footer}>
        <Text style={styles.footerText}>
          24/7 Bet Settlement - Runs automatically with retry
        </Text>
        <Text style={styles.footerText}>
          Data sync runs every 5 minutes
        </Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  loadingText: {
    marginTop: 12,
    fontSize: 16,
    color: '#6b7280',
  },
  notAdminContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 40,
  },
  notAdminTitle: {
    marginTop: 16,
    fontSize: 24,
    fontWeight: 'bold',
    color: '#1f2937',
  },
  notAdminText: {
    marginTop: 8,
    fontSize: 16,
    color: '#6b7280',
    textAlign: 'center',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 20,
    paddingTop: 60,
    backgroundColor: '#3b82f6',
    gap: 12,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#fff',
  },
  card: {
    backgroundColor: '#fff',
    margin: 16,
    padding: 16,
    borderRadius: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
    gap: 12,
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1f2937',
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 8,
    gap: 8,
  },
  statusText: {
    fontSize: 16,
    fontWeight: 'bold',
  },
  timestamp: {
    marginTop: 8,
    fontSize: 12,
    color: '#6b7280',
  },
  alertCard: {
    padding: 12,
    marginBottom: 12,
    borderRadius: 8,
    backgroundColor: '#f9fafb',
    borderLeftWidth: 4,
  },
  alertHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  alertTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1f2937',
    flex: 1,
  },
  alertMessage: {
    fontSize: 14,
    color: '#4b5563',
    marginBottom: 4,
  },
  alertTime: {
    fontSize: 12,
    color: '#6b7280',
    marginBottom: 8,
  },
  acknowledgeButton: {
    backgroundColor: '#3b82f6',
    padding: 8,
    borderRadius: 6,
    alignSelf: 'flex-start',
  },
  acknowledgeButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  healthItem: {
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
  },
  healthItemHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  healthItemTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1f2937',
  },
  healthItemTime: {
    fontSize: 14,
    color: '#6b7280',
    marginBottom: 8,
  },
  triggerButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#3b82f6',
    padding: 10,
    borderRadius: 6,
    gap: 6,
    alignSelf: 'flex-start',
  },
  triggerButtonDisabled: {
    backgroundColor: '#9ca3af',
  },
  triggerButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  fixButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#ef4444',
    padding: 14,
    borderRadius: 8,
    gap: 8,
    marginTop: 12,
  },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginTop: 16,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: '#e5e7eb',
  },
  statItem: {
    alignItems: 'center',
  },
  statValue: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#3b82f6',
  },
  statLabel: {
    fontSize: 12,
    color: '#6b7280',
    marginTop: 4,
  },
  jobLogItem: {
    padding: 12,
    marginBottom: 8,
    borderRadius: 8,
    backgroundColor: '#f9fafb',
  },
  jobLogHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  jobLogType: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1f2937',
  },
  jobLogTime: {
    fontSize: 12,
    color: '#6b7280',
    marginTop: 2,
  },
  jobLogError: {
    fontSize: 12,
    color: '#ef4444',
    marginTop: 4,
  },
  footer: {
    padding: 20,
    alignItems: 'center',
  },
  footerText: {
    fontSize: 12,
    color: '#6b7280',
    marginTop: 4,
  },
});
