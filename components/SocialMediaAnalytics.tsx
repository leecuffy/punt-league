import { View, Text, StyleSheet, ScrollView, ActivityIndicator } from 'react-native';
import { useState, useEffect } from 'react';
import { TrendingUp, Heart, Share2, MessageCircle, Eye, DollarSign, BarChart3 } from 'lucide-react-native';
import { supabase } from '@/lib/supabase';

interface EngagementMetrics {
  total_likes: number;
  total_shares: number;
  total_comments: number;
  total_impressions: number;
  total_clicks: number;
  engagement_rate: number;
}

interface PlatformMetrics {
  platform: string;
  posts_count: number;
  total_engagement: number;
  avg_engagement: number;
  best_time: string;
}

interface ContentPerformance {
  sport_type: string;
  posts_count: number;
  avg_quality_score: number;
  total_engagement: number;
  avg_cost: number;
}

export function SocialMediaAnalytics() {
  const [loading, setLoading] = useState(true);
  const [metrics, setMetrics] = useState<EngagementMetrics | null>(null);
  const [platformMetrics, setPlatformMetrics] = useState<PlatformMetrics[]>([]);
  const [contentPerformance, setContentPerformance] = useState<ContentPerformance[]>([]);

  useEffect(() => {
    loadAnalytics();
  }, []);

  const loadAnalytics = async () => {
    try {
      setLoading(true);

      const thirtyDaysAgo = new Date();
      thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

      const { data: analyticsData } = await supabase
        .from('social_post_analytics')
        .select('*')
        .gte('created_at', thirtyDaysAgo.toISOString());

      if (analyticsData) {
        const totalLikes = analyticsData.reduce((sum, row) => sum + (row.likes || 0), 0);
        const totalShares = analyticsData.reduce((sum, row) => sum + (row.shares || 0), 0);
        const totalComments = analyticsData.reduce((sum, row) => sum + (row.comments || 0), 0);
        const totalImpressions = analyticsData.reduce((sum, row) => sum + (row.impressions || 0), 0);
        const totalClicks = analyticsData.reduce((sum, row) => sum + (row.clicks || 0), 0);

        const engagementRate = totalImpressions > 0
          ? ((totalLikes + totalShares + totalComments + totalClicks) / totalImpressions) * 100
          : 0;

        setMetrics({
          total_likes: totalLikes,
          total_shares: totalShares,
          total_comments: totalComments,
          total_impressions: totalImpressions,
          total_clicks: totalClicks,
          engagement_rate: engagementRate,
        });
      }

      const { data: postsData } = await supabase
        .from('social_media_posts')
        .select(`
          platform,
          posted_at,
          social_post_analytics (
            likes,
            shares,
            comments,
            clicks
          )
        `)
        .eq('status', 'published')
        .gte('posted_at', thirtyDaysAgo.toISOString());

      if (postsData) {
        const platformStats: Record<string, { count: number; engagement: number; hours: number[] }> = {};

        postsData.forEach((post: any) => {
          if (!platformStats[post.platform]) {
            platformStats[post.platform] = { count: 0, engagement: 0, hours: [] };
          }

          platformStats[post.platform].count++;

          if (post.social_post_analytics && post.social_post_analytics.length > 0) {
            const analytics = post.social_post_analytics[0];
            const engagement = (analytics.likes || 0) + (analytics.shares || 0) +
                             (analytics.comments || 0) + (analytics.clicks || 0);
            platformStats[post.platform].engagement += engagement;
          }

          if (post.posted_at) {
            const hour = new Date(post.posted_at).getHours();
            platformStats[post.platform].hours.push(hour);
          }
        });

        const platformMetricsArray: PlatformMetrics[] = Object.entries(platformStats).map(([platform, stats]) => {
          const avgEngagement = stats.count > 0 ? stats.engagement / stats.count : 0;

          const hourCounts: Record<number, number> = {};
          stats.hours.forEach(hour => {
            hourCounts[hour] = (hourCounts[hour] || 0) + 1;
          });

          const bestHour = Object.entries(hourCounts)
            .sort((a, b) => b[1] - a[1])[0]?.[0] || '12';

          return {
            platform,
            posts_count: stats.count,
            total_engagement: stats.engagement,
            avg_engagement: Math.round(avgEngagement),
            best_time: `${bestHour}:00`,
          };
        });

        setPlatformMetrics(platformMetricsArray);
      }

      const { data: aiJobsData } = await supabase
        .from('ai_generation_jobs')
        .select(`
          sport_type,
          quality_score,
          total_cost_usd,
          news_insights (
            id,
            social_media_posts (
              social_post_analytics (
                likes,
                shares,
                comments
              )
            )
          )
        `)
        .eq('status', 'completed')
        .gte('created_at', thirtyDaysAgo.toISOString());

      if (aiJobsData) {
        const sportStats: Record<string, { count: number; totalQuality: number; totalEngagement: number; totalCost: number }> = {};

        aiJobsData.forEach((job: any) => {
          if (!sportStats[job.sport_type]) {
            sportStats[job.sport_type] = { count: 0, totalQuality: 0, totalEngagement: 0, totalCost: 0 };
          }

          sportStats[job.sport_type].count++;
          sportStats[job.sport_type].totalQuality += job.quality_score || 0;
          sportStats[job.sport_type].totalCost += job.total_cost_usd || 0;

          if (job.news_insights && job.news_insights.social_media_posts) {
            job.news_insights.social_media_posts.forEach((post: any) => {
              if (post.social_post_analytics) {
                post.social_post_analytics.forEach((analytics: any) => {
                  const engagement = (analytics.likes || 0) + (analytics.shares || 0) + (analytics.comments || 0);
                  sportStats[job.sport_type].totalEngagement += engagement;
                });
              }
            });
          }
        });

        const performanceArray: ContentPerformance[] = Object.entries(sportStats).map(([sport, stats]) => ({
          sport_type: sport,
          posts_count: stats.count,
          avg_quality_score: stats.count > 0 ? stats.totalQuality / stats.count : 0,
          total_engagement: stats.totalEngagement,
          avg_cost: stats.count > 0 ? stats.totalCost / stats.count : 0,
        }));

        setContentPerformance(performanceArray.sort((a, b) => b.total_engagement - a.total_engagement));
      }
    } catch (error) {
      console.error('Error loading analytics:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.container}>
        <ActivityIndicator size="large" color="#007AFF" />
      </View>
    );
  }

  return (
    <ScrollView style={styles.container}>
      <Text style={styles.title}>Analytics (Last 30 Days)</Text>

      {metrics && (
        <>
          <View style={styles.metricsGrid}>
            <View style={styles.metricCard}>
              <Eye size={24} color="#007AFF" />
              <Text style={styles.metricValue}>{metrics.total_impressions.toLocaleString()}</Text>
              <Text style={styles.metricLabel}>Impressions</Text>
            </View>
            <View style={styles.metricCard}>
              <Heart size={24} color="#FF3B30" />
              <Text style={styles.metricValue}>{metrics.total_likes.toLocaleString()}</Text>
              <Text style={styles.metricLabel}>Likes</Text>
            </View>
            <View style={styles.metricCard}>
              <Share2 size={24} color="#34C759" />
              <Text style={styles.metricValue}>{metrics.total_shares.toLocaleString()}</Text>
              <Text style={styles.metricLabel}>Shares</Text>
            </View>
            <View style={styles.metricCard}>
              <MessageCircle size={24} color="#5856D6" />
              <Text style={styles.metricValue}>{metrics.total_comments.toLocaleString()}</Text>
              <Text style={styles.metricLabel}>Comments</Text>
            </View>
          </View>

          <View style={styles.engagementCard}>
            <TrendingUp size={32} color="#FFD700" />
            <Text style={styles.engagementValue}>{metrics.engagement_rate.toFixed(2)}%</Text>
            <Text style={styles.engagementLabel}>Engagement Rate</Text>
          </View>
        </>
      )}

      {platformMetrics.length > 0 && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Platform Performance</Text>
          {platformMetrics.map((platform) => (
            <View key={platform.platform} style={styles.platformCard}>
              <View style={styles.platformHeader}>
                <Text style={styles.platformName}>{platform.platform.toUpperCase()}</Text>
                <Text style={styles.platformPosts}>{platform.posts_count} posts</Text>
              </View>
              <View style={styles.platformStats}>
                <View style={styles.platformStat}>
                  <Text style={styles.platformStatValue}>{platform.total_engagement}</Text>
                  <Text style={styles.platformStatLabel}>Total Engagement</Text>
                </View>
                <View style={styles.platformStat}>
                  <Text style={styles.platformStatValue}>{platform.avg_engagement}</Text>
                  <Text style={styles.platformStatLabel}>Avg per Post</Text>
                </View>
                <View style={styles.platformStat}>
                  <Text style={styles.platformStatValue}>{platform.best_time}</Text>
                  <Text style={styles.platformStatLabel}>Best Time</Text>
                </View>
              </View>
            </View>
          ))}
        </View>
      )}

      {contentPerformance.length > 0 && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Content Performance by Sport</Text>
          {contentPerformance.map((content) => (
            <View key={content.sport_type} style={styles.contentCard}>
              <View style={styles.contentHeader}>
                <Text style={styles.contentSport}>{content.sport_type.replace('_', ' ').toUpperCase()}</Text>
                <View style={styles.contentBadge}>
                  <Text style={styles.contentBadgeText}>{content.posts_count} articles</Text>
                </View>
              </View>
              <View style={styles.contentStats}>
                <View style={styles.contentStat}>
                  <BarChart3 size={16} color="#8E8E93" />
                  <Text style={styles.contentStatText}>
                    Quality: {content.avg_quality_score.toFixed(1)}/10
                  </Text>
                </View>
                <View style={styles.contentStat}>
                  <TrendingUp size={16} color="#34C759" />
                  <Text style={styles.contentStatText}>
                    Engagement: {content.total_engagement}
                  </Text>
                </View>
                <View style={styles.contentStat}>
                  <DollarSign size={16} color="#FFD700" />
                  <Text style={styles.contentStatText}>
                    Avg Cost: ${content.avg_cost.toFixed(4)}
                  </Text>
                </View>
              </View>
            </View>
          ))}
        </View>
      )}

      {(!metrics || (platformMetrics.length === 0 && contentPerformance.length === 0)) && (
        <View style={styles.emptyState}>
          <BarChart3 size={48} color="#8E8E93" />
          <Text style={styles.emptyText}>No analytics data available yet</Text>
          <Text style={styles.emptySubtext}>Generate some AI content and post to social media to see analytics</Text>
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#1C1C1E',
    padding: 16,
  },
  title: {
    fontSize: 24,
    fontWeight: '700',
    color: '#FFFFFF',
    marginBottom: 20,
  },
  metricsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginBottom: 20,
  },
  metricCard: {
    flex: 1,
    minWidth: 150,
    backgroundColor: '#2C2C2E',
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
    gap: 8,
  },
  metricValue: {
    fontSize: 24,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  metricLabel: {
    fontSize: 12,
    color: '#8E8E93',
  },
  engagementCard: {
    backgroundColor: '#2C2C2E',
    borderRadius: 12,
    padding: 24,
    alignItems: 'center',
    gap: 8,
    marginBottom: 20,
  },
  engagementValue: {
    fontSize: 36,
    fontWeight: '700',
    color: '#FFD700',
  },
  engagementLabel: {
    fontSize: 14,
    color: '#8E8E93',
  },
  section: {
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#FFFFFF',
    marginBottom: 12,
  },
  platformCard: {
    backgroundColor: '#2C2C2E',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
  },
  platformHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  platformName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  platformPosts: {
    fontSize: 14,
    color: '#8E8E93',
  },
  platformStats: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  platformStat: {
    alignItems: 'center',
  },
  platformStatValue: {
    fontSize: 20,
    fontWeight: '700',
    color: '#007AFF',
  },
  platformStatLabel: {
    fontSize: 12,
    color: '#8E8E93',
    marginTop: 4,
  },
  contentCard: {
    backgroundColor: '#2C2C2E',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
  },
  contentHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  contentSport: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  contentBadge: {
    backgroundColor: '#007AFF20',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
  },
  contentBadgeText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#007AFF',
  },
  contentStats: {
    gap: 8,
  },
  contentStat: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  contentStatText: {
    fontSize: 14,
    color: '#8E8E93',
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
  },
  emptyText: {
    fontSize: 18,
    fontWeight: '600',
    color: '#8E8E93',
    marginTop: 16,
  },
  emptySubtext: {
    fontSize: 14,
    color: '#636366',
    marginTop: 8,
    textAlign: 'center',
    paddingHorizontal: 40,
  },
});
