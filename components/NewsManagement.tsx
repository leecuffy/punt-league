import { View, Text, StyleSheet, TouchableOpacity, TextInput, ScrollView, Alert, Modal } from 'react-native';
import { useState, useEffect } from 'react';
import { Plus, Newspaper, Lightbulb, Zap, DollarSign, Eye, MousePointerClick } from 'lucide-react-native';
import { supabase } from '@/lib/supabase';

interface NewsStats {
  total_articles: number;
  total_insights: number;
  total_quick_bites: number;
  total_sponsored: number;
  total_impressions_24h: number;
  total_reactions_24h: number;
  total_affiliate_clicks_24h: number;
}

export function NewsManagement() {
  const [stats, setStats] = useState<NewsStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [showAddModal, setShowAddModal] = useState(false);
  const [addType, setAddType] = useState<'insight' | 'quick_bite' | 'sponsored' | null>(null);

  const [insightTitle, setInsightTitle] = useState('');
  const [insightContent, setInsightContent] = useState('');
  const [quickBiteContent, setQuickBiteContent] = useState('');
  const [sponsoredTitle, setSponsoredTitle] = useState('');
  const [sponsoredDescription, setSponsoredDescription] = useState('');
  const [sponsoredUrl, setSponsoredUrl] = useState('');
  const [sponsorName, setSponsorName] = useState('');

  useEffect(() => {
    loadStats();
  }, []);

  const loadStats = async () => {
    try {
      const [articlesResult, insightsResult, quickBitesResult, sponsoredResult, impressionsResult, reactionsResult, clicksResult] = await Promise.all([
        supabase.from('news_articles').select('id', { count: 'exact', head: true }),
        supabase.from('news_insights').select('id', { count: 'exact', head: true }),
        supabase.from('quick_bites').select('id', { count: 'exact', head: true }),
        supabase.from('sponsored_posts').select('id', { count: 'exact', head: true }),
        supabase.from('news_impressions').select('id', { count: 'exact', head: true }).gte('created_at', new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString()),
        supabase.from('news_reactions').select('id', { count: 'exact', head: true }).gte('created_at', new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString()),
        supabase.from('affiliate_clicks').select('id', { count: 'exact', head: true }).gte('created_at', new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString()),
      ]);

      setStats({
        total_articles: articlesResult.count || 0,
        total_insights: insightsResult.count || 0,
        total_quick_bites: quickBitesResult.count || 0,
        total_sponsored: sponsoredResult.count || 0,
        total_impressions_24h: impressionsResult.count || 0,
        total_reactions_24h: reactionsResult.count || 0,
        total_affiliate_clicks_24h: clicksResult.count || 0,
      });
    } catch (error) {
      console.error('Error loading news stats:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleFetchNews = async () => {
    try {
      Alert.alert('Fetching News', 'This may take a minute...');
      const response = await fetch(`${process.env.EXPO_PUBLIC_SUPABASE_URL}/functions/v1/fetch-sports-news`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY}`,
        },
      });

      const result = await response.json();
      if (result.success) {
        Alert.alert('Success', `Fetched ${result.newArticles} new articles from ${result.categoriesProcessed} categories`);
        loadStats();
      } else {
        Alert.alert('Error', result.error || 'Failed to fetch news');
      }
    } catch (error) {
      Alert.alert('Error', 'Failed to fetch news');
    }
  };

  const handleAddInsight = async () => {
    if (!insightTitle || !insightContent) {
      Alert.alert('Error', 'Please fill in all fields');
      return;
    }

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { error } = await supabase.from('news_insights').insert({
        title: insightTitle,
        content: insightContent,
        author_id: user.id,
        is_featured: false,
      });

      if (error) throw error;

      Alert.alert('Success', 'Insight added successfully');
      setInsightTitle('');
      setInsightContent('');
      setShowAddModal(false);
      loadStats();
    } catch (error) {
      Alert.alert('Error', 'Failed to add insight');
    }
  };

  const handleAddQuickBite = async () => {
    if (!quickBiteContent) {
      Alert.alert('Error', 'Please enter content');
      return;
    }

    if (quickBiteContent.length > 280) {
      Alert.alert('Error', 'Content must be 280 characters or less');
      return;
    }

    try {
      const { error } = await supabase.from('quick_bites').insert({
        content: quickBiteContent,
      });

      if (error) throw error;

      Alert.alert('Success', 'Quick Bite added successfully');
      setQuickBiteContent('');
      setShowAddModal(false);
      loadStats();
    } catch (error) {
      Alert.alert('Error', 'Failed to add quick bite');
    }
  };

  const openAddModal = (type: 'insight' | 'quick_bite' | 'sponsored') => {
    setAddType(type);
    setShowAddModal(true);
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>News Hub Management</Text>

      {loading ? (
        <Text style={styles.loadingText}>Loading...</Text>
      ) : (
        <>
          <View style={styles.statsGrid}>
            <View style={styles.statCard}>
              <Newspaper size={24} color="#007AFF" />
              <Text style={styles.statValue}>{stats?.total_articles}</Text>
              <Text style={styles.statLabel}>Articles</Text>
            </View>
            <View style={styles.statCard}>
              <Lightbulb size={24} color="#FFD700" />
              <Text style={styles.statValue}>{stats?.total_insights}</Text>
              <Text style={styles.statLabel}>Insights</Text>
            </View>
            <View style={styles.statCard}>
              <Zap size={24} color="#FFD700" />
              <Text style={styles.statValue}>{stats?.total_quick_bites}</Text>
              <Text style={styles.statLabel}>Quick Bites</Text>
            </View>
            <View style={styles.statCard}>
              <DollarSign size={24} color="#34C759" />
              <Text style={styles.statValue}>{stats?.total_sponsored}</Text>
              <Text style={styles.statLabel}>Sponsored</Text>
            </View>
          </View>

          <View style={styles.statsGrid}>
            <View style={styles.statCard}>
              <Eye size={20} color="#8E8E93" />
              <Text style={styles.statValue}>{stats?.total_impressions_24h}</Text>
              <Text style={styles.statLabel}>Impressions 24h</Text>
            </View>
            <View style={styles.statCard}>
              <Text style={styles.statValue}>{stats?.total_reactions_24h}</Text>
              <Text style={styles.statLabel}>Reactions 24h</Text>
            </View>
            <View style={styles.statCard}>
              <MousePointerClick size={20} color="#8E8E93" />
              <Text style={styles.statValue}>{stats?.total_affiliate_clicks_24h}</Text>
              <Text style={styles.statLabel}>Clicks 24h</Text>
            </View>
          </View>

          <View style={styles.actions}>
            <TouchableOpacity style={styles.primaryButton} onPress={handleFetchNews}>
              <Text style={styles.primaryButtonText}>Fetch Latest News</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.secondaryButton} onPress={() => openAddModal('insight')}>
              <Plus size={18} color="#007AFF" />
              <Text style={styles.secondaryButtonText}>Add Insight</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.secondaryButton} onPress={() => openAddModal('quick_bite')}>
              <Plus size={18} color="#007AFF" />
              <Text style={styles.secondaryButtonText}>Add Quick Bite</Text>
            </TouchableOpacity>
          </View>
        </>
      )}

      <Modal
        visible={showAddModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowAddModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>
              {addType === 'insight' && 'Add Insight'}
              {addType === 'quick_bite' && 'Add Quick Bite'}
            </Text>

            {addType === 'insight' && (
              <ScrollView style={styles.modalScroll}>
                <TextInput
                  style={styles.input}
                  placeholder="Title"
                  value={insightTitle}
                  onChangeText={setInsightTitle}
                />
                <TextInput
                  style={[styles.input, styles.textArea]}
                  placeholder="Content"
                  value={insightContent}
                  onChangeText={setInsightContent}
                  multiline
                  numberOfLines={6}
                />
                <TouchableOpacity style={styles.submitButton} onPress={handleAddInsight}>
                  <Text style={styles.submitButtonText}>Add Insight</Text>
                </TouchableOpacity>
              </ScrollView>
            )}

            {addType === 'quick_bite' && (
              <View>
                <TextInput
                  style={[styles.input, styles.textArea]}
                  placeholder="Content (max 280 characters)"
                  value={quickBiteContent}
                  onChangeText={setQuickBiteContent}
                  multiline
                  numberOfLines={4}
                  maxLength={280}
                />
                <Text style={styles.charCount}>{quickBiteContent.length}/280</Text>
                <TouchableOpacity style={styles.submitButton} onPress={handleAddQuickBite}>
                  <Text style={styles.submitButtonText}>Add Quick Bite</Text>
                </TouchableOpacity>
              </View>
            )}

            <TouchableOpacity style={styles.cancelButton} onPress={() => setShowAddModal(false)}>
              <Text style={styles.cancelButtonText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: 16,
    backgroundColor: '#1C1C1E',
    borderRadius: 12,
    marginBottom: 16,
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
    color: '#FFFFFF',
    marginBottom: 16,
  },
  loadingText: {
    color: '#8E8E93',
    textAlign: 'center',
    paddingVertical: 20,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginBottom: 16,
  },
  statCard: {
    flex: 1,
    minWidth: 150,
    backgroundColor: '#2C2C2E',
    borderRadius: 8,
    padding: 16,
    alignItems: 'center',
    gap: 8,
  },
  statValue: {
    fontSize: 24,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  statLabel: {
    fontSize: 12,
    color: '#8E8E93',
    textAlign: 'center',
  },
  actions: {
    gap: 12,
  },
  primaryButton: {
    backgroundColor: '#007AFF',
    borderRadius: 8,
    padding: 16,
    alignItems: 'center',
  },
  primaryButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  secondaryButton: {
    backgroundColor: '#2C2C2E',
    borderRadius: 8,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  secondaryButtonText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#007AFF',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'center',
    padding: 20,
  },
  modalContent: {
    backgroundColor: '#1C1C1E',
    borderRadius: 16,
    padding: 20,
    maxHeight: '80%',
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#FFFFFF',
    marginBottom: 16,
  },
  modalScroll: {
    maxHeight: 400,
  },
  input: {
    backgroundColor: '#2C2C2E',
    borderRadius: 8,
    padding: 12,
    color: '#FFFFFF',
    fontSize: 16,
    marginBottom: 12,
  },
  textArea: {
    minHeight: 120,
    textAlignVertical: 'top',
  },
  charCount: {
    fontSize: 12,
    color: '#8E8E93',
    textAlign: 'right',
    marginBottom: 12,
  },
  submitButton: {
    backgroundColor: '#007AFF',
    borderRadius: 8,
    padding: 14,
    alignItems: 'center',
    marginBottom: 12,
  },
  submitButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  cancelButton: {
    backgroundColor: '#2C2C2E',
    borderRadius: 8,
    padding: 14,
    alignItems: 'center',
  },
  cancelButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#8E8E93',
  },
});
