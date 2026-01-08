import { View, Text, StyleSheet, TouchableOpacity, TextInput, ScrollView, Alert, Modal, ActivityIndicator } from 'react-native';
import { useState, useEffect } from 'react';
import { Bot, Send, Clock, TrendingUp, Facebook, CheckCircle, XCircle, Calendar, BarChart3 } from 'lucide-react-native';
import { supabase } from '@/lib/supabase';
import { SocialMediaAnalytics } from './SocialMediaAnalytics';

interface AIJob {
  id: string;
  sport_type: string;
  status: string;
  quality_score: number;
  total_cost_usd: number;
  created_at: string;
  completed_at: string;
}

interface SocialPost {
  id: string;
  platform: string;
  status: string;
  content: string;
  scheduled_for: string;
  posted_at: string;
}

interface Stats {
  total_ai_jobs: number;
  successful_posts: number;
  pending_posts: number;
  failed_posts: number;
  total_engagement: number;
}

export function SocialMediaManagement() {
  const [activeTab, setActiveTab] = useState<'management' | 'analytics'>('management');
  const [stats, setStats] = useState<Stats | null>(null);
  const [recentJobs, setRecentJobs] = useState<AIJob[]>([]);
  const [recentPosts, setRecentPosts] = useState<SocialPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [posting, setPosting] = useState(false);

  const [showGenerateModal, setShowGenerateModal] = useState(false);
  const [selectedSport, setSelectedSport] = useState('football');
  const [contextMatch, setContextMatch] = useState('');
  const [contextCompetition, setContextCompetition] = useState('');

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const [jobsResult, postsResult, statsResult] = await Promise.all([
        supabase
          .from('ai_generation_jobs')
          .select('*')
          .order('created_at', { ascending: false })
          .limit(10),
        supabase
          .from('social_media_posts')
          .select('*')
          .order('created_at', { ascending: false })
          .limit(10),
        loadStats(),
      ]);

      if (jobsResult.data) setRecentJobs(jobsResult.data);
      if (postsResult.data) setRecentPosts(postsResult.data);
    } catch (error) {
      console.error('Error loading data:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadStats = async () => {
    try {
      const [totalJobs, successfulPosts, pendingPosts, failedPosts, engagement] = await Promise.all([
        supabase.from('ai_generation_jobs').select('id', { count: 'exact', head: true }),
        supabase.from('social_media_posts').select('id', { count: 'exact', head: true }).eq('status', 'published'),
        supabase.from('publishing_queue').select('id', { count: 'exact', head: true }).eq('status', 'pending'),
        supabase.from('post_failures').select('id', { count: 'exact', head: true }),
        supabase.from('social_post_analytics').select('likes, shares, comments').then(result => {
          if (!result.data) return 0;
          return result.data.reduce((sum, row) => sum + (row.likes || 0) + (row.shares || 0) + (row.comments || 0), 0);
        }),
      ]);

      setStats({
        total_ai_jobs: totalJobs.count || 0,
        successful_posts: successfulPosts.count || 0,
        pending_posts: pendingPosts.count || 0,
        failed_posts: failedPosts.count || 0,
        total_engagement: engagement || 0,
      });
    } catch (error) {
      console.error('Error loading stats:', error);
    }
  };

  const handleGenerateAI = async () => {
    if (!contextMatch || !contextCompetition) {
      Alert.alert('Error', 'Please provide match and competition details');
      return;
    }

    setGenerating(true);
    try {
      const response = await fetch(`${process.env.EXPO_PUBLIC_SUPABASE_URL}/functions/v1/generate-puntleague-article`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          sport_type: selectedSport,
          trigger_source: 'manual',
          context_data: {
            match: contextMatch,
            competition: contextCompetition,
          },
        }),
      });

      const result = await response.json();

      if (result.success) {
        Alert.alert('Success', `AI article generated with quality score: ${result.quality_score}/10\nCost: $${result.total_cost_usd.toFixed(4)}`);
        setShowGenerateModal(false);
        setContextMatch('');
        setContextCompetition('');
        loadData();
      } else {
        Alert.alert('Error', result.error || 'Failed to generate article');
      }
    } catch (error) {
      Alert.alert('Error', 'Failed to generate AI article');
    } finally {
      setGenerating(false);
    }
  };

  const handlePostToFacebook = async (insightId: string) => {
    setPosting(true);
    try {
      const response = await fetch(`${process.env.EXPO_PUBLIC_SUPABASE_URL}/functions/v1/post-to-facebook`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ insight_id: insightId }),
      });

      const result = await response.json();

      if (result.success) {
        Alert.alert('Success', `Posted to Facebook!\nPost ID: ${result.post_id}`);
        loadData();
      } else {
        Alert.alert('Error', result.error || 'Failed to post to Facebook');
      }
    } catch (error) {
      Alert.alert('Error', 'Failed to post to Facebook');
    } finally {
      setPosting(false);
    }
  };

  const handleSchedulePost = async () => {
    Alert.alert('Coming Soon', 'Post scheduling feature will be available soon');
  };

  const sportTypes = [
    { value: 'football', label: 'Football' },
    { value: 'horse_racing', label: 'Horse Racing' },
    { value: 'darts', label: 'Darts' },
    { value: 'rugby', label: 'Rugby' },
    { value: 'boxing_ufc', label: 'Boxing/UFC' },
    { value: 'cricket', label: 'Cricket' },
  ];

  return (
    <View style={styles.wrapper}>
      <View style={styles.tabBar}>
        <TouchableOpacity
          style={[styles.tab, activeTab === 'management' && styles.tabActive]}
          onPress={() => setActiveTab('management')}
        >
          <Bot size={20} color={activeTab === 'management' ? '#007AFF' : '#8E8E93'} />
          <Text style={[styles.tabText, activeTab === 'management' && styles.tabTextActive]}>
            Management
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tab, activeTab === 'analytics' && styles.tabActive]}
          onPress={() => setActiveTab('analytics')}
        >
          <BarChart3 size={20} color={activeTab === 'analytics' ? '#007AFF' : '#8E8E93'} />
          <Text style={[styles.tabText, activeTab === 'analytics' && styles.tabTextActive]}>
            Analytics
          </Text>
        </TouchableOpacity>
      </View>

      {activeTab === 'analytics' ? (
        <SocialMediaAnalytics />
      ) : (
        <ScrollView style={styles.container}>
          <Text style={styles.title}>AI Content & Social Media</Text>

      {loading ? (
        <ActivityIndicator size="large" color="#007AFF" style={styles.loader} />
      ) : (
        <>
          <View style={styles.statsGrid}>
            <View style={styles.statCard}>
              <Bot size={24} color="#007AFF" />
              <Text style={styles.statValue}>{stats?.total_ai_jobs}</Text>
              <Text style={styles.statLabel}>AI Articles</Text>
            </View>
            <View style={styles.statCard}>
              <CheckCircle size={24} color="#34C759" />
              <Text style={styles.statValue}>{stats?.successful_posts}</Text>
              <Text style={styles.statLabel}>Published</Text>
            </View>
            <View style={styles.statCard}>
              <Clock size={24} color="#FFD700" />
              <Text style={styles.statValue}>{stats?.pending_posts}</Text>
              <Text style={styles.statLabel}>Scheduled</Text>
            </View>
            <View style={styles.statCard}>
              <TrendingUp size={24} color="#FF69B4" />
              <Text style={styles.statValue}>{stats?.total_engagement}</Text>
              <Text style={styles.statLabel}>Engagement</Text>
            </View>
          </View>

          <View style={styles.actions}>
            <TouchableOpacity style={styles.primaryButton} onPress={() => setShowGenerateModal(true)}>
              <Bot size={20} color="#FFFFFF" />
              <Text style={styles.primaryButtonText}>Generate AI Article</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.secondaryButton} onPress={handleSchedulePost}>
              <Calendar size={20} color="#007AFF" />
              <Text style={styles.secondaryButtonText}>Schedule Post</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Recent AI Generations</Text>
            {recentJobs.length === 0 ? (
              <Text style={styles.emptyText}>No AI articles generated yet</Text>
            ) : (
              recentJobs.slice(0, 5).map((job) => (
                <View key={job.id} style={styles.jobCard}>
                  <View style={styles.jobHeader}>
                    <Text style={styles.jobSport}>{job.sport_type}</Text>
                    <View style={[styles.statusBadge, job.status === 'completed' ? styles.statusSuccess : styles.statusPending]}>
                      <Text style={styles.statusText}>{job.status}</Text>
                    </View>
                  </View>
                  <View style={styles.jobStats}>
                    <Text style={styles.jobStatText}>Quality: {job.quality_score}/10</Text>
                    <Text style={styles.jobStatText}>Cost: ${job.total_cost_usd?.toFixed(4)}</Text>
                  </View>
                  {job.status === 'completed' && (
                    <TouchableOpacity
                      style={styles.postButton}
                      onPress={() => {
                        supabase
                          .from('news_insights')
                          .select('id')
                          .eq('ai_job_id', job.id)
                          .single()
                          .then(({ data }) => {
                            if (data) handlePostToFacebook(data.id);
                          });
                      }}
                      disabled={posting}
                    >
                      <Facebook size={16} color="#FFFFFF" />
                      <Text style={styles.postButtonText}>Post to Facebook</Text>
                    </TouchableOpacity>
                  )}
                </View>
              ))
            )}
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Recent Social Posts</Text>
            {recentPosts.length === 0 ? (
              <Text style={styles.emptyText}>No social posts yet</Text>
            ) : (
              recentPosts.slice(0, 5).map((post) => (
                <View key={post.id} style={styles.postCard}>
                  <View style={styles.postHeader}>
                    <Facebook size={18} color="#1877F2" />
                    <Text style={styles.postPlatform}>{post.platform}</Text>
                    <View style={[styles.statusBadge, post.status === 'published' ? styles.statusSuccess : styles.statusPending]}>
                      <Text style={styles.statusText}>{post.status}</Text>
                    </View>
                  </View>
                  <Text style={styles.postContent} numberOfLines={2}>{post.content}</Text>
                  <Text style={styles.postDate}>
                    {post.posted_at ? `Posted: ${new Date(post.posted_at).toLocaleString()}` : `Scheduled: ${new Date(post.scheduled_for).toLocaleString()}`}
                  </Text>
                </View>
              ))
            )}
          </View>
        </>
      )}

      <Modal
        visible={showGenerateModal}
        transparent
        animationType="slide"
        onRequestClose={() => !generating && setShowGenerateModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Generate AI Article</Text>

            <Text style={styles.label}>Sport Type</Text>
            <View style={styles.sportGrid}>
              {sportTypes.map((sport) => (
                <TouchableOpacity
                  key={sport.value}
                  style={[styles.sportChip, selectedSport === sport.value && styles.sportChipActive]}
                  onPress={() => setSelectedSport(sport.value)}
                >
                  <Text style={[styles.sportChipText, selectedSport === sport.value && styles.sportChipTextActive]}>
                    {sport.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={styles.label}>Match Details</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g., Arsenal vs Man City"
              placeholderTextColor="#8E8E93"
              value={contextMatch}
              onChangeText={setContextMatch}
              editable={!generating}
            />

            <Text style={styles.label}>Competition</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g., Premier League"
              placeholderTextColor="#8E8E93"
              value={contextCompetition}
              onChangeText={setContextCompetition}
              editable={!generating}
            />

            <TouchableOpacity
              style={[styles.submitButton, generating && styles.submitButtonDisabled]}
              onPress={handleGenerateAI}
              disabled={generating}
            >
              {generating ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <>
                  <Bot size={18} color="#FFFFFF" />
                  <Text style={styles.submitButtonText}>Generate Article</Text>
                </>
              )}
            </TouchableOpacity>

            {!generating && (
              <TouchableOpacity style={styles.cancelButton} onPress={() => setShowGenerateModal(false)}>
                <Text style={styles.cancelButtonText}>Cancel</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
      </Modal>
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    flex: 1,
    backgroundColor: '#1C1C1E',
  },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: '#2C2C2E',
    borderRadius: 12,
    padding: 4,
    marginBottom: 16,
  },
  tab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    borderRadius: 8,
  },
  tabActive: {
    backgroundColor: '#007AFF20',
  },
  tabText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#8E8E93',
  },
  tabTextActive: {
    color: '#007AFF',
  },
  container: {
    flex: 1,
    backgroundColor: '#1C1C1E',
  },
  title: {
    fontSize: 24,
    fontWeight: '700',
    color: '#FFFFFF',
    padding: 16,
  },
  loader: {
    marginTop: 40,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    padding: 16,
  },
  statCard: {
    flex: 1,
    minWidth: 150,
    backgroundColor: '#2C2C2E',
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
    gap: 8,
  },
  statValue: {
    fontSize: 28,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  statLabel: {
    fontSize: 12,
    color: '#8E8E93',
    textAlign: 'center',
  },
  actions: {
    padding: 16,
    gap: 12,
  },
  primaryButton: {
    backgroundColor: '#007AFF',
    borderRadius: 12,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  primaryButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  secondaryButton: {
    backgroundColor: '#2C2C2E',
    borderRadius: 12,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  secondaryButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#007AFF',
  },
  section: {
    padding: 16,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#FFFFFF',
    marginBottom: 12,
  },
  emptyText: {
    color: '#8E8E93',
    textAlign: 'center',
    paddingVertical: 20,
  },
  jobCard: {
    backgroundColor: '#2C2C2E',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
  },
  jobHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  jobSport: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
    textTransform: 'capitalize',
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  statusSuccess: {
    backgroundColor: '#34C75920',
  },
  statusPending: {
    backgroundColor: '#FFD70020',
  },
  statusText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  jobStats: {
    flexDirection: 'row',
    gap: 16,
    marginBottom: 12,
  },
  jobStatText: {
    fontSize: 14,
    color: '#8E8E93',
  },
  postButton: {
    backgroundColor: '#1877F2',
    borderRadius: 8,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  postButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  postCard: {
    backgroundColor: '#2C2C2E',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
  },
  postHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  postPlatform: {
    fontSize: 14,
    fontWeight: '600',
    color: '#FFFFFF',
    flex: 1,
    textTransform: 'capitalize',
  },
  postContent: {
    fontSize: 14,
    color: '#8E8E93',
    marginBottom: 8,
    lineHeight: 20,
  },
  postDate: {
    fontSize: 12,
    color: '#636366',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.8)',
    justifyContent: 'center',
    padding: 20,
  },
  modalContent: {
    backgroundColor: '#1C1C1E',
    borderRadius: 16,
    padding: 20,
    maxHeight: '90%',
  },
  modalTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: '#FFFFFF',
    marginBottom: 20,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: '#8E8E93',
    marginBottom: 8,
    marginTop: 12,
  },
  sportGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 12,
  },
  sportChip: {
    backgroundColor: '#2C2C2E',
    borderRadius: 8,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  sportChipActive: {
    backgroundColor: '#007AFF20',
    borderColor: '#007AFF',
  },
  sportChipText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#8E8E93',
  },
  sportChipTextActive: {
    color: '#007AFF',
  },
  input: {
    backgroundColor: '#2C2C2E',
    borderRadius: 12,
    padding: 16,
    color: '#FFFFFF',
    fontSize: 16,
    marginBottom: 8,
  },
  submitButton: {
    backgroundColor: '#007AFF',
    borderRadius: 12,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 20,
  },
  submitButtonDisabled: {
    opacity: 0.6,
  },
  submitButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  cancelButton: {
    backgroundColor: '#2C2C2E',
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
    marginTop: 12,
  },
  cancelButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#8E8E93',
  },
});
